# Offline-first: usable after one online visit

- **Slug**: offline-first
- **Branch**: `qrspi/offline-first`, cut from `master` at `47afd87`
- **Stage**: Plan. Implement follows, one commit per slice, trailer `QRSPI: offline-first`
- **Spec**: `.scratch/offline-first/tree.md`, decisions D1 to D9, all settled and binding
- **Critical**: no
- **Written for**: an implementer with no context. Every path exists today or is created by the
  slice that names it

## 0. Readings before the first commit

Three points where this plan reads a decision rather than copying it.

1. **D8 says "word audio if cheap".** Measured: word photos are 1,194,787 B (35 files) and game
   sounds are 4,007,414 B (124 files, fetched on play). The shell is 10,276,746 B and the 24
   memory and puzzle photos are 6,824,054 B. This plan warms the 24 photos only. Word photos and
   sounds stay on demand. They are outside D1's photo budget and would double the install cost for
   cards that a first visit often never opens.
2. **D5 says the offline fallback page "becomes translated or removed".** This plan removes it.
   The shell `/` is precached, so the existing `/` fallback
   (`public/sw.js:98-107`) is the offline answer for every navigation. A page with English prose
   inside a service worker has no i18n source and would need a fourth copy of every string. The
   last resort becomes a bare `503` with no prose.
3. **R3 says the banner text sits in `body.innerText` while hidden.** The hidden banner is
   therefore swept by `e2e/i18n-coverage.spec.ts:610` on every screen. The `de` and `fi` values
   must be real translations and must not equal the English value, because
   `components/locales/__tests__/localeParity.test.js` rejects identical values outside the
   allowlist (`:30-46`).

## 1. Gate, commands, standing constraints

**Gate**: `npm run check` = `npm run typecheck && npm run lint && npm run test:ci`
(`package.json:13`). Baseline on 2026-12-08: typecheck 14 s, lint 26 s, jest 9 s, 44 suites and
787 tests passing. After this plan expects 46 suites (two new) and 787 tests plus the new cases.
Paste the counts your own run prints.

| Slice | Automated check | Expected |
| --- | --- | --- |
| S1 | `timeout 600 sh -c 'npx jest scripts/__tests__/buildSw.test.js --ci && npm run export:web'` | 9 tests pass; export prints `precache 19 files, 10276746 bytes` (bytes may move with the bundle) |
| S2 | `timeout 600 sh -c 'npm run export:web && node --check dist/sw.js && npm run check'` | exit 0, no syntax error |
| S3 | `timeout 300 npm run check` | gate green, parity suite passes |
| S4 | `timeout 300 npm run check` | gate green, 46 suites |
| S5 | `timeout 300 sh -c 'npx jest services/__tests__/assetWarm.test.js --ci && npm run check'` | 9 new tests pass, gate green |
| S6 | `timeout 1200 npx playwright test --config=playwright.offline.config.ts --project=chromium --workers=1` | 4 tests pass, none retried |

**Standing constraints** (each names what enforces it):

1. Every `t('key')` call is a literal string, and the key exists in `components/locales/en.json`,
   `de.json` and `fi.json`, `de`/`fi` values differ from English and are real translations.
   Enforced by `components/locales/__tests__/localeParity.test.js:30-46,221-229`.
2. Banner colours meet 4.5:1 for text. Enforced by the values pinned in S3 and S4 below and
   measured by `e2e/games-a11y.spec.ts` if a banner is ever on screen during its sweep.
3. No module that a jest test imports builds React elements from SVG imports. The two new tested
   modules (`scripts/buildSw.js`, `services/games/assetWarm.ts`, `services/swUpdate.ts`) import no
   `.svg` and no component. Enforced by keeping them component-free.
4. Scripts are CommonJS with no dependencies, shaped like `scripts/gamePhotos.js`: doc comment,
   `module.exports`, `require.main === module` guard. Enforced by lint and review.
5. The service worker template `public/sw.js` is valid JavaScript on its own (empty precache list,
   placeholder cache name). Registration is gated to `process.env.NODE_ENV === 'production'`, so
   dev never registers the placeholder. Enforced by the S4 inline-script gate and the S4 hook gate.
6. Playwright specs own conventions: `seedContext` sets `onboardingCompleted`, `userName`,
   `language`, clears localStorage and stubs `window.speechSynthesis` with the seven no-op methods
   (`e2e/games.spec.ts:128-162`). Enforced by copying `seedContext` into the offline spec.
7. Commits carry the trailer `QRSPI: offline-first`, one commit per slice.
8. Before any Playwright run, confirm `ss -ltnp | grep 8081` is empty. The offline config uses its
   own port 8082 and its own `reuseExistingServer: false`.

## 2. The slices at a glance

| Slice | What it is | Needs |
| --- | --- | --- |
| S1 | Precache builder `scripts/buildSw.js` + jest test + `export:web` script + Netlify and Android CI switch | none |
| S2 | `public/sw.js` runtime: install precache, activate cleanup, navigation candidates, `/sw.js` and static-asset guards | S1 |
| S3 | Offline banner mounted, translated, safe-area aware; hook cleanup | none |
| S4 | Early registration in `app/+html.tsx`, update prompt hook, pure update guards, update banner | S3 |
| S5 | Game-photo warm module and games-hub focus trigger | none |
| S6 | `scripts/serveDist.js`, offline Playwright config and spec, CI step, `docs/OFFLINE_FEATURES.md` rewrite | S1, S2, S3, S4, S5 |

