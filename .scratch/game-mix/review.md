# Review: game-mix

Diff base: `9111299` (`docs(qrspi): game-mix plan`), 15 effort commits to `7702b69`.
Axes: Standards and Spec. Spec is `.scratch/game-mix/plan.md` plus
`.scratch/game-mix/tree.md` decisions D1 to D9.

## Gate

Command: `timeout 420 npm run check`

Result: exit 0. Typecheck clean, lint clean.
Jest: 58 suites passed, 1027 tests passed, 1 snapshot passed, 10.7 s.
These match the expected counts in the ticket.

## Findings

No CRITICAL and no MAJOR findings. Four MINOR findings, one of them a test gap.

### MINOR-1 (Spec, test gap): Mau-Mau e2e never exercises the Mau button

- File: `e2e/game-mix.spec.ts:539` (test), `:579` (Mau branch);
  target `app/(tabs)/games/maumau.tsx:153-154`.
- What is wrong: The Mau-Mau test derives every human move with `mauPlan` and
  claims to replay `maumau-mau`, but with seed 7 the human never starts a turn
  with two cards. Bot 1 wins after 9 human turns while the human still holds
  two cards. I confirmed this with a Node replay of the same modules:
  `{"winner":1,"humanTurns":9,"mauCount":0,"hand":2}`. The test never clicks
  `maumau-mau` and never checks its disabled state. A mutation that removes
  `!state.mauCalled[HUMAN]` from `canMau` (`app/(tabs)/games/maumau.tsx:153-154`)
  escaped: the test stayed green (mutation-check exit 1).
- Fix: Add a seeded hand or a small second test where the human reaches two
  cards on their own turn. Assert `maumau-mau` is disabled at five cards,
  enabled at two, and disabled after the call. Keep the existing rules jest
  cases. That makes the screen guard load-bearing in the browser.

### MINOR-2 (Standards, disabled-control behaviour): Kniffel cells and dice look live when they are inert

- File: `app/(tabs)/games/kniffel.tsx:226`, `:261-266`;
  rules at `services/games/kniffelRules.ts:115`, `:149-150`, `:263`.
- What is wrong: Every open category cell is a live `Pressable` and shows a
  preview even before the turn's first roll. `applyScore` refuses a score when
  `rollsThisTurn <= 0`, so a tap does nothing. After a score, the cells preview
  the previous turn's dice and still do nothing until the next roll. Likewise
  every die is a button with `onPress={() => handleHold(index)}`, but
  `toggleHold` refuses before the first roll and after the third roll
  (`rollsLeft <= 0`). The controls are functionally disabled but are not
  `disabled` or `aria-disabled` and are not dimmed. The repo a11y rule says a
  disabled control is `aria-disabled` plus dimmed.
- Fix: Disable and dim open cells while `state.rollsThisTurn === 0` or
  `state.finished`, and hide or zero the preview until a roll happened this
  turn. Pass a disabled state or omit `onPress` on `Dice` while
  `rollsThisTurn === 0`, `rollsLeft === 0`, or `finished`.

### MINOR-3 (Standards, a11y label): Mensch screen reads "Die 0" while drawing face 1

- File: `app/(tabs)/games/mensch.tsx:281-284`.
- What is wrong: With no die showing, `Dice` draws the fallback face `1`
  (`value={state.die ?? 1}`), but its label passes `state.die ?? 0`
  (`label={t('kids_game_mensch_die_a11y', { value: state.die ?? 0 })}`). A
  screen reader hears "Die 0", a face that cannot exist, and the spoken label
  disagrees with the drawn face. This happens at game start and after every
  move.
- Fix: Use `state.die ?? 1` in the label to match the drawn face, or add a
  "no die yet" locale key and keep the die hidden or dimmed until a roll.

### MINOR-4 (Standards, inert controls and false comment): Mensch board pieces stay live when they cannot move

- File: `components/games/MenschBoard.tsx:152-153`, `:343-355`;
  `app/(tabs)/games/mensch.tsx:182-190`.
- What is wrong: The board comment says a tap that cannot move answers on the
  hint line. In fact `handlePiece` returns silently on a non-movable piece or
  a bot turn, and it never updates the hint. All 16 pieces are always-enabled
  `Pressable` buttons with no `disabled` or `aria-disabled` state, so they are
  in the tab order and look live during bot turns and when the die is zero or
  cannot move them.
