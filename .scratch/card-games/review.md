# Review: card-games

- **Effort**: `card-games`, branch `qrspi/card-games`
- **Diff base**: `593c649` (merge base), reviewed through `07b76e6`, 14 commits (13 slices plus plan and docs)
- **Spec**: `.scratch/card-games/tree.md` (D1 to D18), `.scratch/card-games/plan.md`
- **Reviewer**: independent Review child, read only; the only file written is this one
- **Axes**: Spec (tree/plan conformance) and Standards (repo conventions and the Fowler smell baseline)
- **Date**: 2026-12-08

## Gate

- `timeout 420 npm run check` exited 0: typecheck, lint and jest pass.
- Jest counts: **52 suites passed, 52 total; 933 passed, 933 total**; 1 snapshot passed; 5.487 s. This matches the plan's arithmetic (52 suites, 933 tests).
- `node scripts/checkCardDeck.js` exited 0: `56 cards, 593820 bytes, aspect 0.7143` (output under 900,000 bytes, 56 files present).
- Playwright specs (`e2e/cards.spec.ts`, `e2e/games.spec.ts`, `e2e/games-a11y.spec.ts`, `e2e/i18n-coverage.spec.ts`) were **not run**; they need the web server and port 8081. See "What the review could not prove".
- Working tree after the review: code paths clean (`git status --porcelain -- services components app e2e docs` prints nothing).

## Findings

### MAJOR 1. Skat Schneider and Schwarz announcements are limited to Hand games

- **Axis**: Spec (tree D3 "full standard rules", D13 contracts list)
- **Where**: `services/games/skatRules.ts:484` and `:491` (`(contract.hand || (!contract.schneider && !contract.schwarz))`), `app/(tabs)/games/skat.tsx:855` (chips shown only when `draft.hand`), codified in `docs/CARD_GAMES.md:49`, and pinned as if intended in `services/__tests__/gamesSkatRules.test.js:669-674`.
- **What is wrong**: Standard Skat lets the declarer announce Schneider or Schwarz in a normal (non-Hand) suit or Grand game. D13 lists "Hand" and "Schneider/Schwarz" as separate contract features, and D3 says full standard rules. The module header at `skatRules.ts:25-26` invents a restriction that neither tree.md nor plan.md decided. The game therefore cannot play announced Schneider or Schwarz unless the human first toggles Hand, and the test at line 669 asserts the invented rule instead of D13.
- **Fix**: Drop the `(contract.hand || ...)` guard in `isValidDeclaration`. In `skat.tsx`, show the Schneider and Schwarz chips whenever `draft.kind !== 'null'` and remove the Hand gate on `contractExtraRow` (reserve one more chip row in `SKAT_CHROME` accordingly). Change the test to expect a non-Hand declaration with `schneider: true` to be accepted. Update `docs/CARD_GAMES.md:49`.

### MAJOR 2. Doppelkopf reveals hidden Re/Kontra parties to the human and to the bots from play start

- **Axis**: Spec (tree D16 Normalspiel; hidden party assignment)
- **Where**: `app/(tabs)/games/doppelkopf.tsx:475-481` (`showSeatParties = state.phase !== 'announce'`, then `role: showSeatParties ? partyLabel(state.parties[seat]) : undefined` for every seat), `services/games/doppelkopfRules.ts:802-804` (bots evaluate partner wins from `state.parties` for any seat, e.g. `partyOf(state, currentWinner) === partyOf(state, seat)`).
- **What is wrong**: In a Doppelkopf Normalspiel, a player knows only their own party (Kreuz-Dame in hand) unless Re or Kontra is announced. The screen paints every seat's party badge as soon as the announce phase ends, even when nobody announced. The bots also know all four parties from trick one and dump points to a partner they have not identified. The plan S11 says "the Re/Kontra party badge on each seat once known"; the code reads "known" as "announce phase over". This removes the information asymmetry D16's rules and Ansagen rely on.
- **Fix**: Reveal a seat's party only when its side announced Re or Kontra (store the announced side or a `revealed` set), or keep parties private to the human's own seat and the end-of-round panel. For bots, pass only the announcing side plus the bot's own party into `botMove` so `partnerWinning` uses announced information or its own party. Update the header comment at `doppelkopfRules.ts:68-70` and the plan note.

### MINOR 1. Doppelkopf Continue cancels pending bot announcements

