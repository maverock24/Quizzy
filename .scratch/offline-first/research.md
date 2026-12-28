# Research: offline-first

Evidence measured on branch `qrspi/offline-first` against the existing `dist/`
(322 files, 34,577,725 bytes = 32.98 MiB, built 2026-12-28 16:00). No rebuild was run.

## R1. Precache injection point, file list and total bytes

**Build commands today**

- `netlify.toml:2`: `command = "npx expo export -p web"`, `:3` `publish = "dist"`.
- `.github/workflows/android-build.yml:67`: `npx expo export --platform web`, then
  `:119` `netlify-cli deploy --dir dist --prod`.
- `package.json:6-17` has no `postexport` / build script. Expo has no post-export hook.
  Add `"export:web": "expo export -p web && node scripts/buildSw.js"` and call it
  from `netlify.toml:2` and `android-build.yml:67`. `scripts/` already uses
  CommonJS with no dependencies (`scripts/gamePhotos.js`).

**How `public/*` reaches `dist/` and whether a written `dist/sw.js` survives**

`cmp` shows `dist/sw.js`, `dist/manifest.json`, `dist/_redirects`,
`dist/favicon.png` and the `dist/icons/` tree are byte-identical copies of
`public/*`. Export copies `public/` into `dist/`; nothing runs after export, and
`dist/` is gitignored (`.gitignore:8`). A post-export script that writes
`dist/sw.js` (or a patched copy plus `dist/precache-manifest.json`) therefore
survives until deploy. `netlify.toml:12-17` already gives `/sw.js`
`Cache-Control: no-cache` and `Service-Worker-Allowed: "/"`. Add the same
`no-cache` header for any generated manifest JSON.

**What the export actually contains**

- 322 files. All 48 `.html` files are byte-identical
  (`sha256 d7dcd752f74e8743598999f34982212855c20cb151ef8a9437bb019f8c34f573`,
  31,322 bytes each): 26 URL routes, 21 duplicates under `dist/(tabs)/`, plus
  `_sitemap.html`. The static HTML is a shell only; the router runs client-side.
- One hashed JS bundle:
  `dist/_expo/static/js/web/entry-9c6f31de7a65bc90e2b9a6a85f0fdafe.js`
  (8,840,570 bytes). It inlines quizzes, locales, essays and glossary
  (`dist/assets/**/quizzes_*.json`, `essays_*.json`, `components/locales/*.json`
  are emitted but referenced by nothing in `dist`, and their hashes do not appear
  in the bundle). Only binary assets (fonts, images, sounds) are fetched as
  separate files.
- Fonts in HTML head (`dist/index.html`): SpaceMono 93,252 B and FontAwesome
  165,548 B, both hashed under `dist/assets/...`. Five more icon fonts are
  imported in code (`app/(tabs)/learn.tsx:9-13`, `Ionicons` files): Ionicons
  442,604, MaterialCommunityIcons 1,147,844, FontAwesome5_Solid 202,744,
  FontAwesome5_Brands 134,040, FontAwesome5_Regular 33,736 (1,960,968 B), loaded
  on first icon render.
- `stars.jpeg` 641,157 B is required by `app/(tabs)/_layout.tsx:34` and
  `components/AppSplash.tsx:26`, so the first tab paints it.

**Shell precache list (minimal, 19 files, 10,276,746 bytes = 9.80 MiB)**

| URL | dist path | bytes |
| --- | --- | --- |
| `/` | `index.html` | 31,322 |
| `/manifest.json` | `manifest.json` | 1,983 |
| `/favicon.png` | `favicon.png` | 2,771 |
| `/favicon.ico` | `favicon.ico` | 14,510 |
| `/icons/*` (11 files) | `icons/` | 485,633 |
| `/_expo/static/js/web/entry-<hash>.js` | one file | 8,840,570 |
| SpaceMono ttf | hashed | 93,252 |
| FontAwesome ttf | hashed | 165,548 |
| stars.jpeg | hashed | 641,157 |

