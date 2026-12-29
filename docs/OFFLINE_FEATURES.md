# Offline Features Documentation

Quizzy's web build precaches its shell at service-worker install and serves every
route from that cached shell, so after one online visit the app opens, deep-links
and plays its memory and puzzle photo games offline. This document describes the
shipped flow; every claim carries the line that proves it.

## Features Added

### 1. Service Worker

- **File**: `/public/sw.js` is the template. `scripts/buildSw.js` fills in the
  cache version (`CACHE_NAME`, `public/sw.js:5`) and the shell list
  (`PRECACHE_URLS`, `public/sw.js:7`) and writes `dist/sw.js`.
- **Registered from**: an inline script in `app/+html.tsx:3-6`, injected in the
  head at `app/+html.tsx:40-42` only when `NODE_ENV === 'production'`. It calls
  `navigator.serviceWorker.register('/sw.js', { scope: '/' })`.
  `hooks/useServiceWorkerUpdate.ts:61` registers the same worker as a fallback.
- **Install precache** (`public/sw.js:10-18`): opens the cache and runs
  `cache.addAll(PRECACHE_URLS)` (`:15`), then takes control immediately with
  `self.skipWaiting()` (`:16`). The shell is 19 files, about 10.3 MB
  (10,285,311 B at the last build; the S1 baseline measured 10,276,746 B): `/`
  from `index.html`, `manifest.json`, the two favicons, eleven files under
  `icons/`, the hashed entry bundle under `_expo/static/js/web/`, the two head
  fonts (SpaceMono, FontAwesome) and the `stars` splash image.
- **Activate** (`public/sw.js:21-41`): deletes every cache whose name differs
  from `CACHE_NAME` (`:27-35`) and claims open clients (`:38`).
- **Fetch handling** (`public/sw.js:90-191`): same-origin GET only (`:94` for
  the origin check, `:99` for the method), and `/sw.js` is never intercepted
  (`:104`). Three rules, first match wins:
  1. **Navigation**, meaning `request.mode === 'navigate'` or a GET whose
     `accept` header contains `text/html` (`public/sw.js:72-78`): cache-first
     over the candidate list from `navigationCandidates` (`:81-87`: exact
     pathname, then `/`). The first cached candidate is returned
     (`:113-119`). Only when no candidate is cached does it fetch the network and
     cache an OK same-origin response (`:121-131`). If the network also fails it
     returns a bare `503` (`:132-137`).
  2. **Static asset**, meaning the URL path ends in one of the 21 extensions at
     `public/sw.js:44-69` (`.js`, `.css`, `.html`, `.json`, images, fonts,
     audio, video): cache-first (`:143-170`), served immediately when cached
     (`:164-166`) with a background refetch that rewrites the cache when the
     response is 200 (`:150-156`).
  3. **Everything else**: network-first with a cache fallback (`:172-190`).
- Requests to another origin are not intercepted (`public/sw.js:94`), so nothing
  cross-origin is ever cached.
- **Message handler** (`public/sw.js:194-198`): a client message
  `{ type: 'SKIP_WAITING' }` calls `self.skipWaiting()`.

### 2. Offline Detection

- **Hook**: `/hooks/useOfflineDetection.ts`, reads `navigator.onLine` at `:15`,
  subscribes to the `online` and `offline` window events at `:27-28`, and resets
  `wasOffline` through `resetWasOffline` at `:37`.
- **Component**: `/components/OfflineIndicator.tsx`, mounted in
  `RootLayoutNav` at `app/_layout.tsx:125` under `ThemeProvider`, with safe-area
  top padding (`components/OfflineIndicator.tsx:82`) and `zIndex: 9999`
  (`:104`). It is orange (`#b45309`) while offline and green (`#2e7d32`) for
  three seconds after reconnecting (`:84`, timeout at `:44-54`).
- **Translated**: the two strings are `offline_banner_offline` and
  `offline_banner_back_online` at `components/OfflineIndicator.tsx:89-91`, with
  distinct English, German and Finnish values in `components/locales/`.

### 3. Update Prompt

- **Hook**: `/hooks/useServiceWorkerUpdate.ts` watches `updatefound` on the
  registration (`:61-70`). When an installing worker reaches `installed` while a
  controller exists (`:33-43`), it sets `updateReady`.
