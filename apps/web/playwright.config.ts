import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // More at once only queue for the one shader compiler macOS has.
  workers: 2,
  timeout: process.env.CI ? 90_000 : 30_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  // Nothing listens here: e2e/table.ts answers every request from dist/.
  use: { baseURL: 'http://localhost', screenshot: 'only-on-failure', actionTimeout: 10_000 },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // The full browser can use the graphics chip; the default headless build cannot.
        channel: 'chromium',
        // CI has no graphics chip. This lets the shader be built there in software.
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
      },
    },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
})