- **Axis**: Spec (plan S11 bot announcements on the 700 ms timer)
- **Where**: `app/(tabs)/games/doppelkopf.tsx:339-361` (`handleContinue` calls `clearBotTimer()` at line 343 and switches phase to `play`), against the effect at `:231-260` that schedules one bot announcement per `BOT_DELAY_MS`. `e2e/cards.spec.ts:451-454` relies on pressing Continue immediately, so the bots never announce there.
- **What is wrong**: If the human presses Continue within 700 ms of a bot being due to announce, the pending timer is cleared and the bot announces nothing. The bot heuristic (Re with 7+ trumps or both Dullen, Kontra with 4+ trumps and two aces) is therefore skipped at the human's discretion, and the announcement phase is not a finished phase.
- **Fix**: In `handleContinue`, first apply any pending announcement from `nextBotAnnouncement(current)` (or refuse Continue while a bot announcement is pending), then continue. Add a rule-module test that the bots' announcement queue drains before play starts.

### MINOR 2. Doppelkopf Re-announcement threshold 121 is not pinned by the test

- **Axis**: Standards (test strength; mutation M11 escaped)
- **Where**: `services/__tests__/gamesDoppelkopfRules.test.js:387-404`; code at `services/games/doppelkopfRules.ts:574`.
- **What is wrong**: Changing `fulfilled: rePoints >= 121` to `>= 120` leaves the whole suite green. The test checks a Re announcement at 121 (value 2) and at 120 (winner Kontra, value 1), but at 120 the card-point winner is already Kontra, so the threshold change cannot alter the winner or value asserted there. The test name claims to pin 121; it pins one side of the boundary only.
- **Fix**: Add a case where the Re announcement's own check decides the winner despite the card-point base: Re has 120 points and Kontra announced Kontra (or a missed Absage), so with threshold 121 both sides miss and card points give Kontra, while with threshold 120 Re's announcement is fulfilled and Re wins. That fails on the mutant.

### MINOR 3. Rommé screen does not sort the hand and does not highlight legal moves (D14)

- **Axis**: Spec (tree D14 shared table UX)
- **Where**: `app/(tabs)/games/romme.tsx:548-578` (no sort control; only the contextual action button) and `:557` (`playableIds={selectedIds}`).
- **What is wrong**: D14 requires "sort buttons (suit/trump order)" and "legal moves are highlighted, not dimmed" for the shared table UX. Skat and Doppelkopf both implement both. Rommé has no sort toggle, and the gold ring from `CardHand` marks the selected cards instead of the cards that are legal now (cards fitting a meld or completing one). The `CardFace` ring is documented as the playable ring (`CardFace.tsx:29-31`), so Rommé reuses the token for selection.
- **Fix**: Add a suit-order sort toggle (44 pt, `aria-pressed`, like `skat.tsx:695-717`) and pass the legal card ids (for example cards that appear in `humanLayoffs`, or cards that make a valid meld with the selection) to `playableIds`; mark selection only by the lift and `selectedId`.

### MINOR 4. Rommé UI cannot discard one card that fits a meld, and cannot choose among several meld targets

- **Axis**: Spec (D12 rules: discard one card; lay off optionally)
- **Where**: `app/(tabs)/games/romme.tsx:272-286` (`actionKind` has one value; a single selected card that fits a meld sets `'layoff'` and never offers `'discard'`) and `:276-282` (`humanLayoffs.find(...)` takes the first meld only).
- **What is wrong**: After the first meld, selecting a single card that can be laid off forces the layoff action; the player cannot discard that card, although D12 allows any discard. If the card fits more than one meld, no target choice is offered.
- **Fix**: Give the player separate Discard and Lay off actions for the single-card selection, or a chip that toggles the intent; if a card fits several melds, let the player pick the meld (for example one chip per meld index).

### MINOR 5. `firstTurnMelded` is written and never read; the hand-rommé test ignores it

- **Axis**: Spec (D12 hand-rommé "before anyone melded") and Standards (Speculative Generality / dead state)
- **Where**: `services/games/rommeRules.ts:87` (field), `:448`, `:554-561` and `:598-604` (written), `:669` (`const handRomme = winner === vorhand && state.discards.length <= 1;`); the only test that reads it checks the initial `false` at `services/__tests__/gamesRommeRules.test.js:64`.
- **What is wrong**: D12 says a hand-rommé is going out on the first turn "before anyone melded". The module tracks `firstTurnMelded`, then decides the double from `discards.length <= 1` alone, so the field never influences scoring. Either the field is dead state, or the rule reading ignores "before anyone melded" (Vorhand can meld and go out on turn one and still get the double). The header at `rommeRules.ts:49-52` states the discards reading, but tree D12 is the binding text.
- **Fix**: Decide one reading. If "before anyone melded" stands, use `!state.firstTurnMelded` in `handRomme` and pin both sides with a test. If the discards reading is what the effort wants, remove `firstTurnMelded` from `RommeState` and the writer blocks, and record the reading in `docs/CARD_GAMES.md`.