- **Component**: `/components/UpdateBanner.tsx`, mounted at
  `app/_layout.tsx:126`. It shows the translated
  `offline_update_available` message and Reload button (`:18-25`).
- **Reload flow**: pressing Reload calls `applyUpdate`
  (`hooks/useServiceWorkerUpdate.ts:99-143`), posts `SKIP_WAITING` to the worker
  (`:137`), and reloads once on `controllerchange` (`:112-142`), with a 3-second
  fallback (`:142`).

### 4. Game Photo Warming

- **Module**: `/services/games/assetWarm.ts`. `gamePhotoUrls` (`:55`) resolves
  the 24 memory and puzzle photo handles to URLs; on the web each `require()`
  handle already carries its `uri`, while on native it is a numeric asset id
  (`:24-36`).
- **Warm loop**: `warmGameAssets` (`:89`) is web-only (`:100`), skips the work
  while offline and retries later (`:103`), requires a controlling worker
  (`:109-119`), defers through `requestIdleCallback` with a `setTimeout` fallback
  (`:76-81`), marks the session warmed before fetching (`:123`), and fetches the
  photos one at a time through the worker's cache (`:128-136`), ignoring
  individual failures (`:133-135`, warning at `:137-139`).
- **Trigger**: `app/(tabs)/games/index.tsx:348-351` calls
  `warmGameAssets().catch(() => {})` from `useFocusEffect` on the games hub.
- **Budget**: 24 photos, 6,824,054 B in total (memory 485,263 B, puzzle
  6,338,791 B). They stay out of the install precache because they would add
  two thirds to the first-visit cost for games a visitor may never open.

### 5. Progressive Web App (PWA) Support

- **Manifest**: `public/manifest.json` sets `display: "standalone"`,
  `start_url: "/"`, `scope: "/"`, and the icon set in `public/icons/`. The same
  values are configured under `expo.web` in `app.json`.
- Whether a browser offers an install prompt is the browser's decision.

### 6. Persistent Storage

- Quiz progress, settings, gamification and SRS state live in AsyncStorage:
  progress in `hooks/useGameProgress.ts`, settings in
  `components/Quizprovider.tsx`, SRS in `components/learning/SRSManager.ts`.
- The quiz banks are bundled JSON (`assets/quizzes_en.json`,
  `assets/quizzes_de.json`, `assets/quizzes_fi.json`), so they load offline with
  no cache and no network.
- AsyncStorage is local to the device. There is no sync between devices.

## How It Works

### First Visit (Online)

1. The page loads and the head script in `app/+html.tsx` registers `/sw.js` with
   scope `/`.
2. The install handler opens the `quizzy-<hash>` cache and precaches the 19
   shell URLs (`public/sw.js:10-18`), then calls `skipWaiting()` so the new
   worker takes over without waiting (`:16`).
3. The activate handler deletes any older cache (`:21-41`) and claims the page
   (`:38`).
4. The browser caches the shell: `index.html` under `/`, the hashed entry JS,
   the manifest, the icons, the two head fonts and the splash image. Every later
   navigation resolves its candidate list against this cache.
5. Opening the games hub while online schedules the photo warm: the 24 memory
   and puzzle photos are fetched one at a time while the browser is idle and the
   worker caches them through its static-asset branch
   (`services/games/assetWarm.ts:128-136`, `public/sw.js:143-170`).
6. The quiz banks are bundled, so they need no cache.

### Later Visits While Offline

1. A navigation request is answered from the worker's cache through the
   candidate list (`public/sw.js:81-87`, `:113-119`): the cached `/` shell opens
   the client router for any route.
2. Deep links work with and without a trailing slash, because the exact
   pathname is tried first and `/` is the final fallback (`:81-87`).
3. Static assets come from the cache (`:143-170`).
4. Memory and puzzle photos that were warmed by the hub visit are in the same
   cache and load from it, because they are `.jpg` static assets (`:44-69`).
5. The orange offline banner is shown with the translated
   `offline_banner_offline` string
   (`components/OfflineIndicator.tsx:25-33,89-91`).
6. An uncached request that fails the network resolves to its cached copy if
   one exists, otherwise it fails (`public/sw.js:172-190`).

### Back Online

1. Navigation still serves the cached shell first; a new deployment arrives
   through a new service worker version, not through a navigation refetch.