- Fix: Either set a no-move hint when a piece is tapped without a legal move,
  or mark pieces `disabled`/`aria-disabled` and dim them when they cannot
  move, or hide them from the accessibility tree on bot turns. Correct the
  comment in the same change.

Spec note (not a code defect): plan S4 case 2 says "seventeen talon cards".
A 32-card deck minus 15 dealt cards and 1 discard gives 16 talon cards. The
code and the test use 16, which is correct.

## Mutation checks

`node ~/github/pi-qrspi/scripts/mutation-check.mjs --file ... --find ... --replace ... --check 'timeout 300 ...' --timeout 310`

Exit 0 means the mutation was caught. Exit 1 means it escaped. No setup error
(exit 2) occurred. No backup files were left behind.

| # | Family | File | Find -> replace | Check command | Exit | Verdict line |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Progress ids | `services/games/gameProgress.ts` | `kniffel: readLevel(stored.kniffel),` -> `kniffel: readLevel(stored.doppelkopf),` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesProgress.test.js` | 0 | `mutation-check: caught services/games/gameProgress.ts (check exit 1)` |
| 2 | Hub accents / locales | `components/games/theme.ts` | `galgenmaennchen: '#B0BEC5',` -> adds `extra: '#000000',` | `timeout 300 npx jest --ci --runTestsByPath components/games/__tests__/theme.test.js components/locales/__tests__/localeParity.test.js` | 0 | `mutation-check: caught components/games/theme.ts (check exit 1)` |
| 3 | Dice module | `services/games/dice.ts` | `const clamped = Math.min(Math.max(index, 0), DIE_FACES.length - 1);` -> `const clamped = index;` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesDice.test.js` | 0 | `mutation-check: caught services/games/dice.ts (check exit 1)` |
| 4 | Mau-Mau rules | `services/games/mauMauRules.ts` | `hands[victim].push(...drawMany(talon, discard, DRAW_COUNT));` -> `void victim;` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesMauMauRules.test.js` | 0 | `mutation-check: caught services/games/mauMauRules.ts (check exit 1)` |
| 5 | Kniffel bonus | `services/games/kniffelRules.ts` | `upper >= UPPER_BONUS_THRESHOLD` -> `upper > UPPER_BONUS_THRESHOLD` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesKniffelRules.test.js` | 0 | `mutation-check: caught services/games/kniffelRules.ts (check exit 1)` |
| 6 | Kniffel full house | `services/games/kniffelRules.ts` | strict `pattern.length === 2 && ...` -> also accepts `pattern.length === 1` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesKniffelRules.test.js` | 0 | `mutation-check: caught services/games/kniffelRules.ts (check exit 1)` |
| 7 | Mensch three sixes | `services/games/menschRules.ts` | `const SIX_LIMIT = 3;` -> `const SIX_LIMIT = 4;` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesMenschRules.test.js` | 0 | `mutation-check: caught services/games/menschRules.ts (check exit 1)` |
| 8 | Mensch capture | `services/games/menschRules.ts` | `? { ...piece, pos: -1 }` -> `? { ...piece, pos: piece.pos }` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesMenschRules.test.js` | 0 | `mutation-check: caught services/games/menschRules.ts (check exit 1)` |
| 9 | Stadt Land Fluss letter | `services/games/stadtLandFlussRules.ts` | `const clamped = Math.min(Math.max(index, 0), SLF_LETTERS.length - 1);` -> `const clamped = index;` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesStadtLandFlussRules.test.js` | 0 | `mutation-check: caught services/games/stadtLandFlussRules.ts (check exit 1)` |
| 10 | Stadt Land Fluss score | `services/games/stadtLandFlussRules.ts` | remove `&& normaliseAnswer(answers[category]).length > 0` guard | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesStadtLandFlussRules.test.js` | 0 | `mutation-check: caught services/games/stadtLandFlussRules.ts (check exit 1)` |
| 11 | Galgenmaennchen sixth miss | `services/games/galgenmaennchenRules.ts` | `misses >= HANGMAN_LIVES` -> `misses > HANGMAN_LIVES` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesGalgenmaennchenRules.test.js` | 0 | `mutation-check: caught services/games/galgenmaennchenRules.ts (check exit 1)` |
| 12 | Galgenmaennchen repeat guess | `services/games/galgenmaennchenRules.ts` | `if (state.guessed.includes(guess)) {` -> `if (false) {` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesGalgenmaennchenRules.test.js` | 0 | `mutation-check: caught services/games/galgenmaennchenRules.ts (check exit 1)` |
| 13 | Screen: Galgenmaennchen tile disabled | `app/(tabs)/games/galgenmaennchen.tsx` | `const off = guessed \|\| state.phase !== 'playing';` -> `const off = state.phase !== 'playing';` | `timeout 300 npx playwright test e2e/game-mix.spec.ts --project=chromium --workers=1 -g "Galgenmaennchen shows"` | 0 | `mutation-check: caught app/(tabs)/games/galgenmaennchen.tsx (check exit 1)` |
| 14 | Component/screen: Dice held state | `components/games/Dice.tsx` | Pressable `aria-selected={held}` -> `aria-selected={false}` | `timeout 300 npx playwright test e2e/game-mix.spec.ts --project=chromium --workers=1 -g "Kniffel rolls"` | 0 | `mutation-check: caught components/games/Dice.tsx (check exit 1)` |
| 15 | Screen: Mau-Mau `canMau` guard | `app/(tabs)/games/maumau.tsx` | remove `&& !state.mauCalled[HUMAN]` | `timeout 300 npx playwright test e2e/game-mix.spec.ts --project=chromium --workers=1 -g "Mau-Mau deals"` | 1 | `mutation-check: ESCAPED app/(tabs)/games/maumau.tsx (check exit 0)` |

Baseline proof for the Playwright check: `timeout 300 npx playwright test
e2e/game-mix.spec.ts --project=chromium --workers=1 -g "Galgenmaennchen shows"`
passed unmutated in 37.4 s (exit 0), before mutation 13 ran.

## What the review could not prove

- I ran only three filtered `e2e/game-mix.spec.ts` tests (Galgenmaennchen,
  Kniffel, Mau-Mau). I did not run the Mensch or Stadt Land Fluss tests, the
  hub best-line test, `e2e/games.spec.ts`, `e2e/games-a11y.spec.ts`, or
  `e2e/i18n-coverage.spec.ts`. Contrast and fit results for the new screens are
  taken from the slice runs, not measured again here.
- I did not run `npm run coverage` or any native iOS/Android check. Stadt Land
  Fluss keyboard behaviour on device, and the visual quality of the drawn
  dice, board and gallows beyond code reading, stay unproven.
- I checked the house rules against D2, D3 and D8 and found no rule error.
  The Mensch goal-cell stacking exception is deliberate and required so four
  pieces can finish; the jest case pins it.
- I checked every rule module for purity, seeded randomness and deterministic
  bots by reading, not with a runtime scanner. The gate's asset guard and
  suite count confirm the jest side.
- `docs/GAME_MIX.md` line references were spot-checked, not verified one by
  one for all 202 lines.

## Verdict

PASS. Gate is green at 58 suites and 1027 tests. No CRITICAL and no MAJOR
findings. Four MINOR findings, one of which is the escaped Mau-Mau e2e
mutation. The rules, metrics, i18n parity, determinism and timer cleanup
match the plan and tree decisions.

## Fixes landed

All four MINOR findings were fixed on `qrspi/game-mix`:

| Commit | Findings fixed | Check |
| --- | --- | --- |
| `60a27de` | MINOR-1 (Mau-Mau e2e covers the Mau button at disabled/enabled/called; the `!state.mauCalled[HUMAN]` mutation is now caught) | Playwright game-mix spec 8 passed, gate 1027 tests |
| `4b180a9` | MINOR-2 (Kniffel cells and dice disabled and dimmed while inert, preview hidden before a roll), MINOR-3 (Mensch die label matches drawn face), MINOR-4 (Mensch blocked-piece hint + comment corrected) | gate 1027 tests, Kniffel/Mensch Playwright checks |

## Cost

Stage labels are a `heuristic` (from harness-cost.mjs, game-mix children only).

| Stage | children | turns | total tokens | cacheRead share | cost |
| --- | --- | --- | --- | --- | --- |
| research | 4 | 146 | 7783484 | 96.5% | $0.182 |
| plan | 1 | 34 | 3608419 | 95.6% | $0.140 |
| implement | 15 | 500 | 39703062 | 96.5% | $1.070 |
| fix | 2 | 67 | 3599974 | 95.6% | $0.113 |
| review | 1 | 58 | 8766549 | 97.7% | $0.172 |
| other | 0 | 0 | 0 | 0.0% | $0.000 |
