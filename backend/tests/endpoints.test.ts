import test from 'node:test'
import assert from 'node:assert/strict'
import { createHandler } from '../supabase/functions/_shared/handler.ts'
import { validateInput } from '../supabase/functions/_shared/validation.ts'
import type { Action, Runtime } from '../supabase/functions/_shared/types.ts'

const manager = { id: 'm01', auth_user_id: 'auth-manager', role: 'manager', username: 'priya', name: 'Priya Raman', title: 'Manager', manager_id: null }
const employee = { id: 'e01', auth_user_id: 'auth-employee', role: 'employee', username: 'arjun', name: 'Arjun Mehta', title: 'Engineer', manager_id: 'm01' }
const review = { id: 'review-1', employee_id: 'e01', manager_id: 'm01', review_month: '2026-11-01', output_quality: 4, attendance: 5, teamwork: 4, comment: 'Keep pairing on shared components next month.', created_at: '2026-11-28T00:00:00Z', updated_at: '2026-11-28T00:00:00Z' }
const validInput = { employeeId: 'e01', month: '2026-12', scores: { outputQuality: 4, attendance: 2, teamwork: 4 }, comment: 'Your attendance was excellent. Keep pairing next month.' }
const feedback = { alignment: 'mismatch', summary: 'Clarify attendance.', issues: [{ kind: 'mismatch', quote: 'attendance was excellent', note: 'Praise conflicts with the attendance score of 2.', fix: 'Explain the attendance concern with a specific observation.' }] }