Order is binding for S1 then S2, and S6 last. S3, S4 and S5 are independent of S1 and S2 in files
and in tests, so S3 and S5 can run in parallel worktrees with S1/S2; S4 follows S3 because it mounts
beside the offline banner and extends the same locale block.

## 3. Slice S1. Precache list builder and build command

**Goal.** `npm run export:web` exports the web build and writes a `dist/sw.js` whose precache list
and cache version come from the files that were actually exported, and fails the build when the
shell is missing a piece or is over the size cap.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `scripts/buildSw.js` | create | CommonJS builder: discovery, version hash, size cap, template render, `dist/sw.js` write |
| `scripts/__tests__/buildSw.test.js` | create | 9 jest cases over a temp `dist` fixture |
| `public/sw.js` | edit | two marker constants only, no behaviour change yet |
| `package.json` | edit | add `"export:web": "expo export -p web && node scripts/buildSw.js"` after `"web"` |
| `netlify.toml` | edit | `command = "npm run export:web"` at `:2` |
| `.github/workflows/android-build.yml` | edit | step at `:67` runs `npm run export:web` instead of `npx expo export --platform web` |

### Rules and shapes

- **Markers in `public/sw.js`.** Replace the cache name and the missing precache constant with:
  ```js
  const CACHE_NAME = 'quizzy-__SW_VERSION__';
  const PRECACHE_URLS = /* __SW_PRECACHE__ */ [];
  ```
  The file stays valid JS: an empty precache list and a placeholder name. The template's doc
  comment above the constants says `scripts/buildSw.js` replaces both lines and that the file
  itself is the template, not the shipped worker.
- **`discoverShell(distDir)`** returns `{ url, bytes }[]`, sorted by `url`. Rules:
  - `dist/index.html` maps to `/`; every other file maps to `/` + its path relative to `distDir`
    (so `dist/assets/assets/fonts/SpaceMono-Regular.<hash>.ttf` maps to
    `/assets/assets/fonts/...`).
  - Shell set: `index.html`, `manifest.json`, `favicon.ico`, `favicon.png`, every file under
    `dist/icons/`, exactly one `dist/_expo/static/js/web/entry-*.js`, exactly one file under
    `dist/assets/` whose basename matches `/^SpaceMono-Regular\.[0-9a-f]+\.ttf$/`, exactly one
    matching `/^FontAwesome\.[0-9a-f]+\.ttf$/`, exactly one matching `/^stars\.[0-9a-f]+\.jpeg$/`.
    The two anchored font patterns matter: an unanchored `FontAwesome` pattern also matches the
    five `FontAwesome5_*` files and would pull 1.9 MB into the shell.
  - Zero matches or more than one match for the entry bundle, a head font or `stars.jpeg` throws
    with the pattern named. A renamed export must fail the build, not ship an uncached shell.
  - Measured today: 19 files, 10,276,746 bytes. If the count differs on your run, read the list the
    script prints before changing anything.
- **Size cap.** `SHELL_MAX_BYTES = 12 * 1024 * 1024` (12,582,912). Over the cap throws with both
  numbers. `buildSw` accepts `{ maxBytes }` so a test can pass a small cap without writing 12 MB.
- **Version.** `cacheVersion(entries)` = first 12 hex chars of sha256 over `url + ' ' + bytes` for
  each entry in sorted order, joined by `\n`. Content changes change hashed file names, which
  changes the version, which makes `activate` delete the old cache (`public/sw.js:24-32`).
- **`renderSw(template, { version, urls })`** replaces `'quizzy-__SW_VERSION__'` with
  `'quizzy-' + version` and `/* __SW_PRECACHE__ */ []` with `JSON.stringify(urls)`. Throws when
  either marker is absent, so a template edit cannot silently drop the list.
- **`buildSw({ distDir, maxBytes, templatePath, write = true })`** reads the template
  (`public/sw.js` by default), renders, writes `distDir/sw.js`, returns
  `{ version, count, bytes }`. `require.main === module` runs it against `path.resolve('dist')`,
  prints `[buildSw] precache <count> files, <bytes> bytes, version <version>`, sets
  `process.exitCode = 1` on a thrown error. Mirrors `scripts/checkGamePhotos.js:152`.
- **Layout.** `dist/` is gitignored (`.gitignore:8`) and nothing runs after `expo export`, so
  `dist/sw.js` written by the script survives until deploy. `netlify.toml:12-17` already sends
  `/sw.js` with `Cache-Control: no-cache` and `Service-Worker-Allowed: "/"`.

### Jest cases

1. `discovers the 19 shell files and their byte sizes from a dist tree`
2. `maps dist/index.html to / and every other file to its dist-relative url`
3. `throws when the entry bundle is missing or duplicated`
4. `throws when a head font or the splash image is missing or duplicated`
5. `ignores the five FontAwesome5 font files when it picks the head FontAwesome`
6. `derives the cache version from the shell list and changes when the entry hash changes`
7. `renders the template with the version and the url list, and throws when a marker is missing`
8. `rejects a shell over the size cap and names both byte counts`
9. `writes dist/sw.js and returns the count, byte total and version`

### Checks

