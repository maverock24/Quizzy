# Offline Features Documentation

Quizzy's web build registers a service worker at `/public/sw.js` (170 lines). The worker has no precache
list: it caches responses as requests pass through its fetch handler. Every claim below carries the line
that proves it, so a reader can check it in one read of the file.

## Features Added

### 1. Service Worker

- **File**: `/public/sw.js`
- **Registered from**: `app/_layout.tsx:53` (web only, guarded by `'serviceWorker' in navigator`), calling
  `navigator.serviceWorker.register('/sw.js', { scope: '/' })` at `app/_layout.tsx:57-62`.
- **Precaching**: none. The install handler at `public/sw.js:5-8` logs a line and calls `self.skipWaiting()`
  at `public/sw.js:7`. It opens no cache and fetches no URL.
- **Fetch handling** (`public/sw.js:71-163`): same-origin GET only (`public/sw.js:75-77` for the origin
  check, `public/sw.js:80-82` for the method). Three rules, first match wins:
  1. **Navigation**, meaning `request.mode === 'navigate'` or a GET whose `accept` header contains
     `text/html` (`public/sw.js:62-68`): network first (`:87`), the response is copied into the cache
     (`:90-93`), and when the network fails the cache is tried (`:98`), then `/` (`:103`), then an inline
     offline page (`:109`).
  2. **Static asset**, meaning the URL path ends in one of 21 extensions listed at `public/sw.js:35-57`
     (`.js`, `.css`, `.html`, `.json`, images, fonts, audio, video), tested by `isStaticAsset` at `:58`:
     cache first, served at `:141` as `cachedResponse || fetchPromise`, with a background refetch that
     rewrites the cache (`:124-134`).
  3. **Everything else**: network first, cache fallback (`public/sw.js:148-162`).
- Requests to another origin are not intercepted (`public/sw.js:75-77`), so nothing cross-origin is ever
  cached.

### 2. Offline Detection

- **Hook**: `/hooks/useOfflineDetection.ts`, reads `navigator.onLine` at `:15` and subscribes to the
  `online` and `offline` window events at `:27-28`.
- **Component**: `/components/OfflineIndicator.tsx`, an absolute-positioned bar that is orange while
  offline and green for three seconds after reconnecting (`:64` for the colours, `:34-40` for the timeout).
- **It is imported nowhere, so no banner mounts today.**
  `grep -rn "OfflineIndicator" --include=*.ts --include=*.tsx --include=*.js . --exclude-dir=node_modules`
  returns one hit, `components/OfflineIndicator.tsx:5`, which is the definition itself. `app/_layout.tsx`,
  the root layout that registers the worker, does not render it.
- Its two strings are hardcoded English at `components/OfflineIndicator.tsx:69`, not `t()` keys, so mounting
  it needs translations before it ships to a non-English user.

### 3. Progressive Web App (PWA) Support

- **Manifest**: `public/manifest.json` sets `display: "standalone"`, `start_url: "/"`, `scope: "/"`, the
  theme and background colours, and the icon set in `public/icons/`. The same values are configured for the
  Expo web build under `expo.web` in `app.json` (`display`, `themeColor`, `backgroundColor`, `startUrl`,
  `orientation`).
- Whether a browser offers an install prompt is the browser's decision, not something this repo controls.

### 4. Persistent Storage

- Quiz progress, settings, gamification and SRS state live in AsyncStorage: progress in
  `hooks/useGameProgress.ts`, settings in `components/Quizprovider.tsx:170-266`, SRS in
  `components/learning/SRSManager.ts`.
- The quiz banks are bundled JSON (`assets/quizzes_en.json`, `assets/quizzes_de.json`,
  `assets/quizzes_fi.json`), so they load offline with no cache and no network.
- AsyncStorage is local to the device. There is no sync between devices.

## How It Works

### First Visit (Online)

1. The page loads and `app/_layout.tsx:57` registers `/sw.js` with scope `/`.
2. The install handler takes control immediately with `skipWaiting()` at `public/sw.js:7`.
3. Nothing is cached yet. The cache fills as requests complete: the first navigation response at
   `public/sw.js:90-93`, each static asset on its first fetch at `:129-131`.
4. The quiz banks are bundled, so they need no cache.

### Later Visits While Offline

1. A navigation request goes to the network first (`:87`) and fails. The worker tries the exact URL in the
   cache (`:98`), then `/` (`:103`), then returns the inline offline page at `:109`.
2. Static assets come from the cache (`:122`, served at `:141`).
3. No indicator appears, because no screen renders `components/OfflineIndicator.tsx`.
4. Any other request resolves to its cached copy if the cache holds one (`:160`); if it does not, the
   request fails.

### Back Online

1. Navigation goes to the network again and refreshes the cached page (`:87-93`).
2. Static assets keep serving the cached copy and refetch in the background (`:124-134`), so a changed
   bundle is picked up on the visit after the one that refetched it.
3. A newly deployed worker version deletes every other cache on activate (`:11-31`).

## Testing Offline Functionality

### Using Chrome DevTools