### MINOR 6. Tricks and opponent backs use raw or untranslated accessibility labels

- **Axis**: Spec (tree end state "Everything is i18n'd", D9)
- **Where**: `components/games/cards/CardTable.tsx:147` (`label={`${seat.name} ${cardIndex + 1}`}`), `:216` and `:249` (`label={played.card.face}`).
- **What is wrong**: Hand cards use the screen's translated `cardLabel` (rank plus localized suit). Trick cards and the last-trick strip label every card with the raw face id (`AS`, `10H`, `1J`, `2J`), so a screen reader in de or fi reads the id, not "Ass Pik". Opponent backs get a name plus a number. The `CardTable` API has no label hook, so no screen can fix it.
- **Fix**: Add a `labelFor: (card: Card) => string` prop to `CardTable` (or accept `PlayedCard.label`) and pass the screen's `cardLabel`; give backs a translated key such as `kids_game_card_back` with the seat name.

### MINOR 7. `CardFace` duplicates the gold token and keeps a stale comment

- **Axis**: Standards (Duplicated Code, stale comment)
- **Where**: `components/games/cards/CardFace.tsx:20-25` (`PLAYABLE_RING_GOLD = '#F1D589'`, comment says the felt tokens "gain `GOLD` in the next slice"), against `components/games/theme.ts:26` (`export const GOLD = '#F1D589'`), added in S4 and imported by `CardTable.tsx:17`.
- **What is wrong**: The token now exists in `theme.ts`; `CardFace` still holds a local copy and a comment that describes a slice that has already landed. A colour change in one place would leave the playable ring behind.
- **Fix**: Import `GOLD` from `@/components/games/theme` and delete the local constant and comment.

### MINOR 8. The Playwright face/back check asserts its own constants

- **Axis**: Standards (test strength)
- **Where**: `e2e/cards.spec.ts:147` (`expect(facePrefix).not.toBe(backPrefix);`).
- **What is wrong**: `facePrefix` and `backPrefix` are two local constant strings (`skat-hand-card-` and `skat-table-back-`); the assertion cannot fail and proves nothing about the page. D18's "a face and a back differ" is only partly covered by the two locators and the `startsWith` checks.
- **Fix**: Delete the line, or compare the actual element attributes (`faceId` and `backId`) and assert they are distinct and match different prefixes.

### MINOR 9. `docs/CARD_GAMES.md` Skat deal sequence is missing one round

- **Axis**: Spec (plan S13 docs match code)
- **Where**: `docs/CARD_GAMES.md:44` ("deal 3-3-3-2-4-4-3-3-3") against `services/games/skatRules.ts:378-388` (3 each, skat 2, 4 each, 3 each = 3-3-3-2-4-4-4-3-3-3).
- **What is wrong**: The documented sequence sums to 29 cards and omits the third 4-card packet. A maintainer reading the doc beside the code sees a disagreement.
- **Fix**: Change the doc to `3-3-3-2-4-4-4-3-3-3`.

### MINOR 10. `CardTable`'s `lastTrick` prop is always `null` at every call site

- **Axis**: Standards (Speculative Generality / dead parameter)
- **Where**: `app/(tabs)/games/skat.tsx:744`, `app/(tabs)/games/romme.tsx:540`, `app/(tabs)/games/doppelkopf.tsx:608` all pass `lastTrick={null}`; `components/games/cards/CardTable.tsx:46`, `:72`, `:87` keeps the prop and falls back to `tricks[tricks.length - 1]`.
- **What is wrong**: The prop exists, the component handles it, and no caller can ever pass a value. The last-trick strip always comes from the fallback path.
- **Fix**: Drop the prop and keep the fallback, or pass the value from a real "review last trick" control.

### MINOR 11. Card-screen scaffolding is copied three times