- **Automated**: `timeout 600 sh -c 'npx jest scripts/__tests__/buildSw.test.js --ci && npm run export:web'`.
  Expect 9 tests passing, then the `[buildSw]` summary line with 19 files.
- **Human, by reading**: open `dist/sw.js` and confirm the list contains `/`, one
  `/_expo/static/js/web/entry-*.js`, the two head fonts, `stars.jpeg` and `icons/`, and that
  `CACHE_NAME` embeds the printed version. Confirm `netlify.toml:2` and
  `.github/workflows/android-build.yml:67` both call `npm run export:web`.

### Commit message

```
build(offline): generate the service worker precache list from the web export

Add scripts/buildSw.js, which reads dist/, discovers the hashed entry bundle,
head fonts and splash image, derives the cache version from the shell list and
writes dist/sw.js from the public/sw.js template. Fails on a missing or
duplicated shell piece and on a shell over 12 MiB.

npm run export:web runs expo export then the builder; netlify.toml and
android-build.yml call it. Gate: typecheck/lint/jest with 45 suites.
QRSPI: offline-first
```

## 4. Slice S2. Service worker precache, activate and navigation

**Goal.** After one online visit the worker's cache holds the whole shell, an offline reload and
any route deep link open the app, and static assets stay cache-first.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `public/sw.js` | edit | install precache, activate comment/cleanup unchanged, navigation candidates cache-first, `/sw.js` skip, remove inline offline page |

### Rules and shapes

- **Install** (`public/sw.js:5-8`): keep `skipWaiting`, wrapped in one `event.waitUntil`:
  ```js
  self.addEventListener('install', (event) => {
    event.waitUntil(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.addAll(PRECACHE_URLS))
        .then(() => self.skipWaiting()),
    );
  });
  ```
  `addAll` rejects if any URL fails, so a broken shell leaves the old worker in place.
- **Activate** (`:11-32`): keep the delete-others loop and `clients.claim()`. No change to the
  cache name logic.
- **Skip the worker script**: after the same-origin and GET guards, `if (url.pathname === '/sw.js')
  return;`. `/sw.js` ends in `.js` and would otherwise enter the static-asset cache. Browsers
  bypass the worker for the script fetch, but the cache entry is still wrong to create.
- **Navigation branch** (`isNavigationRequest`, today `:85-117`): cache-first, then network.
  1. Build candidates from `new URL(request.url).pathname`, in order: exact `pathname`; the path
     with trailing slashes trimmed (skip when empty or equal); trimmed + `.html` (skip when the
     trimmed path already ends in `.html`); trimmed + `/index.html`; then `/`.
  2. `caches.open(CACHE_NAME)`, then `cache.match(candidate)` for the first candidate that hits,
     returning that response.
  3. On a miss, `fetch(request)`. On a successful same-origin `response.ok`, clone and
     `cache.put(request, clone)` (puts the request URL as key, so a route loaded online is cached
     under its own path too), then return the response.
  4. On a network failure with no candidate: return
     `new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })`.
     Delete the inline English HTML page (`:99-105`).
  Trailing slash normalisation is why `/games/memory/` and `/games/memory` both resolve: the export
  writes `games/memory.html` and no `games/memory/index.html` (measured R2).
- **Static-asset branch** (`:120-145`): keep cache-first with background revalidate. Add the same
  `response.status === 200` check before `cache.put`, which it already has (`:130`). Photos warm
  through this branch once a page is controlled (S5).
- **Message branch** (`:166-171`): unchanged; `SKIP_WAITING` stays for the S4 banner.
- **No other behaviour change.** Same-origin and GET guards stay first.

### Jest cases

None. `public/sw.js` ships to the browser and never loads under jest
(`__tests__/assetGuard.test.js:22`). The behaviour is proven by the S6 offline spec.

### Checks

- **Automated**: `timeout 600 sh -c 'npm run export:web && node --check dist/sw.js && npm run check'`.
  Expect exit 0: the build succeeds, the generated worker parses, and the gate stays green.
- **Human, by reading**: read the installed `dist/sw.js` install handler and confirm
  `cache.addAll(PRECACHE_URLS)` is inside `event.waitUntil`. Read the navigation handler and follow
  a request for `/games/memory/`: trimmed to `/games/memory`, then `/games/memory.html`, then `/`,
  before network. Confirm no inline English fallback HTML remains and `/sw.js` returns early.

### Commit message

```
feat(offline): precache the shell at install and serve routes from cache

Install opens the generated cache and addAlls the shell inside waitUntil before
skipWaiting. Navigation resolves the pathname, trailing-slash trim, .html and
/index.html variants and finally / before touching the network, caches
successful navigations under their own URL, and returns a 503 instead of the old
English offline page. Static assets stay cache-first; /sw.js is never cached.

Gate: typecheck/lint/jest green; node --check on the generated worker.
QRSPI: offline-first
```

## 5. Slice S3. Offline banner mounted, translated and safe-area aware

**Goal.** A translated offline banner shows when the device goes offline, a "back online" note
shows for 3 seconds after it returns, and the hook no longer resubscribes or keeps a stale flag.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `hooks/useOfflineDetection.ts` | edit | one subscription, functional updates, SSR-safe read, `resetWasOffline` |
| `components/OfflineIndicator.tsx` | edit | translated strings, safe-area top, dark-enough colours, timer cleanup, reset call |
| `app/_layout.tsx` | edit | mount `<OfflineIndicator />` in `RootLayoutNav` |
| `components/locales/en.json` | edit | add `offline_banner_offline`, `offline_banner_back_online` |
| `components/locales/de.json` | edit | same two keys, German values |
| `components/locales/fi.json` | edit | same two keys, Finnish values |

