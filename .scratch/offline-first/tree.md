# Design tree: offline-first

## End state

After ONE online visit the web app opens offline: the shell (index HTML, the
hashed JS bundle, manifest, icons, the head fonts, the splash image) is
precached at service-worker install, every route deep link works offline from
the cached shell, the user sees a translated offline banner and a "back online"
note, game assets warm in the background once the hub is opened online, and a
new deployment shows a "new version, reload" banner. An offline Playwright spec
proves it and runs in CI.

## Out of scope

- Native offline work (native bundles assets; expo-updates stays as is).
- Multiplayer offline queueing.
- Changing quiz/game content.
- Download-management UI for a user-chosen offline pack (unless D1 picks it).

## Decisions

### D1. What gets precached at install

- **Status**: settled
- **Blocked by**: none
- **Decision**: shell only at install (19 files, about 10.3 MB: `/`,
  manifest, favicon, icons, the hashed JS bundle, the two head fonts, splash
  image). Game photos (24 photos, about 6.8 MB) warm when the games hub is
  opened online.

### D2. Update prompt

- **Status**: settled
- **Blocked by**: none
- **Decision**: when a new worker is installed while a page is controlled, show
  a translated banner with a Reload button; pressing it posts SKIP_WAITING and
  reloads once on `controllerchange`.

### D3. Offline spec in CI

- **Status**: settled
- **Blocked by**: none
- **Decision**: export the web build, serve `dist/` on a second Playwright
  webserver, add `e2e/offline.spec.ts` as its own CI step.

### D4. Build step for the precache list

- **Status**: settled
- **Blocked by**: none
- **Decision**: new npm script `export:web` = `expo export -p web && node
  scripts/buildSw.js`. The script reads `dist/`, discovers hashed file names,
  writes the precache list and a content-hash cache version into `dist/sw.js`
  (from a template in `public/sw.js`), and fails if the shell exceeds a size
  cap. `netlify.toml` build command and
  `.github/workflows/android-build.yml` switch to `npm run export:web`.

### D5. Service worker behaviour

- **Status**: settled
- **Blocked by**: D1
- **Decision**: install precaches the list and calls `skipWaiting`; activate
  deletes old caches and claims clients; navigation serves the cached shell
  (`/` or a cached route HTML, trailing slash normalised) before the network
  fallback; static assets stay cache-first; a `SKIP_WAITING` message is handled
  as today; the offline fallback page becomes translated or removed because the
  shell is always cached (the shell always opens the client router).

### D6. Registration timing

- **Status**: settled
- **Blocked by**: none
- **Decision**: register `/sw.js` from an inline script in `app/+html.tsx`
  head as early as possible (keep the `app/_layout.tsx` registration as a
  fallback, guarded so the second call is harmless). No CSP exists.

### D7. Offline banner and hook

- **Status**: settled
- **Blocked by**: none
- **Decision**: mount `OfflineIndicator` in `RootLayoutNav` under
  `ThemeProvider` (zIndex 9999, safe-area top from `useSafeAreaInsets`), move
  its two strings to locale keys `offline_banner_offline` and
  `offline_banner_back_online` in en/de/fi with parity, and clean the
  resubscribe/never-reset `wasOffline` in `hooks/useOfflineDetection.ts`.

### D8. Game-asset warming

- **Status**: settled
- **Blocked by**: D1
- **Decision**: a small client warm module prefetches the memory and puzzle
  photos (and word audio if cheap) by URL when the games hub gains focus while
  online and the SW is ready, deferred with `requestIdleCallback` (fallback
  `setTimeout`), web only, one photo at a time with failures ignored, deduped
  per session.

### D9. Tests and docs

- **Status**: settled
- **Blocked by**: D3
- **Decision**: `scripts/buildSw.js` gets a jest-checkable pure builder (list,
  hash, cap) and tests; the offline Playwright spec warms the context online,
  waits for the cache entry of the entry JS, sets offline, reloads `/`, opens a
  deep link offline, asserts translated offline banner text, and asserts the
  game photos are available offline after a hub visit; docs/OFFLINE_FEATURES.md
  updated with the new flow and the size budget.
