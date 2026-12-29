# Review: offline-first

Diff base: `d1108b7`. Head: `5066fbf` (6 slices plus one lint fix). Spec: `tree.md` D1 to D9 and `plan.md`.

## Gate

- `timeout 420 npm run check` -> exit 0. Typecheck 0 errors, lint 0 errors, jest 63 suites and 1069 tests passed (6.978 s).
- `timeout 300 npm run export:web` -> exit 0. `[buildSw] precache 19 files, 10285311 bytes, version 13001c1e5cb7`.
- `node --check dist/sw.js` -> exit 0.
- `grep -c 'serviceWorker.register' dist/index.html` -> 1.
- `timeout 800 npx playwright test --config playwright.offline.config.ts --workers=1` -> 4 passed (24.9 s). Ports 8081 and 8082 were free before the run.
- `npx playwright test --list` for the main config lists 0 `offline.spec.ts` tests; the offline config lists exactly the 4. `testMatch` and `testIgnore` work as intended.

Precache list inspected in `dist/sw.js`: `/`, one `entry-*.js`, SpaceMono, FontAwesome, `stars.jpeg`, `favicon.ico`, `favicon.png`, `manifest.json` and 11 icon files (19 total). No `FontAwesome5_*` file is included.

## Findings

### MAJOR: the update prompt can miss the update that the head script started
- Axis: Spec (D2, D6) / Standards
- File: `hooks/useServiceWorkerUpdate.ts:61-70`
- What is wrong: `app/+html.tsx` registers `/sw.js` in the head, before the bundle loads. The browser can fetch the new worker and fire `updatefound` while the new worker is still installing, before `useServiceWorkerUpdate` mounts (the root layout returns `null` until `useFonts` resolves). On mount the hook calls `register()` and only attaches its `updatefound` listener after that resolves. It checks `reg.waiting` at `:66` but never inspects `reg.installing`. If the installing worker is still in progress at that moment, no new `updatefound` fires for it. When it reaches `installed`, nothing sets `updateReady`, so the Reload banner never appears for that deployment until a later visit.
- Fix: after `register()` resolves, track `reg.installing` with the same `statechange` listener used by `handleUpdateFound`, and call the handler once immediately so a worker already in `installed` state is seen. A small `trackWorker(worker)` helper used by both paths covers it.

### MINOR: static-asset cache write is not held open by the fetch event
- Axis: Spec (D5, D8)
- File: `public/sw.js:161-162`, `public/sw.js:185-186`
- What is wrong: `caches.open(CACHE_NAME).then((cache) => cache.put(...))` is started but not awaited and not passed to `event.waitUntil`. The photo warm in `services/games/assetWarm.ts` depends on this branch to persist the 24 photos for offline use (docs `OFFLINE_FEATURES.md:128-136`). The worker can be terminated once the response promise settles, before the cache write completes. The navigation branch already awaits `cache.put` (`:137`), so the two differ.
- Fix: capture the put promise and pass it to `event.waitUntil(...)` (with a `.catch`), or await the put before returning the response where that does not delay a cached response.

### MINOR: offline hook reset has no automated guard
- Axis: Standards
- File: `hooks/useOfflineDetection.ts:37`
- What is wrong: plan S3 said no new jest file, and the full jest suite stays green when `resetWasOffline` is replaced with a no-op (mutation check 5 below, exit 1). The single-subscription rewrite and the never-reset fix in D7 are proven only by reading.
- Fix: add a small hook test that fires `online` then `offline` events and checks one subscription plus the reset, or extend the offline e2e spec with a back-online cycle.

### MINOR: the navigation candidate guard cannot be observed by the spec
- Axis: Spec (S6 test 3, plan mutation table row 7)
- File: `public/sw.js:81-95`, `e2e/offline.spec.ts:170-182`
- What is wrong: `/` is precached and is the last candidate, so every navigation returns the cached shell before any candidate beyond exact `pathname` matters. Removing the trailing-slash trim (`const trimmed = pathname;`) leaves the deep-link test green (mutation check 3 below, exit 1). The `.html`, `/index.html` and trimmed candidates, and the network branch that caches route HTML, are unreachable while `/` stays cached.
- Fix: either drop the dead candidates and the plan claim that they are load-bearing, or change the spec to prove the candidate list (for example, clear `/` from the cache while keeping a route entry and assert the route opens offline).

### MINOR: docs miscount the icon files in the shell
- Axis: Spec (D9 docs accuracy)
- File: `docs/OFFLINE_FEATURES.md:23-24`
- What is wrong: it says "ten files under `icons/`", but the exported shell and the test fixture hold 11 icon files (19 total = 8 fixed/entry/font/splash plus 11 icons). The same file names 19 files total, so the breakdown contradicts itself.
- Fix: change "ten" to "eleven".

## Mutation checks

Each command was `node ~/github/pi-qrspi/scripts/mutation-check.mjs --file <file> --find <text> --replace <text> --check '<command>'`. Exit 0 = caught, 1 = escaped, 2 = setup error.