### Rules and shapes

- **Hook shape**:
  ```ts
  export const useOfflineDetection = () => {
    const [isOnline, setIsOnline] = useState(true);
    const [wasOffline, setWasOffline] = useState(false);
    useEffect(() => {
      if (Platform.OS !== 'web') return;
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
      const handleOnline = () => { setWasOffline(true); setIsOnline(true); };
      const handleOffline = () => setIsOnline(false);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }, []);
    const resetWasOffline = useCallback(() => setWasOffline(false), []);
    return { isOnline, wasOffline, resetWasOffline };
  };
  ```
  The browser fires `online` only after a period offline, so `handleOnline` sets `wasOffline`
  without reading the previous `isOnline`, and the effect depends on nothing. The old `[isOnline]`
  dependency (`hooks/useOfflineDetection.ts:34`) resubscribed on every transition and closed over a
  stale `isOnline`. `typeof navigator !== 'undefined'` guards the Node static render.
- **Indicator** (`components/OfflineIndicator.tsx`):
  - `useTranslation`, text `showBackOnline ? '✓ ' + t('offline_banner_back_online') : t('offline_banner_offline')`.
  - Colours: back-online `#2e7d32` (white text 5.13:1), offline `#b45309` (white text 5.02:1).
    The old `#4caf50` and `#ff9800` are 2.78:1 and 2.16:1 against white.
  - `useSafeAreaInsets()` from `react-native-safe-area-context` and `paddingTop: insets.top + 12`
    replacing `paddingVertical: 12`. `SafeAreaProvider` wraps the tree via expo-router's `ExpoRoot`.
  - Keep one timeout ref: clear it before setting a new one and on unmount, and call
    `resetWasOffline()` in the hide callback so a later offline/online cycle starts clean.
  - Still returns `null` when `Platform.OS !== 'web'`.
- **Mount** in `RootLayoutNav` (`app/_layout.tsx:136-172`): add `<OfflineIndicator />` as a sibling
  directly after `</OnboardingWrapper>` and before `</GamificationProvider>`. It needs only
  `I18nextProvider` (above, `:100-103`) and `SafeAreaProvider` (above), and sitting outside
  `OnboardingWrapper` keeps it visible during onboarding. `zIndex: 9999` stays.
- **Locale values** (the parity test rejects a `de`/`fi` value equal to English):
  - `offline_banner_offline`: en `Offline – using cached data`, de
    `Offline – verwende zwischengespeicherte Daten`, fi `Offline – käytössä välimuistissa olevat tiedot`
  - `offline_banner_back_online`: en `Back online`, de `Wieder online`, fi `Takaisin verkossa`
  Use the en dash with spaces as written. Both `t('...')` calls stay literal.

### Jest cases

No new jest file. The parity suite `components/locales/__tests__/localeParity.test.js` covers the
new keys across all three locales.

### Checks

- **Automated**: `timeout 300 npm run check`. Expect the gate green and the locale parity suite
  passing with the two new keys in all three locales.
- **Human, by reading**: read `components/OfflineIndicator.tsx` and confirm both strings come from
  `t(...)`, `paddingTop` adds `insets.top`, the timeout is cleared on unmount, and the two
  background colours are `#2e7d32` and `#b45309`. Read `app/_layout.tsx` and confirm the indicator
  is mounted once, outside `OnboardingWrapper`, inside `ThemeProvider`.

### Commit message

```
feat(offline): mount the offline banner with translated strings

Mount OfflineIndicator in RootLayoutNav outside OnboardingWrapper. Replace its
two hardcoded English strings with offline_banner_offline and
offline_banner_back_online in en/de/fi, add the safe-area top inset, and darken
the two backgrounds to pass 4.5:1 against white text. useOfflineDetection now
subscribes once, sets wasOffline on the online event, reads navigator.onLine
safely under static render, and exposes resetWasOffline.

Gate: typecheck/lint/jest green.
QRSPI: offline-first
```

## 6. Slice S4. Early registration and update banner

