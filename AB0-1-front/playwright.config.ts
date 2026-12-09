import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI shares one Rails/Redis stack and authenticated fixtures (including logout_all
  // JWT revocation). Keep CI serialized by default to prevent cross-worker races.
  workers: process.env.CI ? Math.max(1, Number(process.env.PLAYWRIGHT_WORKERS || 1)) : undefined,
  reporter: 'html',
  use: {
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'dashboard-mobile',
      testMatch: /.*(?:dashboard|sales-crm|enterprise-ultra-pro-glass).*\.spec\.ts/,
      use: {
        ...devices['Pixel 5'],
      },
    },
    {
      name: 'dashboard-tablet',
      testMatch: /.*(?:dashboard|sales-crm|enterprise-ultra-pro-glass).*\.spec\.ts/,
      use: {
        ...devices['iPad Mini'],
        defaultBrowserType: 'chromium',
      },
    },
    {
      name: 'dashboard-desktop',
      testMatch: /.*(?:dashboard|sales-crm|enterprise-ultra-pro-glass).*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
      },
    },
  ],
});
