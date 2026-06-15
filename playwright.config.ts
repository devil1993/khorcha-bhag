import { defineConfig, devices } from '@playwright/test';

/**
 * Integration / end-to-end tests run against a production preview build so they
 * exercise the same bundle (and service worker) that ships to users.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['html'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm build && pnpm preview --port 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    // Generous: a cold production build + preview can be slow on some
    // filesystems (e.g. WSL on /mnt/c). CI on native Linux is well under this.
    timeout: 300_000,
  },
});