**Goal.** The worker registers from the document head before the bundle loads, and a new
deployment shows a translated banner whose Reload button activates the waiting worker and reloads
the page exactly once.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/+html.tsx` | edit | inline production-only registration script in `<head>` |
| `services/swUpdate.ts` | create | two pure guards for the prompt and the reload |
| `services/__tests__/swUpdate.test.js` | create | 6 jest cases |
| `hooks/useServiceWorkerUpdate.ts` | create | fallback registration, `updateReady`, `applyUpdate` |
| `components/UpdateBanner.tsx` | create | translated banner with a Reload button, safe-area top |
| `app/_layout.tsx` | edit | remove the old logging SW effect; mount `<UpdateBanner />` |
| `components/locales/en.json` | edit | add `offline_update_available`, `offline_update_reload` |
| `components/locales/de.json` | edit | same keys, German values |
| `components/locales/fi.json` | edit | same keys, Finnish values |

### Rules and shapes

- **Inline registration** in `app/+html.tsx`, inside `<head>` after the manifest link:
  ```tsx
  const swScript =
    process.env.NODE_ENV === 'production'
      ? "if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});}"
      : '';
  ```
  Render `{swScript ? <script dangerouslySetInnerHTML={{ __html: swScript }} /> : null}`.
  `+html.tsx` renders in Node during `expo export`, where `NODE_ENV` is production, and under
  `expo start --web`, where it is not. There is no CSP (`netlify.toml` sets only `X-Frame-Options`
  and `X-Content-Type-Options`), so inline script is allowed. If a CSP is added later it needs a
  hash for this script.
- **Pure guards** in `services/swUpdate.ts`:
  ```ts
  export function shouldShowUpdatePrompt(workerState: string, hasController: boolean): boolean {
    return workerState === 'installed' && hasController;
  }
  export function shouldReloadOnControllerChange(applying: boolean, reloaded: boolean): boolean {
    return applying && !reloaded;
  }
  ```
- **Hook** `hooks/useServiceWorkerUpdate.ts`, web only, gated on
  `process.env.NODE_ENV === 'production'`:
  - On mount, call `navigator.serviceWorker.register('/sw.js', { scope: '/' })` as the fallback
    registration; a second call for the same scope returns the same registration. If
    `registration.waiting` exists and `navigator.serviceWorker.controller` exists, set
    `updateReady`.
  - Listen `updatefound`; on each installing worker listen `statechange`; when
    `shouldShowUpdatePrompt(worker.state, Boolean(navigator.serviceWorker.controller))` set
    `updateReady` and store the worker in a ref.
  - `applyUpdate`: if the stored worker exists, post `{ type: 'SKIP_WAITING' }`. Else if
    `registration.waiting` exists, post to it. Register one `controllerchange` listener on the
    first press that checks `shouldReloadOnControllerChange(applyingRef.current, reloadedRef.current)`,
    sets `reloadedRef.current = true` and calls `location.reload()`. Set `applyingRef.current = true`
    before posting. A 3000 ms timeout also reloads once if `controllerchange` never fires.
  - Why the guards: `clients.claim()` in `activate` fires `controllerchange` on the first visit
    with no prior controller, so an unguarded listener reloads every new user once (R6).
  - Clean up all listeners on unmount.
- **Banner** `components/UpdateBanner.tsx`: with `useServiceWorkerUpdate()`, returns `null` unless
  `updateReady`; absolutely positioned at the top with `zIndex: 9998`, `paddingTop: insets.top + 12`,
  background `#1d2836`, white text for `t('offline_update_available')`, and a `Pressable`
  (`accessibilityRole="button"`) with white background `#ffffff` and dark text `#1d2836` for
  `t('offline_update_reload')`, calling `applyUpdate`. Both text pairs exceed 12:1.
  `t('offline_update_available')` and `t('offline_update_reload')` are literal calls.
- **Layout** `app/_layout.tsx`: delete the whole `Register service worker for web` effect
  (`:53-83`) and the now-unused `Platform` import; mount `<UpdateBanner />` next to
  `<OfflineIndicator />` after `</OnboardingWrapper>`.
- **Locale values**:
  - `offline_update_available`: en `A new version is ready.`, de `Eine neue Version ist bereit.`,
    fi `Uusi versio on valmis.`
  - `offline_update_reload`: en `Reload`, de `Neu laden`, fi `Lataa uudelleen`

### Jest cases

`services/__tests__/swUpdate.test.js`:

1. `shows the update prompt when the worker is installed and a controller exists`
2. `does not prompt on the first install, when there is no controller`
3. `does not prompt for an installing or activating worker state`
4. `reloads on controllerchange after the user pressed reload`
5. `does not reload on controllerchange without a press`
6. `does not reload twice`

### Checks

- **Automated**: `timeout 300 npm run check`. Expect gate green, 46 suites.
- **Human, by reading**: read `app/+html.tsx` and confirm the script renders only when
  `process.env.NODE_ENV === 'production'` and registers `/sw.js` with scope `/`. Read
  `hooks/useServiceWorkerUpdate.ts` and confirm the reload waits for `applyUpdate`,
  `SKIP_WAITING` is posted to the waiting worker, and the old logging effect is gone from
  `app/_layout.tsx`.

### Commit message

```
feat(offline): register the worker from the head and prompt on update

app/+html.tsx emits a production-only inline registration script in the head so
the worker starts installing before the bundle loads. A new web-only hook keeps
the fallback registration, tracks a waiting worker and on the Reload button posts
SKIP_WAITING, then reloads once on controllerchange. Pure guards keep the first
visit's clients.claim() from reloading a new user. UpdateBanner shows the
translated prompt and button with safe-area top.

Gate: typecheck/lint/jest green, 46 suites.
QRSPI: offline-first
```

## 7. Slice S5. Game-photo warming on hub focus