Add route aliases: 25 more copies of the 31,322 B HTML = 783,050 B, or serve the
cached `/` for every navigation (R2). Add the five other icon fonts: +1,960,968 B
(12,237,714 B = 11.67 MiB). Optional, not shell: 24 game photos 6,824,054 B
(memory 485,263 + puzzle 6,338,791); words photos 35 files 1,194,787 B; sounds
124 files 4,007,414 B (fetched on play).

**Discovery script** (scan `dist/`, never hardcode hashes):

```sh
ls dist/_expo/static/js/web/entry-*.js
find dist/assets -name 'SpaceMono-Regular.*.ttf' -o -name 'FontAwesome.*.ttf' -o -name 'stars.*.jpeg'
find dist/icons -type f
```

`scripts/buildSw.js` reads those paths, derives cache version from the entry-JS
hash, and writes the list. Keep `CACHE_NAME` derived from that hash so
`activate` (`public/sw.js:24-32`) deletes the old cache. `public/sw.js:5-8`
currently has no `event.waitUntil`, so install must be given one.

## R2. Register before first paint; offline route lookup

- `app/+html.tsx` renders `<head>` for every exported page (the manifest link and
  icon tags in `dist/index.html` come from it). An inline
  `<script dangerouslySetInnerHTML={{ __html: ... }} />` in that head runs before
  the 8.84 MB bundle downloads, so registration no longer waits for
  `window.load` (`app/_layout.tsx:88-93`).
- No CSP exists (`netlify.toml` has only `X-Frame-Options` and
  `X-Content-Type-Options`), so an inline script is allowed. A future CSP would
  need a hash or `'unsafe-inline'`.
- `+html.tsx` is also rendered by `expo start --web`, so an unguarded inline
  script registers the worker in dev and on the Playwright dev server. Gate the
  emit on `process.env.NODE_ENV === 'production'` (verify the row is present in
  an exported HTML and absent from a dev-served page), or gate the SW's own cache
  writes. Note the coupling: an offline spec against the dev server never sees
  the precache (R5).
- Export names routes as `<route>.html`: `games/memory.html`,
  `games/index.html`, `multiplayer/index.html`, `multiplayer/[code].html`,
  `learn.html`, `+not-found.html`. No `games/memory/index.html` exists.
  Netlify serves `games/memory` from `games/memory.html`; `_redirects` is
  `/* /index.html 200` and only applies when no file matches. A trailing slash
  is redirected to the slashless path by Netlify, so the SW can receive either.
- Because all 48 HTML files are identical, the offline navigation handler
  should try, in order: exact cache match; `pathname` without trailing slash;
  `pathname + '.html'` (and `pathname + '/index.html'`); then the cached `/`.
  Precache `'/'` explicitly so the existing `/` fallback
  (`public/sw.js:98-107`) hits on a first visit that started on a deep link.
  The alias map is bounded and covers `multiplayer/[code]` since it falls back
  to `/`.

## R3. OfflineIndicator mount, locale keys, hook behaviour

- **Mount point:** `RootLayoutNav` (`app/_layout.tsx:136-172`), inside
  `ThemeProvider`, next to `<MusicFromContext />` and `<AchievementModal />`
  (`:146-147`), outside `OnboardingWrapper` if it should also show during
  onboarding. It needs no provider (`useTranslation` gets `I18nextProvider`
  from `app/_layout.tsx:100-103`). Keep `zIndex: 9999`; the root `#root` is
  `position: fixed` (`app/+html.tsx` style), so absolute top/left/right work.
- **Safe area:** `react-native-safe-area-context` 4.12.0 is installed and
  `SafeAreaProvider` wraps the tree via `node_modules/expo-router/build/ExpoRoot.js`.
  `OfflineIndicator.tsx:77-84` sets `top: 0`, which sits under the status bar in
  standalone iOS. Use `useSafeAreaInsets().top` for `top` or `paddingTop`, the
  pattern used by `components/SafeAreaGradient.tsx:31` and
  `app/multiplayer/[code].tsx:813`.
