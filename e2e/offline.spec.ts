import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';

/**
 * The offline flow against the exported web build, served from `dist/` by
 * `scripts/serveDist.js` on port 8082 (`playwright.offline.config.ts`).
 *
 * Each test starts as an onboarded English child with an empty cache. The
 * worker installed from the head script precaches the shell; once the cache
 * holds the entry bundle and the page is controlled, the context goes offline
 * and the same browser must still open the app, its deep links and the game
 * photos warmed by a hub visit.
 */
const CACHE_PREFIX = 'quizzy-';
const ENTRY_JS_PREFIX = '/_expo/static/js/web/entry-';
const MEMORY_PHOTO_DIR = '/assets/assets/games/memory/';
const OFFLINE_BANNER = 'Offline – using cached data';
const HOME_TEXT = 'Glossary';

/**
 * An onboarded English child, copied from `seedContext` in
 * `e2e/games.spec.ts`: localStorage is cleared on every load and the seven
 * no-op `speechSynthesis` methods stop the voice loader's once-a-second
 * re-render in headless Chromium. No play counter is needed here.
 */
async function seedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'OfflineUser');
    window.localStorage.setItem('language', 'en');
    window.speechSynthesis = {
      cancel() {},
      speak() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
      getVoices: () => [],
    } as unknown as SpeechSynthesis;
  });
  return context;
}

/** Pathnames of every entry cached by the worker's `quizzy-*` cache. */
async function cachedPaths(page: Page): Promise<string[]> {
  return page.evaluate(async (prefix) => {
    const names = await caches.keys();
    const name = names.find((candidate) => candidate.startsWith(prefix));
    if (!name) return [];
    const cache = await caches.open(name);
    const keys = await cache.keys();
    return keys.map((request) => {
      try {
        return new URL(request.url).pathname;
      } catch {
        return request.url;
      }
    });
  }, CACHE_PREFIX);
}

/**
 * Polls the cache state, never sleeps: waits for a `quizzy-*` cache holding a
 * `.js` entry (the atomic `addAll` has finished) and for the worker to be
 * controlling the page, so an offline reload reaches the worker at all.
 *
 * `expect.poll` rather than `page.waitForFunction`: Playwright's
 * `waitForFunction` treats a returned Promise object as truthy instead of
 * awaiting it, so an async predicate resolved on the first poll.
 */
async function waitForPrecache(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(async (prefix) => {
          if (!('serviceWorker' in navigator)) return false;
          const names = await caches.keys();
          const name = names.find((candidate) => candidate.startsWith(prefix));
          if (!name) return false;
          const cache = await caches.open(name);
          const keys = await cache.keys();
          const hasEntry = keys.some((request) => {
            try {
              return new URL(request.url).pathname.endsWith('.js');
            } catch {
              return false;
            }
          });
          return hasEntry && Boolean(navigator.serviceWorker.controller);
        }, CACHE_PREFIX),
      { timeout: 120_000 },
    )
    .toBe(true);
}

/** Waits for the hub's photo warm to finish at least one memory photo. */
async function waitForMemoryPhoto(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          async ({ prefix, photoDir }) => {
            const names = await caches.keys();
            const name = names.find((candidate) =>
              candidate.startsWith(prefix),
            );
            if (!name) return false;
            const cache = await caches.open(name);
            const keys = await cache.keys();
            return keys.some((request) => {
              try {
                return new URL(request.url).pathname.includes(photoDir);
              } catch {
                return false;
              }
            });
          },
          { prefix: CACHE_PREFIX, photoDir: MEMORY_PHOTO_DIR },
        ),
      { timeout: 180_000 },
    )
    .toBe(true);
}

test.describe('usable offline after one online visit', () => {
  test.setTimeout(240_000);

  let context: BrowserContext;
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    context = await seedContext(browser);
    page = await context.newPage();
    page.setDefaultTimeout(60_000);
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('install precaches the shell after one online visit', async () => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await waitForPrecache(page);

    const paths = await cachedPaths(page);
    expect(paths).toContain('/');
    expect(paths).toContain('/manifest.json');
    expect(
      paths.some(
        (pathname) =>
          pathname.startsWith(ENTRY_JS_PREFIX) && pathname.endsWith('.js'),
      ),
    ).toBe(true);
    expect(paths).toContain('/icons/icon-192x192.png');
  });

  test('offline reload opens the app and shows the translated offline banner', async () => {
    await page.goto('/');
    await waitForPrecache(page);

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByText(OFFLINE_BANNER)).toBeVisible();
    await expect(page.getByText(HOME_TEXT, { exact: true })).toBeVisible();
  });

  test('offline deep links open the cached shell with and without a trailing slash', async () => {
    await page.goto('/');
    await waitForPrecache(page);

    await context.setOffline(true);
    await page.goto('http://localhost:8082/games/memory');
    await expect(page.getByTestId('memory-board')).toBeVisible({
      timeout: 30_000,
    });
    await page.goto('http://localhost:8082/games/memory/');
    await expect(page.getByTestId('memory-board')).toBeVisible({
      timeout: 30_000,
    });
  });

  test('game photos are available offline after one hub visit', async () => {
    await page.goto('/');
    await waitForPrecache(page);
    await page.goto('/games');
    await waitForMemoryPhoto(page);

    await context.setOffline(true);
    const photoUrl = await page.evaluate(
      async ({ prefix, photoDir }) => {
        const names = await caches.keys();
        const name = names.find((candidate) => candidate.startsWith(prefix));
        if (!name) return null;
        const cache = await caches.open(name);
        const keys = await cache.keys();
        const match = keys.find((request) => {
          try {
            return new URL(request.url).pathname.includes(photoDir);
          } catch {
            return false;
          }
        });
        return match ? match.url : null;
      },
      { prefix: CACHE_PREFIX, photoDir: MEMORY_PHOTO_DIR },
    );
    if (!photoUrl) {
      throw new Error('no memory photo was warmed into the cache');
    }
    const fetched = await page.evaluate(async (url) => {
      const response = await fetch(url, { credentials: 'same-origin' });
      return response.ok;
    }, photoUrl);
    expect(fetched).toBe(true);

    await page.goto('/games/memory');
    await expect(page.getByTestId('memory-board')).toBeVisible({
      timeout: 30_000,
    });
    await expect
      .poll(
        () =>
          page.evaluate((photoDir) => {
            return Array.from(document.querySelectorAll('img')).filter(
              (img) =>
                (img.getAttribute('src') ?? '').includes(photoDir) &&
                img.complete &&
                img.naturalWidth > 0,
            ).length;
          }, MEMORY_PHOTO_DIR),
        { timeout: 30_000 },
      )
      .toBeGreaterThan(0);
  });
});