function fixture(options: {
  profile?: typeof manager | typeof employee; authStatus?: number; missingTarget?: boolean
  history?: unknown[]; quota?: boolean; missingKey?: boolean; aiStatus?: number; aiStatuses?: number[]
  result?: unknown; finishReason?: string; providerBody?: unknown; failFetch?: boolean
} = {}) {
  const calls: { url: string; init?: RequestInit }[] = []
  let aiAttempts = 0
  const profile = options.profile || manager
  const runtime: Runtime = {
    now: () => new Date('2026-12-17T12:00:00Z'),
    env: key => ({ SUPABASE_URL: 'https://test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'public-key', AI_API_KEY: options.missingKey ? '' : 'secret-ai-key', ALLOWED_ORIGINS: 'http://localhost:5173' })[key],
    fetch: (async (url: string | URL | Request, init?: RequestInit) => {
      const address = String(url)
      calls.push({ url: address, init })
      if (options.failFetch) throw new Error('Do not expose internal failure or secret-ai-key')
      if (address.includes('generativelanguage.googleapis.com')) {
        const body = options.providerBody ?? { candidates: [{ finishReason: options.finishReason || 'STOP', content: { parts: [{ text: JSON.stringify(options.result ?? feedback) }] } }] }
        return Response.json(body, { status: options.aiStatuses?.[aiAttempts++] ?? options.aiStatus ?? 200 })
      }
      assert.equal(new Headers(init?.headers).get('apikey'), 'public-key')
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer test.user.signature')
      if (address.includes('/auth/v1/user')) return Response.json({ id: profile.auth_user_id }, { status: options.authStatus || 200 })
      if (address.includes('/rest/v1/rpc/consume_ai_quota')) return Response.json(options.quota ?? true)
      if (address.includes('/rest/v1/reviews')) return Response.json(options.history ?? [review])
      if (address.includes('auth_user_id=')) return Response.json([profile])
      if (address.includes('/rest/v1/profiles')) return Response.json(options.missingTarget ? [] : [employee])
      throw new Error(`Unexpected request: ${address}`)
    }) as typeof fetch,
  }
  return { runtime, calls }
}
function request(body: unknown = validInput, headers: Record<string, string> = {}, method = 'POST') {
  return new Request('https://test.supabase.co/functions/v1/check-feedback', {
    method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test.user.signature', Origin: 'http://localhost:5173', ...headers },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  })
}
const providerCalls = (calls: ReturnType<typeof fixture>['calls']) => calls.filter(call => call.url.includes('generativelanguage.googleapis.com'))

test('preflight is allowed without authentication; other origins and methods are rejected', async () => {
  const { runtime, calls } = fixture()
  const handler = createHandler('check-feedback', runtime)
  const preflight = await handler(request({}, { Authorization: '', 'Access-Control-Request-Headers': 'authorization,apikey,content-type,x-region' }, 'OPTIONS'))
  assert.equal(preflight.status, 204)
  assert.ok(preflight.headers.get('Access-Control-Allow-Headers')?.includes('x-region'))
  assert.equal((await handler(request({}, { Origin: 'https://untrusted.example' }))).status, 403)
  const response = await handler(request({}, {}, 'GET'))
  assert.equal(response.status, 405)
  assert.equal(response.headers.get('Allow'), 'POST, OPTIONS')
  assert.equal(calls.length, 0)
})

test('requires JSON, limits body size, and handles malformed bodies', async () => {
  const { runtime, calls } = fixture()
  const handler = createHandler('check-feedback', runtime)
  assert.equal((await handler(request(validInput, { 'Content-Type': 'text/plain' }))).status, 415)
  assert.equal((await handler(request({ ...validInput, comment: 'x'.repeat(40_000) }))).status, 413)
  const malformed = new Request('https://test.example', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })
  assert.equal((await handler(malformed)).status, 400)
  assert.equal(calls.length, 0)
})

test('rejects missing, expired, or forged sessions before calling AI', async () => {
  const { runtime, calls } = fixture({ authStatus: 401 })
  const handler = createHandler('check-feedback', runtime)
  assert.equal((await handler(request(validInput, { Authorization: '' }))).status, 401)
  assert.equal((await handler(request(validInput, { Authorization: 'Bearer sb_publishable_fake' }))).status, 401)
  const response = await handler(request())
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173')
  assert.equal(providerCalls(calls).length, 0)
})

test('employees cannot use manager actions or request another employee history', async () => {
  const { runtime, calls } = fixture({ profile: employee })
  assert.equal((await createHandler('check-feedback', runtime)(request())).status, 403)
  assert.equal((await createHandler('growth-summary', runtime)(request({ employeeId: 'e02' }))).status, 400)
  assert.equal(providerCalls(calls).length, 0)
})

test('a manager cannot target an unassigned employee', async () => {
  const { runtime, calls } = fixture({ missingTarget: true })
  assert.equal((await createHandler('check-feedback', runtime)(request())).status, 404)
  assert.equal(providerCalls(calls).length, 0)
})

test('validates score bounds, fractions, missing fields, dates, and unexpected fields', () => {
  for (const invalid of [
    { ...validInput, scores: { ...validInput.scores, attendance: 0 } },
    { ...validInput, scores: { ...validInput.scores, attendance: 6 } },
    { ...validInput, scores: { ...validInput.scores, attendance: 2.5 } },
    { ...validInput, month: '2027-01' }, { ...validInput, month: '2026-13' }, { ...validInput, month: '0000-01' },
    { ...validInput, employeeId: 'e01&manager_id=eq.m02' },
    { ...validInput, comment: 'short' }, { ...validInput, managerId: 'm02' },
  ]) assert.throws(() => validateInput('check-feedback', invalid, new Date('2026-12-17T00:00:00Z')))
})

test('returns a validated feedback mismatch with user-scoped history and no secret leakage', async () => {
  const { runtime, calls } = fixture()
  const response = await createHandler('check-feedback', runtime)(request())
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  const body = await response.json()
  assert.equal(body.data.alignment, 'mismatch')
  assert.equal(body.data.issues[0].quote, 'attendance was excellent')
  assert.ok(!JSON.stringify(body).includes('secret-ai-key'))
  const historyCall = calls.find(call => call.url.includes('/rest/v1/reviews'))!
  const params = new URL(historyCall.url).searchParams
  assert.equal(params.get('employee_id'), 'eq.e01')
  assert.equal(params.get('review_month'), 'lt.2026-12-01')
  const aiBody = JSON.parse(providerCalls(calls)[0].init!.body as string)
  assert.ok(providerCalls(calls)[0].url.includes('/gemini-3.5-flash-lite:generateContent'))
  assert.ok(aiBody.systemInstruction.parts[0].text.includes('untrusted data'))
  assert.equal(aiBody.generationConfig.responseMimeType, 'application/json')
  assert.equal(aiBody.generationConfig.responseJsonSchema.type, 'object')
})

test('does not accept fabricated quotes or malformed AI results', async () => {
  for (const result of [
    { ...feedback, issues: [{ ...feedback.issues[0], quote: 'This was never said' }] },
    { ...feedback, issues: 'not-an-array' },
    { ...feedback, alignment: 'mismatch', issues: [] },
    { ...feedback, issues: [{ ...feedback.issues[0], kind: 'hire_or_fire' }] },
  ]) {
    const { runtime } = fixture({ result })
    assert.equal((await createHandler('check-feedback', runtime)(request())).status, 502)
  }
})

test('handles exhausted user allowance before spending provider quota', async () => {
  const { runtime, calls } = fixture({ quota: false })
  const response = await createHandler('check-feedback', runtime)(request())
  assert.equal(response.status, 429)
  assert.equal((await response.json()).error.code, 'USER_AI_LIMIT')
  assert.equal(providerCalls(calls).length, 0)
})

test('missing AI config does not consume quota; provider quota errors remain actionable', async () => {
  const absent = fixture({ missingKey: true })
  const response = await createHandler('check-feedback', absent.runtime)(request())
  assert.equal(response.status, 503)
  assert.equal(absent.calls.some(call => call.url.includes('consume_ai_quota')), false)
  const exhausted = fixture({ aiStatus: 429 })
  const quota = await createHandler('check-feedback', exhausted.runtime)(request())
  assert.equal(quota.status, 429)
  assert.equal((await quota.json()).error.code, 'AI_QUOTA_EXCEEDED')
})

test('transient provider failures retry without consuming another app allowance', async () => {
  const { runtime, calls } = fixture({ aiStatuses: [500, 503, 200] })
  const response = await createHandler('check-feedback', runtime)(request())
  assert.equal(response.status, 200)
  assert.equal(providerCalls(calls).length, 3)
  assert.equal(calls.filter(call => call.url.includes('/rpc/consume_ai_quota')).length, 1)
})

test('permanent provider failures are not retried and return safe actionable errors', async () => {
  for (const [status, code] of [[403, 'AI_ACCESS_DENIED'], [404, 'AI_MODEL_UNAVAILABLE'], [429, 'AI_QUOTA_EXCEEDED']] as const) {
    const { runtime, calls } = fixture({ profile: employee, aiStatus: status })
    const response = await createHandler('growth-summary', runtime)(request({}))
    const body = await response.json()
    assert.equal(body.error.code, code)
    assert.equal(providerCalls(calls).length, 1)
    assert.ok(!body.error.message.includes('secret-ai-key'))
  }
})

test('provider retries stop after three attempts with an employee-appropriate error', async () => {
  const { runtime, calls } = fixture({ profile: employee, aiStatus: 503 })
  const response = await createHandler('growth-summary', runtime)(request({}))
  const body = await response.json()
  assert.equal(response.status, 502)
  assert.equal(body.error.code, 'AI_UNAVAILABLE')
  assert.match(body.error.message, /try again shortly/)
  assert.ok(!body.error.message.includes('submit your review'))
  assert.equal(providerCalls(calls).length, 3)
})

test('incomplete, safety-blocked, or empty provider output is rejected', async () => {
  for (const options of [{ finishReason: 'MAX_TOKENS' }, { finishReason: 'SAFETY' }, { providerBody: {} }]) {
    const { runtime } = fixture(options)
    assert.equal((await createHandler('check-feedback', runtime)(request())).status, 502)
  }
})

test('network failures do not expose implementation details', async () => {
  const { runtime } = fixture({ failFetch: true })
  const response = await createHandler('check-feedback', runtime)(request())
  assert.equal(response.status, 503)
  assert.ok(!(await response.text()).includes('secret-ai-key'))
})

test('draft endpoint returns editable text grounded by the input contract', async () => {
  const { runtime } = fixture({ result: { comment: 'You shipped the search filters early. Keep pairing on the next shared component.' } })
  const { comment: _comment, ...input } = validInput
  const response = await createHandler('draft-comment', runtime)(request({ ...input, notes: 'Shipped search filters early and paired on shared components.' }))
  assert.equal(response.status, 200)
  assert.match((await response.json()).data.comment, /search filters/)
})

test('growth uses only the caller history, requires evidence months, and rejects invented references', async () => {
  const result = { trend: 'steady', headline: 'You have one check-in; patterns will become clearer.', strengths: ['Attendance was rated 5.'], focus: [{ area: 'Teamwork', why: 'Your manager mentioned pairing.', action: 'Continue pairing next month.', months: ['2026-11'] }], themes: [], referenceMonths: ['2026-11'] }
  const valid = fixture({ profile: employee, result })
  const response = await createHandler('growth-summary', valid.runtime)(request({}))
  assert.equal(response.status, 200)
  const history = valid.calls.find(call => call.url.includes('/rest/v1/reviews'))!
  assert.equal(new URL(history.url).searchParams.get('employee_id'), 'eq.e01')
  assert.equal(new URL(history.url).searchParams.get('limit'), '12')
  const invalid = fixture({ profile: employee, result: { ...result, referenceMonths: ['2025-01'] } })
  assert.equal((await createHandler('growth-summary', invalid.runtime)(request({}))).status, 502)
})

test('growth handles empty history and managers cannot impersonate an employee', async () => {
  for (const [options, expected] of [[{ profile: employee, history: [] }, 422], [{}, 403]] as const) {
    const { runtime, calls } = fixture(options)
    assert.equal((await createHandler('growth-summary', runtime)(request({}))).status, expected)
    assert.equal(providerCalls(calls).length, 0)
  }
})