**Goal.** Opening the games hub online once caches the 24 memory and puzzle photos, so both games
draw their pictures offline.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/assetWarm.ts` | create | photo URL derivation and the warm loop |
| `services/__tests__/assetWarm.test.js` | create | 9 jest cases |
| `app/(tabs)/games/index.tsx` | edit | `useFocusEffect` calls `warmGameAssets()` |

### Rules and shapes

- **Module** `services/games/assetWarm.ts` imports only `Image`, `Platform` from `react-native`,
  `MEMORY_PHOTOS` from `./memoryDeck` and `PUZZLE_IMAGES` from `./puzzleTiles`. No SVG, no
  component, no translated string.
- **`gamePhotoUrls(resolve = defaultResolve)`**: for each value of `MEMORY_PHOTOS` and
  `PUZZLE_IMAGES` (24 handles), call `resolve(handle)`; `defaultResolve` is
  `(handle) => Image.resolveAssetSource(handle as unknown as number)`. Keep `uri` when it is a
  non-empty string, dedupe, return the list. On web each handle resolves to
  `/assets/assets/games/<dir>/<name>.<hash>.jpg`; on native a numeric handle may resolve to no URI
  and the list comes back empty.
- **`warmGameAssets(options?)`** returns `Promise<void>` and never rejects. Options, all with real
  defaults, exist for tests: `{ platform = Platform.OS, urls, fetchImpl = fetch, swReady, idle }`.
  - Module-level `warmed` boolean dedupes per session.
  - `if (platform !== 'web' || warmed) return;`
  - `if (typeof navigator !== 'undefined' && navigator.onLine === false) return;` without setting
    `warmed`, so the next hub focus retries.
  - Resolve the worker: `const container = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined`.
    If there is no container or no `container.controller`, return without setting `warmed`. Await
    `swReady ?? container.ready`; re-check `container.controller`; if still null, return unmarked.
  - Defer: `idle ?? ((cb) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(cb) : setTimeout(cb, 0)))`.
    After the idle callback runs, set `warmed = true` and loop over the URLs one at a time:
    `try { await fetchImpl(url, { credentials: 'same-origin' }); } catch {}`. One failed photo must
    not stop the rest. Log one `console.warn` with the failure count if any failed.
  - `requestIdleCallback` and `setTimeout` both work; no timeout value above 0.
- **Hub trigger** in `app/(tabs)/games/index.tsx` inside `GamesHubScreen` (`:340`): import
  `useFocusEffect` from `expo-router`, `useCallback` from `react`, and `warmGameAssets` from
  `@/services/games/assetWarm`. Add
  `useFocusEffect(useCallback(() => { warmGameAssets().catch(() => {}); }, []));` next to the
  existing `useGameProgress()` call. `hooks/useGameProgress.ts:90` shows the pattern in this repo.
- **Budget**: 24 photos, 6,824,054 B (memory 485,263 B, puzzle 6,338,791 B). Word photos and sounds
  are not warmed (see section 0).

### Jest cases

`services/__tests__/assetWarm.test.js`:

1. `gamePhotoUrls lists one url per memory and puzzle photo, 24 unique urls`
2. `gamePhotoUrls drops a handle whose source has no uri`
3. `warmGameAssets does nothing on native`
4. `warmGameAssets waits for the idle callback before fetching`
5. `warmGameAssets fetches every photo once after the worker is ready`
6. `warmGameAssets skips the work when offline and retries on the next call`
7. `warmGameAssets ignores a failed photo and fetches the rest`
8. `warmGameAssets does nothing without a service worker controller`
9. `a second call in the same session issues no fetches`

Use `jest.resetModules()` in a `beforeEach` so the module-level `warmed` flag starts false per
case.

### Checks

- **Automated**: `timeout 300 sh -c 'npx jest services/__tests__/assetWarm.test.js --ci && npm run check'`.
  Expect 9 new tests passing and the gate green.
- **Human, by reading**: read `services/games/assetWarm.ts` and confirm the web-only guard, the
  online check before marking `warmed`, the controller check, the per-photo try/catch and the
  sequential loop. Read `app/(tabs)/games/index.tsx` and confirm the hook runs on focus and
  swallows no throw.

### Commit message

```
feat(offline): warm the game photos when the games hub is opened online

services/games/assetWarm.ts resolves the 24 memory and puzzle photo handles to
web URLs, waits for a controlling service worker, defers through
requestIdleCallback with a setTimeout fallback, and fetches one photo at a time
while ignoring failures. Deduped per session and web only. The games hub calls it
from useFocusEffect.

Gate: typecheck/lint/jest green.
QRSPI: offline-first
```

## 8. Slice S6. Offline Playwright spec, static server, CI step and docs

**Goal.** A browser proves the whole flow against the exported build: online first visit, offline
reload, offline deep link, offline photos. CI runs it as its own step. The docs describe the new
behaviour.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `scripts/serveDist.js` | create | dependency-free CommonJS static server for `dist/` on port 8082 |
| `playwright.offline.config.ts` | create | own config: `testMatch` offline spec, baseURL 8082, webserver exports and serves |
| `playwright.config.ts` | edit | `testIgnore: 'offline.spec.ts'` so the dev-server config never runs it |
| `e2e/offline.spec.ts` | create | 4 tests, own `seedContext` copy |
| `.github/workflows/checks.yml` | edit | new step in `browser-specs` job running the offline config |
| `docs/OFFLINE_FEATURES.md` | edit | rewrite the stale sections to the shipped behaviour and size budget |

### Rules and shapes

- **`scripts/serveDist.js`**: `http.createServer`, `fs`, `path` only. Port from `process.argv[2]`
  or `8082`. Root is `path.resolve('dist')`. Resolve the URL pathname: reject `..`, map `/` to
  `index.html`, try the exact file, then `<path>.html`, then `<path>/index.html`; if none exists
  return 404. Serve `Cache-Control: no-cache` for `/sw.js` and `/manifest.json`, `no-cache` for
  HTML, and a content type from an extension map (`.html`, `.js`, `.json`, `.png`, `.jpg`, `.jpeg`,
  `.ico`, `.ttf`, `.svg`, `.mp3`, `.wav`). Log `[serveDist] listening on http://localhost:<port>`.
  Trailing slashes are served directly, not redirected, so the spec can exercise the worker's
  trailing-slash normalisation. Fail with exit code 1 and a clear message when `dist/index.html` is
  missing.