2. Static assets keep serving the cached copy and refresh it in the background
   (`public/sw.js:147-159`).
3. The offline banner switches to `offline_banner_back_online` for three seconds
   (`components/OfflineIndicator.tsx:34-54`).
4. A newly installed worker while a page is controlled shows the Reload update
   banner (`components/UpdateBanner.tsx:18-25`).

## Testing Offline Functionality

### The Automated Offline Spec

From the repository root, with port 8081 and port 8082 free:

```sh
npx playwright test --config=playwright.offline.config.ts --project=chromium --workers=1
```

`playwright.offline.config.ts` runs only `e2e/offline.spec.ts` (`testMatch`,
`:11`) on port 8082 (`:23`) with one worker (`:20`) and `reuseExistingServer:
false` (`:37`). Its webServer command runs `npm run export:web` and then
`node scripts/serveDist.js 8082` (`:33`), so every run builds the production
export from the current tree before serving `dist/`. The main
`playwright.config.ts` ignores `offline.spec.ts`, because the dev server runs
with `NODE_ENV` development and never registers the worker.

The four tests in `e2e/offline.spec.ts` (`:142-238`) cover:

1. install precaches the shell after one online visit (`:142`);
2. an offline reload opens the app and shows the translated offline banner
   (`:159`);
3. offline deep links open the cached shell with and without a trailing slash
   (`:170`);
4. game photos are available offline after one hub visit (`:185`).

The spec polls cache state with `expect.poll` (no fixed sleep) and waits for a
controlling worker before going offline.

The same command runs as its own `browser-specs` step in
`.github/workflows/checks.yml:75-76`.

### Using Chrome DevTools

1. Run `npm run export:web && node scripts/serveDist.js 8082` and open
   `http://localhost:8082`.
2. Open Chrome DevTools (F12) → "Application" tab → "Service Workers" to confirm
   `/sw.js` is activated and controlling.
3. Go to "Network" and check "Offline".
4. Reload: the shell is served from the precached cache. Open the games hub
   first while online if you want the game photos cached too.

`npm run web` / `npx expo start --web` never precaches: the registration script
in `app/+html.tsx:3-6` is empty outside a production build.

### Using Network Settings

1. Visit the app online once, then open the games hub once.
2. Disconnect from WiFi/Ethernet and reload or deep-link into the app.
3. Navigate through the app, take quizzes and play memory or the picture puzzle.
4. Reconnect: the banner shows `offline_banner_back_online` for three seconds
   (`components/OfflineIndicator.tsx:34-54`).

## Configuration

### Cache Strategy

- **Install precache**: 19 shell URLs, about 10.3 MB, listed in `dist/sw.js` and
  built by `scripts/buildSw.js` (`discoverShell` at `:90`).
- **Navigation**: cache-first over the candidate list (`public/sw.js:81-87`,
  `:113-119`), network fallback for a cache miss, bare `503` when both fail.
- **Static assets**: cache-first with a background stale-while-revalidate fetch
  (`public/sw.js:143-170`).
- **Everything else**: network-first with a cache fallback (`:172-190`).
- **Cache version**: the first 12 hex characters of the sha256 over the sorted
  `url + ' ' + bytes` list of the shell (`scripts/buildSw.js:156-165`), so a
  changed shell changes the cache name and activate deletes the old cache.

### Updating the Service Worker

When you deploy updates:

1. `npm run export:web` (`package.json:10`) runs `expo export -p web` and then
   `node scripts/buildSw.js`. The build hashes the new shell into
   `CACHE_NAME` and writes `dist/sw.js` from the `public/sw.js` template.
2. The install handler precaches the new shell and calls `skipWaiting()`
   (`public/sw.js:10-18`): it does not wait for open tabs to close.
3. The activate handler deletes every cache whose name differs from the new
   `CACHE_NAME` (`public/sw.js:27-35`) and claims open clients (`:38`).
4. `hooks/useServiceWorkerUpdate.ts` watches `updatefound` (`:61-70`); an
   installing worker that reaches `installed` while a page is controlled shows
   the Reload banner (`:33-43`). Pressing Reload posts `SKIP_WAITING`
   (`:137`), handled at `public/sw.js:194-198`, and reloads once on
   `controllerchange` (`hooks/useServiceWorkerUpdate.ts:112-142`).

