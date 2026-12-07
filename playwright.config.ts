import { defineConfig, devices } from '@playwright/test';

// The specs patch `Math.random` in the page (`e2e/games.spec.ts`,
// `e2e/games-a11y.spec.ts`) because the games screens pass no seed to their
// shufflers, so the page's `Math.random` is the only lever a spec has over the
// deal. Seeding needs an app-side random source, which is a behaviour change
// deferred to the session refactor; until that exists the patches stay.

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // A retried flake is a hidden failure: fail the run rather than report green.
  failOnFlakyTests: !!process.env.CI,
  // Bounded on purpose: an unbounded browser job once broke on a runner image change with no commit
  // involved, and a job that can hang is a job nobody trusts.
  globalTimeout: 20 * 60 * 1000,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:8081',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npx expo start --web',
    url: 'http://localhost:8081',
    // Never reuse a server. A developer's own `expo start` may be serving
    // another checkout, and a spec that passes against it says nothing about
    // this tree. Stop your own server first; `ss -ltnp | grep 8081` names it.
    reuseExistingServer: false,
    timeout: 120 * 1000,
  },
});