- **Locale keys:** none exist: `grep -c -i 'offline|reconnect|back online'`
  returns 0 in `components/locales/{en,de,fi}.json`. The two hardcoded strings at
  `components/OfflineIndicator.tsx:69` (`'✓ Back online'`,
  `'Offline - Using cached data'`) must become keys, e.g.
  `offline_banner_offline` and `offline_banner_back_online`; R6 adds
  `offline_update_available` and `offline_update_reload`.
  `components/locales/__tests__/localeParity.test.js` requires the key in all
  three locales, rejects a `de`/`fi` value equal to the English value unless
  allowlisted, and checks literal `t('key')` calls in `app`, `components`,
  `services` (`:221-229`). `e2e/i18n-coverage.spec.ts:610` reads
  `body.innerText`; the banner stays in the DOM offscreen while hidden, so its
  text is swept on every screen and must genuinely be translated.
- **Hook** (`hooks/useOfflineDetection.ts`): initial state `isOnline = true`
  (`:5`), then `setIsOnline(navigator.onLine)` in the effect (`:15`), so the
  first render assumes online. Listeners are `online` and `offline` on `window`
  (`:25-26`). The effect depends on `[isOnline]` (`:34`), so it resubscribes on
  every change; `handleOnline` closes over the previous `isOnline` to set
  `wasOffline`. `wasOffline` is never reset to `false`; the 3 s hide only runs
  inside the effect and does not loop because `slideAnim` is stable. Works, but
  the resubscribe and never-reset flag are worth cleaning while mounting it.

## R4. Game-asset warming

- `MEMORY_PHOTOS` (`services/games/memoryDeck.ts:33-42`) and `PUZZLE_IMAGES`
  (`services/games/puzzleTiles.ts:28-44`) are `Record<string, number>` with
  static `require`. On web the bundle replaces each with
  `{ uri: "/assets/assets/games/memory/kitten.<hash>.jpg", width, height }`
  (seen in the built entry JS) and the sound modules export a plain URL string.
  `Image.resolveAssetSource(handle)` reads `.uri` on both platforms; the field
  is typed `number` so a cast is needed.
- `Image.prefetch` on web is `ImageLoader.prefetch`
  (`node_modules/react-native-web/dist/exports/Image/index.js:291`), an `Image`
  load. Subresource requests from a controlled page pass through the SW fetch
  handler, whose static-asset branch caches `.jpg` on success
  (`public/sw.js:120-145`). `fetch(uri)` does the same. Both only warm the cache
  once the SW controls the page, so await `navigator.serviceWorker.ready` (and a
  controller) first, or send a URL list to the SW and let it `cache.addAll`.
- **Trigger:** the games hub `app/(tabs)/games/index.tsx` has no focus effect;
  `hooks/useGameProgress.ts:90` shows the `useFocusEffect` pattern. Warp on hub
  focus while `navigator.onLine`, deferred with `requestIdleCallback` (with a
  `setTimeout` fallback), and never on native (`Platform.OS === 'web'` only;
  native bundles photos in the binary).
- **Budget:** 24 photos = 6,824,054 B (memory 485,263 B / 8 files, puzzle
  6,338,791 B / 16 files). Words photos add 1,194,787 B / 35 files, with one
  overlap (`rabbit` is used by `services/games/englishWords.ts`). Warm photo by
  photo so a failed fetch does not fail the batch.

## R5. Playwright conventions for `e2e/offline.spec.ts`

- Config: `playwright.config.ts:18` `baseURL: 'http://localhost:8081'`,
  `:26` `webServer.command: 'npx expo start --web'`, `:27` `url`, `:31`
  `reuseExistingServer: false` (do not start another server), 20 min
  `globalTimeout`, CI `retries: 2`, `failOnFlakyTests`, `workers: 1`, reporter
  `html`. Playwright 1.58.0.
