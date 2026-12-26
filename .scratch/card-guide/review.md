# Review: card-guide (842ec92..HEAD, 8 commits)

## Gate

`timeout 420 npm run check` on 2026-12-26, branch `qrspi/card-guide`, HEAD `b42234e`:

- typecheck: clean
- lint: clean
- test:ci: `Test Suites: 60 passed, 60 total`, `Tests: 1045 passed, 1045 total`, `Snapshots: 1 passed`, 5.7 s.

That matches the plan's expected 60 suites and 1045 tests.

## Findings

### MAJOR

1. **Peek scrim lets taps through to the live board** (`components/games/GamesScreenShell.tsx:113-121`, `components/games/cards/CardPeek.tsx:48-72`).
   The overlay layer and its column both set `pointerEvents="box-none"`. Only the panel itself captures
   taps; the darkened scrim passes every tap to the ScrollView and cards underneath. While the peek
   is open, the body is `aria-hidden` (screen reader safe) but still pointer-active, so a tap on the
   scrim can select another card or press a move control. D9 says the peek never plays or deselects
   a card, and the plan states the shell "already ... blocks body taps", which `box-none` does not.
   Fix: wrap the overlay panel in a full-size `Pressable`/`View` with default `pointerEvents`
   (dismiss on scrim tap, or at least absorb the touch) instead of `box-none` on the overlay layer.

### MINOR

2. **Width-floor assertion is loosened by fan rotation** (`e2e/cards.spec.ts:544-571`).
   The test reads `getBoundingClientRect().width` from rotated card faces (fan up to ±5°). A 64 px
   card at 5° measures about 72 px wide, so a regression to ~57 px card width still passes the
   `>= 64` floor. D7 asked to measure the rendered card width. Use `offsetWidth`/the layout style
   width, or subtract the rotation, to hold the real 64 px floor.

3. **Skat chrome exceeds the plan's S4 rule by 32 px** (`app/(tabs)/games/skat.tsx:85-99, 358-368`).
   S4 said to add only `CARD_EVENT_HEIGHT` (20) to the S3 base (plan: 224 + 20 = 244). The
   implementation adds `HUD_WRAP_HEIGHT` (32) as well, giving 276 and taking 32 px from the hand's
   height budget. The hand then shrinks earlier on short viewports, and the fit test is Playwright
   only, not in the gate. Justify with a measured 375x667 reading or drop it.

4. **Mau-Mau peek is unreachable for a normal card** (`app/(tabs)/games/maumau.tsx:221-225, 525-537`).
   `selected` is set only when a Jack is tapped (`setPendingCard(card); setSelected(id)`); a normal
   tap plays the card immediately. `maumau-peek-open` renders only when `selected !== null`, so the
   only enlarging is possible while choosing a suit for a Jack. D9's "dedicated enlarge control"
   is otherwise dead for the hand's 4 non-Jack cards.

5. **Finnish copy errors** (`components/locales/fi.json`, new guide keys).
   `kids_game_maumau_guide_step_1` reads `avaa manappularivin` (missing `n`: `maanappularivin`);
   `kids_game_maumau_guide_plays` reads `Nostot täsmälleen yhden kortin` (verb should be
   `Nostat täsmälleen yhden kortin`).

### Judgement calls (Standards, baseline smells)

- **Duplicated Code:** the `peek-open` Pressable block is copy-pasted in all four screens
  (`skat.tsx:1014-1026`, `romme.tsx:766-778`, `doppelkopf.tsx:718-730`, `maumau.tsx:525-537`),
  along with the `onBack` handler only in guide. One small `PeekButton` or a screen helper would
  remove four copies of the same 13 lines.
- **Duplicated Code:** the per-screen `eventText` switch and the `useEffect` diff hook repeat the
  same shape in four files; a shared `useCardEvent` hook and mapper would keep future locale keys in
  one place.

## Mutation checks

Not run: the review hit its turn limit after the gate. Every entry below is the intended plan, not
an executed result; exit codes are unknown.

