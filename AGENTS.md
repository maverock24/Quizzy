# Quizzy

- **Before committing:** `npm run check` runs typecheck, lint and unit tests. It is green; keep it green.
- **Before any browser or Playwright work:** read `~/.pi/agent/projects-memory/Quizzy/MEMORY.md` (captured traps and invariants) **and `docs/environment.md`** (this machine: no audio output, downloads only through the agent Chrome, the Kokoro paths, the dev server and the speech-synthesis stub). What used to be inlined here about `window.speechSynthesis` was wrong and now lives there, corrected: stub it, never delete it.
- **For any user-visible text:** `components/locales/{en,de,fi}.json` are the source of truth, `components/locales/__tests__/localeParity.test.js` enforces parity between them, and `npx playwright test e2e/i18n-coverage.spec.ts` sweeps every screen for text still in English.
- **For colour, contrast or a disabled control:** `npx playwright test e2e/games-a11y.spec.ts --workers=1` measures rendered pixels and fails on text under 4.5:1, a meaningful mark under 3:1, or a control that is disabled while still looking live. It runs in CI.
- **Quiz, essay and glossary data** (`assets/quizzes_*.json`, `assets/essays_*.json`, `assets/glossary.json`) is content rather than interface, and is out of scope for translation work.