- **`playwright.offline.config.ts`**: mirrors `playwright.config.ts` (chromium project, reporter
  `html`, `retries: process.env.CI ? 2 : 0`, `failOnFlakyTests: !!process.env.CI`,
  `globalTimeout: 20 * 60 * 1000`, `workers: 1`, `use.baseURL: 'http://localhost:8082'`), with
  `testDir: './e2e'`, `testMatch: 'offline.spec.ts'` and
  ```ts
  webServer: {
    command: 'npm run export:web && node scripts/serveDist.js 8082',
    url: 'http://localhost:8082',
    reuseExistingServer: false,
    timeout: 600 * 1000,
  },
  ```
  The server starts only for this config, so other specs keep running against the dev server with
  no `dist/` present.
- **`playwright.config.ts`**: add `testIgnore: 'offline.spec.ts'` at top level next to `testDir`.
- **`e2e/offline.spec.ts`** copies `seedContext` from `e2e/games.spec.ts:128-162` (localStorage
  clear, `onboardingCompleted`, `userName`, `language: 'en'`, the seven-method `speechSynthesis`
  stub) with the same PlayCounter-free shape for this spec. Helper `waitForPrecache(page)` polls
  `caches.keys()` for a name starting `quizzy-` and `cache.keys()` for an entry ending `.js`.
  Tests:
  1. `install precaches the shell after one online visit`: `page.goto('/')`, await
     `navigator.serviceWorker.ready` and `waitForPrecache`; evaluate the cache keys and assert `/`,
     `/manifest.json`, one `/_expo/static/js/web/entry-` URL and `/icons/icon-192x192.png` are
     present.
  2. `offline reload opens the app and shows the translated offline banner`:
     after `waitForPrecache`, `context.setOffline(true)`, `page.reload()`, assert
     `page.getByText('Offline – using cached data')` is visible and the app text from the home
     screen is present.
  3. `offline deep links open the cached shell with and without a trailing slash`:
     offline, `page.goto('http://localhost:8082/games/memory')` then
     `page.goto('http://localhost:8082/games/memory/')`, asserting
     `page.getByText('Find the matching pairs')` renders each time.
  4. `game photos are available offline after one hub visit`: online, `page.goto('/games')`,
     wait for `caches.open(name)` to hold a key matching `/assets/assets/games/memory/`; set
     offline; `fetch(photoUrl)` inside the page returns `response.ok === true`; then goto
     `/games/memory` and assert at least one drawn `<img>` has `naturalWidth > 0`.
- **CI** `.github/workflows/checks.yml`: in the `browser-specs` job after the game mix step add:
  ```yaml
  - name: Usable offline after one visit
    run: npx playwright test --config=playwright.offline.config.ts --project=chromium --workers=1
  ```
  The config's webServer command runs `npm run export:web` itself, so no separate export step is
  needed. The report upload step already covers `playwright-report/`.
- **Docs** `docs/OFFLINE_FEATURES.md`: rewrite to today's behaviour. Keep the section skeleton.
  Update: Features Added (install precache of the shell, translated banner, warm photos, update
  banner), How It Works (first visit precaches 19 files, 10,276,746 B; reload offline; deep links;
  photos on hub visit, 6,824,054 B), Cache Strategy (install precache, navigation cache-first with
  candidate list, static assets cache-first, version hash from the shell list), Updating the
  Service Worker (install does not wait; the Reload banner posts `SKIP_WAITING`), Changing What
  Gets Cached (edit `scripts/buildSw.js`, 12 MiB cap), Testing (the offline config command, and
  that the dev server never precaches), Limitations (no native scope change, word photos and
  sounds on demand). Remove claims that navigation is network-first.

### Jest cases

None in this slice. The behaviour is asserted by the 4 Playwright tests.

### Checks

- **Automated**: `timeout 1200 npx playwright test --config=playwright.offline.config.ts --project=chromium --workers=1`.
  Expect 4 tests pass. Confirm `ss -ltnp | grep 8081` is empty first; this config uses 8082.
- **Human, by reading**: read `playwright.offline.config.ts` and confirm it is separate from
  `playwright.config.ts`, that `reuseExistingServer` is false and the webServer command builds the
  export before serving. Read `e2e/offline.spec.ts` test 1 and confirm it waits for a cache entry
  rather than a fixed sleep. Read `.github/workflows/checks.yml` and confirm the offline step is
  its own step in `browser-specs`. Skim `docs/OFFLINE_FEATURES.md` for any remaining claim that
  navigation is network-first.

### Commit message

```
test(offline): prove the offline flow in Playwright and document it

Add scripts/serveDist.js and playwright.offline.config.ts, which export the web
build, serve dist/ on port 8082 and run only e2e/offline.spec.ts. The spec proves
the shell precache, an offline reload with the translated banner, offline deep
links with and without a trailing slash, and the warmed game photos loading
offline after one hub visit. The main config ignores the offline spec. CI runs it
as its own browser-specs step, and docs/OFFLINE_FEATURES.md now describes the
shipped flow and size budget.

QRSPI: offline-first
```