### Changing What Gets Cached

The shell list is derived, not typed in. Change one of:

- `scripts/buildSw.js`: the fixed files (`:29-34`), the `icons/` directory
  (`:35`), the entry bundle pattern (`:36-38`) and the head font/splash patterns
  (`:46-59`). Discovery throws when a piece is missing or duplicated.
- `SHELL_MAX_BYTES` at `scripts/buildSw.js:24`: the shell size cap is 12 MiB;
  the build fails and prints both byte counts when the shell exceeds it.
- The game-photo warm list in `services/games/assetWarm.ts:55` (currently the
  24 memory and puzzle photos).
- The static-asset extension list at `public/sw.js:44-69` and the navigation
  candidate list at `public/sw.js:81-87`.

Route HTML files exported into `dist/` (for example `dist/games/memory.html`) are
not precached. The cached `/` shell plus the client router answers every route.
`navigationCandidates` tries only the exact request pathname, which covers a
navigation previously cached by the worker under that URL, and then `/`; it
does not rewrite paths to `.html` or `index.html` variants.

## User Experience

### Offline Indicator

`components/OfflineIndicator.tsx` draws a bar pinned to the top of the screen
(`:78-93`) with safe-area padding (`:82`), orange with
`offline_banner_offline` while offline and green with
`offline_banner_back_online` (prefixed with `✓`) for three seconds after
reconnecting (`:84`, `:34-54`, strings at `:89-91`). It is mounted on the web in
`RootLayoutNav` (`app/_layout.tsx:125`).

### Update Banner

`components/UpdateBanner.tsx` shows `offline_update_available` and a Reload
button (`offline_update_reload`) at the top of the screen when a new worker is
waiting (`:18-25`).

### PWA Installation

Users can install the app:

- **Chrome (Desktop)**: Click install icon in address bar
- **Chrome (Mobile)**: "Add to Home Screen" option
- **Safari (iOS)**: Share → "Add to Home Screen"
- **Edge**: Click install icon in address bar

Once installed:

- The app opens in a standalone window, per `display: "standalone"` in
  `public/manifest.json`
- It appears in the app drawer or home screen
- Offline behaviour is the precached shell and warmed game photos described
  above

## Benefits

1. **The app opens offline after one online visit**

   - The 19-file shell is precached at install (`public/sw.js:10-18`)
   - Every route deep link resolves to the cached shell (`public/sw.js:113-119`)

2. **The games work offline once the hub was opened online**

   - The 24 memory and puzzle photos warm into the same cache
     (`services/games/assetWarm.ts:128-136`)

3. **The quiz banks need no network at all**

   - `assets/quizzes_en.json`, `assets/quizzes_de.json` and
     `assets/quizzes_fi.json` ship in the bundle

4. **Installable standalone window**
   - `display: "standalone"` in `public/manifest.json`

## Technical Details

### Limitations

- **A first visit must be online.** The install precache (`public/sw.js:10-18`)
  is what makes offline work; with an empty cache and no network the first
  navigation cannot load the shell.
- **Native is outside this scope.** The changes are web-only; native bundles its
  assets and keeps its existing `expo-updates` behaviour.
- **Word photos and word sounds are on demand.** Only the 24 memory and puzzle
  photos (6,824,054 B) are warmed. The 35 word photos (1,194,787 B) and the game
  sounds are fetched when a game uses them; they enter the worker cache only if
  that game was played online once.
- **Cross-origin requests are not intercepted** (`public/sw.js:94`), so CDN or
  third-party responses are never cached.
- **No remote content updates.** The quiz banks are bundled, not fetched, so a
  new bank arrives with a new bundle, not through the cache.
- **Multiplayer is not queued offline.** Offline multiplayer actions are not
  cached and replayed.

## Maintenance

### Monitoring Service Worker

Check the browser console for service worker logs: install starts at
`public/sw.js:11`, activate logs and cache deletion at `:22-35`, and
registration errors are swallowed at `app/+html.tsx:5`.

### Clearing Cache

Users can clear cache via:

- Browser settings
- DevTools → Application → Clear Storage

Clearing storage removes the caches and the worker registration. The next online
visit re-registers `/sw.js`, reinstalls the precache and re-warms the game photos
when the hub is opened again.