| # | Family | File and mutation | Check | Exit | Verdict line |
| --- | --- | --- | --- | --- | --- |
| 1 | Builder size cap | `scripts/buildSw.js`: `if (bytes > maxBytes) {` -> `if (false && bytes > maxBytes) {` | `timeout 300 npx jest scripts/__tests__/buildSw.test.js --ci` | 0 | `mutation-check: caught scripts/buildSw.js (check exit 1)` |
| 2 | Worker precache list | `public/sw.js`: `.then((cache) => cache.addAll(PRECACHE_URLS))` -> `.then(() => Promise.resolve())` | `timeout 300 npx playwright test --config=playwright.offline.config.ts --project=chromium --workers=1 -g "install precaches"` | 0 | `mutation-check: caught public/sw.js (check exit 1)` |
| 3 | Worker navigation candidate | `public/sw.js`: `const trimmed = pathname.replace(/\/+$/, '');` -> `const trimmed = pathname;` | `timeout 300 npx playwright test --config=playwright.offline.config.ts --project=chromium --workers=1 -g "offline deep links"` | 1 | `mutation-check: ESCAPED public/sw.js (check exit 0)` |
| 4 | Update-banner guard | `services/swUpdate.ts`: `return workerState === 'installed' && hasController;` -> `return workerState === 'installed';` | `timeout 300 npx jest services/__tests__/swUpdate.test.js --ci` | 0 | `mutation-check: caught services/swUpdate.ts (check exit 1)` |
| 5 | Offline hook reset | `hooks/useOfflineDetection.ts`: `const resetWasOffline = useCallback(() => setWasOffline(false), []);` -> `const resetWasOffline = useCallback(() => {}, []);` | `timeout 300 npx jest --ci` | 1 | `mutation-check: ESCAPED hooks/useOfflineDetection.ts (check exit 0)` |
| 6 | Warm dedupe | `services/games/assetWarm.ts`: `if (platform !== 'web' \|\| warmed) {` -> `if (platform !== 'web') {` | `timeout 300 npx jest services/__tests__/assetWarm.test.js --ci` | 0 | `mutation-check: caught services/games/assetWarm.ts (check exit 1)` |
| 7 | Offline banner locale key | `components/locales/de.json`: `Offline – verwende zwischengespeicherte Daten` -> `Offline – using cached data` | `timeout 300 npx jest components/locales/__tests__/localeParity.test.js --ci` | 0 | `mutation-check: caught components/locales/de.json (check exit 1)` |

Escapes map to findings 4 (row 3) and 3 (row 5) above. All changed files were restored; no `.mutation-check.bak` file remains.

## What the review could not prove

- The second-deployment update banner in a browser: no spec triggers a second deployment. Finding 1 comes from reading the hook and the head registration; the install and reload path after a press is untested beyond the two pure guards.
- The visible placement and safe area of both banners on a notched device, and rendered-pixel contrast for them. The hex pairs were computed by hand; no a11y sweep runs while these banners are shown.
- The worker-termination race in finding 2 was not reproduced; Chromium in the e2e run wrote the warming photo.
- The dev server never registers the worker (gated on `NODE_ENV`); the dev flow was not started. The production export was checked (`grep -c` = 1).
- The Netlify deploy, the Android workflow deploy, and whether the CDN honours the `/sw.js` `no-cache` header for a CLI deploy.
- Safari and iOS service-worker behaviour, including `requestIdleCallback` fallback timing there.

## Verdict

Changes requested. The gate and the 4-test offline spec pass, the builder and precache list are correct against the real export, and five of seven mutations are caught. One MAJOR defect (the update prompt can miss an update already installing when the hook mounts) and four MINOR items (unawaited photo cache write, unguarded hook reset, unobservable navigation candidates, icon count in docs) remain.

## Fixes landed

| Commit | Finding | Check |
| --- | --- | --- |
| `fed8540` | MAJOR (update banner now tracks `reg.installing` after register resolves), MINOR (static-asset cache put held by `event.waitUntil`) | gate + offline spec 4 passed |
| `451edfe` | MINOR (jest test for `useOfflineDetection` reset guard; escaped mutation now caught), MINOR (service-worker navigation candidates reduced to exact pathname then `/`, dead candidates dropped), MINOR (docs icon count 11) | gate 63 suites / 1070 tests, offline spec 4 passed |

Final gate: 63 suites, 1070 tests, offline spec 4 passed. Both escaped mutations
(navigation candidate, hook reset) now caught.

## Cost

Stage labels are a `heuristic` (from harness-cost.mjs, offline-first children only).

| Stage | children | turns | total tokens | cacheRead share | cost |
| --- | --- | --- | --- | --- | --- |
| research | 1 | 44 | 2763287 | 96.9% | $0.070 |
| plan | 1 | 24 | 1200015 | 95.4% | $0.051 |
| implement | 6 | 181 | 9883303 | 96.7% | $0.256 |
| fix | 2 | 44 | 1412767 | 94.9% | $0.054 |
| review | 1 | 35 | 2749610 | 96.7% | $0.073 |
| other | 0 | 0 | 0 | 0.0% | $0.000 |