| Family | File and mutation (planned) | Check command | Exit | Verdict |
| --- | --- | --- | --- | --- |
| Hand geometry helper | `services/games/cardLayout.ts` `HAND_CARD_MIN = 64` -> `60` | `timeout 300 npx jest services/__tests__/gamesCardLayout.test.js --ci` | not run | unknown |
| Status-event helper | `services/games/cardStatus.ts` pass check `>` -> `>=` | `timeout 300 npx jest services/__tests__/gamesCardStatus.test.js --ci` | not run | unknown |
| CardHand two-row/overlap | `components/games/cards/CardHand.tsx` `const row = Math.floor(index / perRow)` -> `const row = 0` | `timeout 300 npx playwright test e2e/cards.spec.ts -g "readable at 390x844" --workers=1` | not run | unknown |
| CardPeek | `components/games/cards/CardPeek.tsx` `onPress={onClose}` -> `onPress={() => {}}` | `timeout 300 npx playwright test e2e/cards.spec.ts -g "enlarge peek" --workers=1` | not run | unknown |
| Screen clarity banner | `app/(tabs)/games/skat.tsx` phase banner drop `${phaseLabel} · ` | `timeout 300 npx playwright test e2e/cards.spec.ts -g "status text changes" --workers=1` | not run | unknown |
| Guide route param handling | `services/games/cardGuide.ts` `game === raw` -> `game === raw.toLowerCase()` | `timeout 300 npx jest services/__tests__/gamesCardGuide.test.js --ci` | not run | unknown |
| Guide entry control | `app/(tabs)/games/index.tsx` remove `guide: 'romme'` | `timeout 300 npx playwright test e2e/cards.spec.ts -g "guide opens" --workers=1` | not run | unknown |
| Locale keys | `components/locales/de.json` `kids_game_event_pass` -> English text | `timeout 300 npx jest components/locales/__tests__/localeParity.test.js --ci` | not run | unknown |

## What the review could not prove

- Playwright was not run: the five viewport fit tests (`e2e/games-a11y.spec.ts`), the card width and
  overlap measurements, the status-change, peek and guide-reachability tests, and the i18n sweep
  are unverified by execution here. In particular, whether the Skat base-chrome increase in finding
  3 still clears 375x667 is only reasoned, not measured.
- No mutation check was executed, so no claim is made about test strength beyond reading the specs.
- The render of `CardPeek`/`CardStatus` contrast was checked by reading style tokens only, not by
  the a11y pixel spec.
- Guide copy was compared against the rule module headers and the Fuchs/announcement code blocks;
  the bot policies and every edge of the iOS/Android card layering were not re-derived.

## Verdict

Gate green (60 suites, 1045 tests). One MAJOR finding (peek scrim passes taps to the board) and four
MINOR findings. Fix finding 1, re-run the Playwright cards, a11y and i18n specs at all five
viewports, and run the mutation checks above before merge.

## Fixes landed

| Commit | Finding | Check |
| --- | --- | --- |
| `5552301` | MAJOR 1 (peek scrim absorbs taps), MINOR 4 (Mau-Mau peek for any card via armed PeekButton), PeekButton deduplicated | gate 1045 tests, cards spec 8 passed |
| `3443230` | MINOR 2 (width floor reads unrotated layoutWidth; 57 px mutation fails), MINOR 3 (Skat HUD wrap measured 52 px at 375x667, kept with comment), MINOR 5 (Finnish copy) | gate 1045 tests, cards + a11y specs |
| (last commit) | Escaped mutation: Skat phase banner label pinned by `status text changes across turns` (matches `^Bidding · ...$`, then `^(Discard\|Play) · ...$`) | cards spec 1 passed, gate 1045 tests |

## Mutation checks executed

| Family | Mutation | Exit | Verdict |
| --- | --- | --- | --- |
| Hand geometry | `HAND_CARD_MIN = 64` to `60` | 0 | caught |
| Status helper (pass) | `listLength(next.bid.passed) > ...` to `>=` | 0 | caught |
| Status helper (10-point boundary) | `before > 10` to `>= 10` | 0 | equivalent mutant (before is 12 in the discard path) |
| CardHand two-row | `Math.floor(index / perRow)` to `0` | 0 | caught |
| CardPeek | `onPress={onClose}` to no-op | 0 | caught |
| Skat phase banner | drop `${phaseLabel} · ` | 0 after the fix, 1 before (finding) | caught after fix |
| Guide route param | `game === raw` to `raw.toLowerCase()` | 0 | caught |
| Guide entry control | hub `guide: 'romme'` removed | 0 | caught |
| Locale parity | de `kids_game_event_pass` to English | 0 | caught |

## Cost

Stage labels are a `heuristic` (from harness-cost.mjs, card-guide children only).

| Stage | children | turns | total tokens | cacheRead share | cost |
| --- | --- | --- | --- | --- | --- |
| research | 4 | 151 | 10416452 | 96.6% | $0.262 |
| plan | 1 | 65 | 9356729 | 97.6% | $0.232 |
| implement | 8 | 396 | 35166888 | 97.1% | $0.863 |
| fix | 2 | 72 | 4547228 | 96.1% | $0.132 |
| review | 1 | 64 | 5692526 | 97.6% | $0.100 |
| other | 1 | 20 | 416992 | 93.3% | $0.018 |