## 9. Mutation table

| # | Guard | The one-line revert | The test that must go red |
| --- | --- | --- | --- |
| 1 | `SHELL_MAX_BYTES` cap in `scripts/buildSw.js` | return before the cap check | `rejects a shell over the size cap and names both byte counts` |
| 2 | Missing/duplicated shell piece throws | return `null` instead of throwing | `throws when the entry bundle is missing or duplicated` |
| 3 | Anchored font basenames | drop the `^...$` anchors on the FontAwesome pattern | `ignores the five FontAwesome5 font files when it picks the head FontAwesome` |
| 4 | Marker check in `renderSw` | skip the `includes` check | `renders the template ... and throws when a marker is missing` |
| 5 | Cache version hashed from the list | return a constant string | `derives the cache version from the shell list and changes when the entry hash changes` |
| 6 | Install waits for `addAll` | remove `event.waitUntil(...cache.addAll...)` | offline spec test 1 `install precaches the shell` |
| 7 | Navigation candidate list with trailing-slash trim | drop the trimmed candidate | offline spec test 3 `offline deep links ... trailing slash` |
| 8 | Offline banner translated in de/fi | set a `de` value equal to English | `localeParity.test.js` (identical-to-English case) |
| 9 | Update prompt needs a controller | return `workerState === 'installed'` | `does not prompt on the first install` |
| 10 | Reload needs a button press | return `!reloaded` | `does not reload on controllerchange without a press` |
| 11 | Reload once | drop the `reloaded` condition | `does not reload twice` |
| 12 | Warm dedupe per session | drop the `warmed` flag | `a second call in the same session issues no fetches` |
| 13 | Warm waits for idle | call the loop synchronously | `warmGameAssets waits for the idle callback before fetching` |
| 14 | Warm ignores a failed photo | let the rejection escape the loop | `warmGameAssets ignores a failed photo and fetches the rest` |
| 15 | Warm offline retry | set `warmed = true` before the online check | `warmGameAssets skips the work when offline and retries` |
| 16 | Warm web-only guard | remove the `platform !== 'web'` return | `warmGameAssets does nothing on native` |

## 10. Risk register

| # | Risk | Mitigation |
| --- | --- | --- |
| 1 | `expo export -p web` writes a different file set in a future Expo version and the shell discovery throws in Netlify | Discovery fails loudly at build time with the pattern named; the S1 test pins the fixture shape; update the pattern in `scripts/buildSw.js` and its test together |
| 2 | Shell grows over the cap without a deliberate decision | Build fails over 12 MiB and prints both byte counts; the cap sits in one constant |
| 3 | `process.env.NODE_ENV` is not `'production'` during `expo export` on some Expo version, so the head script is dropped | The offline spec test 1 fails if the head never registers; check `grep -c serviceWorker.register dist/index.html` after the first export |
| 4 | A new deployment's `clients.claim()` reloads a first-time visitor | `shouldShowUpdatePrompt` needs a controller and `applyUpdate` is the only path that posts `SKIP_WAITING`; two jest cases cover the guards |
| 5 | Offline spec flakes on slow CI while the 8.8 MB bundle is precached | The spec polls cache state with `waitForFunction`, never a fixed sleep; the offline config keeps CI retries and `failOnFlakyTests` like the main config |
| 6 | Game-photo warm competes with first game draw | Photos are fetched one at a time after `requestIdleCallback`; a failure is ignored; the hub still draws from the network if the warm has not finished |
| 7 | Hidden offline banner text fails the i18n sweep or the parity check | Both strings exist in en/de/fi with distinct translations; `npm run check` runs parity, and S6 runs after the banner is translated |
| 8 | `dist/` present from a previous build leaks into the offline spec run | The offline config's webServer command runs `npm run export:web` fresh and refuses a reused server |

## 11. Definition of done

From a clean tree on `qrspi/offline-first`, in order:

1. `npm run check` → typecheck 0 errors, lint 0 errors, jest 46 suites passing (44 baseline plus
   `scripts/__tests__/buildSw.test.js` with 9 cases, `services/__tests__/swUpdate.test.js` with 6
   cases, `services/__tests__/assetWarm.test.js` with 9 cases). Paste the printed counts.
2. `timeout 600 npm run export:web` → prints `[buildSw] precache 19 files, 10276746 bytes,
   version <hash>` (bytes vary with the bundle) and writes `dist/sw.js`.
3. `node --check dist/sw.js` → exit 0.
4. `grep -c 'serviceWorker.register' dist/index.html` → 1.
5. `timeout 1200 npx playwright test --config=playwright.offline.config.ts --project=chromium --workers=1`
   → 4 tests passing, with `ss -ltnp | grep 8081` empty beforehand.
6. `timeout 600 npm run check` after the Playwright run, because the offline config wrote
   `playwright-report/` and `dist/` only (both gitignored).

**What no automated test reaches**: the visible position and colours of the update banner in a real
browser (no spec triggers a second deployment), the safe-area inset on a notched device, the
first-paint timing benefit of the head registration, and the Netlify and Android CI deploy steps
themselves. Check those by reading the named lines and, for the banner, by a manual second-deploy
check as described in `docs/OFFLINE_FEATURES.md`.
