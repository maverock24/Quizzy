import { defineConfig, devices } from '@playwright/test';

// The offline spec runs against the exported production build served from
// `dist/` on its own port. It cannot share the dev-server config: `expo start
// --web` runs with NODE_ENV development, so the head script never registers the
// worker and `dist/` does not exist. `playwright.config.ts` ignores this spec so
// the other specs keep running against the dev server with no `dist/` present.

export default defineConfig({
  testDir: './e2e',
  testMatch: 'offline.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // A retried flake is a hidden failure: fail the run rather than report green.
  failOnFlakyTests: !!process.env.CI,
  // Bounded on purpose, matching the main config: a job that can hang is a job
  // nobody trusts.
  globalTimeout: 20 * 60 * 1000,
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:8082',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run export:web && node scripts/serveDist.js 8082',
    url: 'http://localhost:8082',
    // Never reuse a server: the export must be built fresh for this run, and a
    // leftover server on 8082 may be serving another tree.
    reuseExistingServer: false,
    timeout: 600 * 1000,
  },
});