- **Axis**: Standards (Duplicated Code)
- **Where**: `app/(tabs)/games/skat.tsx:72-76`, `:228-234`, `:989-1024`; `app/(tabs)/games/romme.tsx:76-80`, `:172-178`, `:630-661`; `app/(tabs)/games/doppelkopf.tsx:75-79`, `:185-191`, `:710-745`.
- **What is wrong**: `HAND_CARD_MAX`, `HAND_GAP`, `handHeightFor`, `handWidthFor`, `CONTROL_HEIGHT`, `CONTROL_GAP`, the rules/HUD/hint height constants and the `control`/`chip`/`controlLabel` styles are identical in the three screens. A change to the hand width cap or the chip height needs three edits.
- **Fix**: Move the shared hand width helper and the control styles into a small shared module under `components/games/cards/` (for example `cardScreen.ts`), leaving each screen with only its own chrome sum and colour.

## Mutation checks

Base tree clean before each run; `mutation-check.mjs` restores the file after the check. Exit 0 means the mutation was caught; exit 1 means it escaped; exit 2 is a setup error.

| # | Slice family | File | Mutation (find -> replace) | Check command | Exit | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | Card deck model | `services/games/cardDeck.ts` | ``id: copy === 0 ? face : `${face}#${copy + 1}`,`` -> `id: face,` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesCardDeck.test.js` | 0 | caught (check exit 1) |
| M2 | Card layout and geometry | `services/games/cardLayout.ts` | `return Math.max(Math.min(step, Math.floor(cardWidth)), 0);` -> `return Math.floor(cardWidth);` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesCardLayout.test.js` | 0 | caught (check exit 1) |
| M3 | Skat rules | `services/games/skatRules.ts` | `return followers.length > 0 ? followers : [...hand];` -> `return [...hand];` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesSkatRules.test.js` | 0 | caught (check exit 1) |
| M4 | Rommé rules | `services/games/rommeRules.ts` | `if (first && meldValue(picks) < 40) {` -> `if (first && meldValue(picks) < 39) {` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesRommeRules.test.js` | 0 | caught (check exit 1) |
| M5 | Doppelkopf rules | `services/games/doppelkopfRules.ts` | `return 100;` -> `return 75;` (Dulle rank) | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesDoppelkopfRules.test.js` | 0 | caught (check exit 1) |
| M6 | GameIds and points metric | `services/games/gameProgress.ts` | `result.bestPoints === undefined \|\| points > result.bestPoints` -> `... points < result.bestPoints` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesProgress.test.js` | 0 | caught (check exit 1) |
| M7 | Locale parity | `components/locales/de.json` | `"kids_game_group_cards": "Kartenspiele"` -> `"kids_game_group_cards": "Card games"` | `timeout 300 npx jest --ci --runTestsByPath components/locales/__tests__/localeParity.test.js` | 0 | caught (check exit 1) |
| M8 | Card components / art map | `components/games/cards/cardArt.ts` | `'2B': TwoB,` -> removed | `timeout 300 npx jest --ci --runTestsByPath components/games/cards/__tests__/cardArt.test.js` | 0 | caught (check exit 1) |
| M9 | Skat overbid | `services/games/skatRules.ts` | `const loss = 2 * lowestMultipleAtLeast(base, bidValue);` -> `const loss = lowestMultipleAtLeast(base, bidValue);` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesSkatRules.test.js` | 0 | caught (check exit 1) |
| M10 | Skat skat points at settlement | `services/games/skatRules.ts` | `const declarerPoints = state.points[declarer] + skatPoints;` -> `const declarerPoints = state.points[declarer];` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesSkatRules.test.js` | 0 | caught (check exit 1) |
| M11 | Doppelkopf Re announcement threshold | `services/games/doppelkopfRules.ts` | `fulfilled: rePoints >= 121,` -> `fulfilled: rePoints >= 120,` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesDoppelkopfRules.test.js` | 1 | **ESCAPED** (check exit 0), see Finding MINOR 2 |
| M12 | Rommé hand-rommé double | `services/games/rommeRules.ts` | `const multiplier = handRomme ? 2 : 1;` -> `const multiplier = 1;` | `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesRommeRules.test.js` | 0 | caught (check exit 1) |

Every slice family named in the review brief has at least one caught mutation except the one threshold above.

## What the review could not prove

