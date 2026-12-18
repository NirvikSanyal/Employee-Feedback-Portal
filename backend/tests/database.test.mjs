import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

// Runs actual PostgreSQL RLS and constraints in memory. Auth gateway is simulated.
let db
const managerAuth = '11111111-1111-4111-8111-111111111111'
const employeeAuth = '22222222-2222-4222-8222-222222222222'
const otherAuth = '33333333-3333-4333-8333-333333333333'
before(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to public;
  `)
  for (const name of ['20261217000100_create_profiles_and_reviews.sql', '20261217000200_review_access_policies.sql']) {
    await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8'))
  }
  await db.exec(await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8'))
  await db.exec(`
    insert into auth.users(id) values ('${managerAuth}'), ('${employeeAuth}'), ('${otherAuth}');
    update public.profiles set auth_user_id = '${managerAuth}' where id = 'm01';
    update public.profiles set auth_user_id = '${employeeAuth}' where id = 'e01';
    update public.profiles set auth_user_id = '${otherAuth}' where id = 'e02';
  `)
})
after(async () => { await db?.close() })

async function asUser(id, callback) {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}';`)
  try { return await callback() }
  finally { await db.exec('reset role; reset request.jwt.claim.sub;') }
}

test('seed creates 21 profiles and nine reviews and is safe to rerun', async () => {
  assert.equal((await db.query('select count(*)::int as count from public.profiles')).rows[0].count, 21)
  await db.exec(await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8'))
  assert.equal((await db.query('select count(*)::int as count from public.reviews')).rows[0].count, 9)
})

test('employees read only their own reviews and their own manager profile', async () => {
  await asUser(employeeAuth, async () => {
    const reviews = await db.query('select employee_id from public.reviews')
    assert.equal(reviews.rows.length, 3)
    assert.ok(reviews.rows.every(row => row.employee_id === 'e01'))
    const profiles = await db.query('select id from public.profiles order by id')
    assert.deepEqual(profiles.rows.map(row => row.id), ['e01', 'm01'])
  })
})

test('employees cannot write reviews or promote their own role', async () => {
  await asUser(employeeAuth, async () => {
    await assert.rejects(db.exec(`update public.profiles set role = 'manager' where id = 'e01'`))
    const result = await db.query(`update public.reviews set comment = 'Forged employee feedback that must not be saved.' where employee_id = 'e01' returning id`)
    assert.equal(result.rows.length, 0)
    await assert.rejects(db.exec(`insert into public.reviews(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment) values ('e01', 'm01', '2026-01-01', 4, 5, 4, 'An employee cannot submit their own manager review.')`))
  })
})

test('managers read assigned employees and can create and update one review per month', async () => {
  await asUser(managerAuth, async () => {
    assert.equal((await db.query('select id from public.profiles')).rows.length, 21)
    await db.exec(`insert into public.reviews(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment) values ('e01', 'm01', '2026-01-01', 4, 5, 4, 'Strong delivery; keep pairing with the team next month.')`)
    await assert.rejects(db.exec(`insert into public.reviews(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment) values ('e01', 'm01', '2026-01-01', 4, 5, 4, 'A duplicate monthly review must never be inserted.')`))
    await db.exec(`update public.reviews set teamwork = 5 where employee_id = 'e01' and review_month = '2026-01-01'`)
    assert.equal((await db.query(`select teamwork from public.reviews where employee_id = 'e01' and review_month = '2026-01-01'`)).rows[0].teamwork, 5)
    await assert.rejects(db.exec(`update public.reviews set employee_id = 'e02' where employee_id = 'e01' and review_month = '2026-01-01'`))
  })
})

test('unassigned managers, anonymous callers, and profile-less users cannot read review data', async () => {
  await db.exec(`insert into public.profiles(id, username, name, title, role) values ('m02', 'alex', 'Alex Manager', 'Manager', 'manager')`)
  const secondAuth = '44444444-4444-4444-8444-444444444444'
  await db.exec(`insert into auth.users(id) values ('${secondAuth}'); update public.profiles set auth_user_id = '${secondAuth}' where id = 'm02'`)
  await asUser(secondAuth, async () => assert.equal((await db.query('select id from public.reviews')).rows.length, 0))
  await db.exec('set role anon')
  try { await assert.rejects(db.query('select id from public.reviews')) } finally { await db.exec('reset role') }
  await asUser('55555555-5555-4555-8555-555555555555', async () => assert.equal((await db.query('select id from public.reviews')).rows.length, 0))
})

test('invalid scores, dates, short comments, and reviewer assignments are rejected', async () => {
  for (const [score, month, comment] of [[0, '2026-02-01', 'A comment with enough detail for this review.'], [6, '2026-02-01', 'A comment with enough detail for this review.'], [4, '2026-02-02', 'A comment with enough detail for this review.'], [4, '2026-02-01', 'short']]) {
    await assert.rejects(db.exec(`insert into public.reviews(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment) values ('e01', 'm01', '${month}', ${score}, 5, 4, '${comment}')`))
  }
  await assert.rejects(db.exec(`insert into public.reviews(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment) values ('e01', 'm01', (date_trunc('month', now() at time zone 'Asia/Kolkata') + interval '1 month')::date, 4, 5, 4, 'Future months must not be reviewed in advance.')`))
  await assert.rejects(db.exec(`insert into public.reviews(employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment) values ('e01', 'm02', '2026-02-01', 4, 5, 4, 'Only the assigned manager can review this employee.')`))
})

test('AI allowance is atomic, bounded, and scoped to the signed-in profile', async () => {
  await asUser(employeeAuth, async () => {
    for (let count = 0; count < 60; count++) assert.equal((await db.query('select public.consume_ai_quota() as allowed')).rows[0].allowed, true)
    assert.equal((await db.query('select public.consume_ai_quota() as allowed')).rows[0].allowed, false)
    await assert.rejects(db.query('select * from private.ai_usage'))
  })
  await asUser(otherAuth, async () => assert.equal((await db.query('select public.consume_ai_quota() as allowed')).rows[0].allowed, true))
})