- **The dev server cannot test the precache:** `expo start --web` serves routes
  as an SPA and never runs `expo export` or `scripts/buildSw.js`. An offline
  spec needs the exported `dist/` behind a static server. Options: add a second
  `webServer` entry (`node scripts/serveDist.js 8082`, `reuseExistingServer:
  false`) and `test.use({ baseURL: 'http://localhost:8082' })` in the spec, or a
  separate `playwright.offline.config.ts` that serves `dist/`. Export first in
  that config's command (`npm run export:web`).
- **Offline simulation:** `context.setOffline(true)` (CDP network emulation,
  covers the SW's own fetches). `context.route('**/*', r => r.abort())` does not
  intercept service-worker fetches in Chromium, so do not use it for the offline
  window. `http://localhost` is a secure context, so the SW runs. Each
  `browser.newContext()` has fresh storage and a fresh SW install.
- **Seeding:** copy `seedContext` from `e2e/games.spec.ts:128-162` (also
  `e2e/i18n-coverage.spec.ts`): clear localStorage, set
  `onboardingCompleted=true`, `userName`, `language=en`, optional
  `quizzy_random_seed`, and stub `window.speechSynthesis` with the seven no-op
  methods (never delete it; `components/useReadAloud.ts` breaks otherwise). Other
  specs use `context.addInitScript` (`e2e/cards.spec.ts:83`,
  `e2e/confidence.spec.ts:113`, `e2e/game-mix.spec.ts:92`).
- **Flow:** load page online, await `navigator.serviceWorker.ready`, wait until
  `caches.keys()` has the cache and the entry JS key is present, then
  `setOffline(true)`, `page.reload()`, assert app UI, and open a deep link such
  as `/games/memory` offline.
- **CI:** `.github/workflows/checks.yml` `browser-specs` job lists each spec as
  its own `npx playwright test e2e/<name>.spec.ts --project=chromium --workers=1`
  step, uploads `playwright-report/` on failure. Add an offline step there, and
  build the export before it if the spec serves `dist/`.

## R6. Update prompt

- **Today:** `app/_layout.tsx:69-78` listens for `updatefound`, then the
  installing worker's `statechange`; when `state === 'installed'` and
  `navigator.serviceWorker.controller` exists it only `console.log`s. Nothing
  calls `registration.update()`, nothing listens for `controllerchange`, nothing
  reloads. `public/sw.js:6-9` calls `skipWaiting()` in install and `:17-22`
  `clients.claim()` in activate, so a new worker activates and takes control
  immediately; the open page keeps running the old bundle. `activate` deletes
  the old cache (`:24-32`).
- **What a prompt needs:** no toast library is in use (`@gluestack-ui/toast` is
  a dependency but unused). Banners are hand-built absolutely positioned
  `Animated.View`s (`components/OfflineIndicator.tsx`,
  `components/kids/StreakPet.tsx`, `components/gamification/StreakDisplay.tsx`).
  Either extend `OfflineIndicator` with a third state or add a sibling banner
  with a pressable action, translated keys, safe-area top and `zIndex`.
- **Reload on `controllerchange`:** unsafe unguarded. `clients.claim()` fires
  `controllerchange` on the first visit (no prior controller), so a bare
  listener reloads every new user once. Guard with a prior
  `navigator.serviceWorker.controller` check, or set the listener only after
  the user presses the action. A reload mid-game loses in-memory state
  (`components/Quizprovider.tsx` keeps progress in React state; durable state is
  in localStorage/AsyncStorage). Recommended: on `installed` + controller show
  the banner; on press `newWorker.postMessage({ type: 'SKIP_WAITING' })`
  (`public/sw.js:166-171` handles it) and reload once on `controllerchange`.
  The single-bundle export means no lazy chunks break in an open old page, but
  old hashed asset URLs disappear when the old cache is deleted, so do not leave
  an old page open offline after an update.
