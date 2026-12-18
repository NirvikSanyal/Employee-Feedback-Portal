import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, username: string, password = 'employee123') {
  await page.goto('/')
  await page.getByLabel('Username', { exact: true }).fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

async function selectArjun(page: Page) {
  await page.getByRole('complementary', { name: 'Your team' }).getByRole('button', { name: /Arjun Mehta/ }).click()
}

async function scoreReview(page: Page) {
  for (const [name, value] of [['Output quality', 4], ['Attendance', 5], ['Teamwork', 4]] as const) {
    await page.getByRole('radiogroup', { name, exact: true }).getByRole('radio', { name: new RegExp(`^${value},`) }).click()
  }
}

test('demo login, invalid credentials, session reload, and role guards', async ({ page }) => {
  await page.goto('/manager')
  await expect(page).toHaveURL(/\/$/)
  await page.getByLabel('Username', { exact: true }).fill('priya')
  await page.getByLabel('Password', { exact: true }).fill('wrong')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText("don't match")
  await page.getByRole('button', { name: /Priya Raman/ }).click()
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/manager$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your team' })).toBeVisible()
  await page.goto('/employee')
  await expect(page).toHaveURL(/\/manager$/)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to Employee Feedback Portal' })).toBeVisible()
})

test('all 21 demo accounts are available and the last employee can sign in', async ({ page }) => {
  await page.goto('/')
  const accounts = page.getByRole('region', { name: 'Demo accounts' })
  await expect(accounts.getByRole('button')).toHaveCount(21)
  await page.getByLabel('Find a demo account').fill('no such employee')
  await expect(page.getByText('No accounts match your search.')).toBeVisible()
  await page.getByLabel('Find a demo account').fill('diya')
  await expect(accounts.getByRole('button')).toHaveCount(1)
  await accounts.getByRole('button', { name: /Diya Chatterjee/ }).click()
  await expect(page.getByLabel('Username', { exact: true })).toHaveValue('diya')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Diya Chatterjee', exact: true })).toBeVisible()
})

test('search, keyboard scores, and per-employee and per-month drafts', async ({ page }) => {
  await login(page, 'priya', 'manager123')
  await page.getByRole('searchbox').fill('no such person')
  await expect(page.getByText('No one matches')).toBeVisible()
  await page.getByRole('searchbox').fill('frontend')
  await expect(page.getByRole('complementary', { name: 'Your team' }).getByRole('button')).toHaveCount(2)
  await selectArjun(page)
  const quality = page.getByRole('radiogroup', { name: 'Output quality', exact: true })
  await quality.getByRole('radio', { name: /^1,/ }).focus()
  await page.keyboard.press('End')
  await expect(quality.getByRole('radio', { name: /^5,/ })).toHaveAttribute('aria-checked', 'true')
  await page.getByLabel('Comment to Arjun').fill('An unfinished review that should be preserved.')
  await page.getByRole('button', { name: '← Team overview' }).click()
  await selectArjun(page)
  await expect(page.getByLabel('Comment to Arjun')).toHaveValue('An unfinished review that should be preserved.')
  const month = page.getByLabel('Review month')
  const current = await month.inputValue()
  await month.fill('2026-01')
  await expect(page.getByLabel('Comment to Arjun')).toHaveValue('')
  await month.fill(current)
  await expect(page.getByLabel('Comment to Arjun')).toHaveValue('An unfinished review that should be preserved.')
})

test('submit and update one monthly review, then view it as the employee', async ({ page }) => {
  await login(page, 'priya', 'manager123')
  await selectArjun(page)
  await page.getByRole('button', { name: 'Submit review' }).click()
  await expect(page.getByText('Add a score for all three areas before submitting.')).toBeVisible()
  await scoreReview(page)
  const comment = 'Strong delivery on the new search filters. Keep sharing progress early next month.'
  await page.getByLabel('Comment to Arjun').fill(comment)
  await page.getByRole('button', { name: 'Submit review' }).click()
  await expect(page.getByRole('status')).toContainText('Review submitted for Arjun Mehta')
  await expect(page.getByText('1/20', { exact: true })).toBeVisible()
  await page.reload()
  await selectArjun(page)
  await expect(page.getByLabel('Comment to Arjun')).toHaveValue(comment)
  const updated = `${comment} Pair with Isha on the next shared component.`
  await page.getByLabel('Comment to Arjun').fill(updated)
  await page.getByRole('button', { name: 'Update review' }).click()
  await expect(page.getByText('1/20', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await login(page, 'arjun')
  await expect(page.getByRole('heading', { name: 'Arjun Mehta', exact: true })).toBeVisible()
  await expect(page.locator('.entry-card')).toHaveCount(4)
  await expect(page.getByText(updated, { exact: true })).toBeVisible()
  await page.goto('/manager')
  await expect(page).toHaveURL(/\/employee$/)
  await page.getByRole('button', { name: 'Preview my growth summary' }).click()
  await expect(page.locator('.insight-headline')).toContainText('4 check-ins')
})

test('assistant previews, replacing a draft, and editing generated text', async ({ page }) => {
  await login(page, 'priya', 'manager123')
  await selectArjun(page)
  await scoreReview(page)
  await page.getByLabel('Your rough notes').fill('- shipped search filters early\n- helped Kabir debug a deployment')
  await page.getByRole('button', { name: 'Write comment from notes' }).click()
  await expect(page.getByLabel('Comment to Arjun')).toHaveValue(/shipped search filters early/)
  await expect(page.getByText(/No AI service was called/)).toBeVisible()
  await page.getByRole('button', { name: 'Write comment from notes' }).click()
  await expect(page.getByRole('group', { name: 'Replace current comment' })).toBeVisible()
  await page.getByRole('button', { name: 'Keep my comment' }).click()
  await page.getByLabel('Comment to Arjun').fill('Good work on the new search filters; continue pairing with Isha next month.')
  await page.getByRole('button', { name: 'Check before sending' }).click()
  await expect(page.getByText('Preview checks complete')).toBeVisible()
  await expect(page.getByText(/This preview does not evaluate fairness/)).toBeVisible()
})

test('employee isolation and empty history', async ({ page }) => {
  await login(page, 'ananya')
  await expect(page.locator('.entry-card')).toHaveCount(3)
  await expect(page.getByText(/The onboarding research was excellent/)).toBeVisible()
  await expect(page.getByText(/Solid month on the checkout redesign/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await login(page, 'meera')
  await expect(page.getByRole('heading', { name: 'No check-ins yet' })).toBeVisible()
  await expect(page.locator('.entry-card')).toHaveCount(0)
})

test('corrupt browser data shows an actionable error without being overwritten', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cadence.react.reviews.v1', 'invalid-json'))
  await login(page, 'priya', 'manager123')
  await expect(page.getByRole('heading', { name: 'Reviews could not be loaded' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('cadence.react.reviews.v1'))).toBe('invalid-json')
})

test('native page scrolling cancels smooth-scroll momentum instead of bouncing back', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await login(page, 'priya', 'manager123')
  await selectArjun(page)
  await page.mouse.move(1000, 260)
  await page.mouse.wheel(0, 650)
  await page.waitForFunction(() => window.scrollY > 40)

  const positions = await page.evaluate(async () => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    const values = [window.scrollY]
    const started = performance.now()
    await new Promise<void>(resolve => {
      const sample = () => {
        values.push(window.scrollY)
        if (performance.now() - started >= 700) resolve()
        else requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    return values
  })
  expect(Math.max(...positions)).toBeLessThanOrEqual(2)
})

test('scrolling the roster stops page momentum and keeps both scroll areas independent', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await login(page, 'priya', 'manager123')
  await selectArjun(page)
  await page.mouse.move(1000, 260)
  await page.mouse.wheel(0, 650)
  await page.waitForFunction(() => window.scrollY > 40)
  await page.mouse.move(120, 350)
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.wheel(0, 400)
  await page.waitForFunction(() => document.querySelector('.roster-list')!.scrollTop > 0)

  const positions = await page.evaluate(async () => {
    const values: number[] = []
    const started = performance.now()
    await new Promise<void>(resolve => {
      const sample = () => {
        values.push(window.scrollY)
        if (performance.now() - started >= 700) resolve()
        else requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    return values
  })
  // Allow the final frame already queued when the pointer changed scroll areas.
  expect(Math.max(...positions) - Math.min(...positions)).toBeLessThanOrEqual(2)
  expect(Math.max(...positions) - before).toBeLessThan(80)
})

test('layouts fit mobile, tablet and desktop with no horizontal overflow', async ({ page }, testInfo) => {
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Sign in to Employee Feedback Portal' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`login-${width}.png`), fullPage: true, animations: 'disabled' })
    await login(page, 'priya', 'manager123')
    await selectArjun(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`manager-${width}.png`), fullPage: true, animations: 'disabled' })
    await page.getByRole('button', { name: 'Sign out' }).click()
    await login(page, 'arjun')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`employee-${width}.png`), fullPage: true, animations: 'disabled' })
    await page.getByRole('button', { name: 'Sign out' }).click()
  }
})
