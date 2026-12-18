import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: 'cadence.spec.ts',
  outputDir: 'test-results/frontend',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
  webServer: {
    command: 'npm.cmd run dev -- --host 127.0.0.1 --port 5175 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: false,
    env: { VITE_DATA_MODE: 'demo' },
  },
})
