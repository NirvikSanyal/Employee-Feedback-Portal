import { expect, test, type Page } from '@playwright/test'

const profiles = [
  { id: 'm01', auth_user_id: '11111111-1111-4111-8111-111111111111', username: 'priya', name: 'Priya Raman', title: 'Engineering Manager', role: 'manager', manager_id: null },
  { id: 'e01', auth_user_id: '22222222-2222-4222-8222-222222222222', username: 'arjun', name: 'Arjun Mehta', title: 'Frontend Engineer', role: 'employee', manager_id: 'm01' },
  { id: 'e02', auth_user_id: '33333333-3333-4333-8333-333333333333', username: 'ananya', name: 'Ananya Iyer', title: 'Product Designer', role: 'employee', manager_id: 'm01' },
]
type ReviewRow = { id: string; employee_id: string; manager_id: string; review_month: string; output_quality: number; attendance: number; teamwork: number; comment: string; created_at: string; updated_at: string }
function token(id: string) {
  const encoded = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encoded({ alg: 'HS256', typ: 'JWT' })}.${encoded({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600 })}.testsignature`
}
async function mockBackend(page: Page, options: { failReviews?: boolean; failAi?: boolean } = {}) {
  const reviews: ReviewRow[] = []
  const writes: Record<string, unknown>[] = []
  const aiRequests: { name: string; body: unknown }[] = []
  let current = profiles[0]
  await page.route('http://127.0.0.1:54321/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5174', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Content-Type': 'application/json' }
    const send = (body: unknown, status = 200) => route.fulfill({ status, headers, body: JSON.stringify(body) })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (url.pathname === '/auth/v1/token') {
      const input = request.postDataJSON()
      const match = profiles.find(profile => input.email === `${profile.username}@cadence.example.com`)
      if (!match || input.password !== (match.role === 'manager' ? 'manager123' : 'employee123')) return send({ error: 'invalid_grant', msg: 'Invalid login credentials' }, 400)
      current = match
      return send({ access_token: token(current.auth_user_id), refresh_token: `refresh-${current.id}`, expires_in: 3600, token_type: 'bearer', user: { id: current.auth_user_id, aud: 'authenticated', email: `${current.username}@cadence.example.com`, created_at: '2026-01-01T00:00:00Z', app_metadata: {}, user_metadata: {} } })
    }
    if (url.pathname === '/auth/v1/user') return send({ id: current.auth_user_id, aud: 'authenticated', app_metadata: {}, user_metadata: {} })
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers })
    if (url.pathname === '/rest/v1/profiles') return send(current.role === 'manager' ? profiles : profiles.filter(profile => profile.id === current.id || profile.id === current.manager_id))
    if (url.pathname === '/rest/v1/reviews') {
      if (options.failReviews) return send({ message: 'Database is unavailable' }, 503)
      if (method === 'POST') {
        const input = request.postDataJSON()
        writes.push(input)
        const existing = reviews.find(review => review.employee_id === input.employee_id && review.review_month === input.review_month)
        const saved = { ...input, id: existing?.id || `saved-${reviews.length + 1}`, created_at: existing?.created_at || new Date().toISOString(), updated_at: new Date().toISOString() }
        if (existing) Object.assign(existing, saved)
        else reviews.push(saved)
        return send(saved, 201)
      }
      return send(current.role === 'manager' ? reviews : reviews.filter(review => review.employee_id === current.id))
    }
    if (url.pathname.startsWith('/functions/v1/')) {
      expect(url.searchParams.get('forceFunctionRegion')).toBe('ap-south-1')
      expect(request.headers()['x-region']).toBe('ap-south-1')
      const name = url.pathname.split('/').pop()!
      aiRequests.push({ name, body: request.postDataJSON() })
      if (options.failAi) return send({ error: { code: 'AI_QUOTA_EXCEEDED', message: 'The free AI quota is temporarily exhausted. You can still submit your review.' } }, 429)
      if (name === 'draft-comment') return send({ data: { comment: 'You shipped the search filters early and helped debug the deployment. Keep pairing next month.' } })
      if (name === 'check-feedback') return send({ data: { alignment: 'aligned', summary: 'The comment explains the scores and a next step.', issues: [] } })
      return send({ data: { trend: 'steady', headline: 'Your first review gives you a starting point.', strengths: ['Teamwork is a strength.'], focus: [{ area: 'Output quality', why: 'Continue building on this review.', action: 'Agree a concrete next step.', months: [] }], themes: [], referenceMonths: reviews.map(review => review.review_month.slice(0, 7)) } })
    }
    throw new Error(`Unexpected mocked backend request: ${request.url()}`)
  })
  return { reviews, writes, aiRequests }
}
async function login(page: Page, username: string, password: string) {
  await page.goto('/')
  await page.getByLabel('Username', { exact: true }).fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}
async function openReview(page: Page) {
  await page.getByRole('complementary', { name: 'Your team' }).getByRole('button', { name: /Arjun Mehta/ }).click()
  for (const [label, score] of [['Output quality', 4], ['Attendance', 5], ['Teamwork', 4]] as const) {
    await page.getByRole('radiogroup', { name: label, exact: true }).getByRole('radio', { name: new RegExp(`^${score},`) }).click()
  }
}

test('Supabase login, remote roster, upsert, session restoration, and employee timeline', async ({ page }) => {
  const backend = await mockBackend(page)
  await login(page, 'priya', 'manager123')
  await expect(page.getByText('Saved to Supabase', { exact: true })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Your team' }).getByRole('button')).toHaveCount(2)
  await openReview(page)
  const comment = 'Strong delivery on search filters. Continue pairing on the next shared component.'
  await page.getByLabel('Your rough notes').fill('Private observations not included in the saved review.')
  await page.getByLabel('Comment to Arjun').fill(comment)
  await page.getByRole('button', { name: 'Submit review' }).click()
  await expect(page.getByRole('status')).toContainText('Review submitted')
  expect(backend.writes).toHaveLength(1)
  expect(backend.writes[0]).toMatchObject({ employee_id: 'e01', manager_id: 'm01', output_quality: 4, attendance: 5, teamwork: 4, comment })
  expect(backend.writes[0]).not.toHaveProperty('notes')
  expect(await page.evaluate(() => localStorage.getItem('cadence.react.reviews.v1'))).toBeNull()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your team' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await login(page, 'arjun', 'employee123')
  await expect(page.getByText(comment, { exact: true })).toBeVisible()
  await expect(page.locator('.entry-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Summarise my check-ins' }).click()
  await expect(page.getByText('Your first review gives you a starting point.')).toBeVisible()
  expect(backend.aiRequests.at(-1)).toEqual({ name: 'growth-summary', body: {} })
})

test('real-mode assistant actions call the correct endpoints with the selected employee and scores', async ({ page }) => {
  const backend = await mockBackend(page)
  await login(page, 'priya', 'manager123')
  await openReview(page)
  await page.getByLabel('Your rough notes').fill('Shipped search filters early; helped debug a deployment.')
  await page.getByRole('button', { name: 'Write comment from notes' }).click()
  await expect(page.getByLabel('Comment to Arjun')).toHaveValue(/You shipped the search filters/)
  await page.getByRole('button', { name: 'Check before sending' }).click()
  await expect(page.getByText('Feedback check complete')).toBeVisible()
  expect(backend.aiRequests.map(item => item.name)).toEqual(['draft-comment', 'check-feedback'])
  expect(backend.aiRequests[0].body).toMatchObject({ employeeId: 'e01', scores: { outputQuality: 4, attendance: 5, teamwork: 4 } })
  await expect(page.getByText(/No AI service was called/)).toHaveCount(0)
})

test('AI quota errors preserve work and do not prevent review submission', async ({ page }) => {
  const backend = await mockBackend(page, { failAi: true })
  await login(page, 'priya', 'manager123')
  await openReview(page)
  const comment = 'Strong delivery and reliable attendance. Keep pairing with teammates next month.'
  await page.getByLabel('Comment to Arjun').fill(comment)
  await page.getByRole('button', { name: 'Check before sending' }).click()
  await expect(page.getByRole('alert')).toContainText('free AI quota')
  await expect(page.getByLabel('Comment to Arjun')).toHaveValue(comment)
  await page.getByRole('button', { name: 'Submit review' }).click()
  await expect(page.getByRole('status')).toContainText('Review submitted')
  expect(backend.reviews).toHaveLength(1)
})

test('Supabase errors show a retry state and never fall back to local demo data', async ({ page }) => {
  await mockBackend(page, { failReviews: true })
  await login(page, 'priya', 'manager123')
  await expect(page.getByRole('heading', { name: 'Reviews could not be loaded' })).toBeVisible()
  await expect(page.getByText('A little history to start with')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})