1. Run `npm run web`
2. Open Chrome DevTools (F12)
3. Go to "Application" tab
4. Check "Service Workers" section to verify registration
5. Go to "Network" tab
6. Check "Offline" checkbox
7. Reload the page: the navigation is served from the cache via `public/sw.js:98`, so an earlier visit in
   the same browser is what makes this work

### Using Network Settings

1. Run the web app
2. Disconnect from WiFi/Ethernet
3. Navigate through the app
4. Take quizzes and verify functionality
5. Reconnect and reload: navigation returns to the network (`public/sw.js:87`). No banner appears, because
   `components/OfflineIndicator.tsx` is imported nowhere

## Configuration

### Cache Strategy

Navigation is network-first, static assets are cache-first, and everything else is network-first. The three
branches and their anchors are listed under "Features Added" above: `public/sw.js:85-117`, `:120-145`,
`:148-162`. Consequences worth knowing:

- A reload while online always serves the deployed HTML, because navigation never prefers the cache
  (`public/sw.js:87`).
- A changed JS or CSS bundle is served from cache once more after it changes, because the cached copy wins
  at `:141` and the refresh happens in the background at `:124-134`.

### Updating the Service Worker

When you deploy updates:

1. Increment the version: change `CACHE_NAME` at `public/sw.js:2` (currently `quizzy-v4`).
2. The install handler calls `skipWaiting()` at `public/sw.js:7`, so the new version activates without
   waiting for open tabs to close.
3. The activate handler deletes every cache whose name differs from `CACHE_NAME` (`public/sw.js:11-31`) and
   claims open clients at `:28`.
4. `public/sw.js:166-170` handles a `SKIP_WAITING` message, but nothing sends it:
   `grep -rn "SKIP_WAITING" --include=*.ts --include=*.tsx --include=*.js . --exclude-dir=node_modules`
   returns only that file. `app/_layout.tsx:69-81` watches `updatefound` and logs
   `New content available, please refresh.` instead of prompting the user.

### Changing What Gets Cached

There is no install-time URL list in the worker: `public/sw.js:5-8` is the entire install handler, and it
fetches nothing. Change one of three places instead:

- the extension list at `public/sw.js:35-57` decides what counts as a static asset;
- the navigation test at `public/sw.js:62-68` decides what counts as a page;
- the final network-first branch at `public/sw.js:148-162` covers every other same-origin GET.

To precache, you would add a `caches.open(CACHE_NAME).then(cache => cache.addAll([...]))` inside the install
handler at `public/sw.js:5-8`. Nothing does that today, so a first visit while offline gets the inline page
at `:109` and nothing else.

## User Experience

### Offline Indicator

What `components/OfflineIndicator.tsx` draws: a bar pinned to the top of the screen (`:76-84`), orange with
`Offline - Using cached data` while offline, green with `✓ Back online` for three seconds after reconnecting
(`:34-40`, `:64`), sliding in from above (`:18-23`). The strings are at `:69`.

None of this is visible in the app today, because nothing imports the component (see "Offline Detection").
It is the design of a banner that does not mount. Making it live means importing it in the app shell and
replacing the two literals at `:69` with `t()` keys.

### PWA Installation

Users can install the app:

- **Chrome (Desktop)**: Click install icon in address bar
- **Chrome (Mobile)**: "Add to Home Screen" option
- **Safari (iOS)**: Share → "Add to Home Screen"
- **Edge**: Click install icon in address bar

Once installed:

- The app opens in a standalone window, per `display: "standalone"` in `public/manifest.json`
- It appears in the app drawer or home screen
- Offline behaviour is what the worker does above: cached pages and assets load, an uncached navigation gets
  the inline offline page at `public/sw.js:109`

## Benefits

1. **Cached content opens without a network**

   - A page visited once is served from the cache when the network fails (`public/sw.js:90-93`, `:98`)
   - Static assets are served from the cache on every repeat visit (`:122`, `:141`)

2. **The quiz banks need no network at all**

   - `assets/quizzes_en.json`, `assets/quizzes_de.json` and `assets/quizzes_fi.json` ship in the bundle

3. **Installable standalone window**
   - `display: "standalone"` in `public/manifest.json`

## Technical Details

### Limitations

- **A first visit must be online.** Nothing is precached (`public/sw.js:5-8`), so with an empty cache and no
  network the user gets the inline offline page at `:109` and nothing else.
- **Cross-origin requests are not intercepted** (`public/sw.js:75-77`), so CDN or third-party responses are
  never cached.
- **No remote content updates.** The quiz banks are bundled, not fetched, so a new bank arrives with a new
  bundle, not through the cache.
- **No on-screen offline state.** The banner described above never mounts; the only offline affordance the
  user sees is the inline page at `public/sw.js:109`.

## Maintenance

### Monitoring Service Worker

Check the browser console for service worker logs: install (`public/sw.js:6`), activate and cache deletion
(`:12`, `:21`, `:27`), and registration errors from `app/_layout.tsx:83`.

### Clearing Cache

Users can clear cache via:

- Browser settings
- DevTools → Application → Clear Storage

Clearing storage removes the caches but not necessarily the worker registration (`public/sw.js` is
unregistered only from DevTools → Application → Service Workers). The worker re-caches on the next fetch
through `:90-93` and `:129-131`.
