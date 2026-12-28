import { defineConfig, devices } from '@playwright/test';

// A spec pins the deal with a seed in web storage (`quizzy_random_seed`), which
// `services/random.ts` reads on the first draw, so `e2e/games.spec.ts` no longer
// patches `Math.random`. The accessibility sweep still patches it: that sweep
// measures layout across screens the seeded services do not drive, and it needs
// a fixed frame rather than one particular word.

export default defineConfig({
  testDir: './e2e',
  // The offline spec needs the exported build served from `dist/`; it has its
  // own config (`playwright.offline.config.ts`) and must never run here against
  // the dev server, where the worker never registers.
  testIgnore: 'offline.spec.ts',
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
