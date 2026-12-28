# Offline-first: usable after one online visit

- **Slug**: offline-first
- **Tier**: full
- **Critical**: no
- **Stage**: Research

## What the owner asked

> "check how to improve the app to make it easily useable offline as well"

Audit written to `~/gdrive-mount/notes/quizzy-offline-audit.md` (2026-12-28).
Owner chose P0 + P1 + P2 from the audit's prioritised list.

## Evidence from the audit (already gathered, do not re-derive)

- Web export: `dist/` 322 files, 32.98 MB; 48 static route HTML files; one
  hashed JS bundle 8.44 MB; hashed assets under `dist/assets/...`.
- `public/sw.js:5-8`: install handler precaches nothing (logs and
  `skipWaiting`). A first visit leaves `caches` empty; offline reload shows the
  inline dead-end page (`public/sw.js:109`). Measured: 0 cache entries after
  first visit; 6 entries after one online reload.
- Navigation: network-first with exact-URL match then `/` fallback
  (`public/sw.js:85-117`); static assets cache-first by extension list
  (`:120-145`).
- Registration: `app/_layout.tsx:53-83`, after `window.load`; update check only
  logs.
- `components/OfflineIndicator.tsx` exists but is not mounted; its two strings
  at `:69` are hardcoded English.
- `hooks/useOfflineDetection.ts` exists.
- Game photos (`assets/games/memory` 0.6 MB, `assets/games/puzzle` 7.0 MB) are
  fetched on demand and are missing offline after a first visit.
- No `e2e/` spec covers offline behaviour.
- Native: assets are bundled in the binary, quizzes are in the JS bundle
  (`components/Quizprovider.tsx:90-94`), `expo-updates` URL in `app.json`.

## Questions research must answer

R1. Where exactly the precache list can be injected in the build: `netlify.toml`
    build command is `npx expo export -p web`, publish `dist`; is there an npm
    script step or post-export hook we can add (`package.json` scripts), how are
    `public/*` files copied to `dist/` (does a file written to `dist/sw.js`
    survive), and what is the exact list of shell files to precache (index.html,
    48 route HTML files, manifest, icons, the hashed entry JS, fonts) with a
    script that discovers hashed names from `dist/`. Total bytes.
R2. How to register the service worker before first paint given
    `web.output: "static"` and `app/+html.tsx` (can an inline script in the head
    register it, what CSP or build steps apply), and how to serve route HTML
    from cache before the `/` fallback (`public/sw.js:98-107`), including
    trailing slash handling; how does the static export name route files
    (`games/memory.html` vs `games/memory/index.html`)?
R3. Where `OfflineIndicator` should mount in `app/_layout.tsx` (provider order,
    theme, safe area) and which locale keys exist or are needed in
    `components/locales/{en,de,fi}.json` (parity test), and how
    `useOfflineDetection` behaves (events, initial state).
R4. Game-asset warming: how the app could prefetch the 24 game photos while
    online (existing asset handle modules `services/games/memoryDeck.ts`,
    `puzzleTiles.ts`, the `Image.prefetch` or fetch API in RN web), and where
    to trigger it (hub focus? game screen mount? idle callback). Size budget.
R5. Test conventions for a new `e2e/offline.spec.ts`: how Playwright is
    configured (`playwright.config.ts`, own server on 8081, `reuseExistingServer:
    false`), how to simulate offline (context.setOffline / route abort), how
    other specs stub speechSynthesis and seed localStorage, and how CI runs
    Playwright (`.github/workflows/checks.yml`).
R6. Update prompt: how `registration` update flow works today
    (`app/_layout.tsx:68-74`), what a user-visible prompt needs (toast/banner
    pattern existing in the app), and whether a reload on `controllerchange` is
    safe.