- **Playwright specs were not run.** `e2e/cards.spec.ts`, `e2e/games.spec.ts`, `e2e/games-a11y.spec.ts` and `e2e/i18n-coverage.spec.ts` need a free port 8081 and a web build. D18's "face and back draw with non-zero boxes" was verified here only by reading the spec, not by rendering.
- **a11y measured pixels and disabled-control checks.** The new `skat`, `romme` and `doppelkopf` rows cover only the opening state of each screen (`body`, the turn line, `romme-seat-2`). Mid-game states (contract chips, discard selection, announcement chips, result panels) and card SVG text have no measured rows in the diff. The claim that they clear contrast is untested here.
- **i18n sweep and de/fi values.** Jest locale parity passed and the mutation M7 was caught. Whether every screen string appears in de and fi and stays untranslated nowhere was not proven, because `e2e/i18n-coverage.spec.ts` did not run.
- **Real-device card rendering.** Shadows, fan transforms, `transformOrigin: '50% 150%'` and the felt gradient were checked in code and types only, not on a phone.
- **Bot strength and fun.** No simulated rounds were played beyond the e2e derivations; whether the heuristic bots play sensibly was not judged.
- **The e2e determinism assumption.** `e2e/cards.spec.ts` derives human plays by replaying the bots through the rule modules. The derivation is sound only if the page applies the same moves in the same order, which the gate cannot confirm without Playwright.
- **`docs/CARD_GAMES.md` line references.** The doc's `path:line` citations were spot-checked, not all verified; the deal sequence error in MINOR 9 shows at least one drifted claim.

## Verdict

The effort meets its gate with 52 suites and 933 tests, the deck audit passes, and seven of the eight slice families resist their mutations. One mutation escaped: the Doppelkopf Re-announcement threshold of 121 is not pinned by its test. The code is well split into pure rule modules and screens that only hold view state, and the rules for D12 and D16 match the tree except in two places. Two MAJOR findings block a clean sign-off: Skat forbids Schneider and Schwarz announcements outside Hand games, against D3/D13 and standard rules, and Doppelkopf reveals every seat's hidden Re/Kontra party to the human and the bots from play start. Eleven MINOR findings cover the Doppelkopf Continue race, Rommé's missing sort and legal-move highlighting and its discard limitation, dead `firstTurnMelded` state, untranslated card labels, a duplicated gold constant, one tautological e2e assertion, a dead `lastTrick` prop, three-way screen duplication, and a doc deal-sequence typo. Fix the two MAJOR items and MINOR 1 and 2, then re-run the gate and the Doppelkopf threshold mutation.

## Fixes landed

All 13 findings were fixed by six fix children on `qrspi/card-games`, each with its own check run:

| Commit | Findings fixed | Check |
| --- | --- | --- |
| `a3a4dd2` | MAJOR 1 (Skat Schneider/Schwarz outside Hand), MINOR 9 (deal sequence doc) | skat jest + `npm run check` |
| `deb9907` | MAJOR 2 (Doppelkopf party secrecy, bots use announced knowledge), MINOR 1 (Continue drains bot announcements) | doppelkopf jest + gate + cards spec |
| `177ee77` | MINOR 2 (Re 121 threshold pinned), MINOR 5 (hand-rommé reading pinned) | jest 52 suites, 937 tests |
| `87d80f3` | MINOR 3 (Rommé sort + legal rings), MINOR 4 (Rommé discard vs lay off, meld target chips) | gate + cards spec + a11y spec |
| `c7d75c7` | MINOR 6 (translated card labels in CardTable), MINOR 7 (GOLD token), MINOR 10 (dead lastTrick prop) | gate + Playwright |
| `f746c1f` | MINOR 8 (Playwright face/back assertion on real attributes), MINOR 11 (shared cardScreen helpers) | gate 52 suites, 937 tests + cards spec |

Escaped mutation M11 (`>= 121` to `>= 120`): now caught, jest exit 1 on the new
Re-120 case. Final gate: 52 suites, 937 tests, all green.

## Cost

Stage labels are a `heuristic` (from harness-cost.mjs).

| Stage | children | turns | total tokens | cacheRead share | cost |
| --- | --- | --- | --- | --- | --- |
| research | 5 | 182 | 11096970 | 96.8% | $0.261 |
| plan | 1 | 22 | 1687345 | 93.7% | $0.090 |
| implement | 13 | 483 | 39314813 | 96.5% | $1.210 |
| fix | 6 | 140 | 5918228 | 94.9% | $0.213 |
| review | 1 | 61 | 8442813 | 97.6% | $0.160 |
| other | 1 | 33 | 1521927 | 97.6% | $0.030 |
