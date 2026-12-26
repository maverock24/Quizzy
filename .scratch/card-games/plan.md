# Card games: Skat, Rommé, Doppelkopf

- **Slug**: card-games
- **Branch**: `qrspi/card-games`, cut from `main` at `593c649`
- **Stage**: Plan. Implement follows, one commit per slice, trailer `QRSPI: card-games`
- **Spec**: `.scratch/card-games/tree.md`, decisions D1 to D18, all settled and binding
- **Critical**: no (no auth, payment, migration or other sensitive path)
- **Written for**: an implementer with no context. Every path exists today or is created by the
  slice that names it

## 0. Readings before the first commit

Places where the plan reads a decision rather than copying it, each with the measurement behind the
reading.

1. **D17 defers the metric mapping to this plan.** `GameResult` (`services/games/gameProgress.ts:23`)
   has only smaller-is-better counters (`bestMoves`, `bestTimeMs`, `bestTries`) plus `stars`. Skat
   and Doppelkopf are higher-is-better card points, Rommé is smaller-is-better penalty points. D9
   allows "new kinds if needed", so the plan adds one field, `bestPoints` (higher wins, `positive`
   guard like `bestMoves`), and one hub metric kind `points` (Skat, Doppelkopf) plus one kind
   `penalty` reading `bestTries` (Rommé). Negative or zero card points never become a best; the play
   still counts, exactly as `mergeResult` already documents for a non-positive `moves`
   (`services/games/gameProgress.ts:264-330`).
2. **D3 names Ramsch but no settlement.** Pagat lists several; the plan fixes
   **Differenzramsch**: the seat with the highest card-point total loses and pays each opponent the
   difference between the loser's total and that opponent's total. The rule text in the locale files
   and `docs/CARD_GAMES.md` says so.
3. **D16 names Ansagen and Sonderpunkte but not the arithmetic.** The plan fixes it as written in
   S10: base 1, plus 1 per caught Fuchs, plus 1 per 40+ trick, plus 1 per fulfilled announcement. A
   side that misses its announcement loses the game; the announcement's point is not counted. If
   both sides qualify, card points decide. The rule text says so.
4. **D11 leaves the fetch path to this plan, and research F1 found no static per-file URL.** The
   ZIP comes from the generator form through the agent Chrome, per `docs/environment.md:20-32`; the
   AustinGabriel CC0 raw SVGs are the documented fallback (F1). The exact option set is in S0/S1
   below and is recorded in `THIRD-PARTY-NOTICES.md`.
5. **Research F2 marks Rommé end-of-round scoring UNVERIFIED; tree D12 settles it.** D12 is
   authoritative over F2, including the hand-rommé double and the talon-empty rule.
6. **D14 and D15 defer the card geometry to measurement.** The RevK viewBox is not read in research
   (F1 says the exact files are UNVERIFIED). `CARD_ASPECT` is measured from the fetched file in S1
   and recorded as a constant in S4, never guessed.
7. **D13's "Ramsch when all pass" replaces the "Forehand may throw in" variant.** All three passes
   end the auction in Ramsch, which is the same outcome for the human and one branch less in code.

## 1. Gate, commands, standing constraints

The gate: `npm run check` = `npm run typecheck` (`tsc --noEmit`) then `npm run lint`
(`eslint . --ext .js,.jsx,.ts,.tsx`) then `npm run test:ci` (`jest --ci`), in that order
(`AGENTS.md:3`, `package.json:11`). Baseline before S1: **46 suites, 831 tests** (`ticket.md:41`).
The plan's jest arithmetic after S13: **52 suites, 933 tests** (6 new suites, 102 new cases). Paste
the counts your own run prints.

| Slice | Check | Timeout |
| --- | --- | --- |
| S1 | `node scripts/checkCardDeck.js` | 120 |
| S2 | `npx jest --ci --runTestsByPath services/__tests__/gamesCardDeck.test.js` | 300 |
| S3 | `npm run check` | 420 |
| S4 | `npm run check` | 420 |
| S5 | `npx jest --ci --runTestsByPath services/__tests__/gamesProgress.test.js` | 300 |
| S6 | `npx jest --ci --runTestsByPath services/__tests__/gamesSkatRules.test.js` | 300 |
| S7 | `bash -c 'npm run check && npx playwright test e2e/games-a11y.spec.ts -g "skat:" --workers=1'` | 900 |
| S8 | `npx jest --ci --runTestsByPath services/__tests__/gamesRommeRules.test.js` | 300 |
| S9 | `bash -c 'npm run check && npx playwright test e2e/games-a11y.spec.ts -g "romme:" --workers=1'` | 900 |
| S10 | `npx jest --ci --runTestsByPath services/__tests__/gamesDoppelkopfRules.test.js` | 300 |
| S11 | `bash -c 'npm run check && npx playwright test e2e/games-a11y.spec.ts -g "doppelkopf:" --workers=1'` | 900 |
| S12 | `npx playwright test e2e/cards.spec.ts --workers=1` | 900 |
| S13 | `npm run check` | 420 |

Run every command under `timeout` at the value in the column. Playwright starts its own server and
refuses a busy port 8081 (`AGENTS.md:7`, `playwright.config.ts` `reuseExistingServer: false`), so
check `ss -ltnp | grep 8081` and stop your own `expo start --web` first.

Standing constraints, numbered so an implementer can check them off:

1. **No SVG import where jest builds elements.** `jest-expo` maps `.svg` to `1`
   (`node_modules/jest-expo/src/preset/assetFileTransformer.js:4`). Any module a jest test imports
   must be free of SVG imports (research R6). The art map lives in a component module, never in a
   service, and it is a plain record; no JSX is created from an imported SVG at module scope.
2. **Rule modules are pure.** New logic goes in `services/games/{cardDeck,cardLayout,skatRules,rommeRules,doppelkopfRules}.ts`
   with tests in `services/__tests__/games<Name>.test.js`. Nothing throws, nothing mutates its
   input, an illegal move returns the same state (the `moved` convention of
   `services/games/dameRules.ts:361`).
3. **All randomness from `services/random.ts`.** Every shuffle and discard draw takes an injected
   `random` defaulting to `appRandom`, so `quizzy_random_seed` in `localStorage` makes a deal
   deterministic (`AGENTS.md:8`).
4. **i18n parity.** Every key in `components/locales/en.json` also exists in `de.json` and `fi.json`;
   de/fi values differ from English; placeholder sets match. Enforced by
   `components/locales/__tests__/localeParity.test.js`. Never call `t()` at module scope
   (`app/(tabs)/games/index.tsx:50-51`).
5. **A11y measured, not asserted.** Text 4.5:1, marks 3:1, no control disabled while looking live,
   no sideways scroll, nothing under the tab bar at 390x844 and 1024x768, controls at least 44 pt
   (`components/games/LevelPicker.tsx:14-18`). Enforced by `e2e/games-a11y.spec.ts`, which runs in CI
   (`.github/workflows/checks.yml:64`). Card accents stay on borders and fills: accent text fails
   4.5:1 on this gradient (`components/games/theme.ts` `BEST_TEXT` note).
6. **Asset guard.** A module that resolves an asset at import time gets its own `it` in
   `__tests__/assetGuard.test.js` (`AGENTS.md:5`). S3 adds the seventh case.
7. **Cards are react-native-svg components.** No raster card images. No fixed pixel card size: every
   card size comes from a function of the measured width (D15, the `boardSideFor` pattern of
   `components/games/theme.ts:226-235`).
8. **One commit per slice**, message body naming what changed and the gate's result; trailer
   `QRSPI: card-games`.
9. **No `curl`/`wget`.** Art comes through the agent Chrome (`docs/environment.md:20`).

## 2. The slices at a glance

| Slice | What it is | Needs |
| --- | --- | --- |
| S1 | RevK deck fetched, audited, credited | nothing |
| S2 | Pure card deck model and its jest suite | S1 for the file names |
| S3 | Art map, `CardFace`, `CardBack`, asset guard case | S1, S2 |
| S4 | Felt tokens, card geometry, `CardHand`, `CardTable` | S2 |
| S5 | Three `GameId`s and the `bestPoints` metric | S2 |
| S6 | Skat rules module and jest suite | S2 |
| S7 | Skat screen, route, hub group, locales, e2e rows | S3, S4, S5, S6 |
| S8 | Rommé rules module and jest suite | S2 |
| S9 | Rommé screen, route, hub card, locales, e2e rows | S3, S4, S5, S8 |
| S10 | Doppelkopf rules module and jest suite | S2 |
| S11 | Doppelkopf screen, route, hub card, locales, e2e rows | S3, S4, S5, S10 |
| S12 | Playwright card spec: deal, play, bot, result, card render | S7, S9, S11 |
| S13 | Docs and notices sync | S12 |

Order is binding for S1 to S5 and for S13 last. S6, S8 and S10 are independent of each other once
S2 has landed, so they can run in parallel worktrees. S7, S9 and S11 all edit `index.tsx`, the three
locale files and the e2e spec lists, so they must be sequential. S12 needs all three screens.

## 3. Slice S1. Deck art fetched, audited, credited

**Goal.** The 56 RevK CC0 card SVGs sit in `components/games/cards/art/`, a node script proves the
set is complete and well-formed, and `THIRD-PARTY-NOTICES.md` names the source and licence.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/games/cards/art/*.svg` | create | 56 files: 52 faces `as.svg`..`ks.svg` in four suits, `10s.svg` and so on, `1j.svg`, `2j.svg`, `1b.svg`, `2b.svg` |
| `scripts/checkCardDeck.js` | create | CommonJS, no dependencies, like `scripts/gamePhotos.js`; audits the set |
| `THIRD-PARTY-NOTICES.md` | edit | new `## Playing card graphics` section after `## Twemoji graphics` |

### Rules and shapes

Fetch, concrete steps (never `curl`/`wget`):

1. `chrome-agent start`, then the `chrome-devtools` MCP: navigate to
   `https://www.me.uk/cards/makeadeck.cgi`.
2. Options: back **Diamond**, standard jokers (Ignis off), 4 colour off, symmetric on, super index
   off, no-index off, Duplimate off. Submit the form, save the ZIP response body through the
   browser's download path.
3. Unzip in a temp directory and copy the 56 SVGs into `components/games/cards/art/` with lowercased
   file stems (`AS.svg` to `as.svg`, `10H.svg` to `10h.svg`, `1J.svg` to `1j.svg`, `1B.svg` to `1b.svg`).
   Rename only; the bytes stay untouched.
4. Fallback if the generator form cannot be driven: the AustinGabriel CC0 raw SVGs named in
   `research/5-facts.md` F1, mapped to the same stems. The notices section must then name that repo
   and its files instead.

`scripts/checkCardDeck.js` must:

- list the 56 expected stems from the deck shape (13 ranks × 4 suits + 2 jokers + 2 backs) and fail
  by name on any missing or extra file;
- assert every file contains `<svg`, and none contains `<script`, `<image`, `<filter>`, `<mask`,
  `http://` or `https://` inside `xlink:href`;
- read the `viewBox` of every file, assert they all share one width/height ratio within 0.01, and
  **print the ratio** (four decimals) plus the total byte size;
- fail when the directory exceeds 900,000 bytes; print `56 cards, <bytes> bytes, aspect <ratio>` on
  success and exit non-zero on failure.

`THIRD-PARTY-NOTICES.md` follows the shape of `## Twemoji graphics`: set name and bundled files
(`components/games/cards/art/`, 56 files), creator (RevK, `https://www.me.uk/cards/`), licence CC0
with URL, source plus the generator URL and the note that only the generated SVGs are copied and the
generator code is not, modifications (file names lowercased only, bytes otherwise unchanged),
options chosen, no-warranty line.

### Checks

- **Automated**: `timeout 120 node scripts/checkCardDeck.js` prints `56 cards, <bytes> bytes, aspect
  <ratio>` and exits 0.
- **Human, by reading**: open `components/games/cards/art/as.svg` and `1b.svg` in a browser profile
  and confirm a real playing-card spade ace with a court-style deck and a patterned back; then read
  the new notices section against the Twemoji one and confirm every bullet the older section has is
  answered.

### Commit message

```
feat(cards): bundle the RevK CC0 deck and audit it

56 SVGs (52 faces, 2 jokers, 2 backs) fetched through the generator form,
stored byte-identical under components/games/cards/art, audited by
scripts/checkCardDeck.js, and credited in THIRD-PARTY-NOTICES.md.
Gate: not run (assets and a script only); script prints 56 cards.
```

## 3. Slice S2. Pure card deck model

**Goal.** One pure module owns the card identity, the decks and the seeded shuffle, and a jest suite
proves it before any component sees a card.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/cardDeck.ts` | create | types, decks, shuffle, deal |
| `services/__tests__/gamesCardDeck.test.js` | create | the model's cases |

### Rules and shapes

```ts
export type Suit = 'C' | 'S' | 'H' | 'D';
export type Rank = 'A' | 'K' | 'Q' | 'J' | '10' | '9' | '8' | '7' | '6' | '5' | '4' | '3' | '2';
/** Matches the art file stem: 'AS', '10H'. */
export type FaceId = `${Rank}${Suit}`;
export type JokerId = '1J' | '2J';
export type CardFace = FaceId | JokerId;
export type CardBackId = '1B' | '2B';
export interface Card {
  /** Unique in a deck: the face for copy 0, `${face}#2` and `#3` for later copies. */
  id: string;
  face: CardFace;
  copy: number;
}
export const SUITS: readonly Suit[];
export const RANKS: readonly Rank[];
export function isJoker(face: CardFace): boolean;
export function suitOf(face: CardFace): Suit | null;
export function rankOf(face: CardFace): Rank | null;
export function fullDeck(): Card[];            // 52, canonical order: RANKS × SUITS
export function rommeDeck(): Card[];           // 110: two 52-card decks + 6 jokers
export function shuffleCards<T extends Card>(cards: readonly T[], random?: () => number): T[];
export function dealCards(cards: readonly Card[], counts: readonly number[]): { hands: Card[][]; rest: Card[] };
```

Traps:

- `fullDeck()` order is `RANKS` outer, `SUITS` inner, so `SUITS[0]` is Clubs as the Skat trump order
  expects. A test pins it.
- `rommeDeck()` is two full decks (copy 0 and 1 for the 52 faces) plus six joker instances: three
  `1J` (copies 0, 1, 2) and three `2J` (copies 0, 1, 2), ids `1J`, `1J#2`, `1J#3`, `2J`, `2J#2`,
  `2J#3`. State the exact ids in a comment.
- `shuffleCards` copies, clamps the drawn index into the array (the `memoryDeck.ts:130-137` guard), and
  defaults to `appRandom` from `../random`, so `setRandomSeed` reaches it.
- `dealCards` does not mutate and never throws: if the counts sum past the deck, the last hands get
  fewer cards and any hand past the deck is `[]`.
- `suitOf` and `rankOf` return `null` for a joker.

### Jest cases

1. `lists the four suits and the thirteen ranks in the canonical order`
2. `builds the 52-card deck with 52 unique faces`
3. `builds the 110-card Rommé deck with six jokers and two copies of each face`
4. `returns null from suitOf and rankOf for a joker`
5. `keeps the two copies of one face distinct by id`
6. `deals exact hand sizes and returns the rest without touching the deck it was given`
7. `gives every card once and empty hands when the counts ask for more than the deck holds`
8. `deals the same order twice from the same seed`
9. `returns every card once even when the random source never moves`
10. `places the jokers of the Rommé deck as three of each face`

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesCardDeck.test.js`
  prints 1 suite, 10 tests passing.
- **Human, by reading**: confirm `services/games/cardDeck.ts` imports nothing from `components/`,
  builds no React element and has no `.svg` import.

### Commit message

```
feat(cards): add the pure card deck model

Card, CardFace and the two decks plus a seeded shuffle and a non-mutating
deal. Gate: 1 suite, 10 tests passing.
```

## 3. Slice S3. Card art map, face and back components

**Goal.** Any card face or back can be drawn at a caller-given size, the art map covers exactly the
deck ids, and the asset guard loads the map.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/games/cards/cardArt.ts` | create | 56 static SVG imports and `CARD_ART` |
| `components/games/cards/CardFace.tsx` | create | one face card at a given width and height |
| `components/games/cards/CardBack.tsx` | create | one back at a given width and height |
| `components/games/cards/__tests__/cardArt.test.js` | create | key coverage |
| `__tests__/assetGuard.test.js` | edit | seventh `it` for `cardArt` |

### Rules and shapes

```ts
// components/games/cards/cardArt.ts
import As from './art/as.svg';
// ... 55 more
export const CARD_ART: Record<string, React.FC<SvgProps>> = { AS: As, /* ... */ '1B': OneB, '2B': TwoB };
```

- Keys are the `cardDeck` ids: `AS`..`2S`, `AH`..`2H`, `AC`..`2C`, `AD`..`2D`, `1J`, `2J`, `1B`, `2B`
  (56). A record is not JSX, so jest may import this module and read its keys; the values are `1`
  under jest (`declarations.d.ts:1-6` types them as components).
- `CardFace` props: `{ face: CardFace; width: number; height: number; label: string; selected?: boolean; ring?: boolean; onPress?: () => void; testID?: string }`.
  It wraps the art component in a `Pressable` when `onPress` is given (`accessibilityRole="button"`,
  `accessibilityLabel={label}`, `testID`), otherwise a `View` with `accessibilityRole="image"` and
  the same label. `ring` draws the gold playable ring from the felt tokens without dimming anything.
  `selected` lifts the card by the caller's offset passed through `style`? No: `CardFace` adds no
  offset; `CardHand` positions it. `CardFace` forwards `transform` through a `style` prop the
  caller supplies.
- `CardBack` props: `{ width: number; height: number; back?: CardBackId; label: string; testID?: string }`.
- No literal card size in either file. Width and height are required props.
- The SVG's own `<style>` block is not interpreted by `react-native-svg`; explicit `style=` attributes
  carry the colours (research F1). S12 proves the render; if a face renders blank there, the fallback
  deck of S1 is the fix, not a hand-drawn card.
- Asset guard case: `it('components/games/cards/cardArt loads all fifty-six cards', ...)` requiring
  `../components/games/cards/cardArt` and asserting `Object.keys(CARD_ART).length` is 56.

### Jest cases

`components/games/cards/__tests__/cardArt.test.js`:

1. `maps one art component for each of the 56 cards`
2. `keys the map by every face fullDeck produces and by both jokers and both backs`
3. `leaves no art key outside the deck the modules can deal`

`__tests__/assetGuard.test.js`: the new seventh case above.

### Checks

- **Automated**: `timeout 420 npm run check` passes with 48 suites and the two new cases counted
  (cardArt 3, assetGuard 1).
- **Human, by reading**: confirm `CardFace.tsx` and `CardBack.tsx` contain no literal pixel card size,
  forward the label to the pressable wrapper, and that `cardArt.ts` has no JSX at module scope.

### Commit message

```
feat(cards): add the card art map, CardFace and CardBack

The 56 SVGs behind one record keyed by the deck ids, two presentational
components sized by their caller, and the asset guard case that proves the
map loads. Gate: 48 suites passing.
```

## 3. Slice S4. Felt table, card geometry, hand and table components

**Goal.** The premium felt surface and the hand and table layouts exist, scaled from measured width
through pure geometry a jest suite can pin.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/cardLayout.ts` | create | the pure geometry |
| `services/__tests__/gamesCardLayout.test.js` | create | geometry cases |
| `components/games/theme.ts` | edit | `FELT_GRADIENT`, `GOLD`, `CREAM`, three `ACCENTS` entries |
| `components/games/cards/CardHand.tsx` | create | fanned hand with lift and playable ring |
| `components/games/cards/CardTable.tsx` | create | felt table, seats, trick centre, last trick |

### Rules and shapes

`services/games/cardLayout.ts`:

```ts
/** Measured from the fetched RevK viewBox in S1; the ratio S1 printed. */
export const CARD_ASPECT: number;
export function cardWidthFor(availableWidth: number, visibleCards: number): number;
export function overlapStepFor(cardWidth: number, count: number, availableWidth: number): number;
export function fanAngleFor(index: number, count: number): number;   // degrees, capped at ±5
export function liftFor(cardWidth: number): number;                  // selected lift in px
export function trickWidthFor(availableWidth: number): number;       // centre trick card width
```

- `cardWidthFor` divides the available width by the visible card count with a small gap, floors and
  never returns below 1 (the `widthTileSideFor` pattern, `components/games/theme.ts:190-200`).
- `overlapStepFor` returns the horizontal step so the last card's right edge stays inside
  `availableWidth`; for `count <= 1` it returns the card width.
- `fanAngleFor` is 0 for a single card and symmetric around the middle: `((index + 0.5) / count - 0.5) * 2 * MAX_FAN_DEG`, `MAX_FAN_DEG = 5`.
- `liftFor` is `Math.max(Math.round(cardWidth * 0.12), 2)`.
- `trickWidthFor` is smaller than `cardWidthFor(availableWidth, 5)` at any width ≥ 100; pin it with a
  literal case.

`components/games/theme.ts`:

- `FELT_GRADIENT: GradientColors = ['rgb(24, 74, 54)', 'rgb(10, 38, 28)']` (deep casino green).
- `GOLD = '#F1D589'` and `CREAM = '#F4E8CE'`: gold clears 4.5:1 on the felt gradient when the a11y
  sweep measures it; cream is for the table rim. Any line that fails moves to white or
  `SECONDARY_TEXT`.
- `ACCENTS` gains `skat: '#F2B880'`, `romme: '#9FA8DA'`, `doppelkopf: '#B39DDB'`. Accents stay on
  borders and fills, never on a measured text line (the `BEST_TEXT` note in the same file).

`CardHand.tsx` props: `{ cards: readonly Card[]; selectedId: string | null; playableIds: readonly string[]; availableWidth: number; labelFor: (card: Card) => string; onCardPress: (id: string) => void; testIDPrefix: string }`.

- Cards overlap by `overlapStepFor`, each rotated by `fanAngleFor` around a far origin, the selected
  one lifted by `liftFor` with a shadow, playable cards carry the gold ring (`CardFace ring`),
  unplayable cards are **not** dimmed (D14). testIDs: `${prefix}-card-${card.id}`.

`CardTable.tsx` props: `{ seats: readonly SeatView[]; tricks: readonly PlayedCard[][]; trick: readonly PlayedCard[]; lastTrick: readonly PlayedCard[] | null; side: number; turnSeat: number; opponentsFaceDown: boolean; }`
where `SeatView = { seat: number; name: string; cardCount: number; isHuman: boolean; role?: string }`.

- Renders the felt gradient inside a rounded table with a cream/gold rim, each opponent seat as a
  `CardBack` fan plus a name and turn pill, the current trick in the centre in seat order, the last
  trick when `lastTrick` is set, and a `testID="<game>-table"` the caller passes in through
  `testID`.
- Seat positions are computed from `side` and the seat count, not fixed coordinates. Opponents draw
  backs of `trickWidthFor(availableWidth)`.

### Jest cases

1. `cardWidthFor splits the available width across the visible cards`
2. `cardWidthFor never goes below one pixel`
3. `overlapStepFor keeps every card inside the available width`
4. `fanAngleFor is zero for a single card and symmetric around the middle`
5. `fanAngleFor stays inside five degrees for a fourteen-card hand`
6. `liftFor scales with card width and is never zero`
7. `trickWidthFor is smaller than a five-card hand width at the same width`
8. `no geometry function mutates its arguments`
9. `CARD_ASPECT is the measured ratio of the fetched deck`

### Checks

- **Automated**: `timeout 420 npm run check` passes with typecheck over the two new components and
  the 9 new cases.
- **Human, by reading**: confirm `CardHand` draws the playable ring without dimming any card, and
  `CardTable` computes seat positions from its props with no literal card or seat pixel size.

### Commit message

```
feat(cards): add felt table tokens, card geometry, CardHand and CardTable

Deep green felt with gold and cream accents, pure geometry for card width,
overlap, fan angle and lift, and the two components the screens share.
Gate: 49 suites passing.
```

## 3. Slice S5. Three GameIds and the points best metric

**Goal.** Progress storage recognises all three card games and can keep a higher-is-better points
best without breaking the existing blob.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/gameProgress.ts` | edit | three ids, `bestPoints`, `points` on the outcome, guards and maps |
| `services/__tests__/gamesProgress.test.js` | edit | ids list plus four new cases |

### Rules and shapes

- `GameId` gains `'skat' | 'romme' | 'doppelkopf'`; `GAME_IDS`, `EMPTY_PROGRESS`, `EMPTY_LEVELS`,
  `readLevels` and `parseProgress` each gain the three keys (the existing shape, lines 14-21, 74-105,
  174-231). `EMPTY_LEVELS` uses `'easy'` for them: card games have no level picker and nothing calls
  `setLevel` for them.
- `GameResult` gains `bestPoints?: number`; `readResult` reads it through `positive`;
  `GameOutcome` gains `points?: number`.
- `mergeResult`: `const points = positive(outcome.points); if (points !== undefined && (result.bestPoints === undefined || points > result.bestPoints)) { result.bestPoints = points; improved = true; }`.
  This is the one higher-is-better field; the doc comment above the function says so, and the copy
  of `base.bestPoints` carries forward like the other fields.
- A negative or zero round is refused by `positive`, so the play count still rises and no best is
  written.

### Jest cases

1. `keeps an empty result and an easy level for skat, romme and doppelkopf`
2. `stores a higher bestPoints as an improvement and ignores a lower one`
3. `reads a stored bestPoints and drops a zero or negative one`
4. `round-trips a card-game result through formatProgress and parseProgress with its plays`

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesProgress.test.js`
  passes with the four new cases.
- **Human, by reading**: confirm the higher-wins comparison in `mergeResult` and that no existing
  smaller-is-better branch changed direction.

### Commit message

```
feat(progress): add the three card game ids and a points best

Skat and Doppelkopf need a higher-is-better best, stored as bestPoints;
Rommé keeps its penalty in bestTries. Gate: gamesProgress suite passes.
```

## 3. Slice S6. Skat rules module

**Goal.** One pure module plays a whole Skat deal per D13, including Ramsch, and a jest suite pins
every rule and the bot policy.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/skatRules.ts` | create | deck order, bidding, contracts, play, scoring, bot |
| `services/__tests__/gamesSkatRules.test.js` | create | the Skat cases |

### Rules and shapes

```ts
export type SkatSeat = 0 | 1 | 2;              // 0 = human
export interface PlayedCard { seat: SkatSeat; card: Card }
export interface Trick { cards: PlayedCard[]; winner: SkatSeat; points: number }
export type SkatContract =
  | { kind: 'suit'; suit: Suit; hand: boolean; schneider: boolean; schwarz: boolean }
  | { kind: 'grand'; hand: boolean; schneider: boolean; schwarz: boolean }
  | { kind: 'null'; hand: boolean }
  | { kind: 'ramsch' };
export interface SkatState {
  dealer: SkatSeat;                 // rotating; forehand = (dealer + 1) % 3
  hands: readonly (readonly Card[])[];
  skat: readonly Card[];            // 2 cards, never shown to defenders
  phase: 'bidding' | 'discard' | 'play' | 'scored';
  bid: { value: number; holder: SkatSeat | null; turn: SkatSeat; passed: readonly SkatSeat[] };
  declarer: SkatSeat | null;
  contract: SkatContract | null;
  trick: readonly PlayedCard[];
  leader: SkatSeat;
  tricks: readonly Trick[];
  points: readonly [number, number, number];   // trick points won per seat
}
export type SkatMove =
  | { kind: 'bid'; value: number }
  | { kind: 'pass' }
  | { kind: 'discard'; cards: readonly [Card, Card] }
  | { kind: 'declare'; contract: SkatContract }
  | { kind: 'play'; card: Card };
export function dealSkat(dealer: SkatSeat, random?: () => number): SkatState;
export function SKAT_BID_VALUES: readonly number[];
export function nextBid(current: number): number | null;
export function legalBids(state: SkatState): number[];
export function legalCards(state: SkatState, seat: SkatSeat): Card[];
export function applyMove(state: SkatState, seat: SkatSeat, move: SkatMove): SkatState;
export function trickWinner(state: SkatState, trick: readonly PlayedCard[]): SkatSeat;
export function matadors(cards: readonly Card[]): number;              // with or without
export function gameValue(contract: SkatContract, cards: readonly Card[], won: { schneider: boolean; schwarz: boolean }): number;
export function scoreRound(state: SkatState): { declarer: SkatSeat | null; declarerPoints: number; humanPoints: number };
export function botMove(state: SkatState, seat: SkatSeat): SkatMove | null;
```

Rules the implementer must not get wrong (sources: research R3, F3, D13):

- **Deal**: 3 cards each, 2 to the skat, 4 each, 3 each = 10 each plus 2. Card order is
  `cardDeck.RANKS` × `SUITS`; shuffle through `shuffleCards(deck, random)`.
- **Dealer rotation**: `dealer = (dealer + 1) % 3` per round; forehand is `(dealer + 1) % 3` and leads
  trick one. `dealSkat(2)` puts the human (seat 0) as forehand on round one.
- **Bid table**: `SKAT_BID_VALUES` = sorted unique of `{9,10,11,12} × 2..24`, `{24} × 1..24` and the
  fixed Null values `{23,35,46,59}`, ascending from 18. `nextBid(v)` is the smallest value above `v`
  or `null`. A bid is legal only when it equals `nextBid(state.bid.value)` (or 18 when no bid is
  open). `pass` marks the seat passed; the last seat left is the declarer at the last bid; all three
  passed ends in Ramsch (`contract: { kind: 'ramsch' }`, `declarer: null`).
- **Contract declaration**: the declarer declares after the auction; `hand` is only legal when the
  player keeps the original 10 cards, otherwise they pick up the skat and discard exactly two.
  A `discard` is legal only in phase `discard`.
- **Trumps**: suit game: all four jacks (C > S > H > D), then trump suit A, 10, K, Q, 9, 8, 7. Grand:
  four jacks only. Null: no trumps, A > K > Q > J > 10 > 9 > 8 > 7. Ramsch: Grand ranking (jacks
  only) with no trumps beyond them.
- **Play obligation**: must follow the led suit; trumps are one suit of their own; when a plain suit
  is led a player holding it must follow and may not discard a trump; when unable to follow, any
  card. A trick is three cards; the highest trump wins, otherwise the highest card of the led suit.
  The winner leads the next.
- **Points**: J 2, A 11, 10 10, K 4, Q 3, 9/8/7 0; 120 in the deck. The declarer's total is their
  tricks plus the skat cards, in a Hand game too (F3). Defenders' points are only the tricks they
  won. A game won at 61+, schneider at 90+ (defenders at 90+ mean the declarer is schneider-ed and
  loses), schwarz is every trick.
- **Matadors**: the opening run of jacks from the club jack: present while present, absent while
  absent, count until the first switch. Hand games count the 10 cards; skat games count the 12
  (10 + skat).
- **Game value**: base 9/10/11/12 for diamonds/hearts/spades/clubs, 24 for Grand; multiplier =
  `matadors + 1 (the game) + hand?1 + schneiderAchieved?1 + schneiderAnnounced?1 + schwarzAchieved?1 + schwarzAnnounced?1`.
  Null is fixed at 23, 35 when hand; no matadors.
- **Overbid**: when the bid exceeds the contract's value, the declarer loses automatically and the
  loss is `2 × the lowest multiple of the base value that met the bid` (Pagat example: bid 46, base
  12 → value 36 → loss 96). A lost game otherwise costs the game value.
- **Ramsch** (Differenzramsch, reading 2): each seat's card points; the highest total loses and pays
  each opponent `loserPoints - opponentPoints`; `humanPoints` is negative when the human loses and
  positive when another loses.
- **`scoreRound`**: `declarerPoints` is the declarer's card points (Ramsch: `-1` as a sentinel, or
  document the field as unused there); `humanPoints` is the human's net game points: +value when the
  human is a winning declarer, -value or -2×V' as a losing declarer, and for a defender +value
  (or the double) when the declarer fails and -value when the declarer makes.
- **Illegal moves**: wrong value, wrong phase, wrong card count, a card not held, a card that breaks
  the follow obligation → return the same state object.
- **Bot policy** (`botMove`, documented in the file header, deterministic; ties broken by card id
  ascending, no random source needed):
  - bidding: `bid` the next value while it is ≤ the bot's own count of the contract it would
    declare (highest achievable value among its best suit, Grand and Null), else `pass`;
  - discard: drop the two lowest non-trump cards by point value, never a jack;
  - lead: declarer leads trump if holding four or more trumps, else the highest plain-suit card;
  - second seat: play the lowest legal card; Null declarer plays the highest card it can lose with;
  - third seat: win as cheaply as possible, commit points (10 or an ace) when a trick is already
    won by the partner (never in Skat: no partners, so commit points only when winning);
  - fourth seat: win the trick when it needs ≤ 10 points more than the cheapest legal card;
  - Ramsch: dump the highest legal card and avoid taking tricks with points.

### Jest cases

1. `builds the bid table from base times multiplier starting at 18`
2. `deals 10 cards to each seat and 2 to the skat from a seeded deal`
3. `moves forehand one seat each time the dealer rotates`
4. `requires following the led suit while it is held`
5. `requires a trump when a trump is led`
6. `forbids discarding a trump while a plain suit is held`
7. `trumps every suit game with the jacks in club, spade, heart, diamond order`
8. `ranks the trump suit ace above ten above king above queen above nine`
9. `gives Grand the four jacks as its only trumps`
10. `gives Null no trumps and the ace-high order`
11. `awards the trick to the highest trump or the highest led-suit card`
12. `counts 120 card points across the 32-card deck`
13. `lets the declarer pick up the skat and discard exactly two cards`
14. `counts the skat points for the declarer at settlement`
15. `keeps the original ten cards in a Hand game and still counts the unseen skat`
16. `counts matadors as the opening run from the club jack, with and without`
17. `multiplies the base by matadors, game, hand, schneider and schwarz`
18. `values Null at 23, and 35 when hand`
19. `lets the declarer win at 61 and lose at 60`
20. `adds the schneider multiplier at 90 and marks the declarer schneider at 30 or fewer`
21. `adds the schwarz multiplier for taking every trick`
22. `scores a lost overbid at twice the lowest multiple that met the bid`
23. `ends three passes in Ramsch with jack-only trumps`
24. `charges the highest Ramsch total the difference to each opponent`
25. `returns the same state for an illegal bid, discard, declaration or play`
26. `passes when the next bid is above the bot's own game value`
27. `plays its cheapest winning card in third seat and its lowest in second`
28. `avoids taking a trick as a Null declarer`
29. `never mutates the state it was given`

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesSkatRules.test.js`
  prints 1 suite, 29 tests passing.
- **Human, by reading**: read `scoreRound` and `gameValue` against D13 and the Pagat examples, and
  the header comment of `botMove` to confirm every clause the code applies is written there.

### Commit message

```
feat(skat): add the pure Skat rules module

Numeric Reizen, suit, Grand, Null and Hand contracts, Schneider, Schwarz,
overbid settlement, Ramsch and a documented heuristic bot. Gate: 1 suite,
29 tests passing.
```

## 3. Slice S7. Skat screen, route, hub group, locales, e2e rows

**Goal.** A human plays a full Skat round against two bots on the felt table, the hub opens the
screen under a new Kartenspiele heading, and the a11y and i18n sweeps cover it.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/(tabs)/games/skat.tsx` | create | the screen |
| `app/(tabs)/games/_layout.tsx` | edit | `Stack.Screen name="skat"` |
| `app/(tabs)/games/index.tsx` | edit | route, `cards` group, entry, `points` metric arm |
| `components/locales/{en,de,fi}.json` | edit | skat keys and the group heading |
| `e2e/games.spec.ts` | edit | GAME_CARDS entry and the group expectation |
| `e2e/games-a11y.spec.ts` | edit | ScreenName, SCREENS, ROWS, FIT_BOARDS |
| `e2e/i18n-coverage.spec.ts` | edit | games-skat screen |

### Rules and shapes

- `app/(tabs)/games/index.tsx`: `GameRoute` gains `'/games/skat'`; `GameGroupId` gains `'cards'`;
  `GameEntry.metric` gains `'points'`; `GAMES` gains the skat entry with `metric: 'points'`,
  `bestKey: 'kids_game_best_points'`, `group: 'cards'`, `accent: ACCENTS.skat`, and an icon built from
  two `CardFace` art components at 22 px (or a single pip glyph, the `cardDiscs` pattern); `GAME_GROUPS`
  gains `{ id: 'cards', titleKey: 'kids_game_group_cards', headingIndex: 7 }`; `bestLine` gains
  `case 'points': return result.bestPoints !== undefined ? t(game.bestKey, { points: result.bestPoints }) : undefined;`
- `services/__tests__/gamesProgress.test.js` needs no edit: S5 added all three ids.
- `skat.tsx` holds view state only: `useState<SkatState>(() => dealSkat(2))`, one `selected` card id,
  one bot timer ref (the `dame.tsx:129-154` effect with `BOT_DELAY_MS = 700`), a `settled` ref that
  records `{ points: scored.humanPoints }` through `useGameProgress().record('skat', ...)` and pays
  `awardGameXp(rewardFor(improved))` once when `phase === 'scored'`, and `newRound` that deals again
  with `dealer = (dealer + 1) % 3` (D17: one deal is one round, a "Next round" action deals again).
  Every state change goes through `applyMove` or `botMove`.
- Screen layout: `GamesScreenShell entranceBase={2}` with an overlay `GameResultPanel` (testID
  `skat-result`, action `skat-next`, action label `kids_game_next_round`) while scored; the felt
  table in `CardTable` (testID `skat-table`); the human hand in `CardHand`; a HUD row with the turn
  line (testID `skat-turn`), the bid/contract line (testID `skat-bid`) and the points line; one
  contextual primary button (testID `skat-action`, `accessibilityRole="button"`,
  `accessibilityLabel`) whose label and behaviour follow the phase: `bid`/`pass` during bidding,
  `declare` with the contract chips, `discard` after picking two, `play` when a card is selected.
  Two-tap confirm (D14): a tap selects and lifts, a second tap on the same card or the action button
  plays it. A tap on an illegal card sets the hint line (testID `skat-hint`, min-height held like
  `dame.tsx` `hint`) instead of swallowing the tap. Sort buttons: trump order and suit order, 44 pt
  minimum, `aria-pressed` off.
- a11y rows for `skat`: `{ screen: 'skat', selector: 'body', kind: 'text' }` and
  `{ screen: 'skat', selector: '[data-testid="skat-turn"]', kind: 'text' }`; the action button is
  rendered only when it has an action, so no `inactive` row is needed. `FIT_BOARDS.skat = 'skat-table'`.
  The table must fit the fit test at 390x844 and 1024x768.
- i18n keys (each in en, de, fi): `kids_game_group_cards`, `kids_game_skat_title`, `kids_game_skat_desc`,
  `kids_game_skat_rules`, `kids_game_best_points`, and the screen's labels: turn, bid, pass, declare,
  pick two cards to discard, play, contract names (suit, Grand, Null, Hand, Ramsch, Schneider,
  Schwarz), hint lines, result lines, next round. Values differ from English in de and fi.
- `e2e/games.spec.ts`: `GAME_CARDS` gains `{ id: 'skat', path: '/games/skat', boardTestId: 'skat-table' }`;
  the group expectation array gains one `'games-group-cards'` and the test asserts
  `games-group-cards` is visible. `e2e/games-a11y.spec.ts`: `ScreenName` gains `'skat'`, `SCREENS`
  gains `{ name: 'skat', path: '/games/skat' }`. `e2e/i18n-coverage.spec.ts`: `{ name: 'games-skat', path: '/games/skat' }`.

### Checks

- **Automated**: `timeout 900 bash -c 'npm run check && npx playwright test e2e/games-a11y.spec.ts -g "skat:" --workers=1'`
  passes all four skat rows and the fit test.
- **Human, by reading**: read `skat.tsx` top to bottom and confirm no rule lives in the screen, the
  payout is guarded by `settled`, the bot timer is cleared on unmount, and every control is at least
  44 pt tall.

### Commit message

```
feat(skat): play Skat against two bots on the felt table

Screen, route, Kartenspiele hub group, de/en/fi keys, a11y rows and i18n
sweep entry. Gate: check passes, skat a11y rows pass.
```

## 3. Slice S8. Rommé rules module

**Goal.** One pure module plays a Rommé round for 2 to 4 seats per D12 and scores it, with a jest
suite pinning the melds, the 40-point first meld, laying off and going out.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/rommeRules.ts` | create | melds, layoff, turn flow, scoring, bot |
| `services/__tests__/gamesRommeRules.test.js` | create | the Rommé cases |

### Rules and shapes

```ts
export type RommeSeat = 0 | 1 | 2 | 3;
export interface Meld { kind: 'set' | 'run'; owner: RommeSeat; cards: readonly Card[] }
export interface RommeState {
  seatCount: 2 | 3 | 4;
  dealer: RommeSeat;
  hands: readonly (readonly Card[])[];
  talon: readonly Card[];
  melds: readonly Meld[];
  turn: RommeSeat;
  phase: 'draw' | 'play' | 'scored';
  hasMelded: readonly boolean[];
  winner: RommeSeat | null;
  firstTurnMelded: boolean;      // for the hand-rommé double
  discards: readonly Card[];
}
export function dealRomme(seatCount: 2 | 3 | 4, dealer: RommeSeat, random?: () => number): RommeState;
export function cardValue(card: Card): number;                 // A 11, face 10, joker 20, else rank
export function isValidMeld(cards: readonly Card[]): boolean;
export function meldValue(cards: readonly Card[]): number;     // 40-point first meld, joker = replaced value
export function legalLayoffs(state: RommeState, seat: RommeSeat): { card: Card; meld: number }[];
export function applyMove(state: RommeState, seat: RommeSeat, move: RommeMove): RommeState;
export function scoreRound(state: RommeState): { winner: RommeSeat; losses: readonly number[]; humanPenalty: number };
export function botMove(state: RommeState, seat: RommeSeat): RommeMove | null;
```

Rules (D12, research R3):

- Deck: `rommeDeck()` 110 cards. 13 to each seat, the dealer gets 14. Talon is the rest. Vorhand
  (left of dealer) starts. Deal order: seat by seat from the shuffled deck, then dealer's extra card.
- Meld shapes: `set` = 3 or 4 cards of one rank in different suits (a joker substitutes a missing
  suit); `run` = 3 or more consecutive cards of one suit (A high everywhere, A low in A-2-3 only; K-A-2
  is not accepted). Never one natural plus two jokers; two consecutive jokers allowed in a run of 4+.
- First meld must be worth at least 40 points, with a joker counting the value of the card it
  replaces; a set or run laid as the first meld must itself be valid. After a player's first meld,
  laying off on any meld is legal, including in the same turn.
- Turn: draw from the talon, then any number of melds and layoffs, then discard one card. Going out
  is laying the last card (the discard may be the last card). A player who goes out ends the round.
- Scoring (D12): each loser loses the sum of remaining hand card values (joker 20); the winner gains
  the sum of all losses; a hand-rommé (winner goes out on the first turn before anyone melded)
  doubles every value; if the talon runs out first, every player loses their hand value. `humanPenalty`
  is 0 when the human goes out and the human's loss otherwise (the value recorded under `tries`).
- Bot policy (documented in the header, deterministic, ties by card id): draws; if not yet melded and
  a valid meld of ≥40 exists, lays it and lays off as many cards as fit; then lays off any card that
  fits an existing meld; then discards the highest-value card that fits no meld, keeping jokers when
  possible.
- Illegal moves (a bad meld, a layoff before first meld, a wrong card count, a discard out of turn)
  return the same state.

### Jest cases

1. `builds the 110-card deck and deals 13 cards each with 14 to the dealer`
2. `accepts a set of three or four of one rank in different suits`
3. `refuses a set with two cards of one suit`
4. `accepts a run of three or more consecutive cards of one suit`
5. `refuses a run with a gap`
6. `counts an ace high in a run and low in ace-two-three only`
7. `lets a joker substitute for any card in a set or a run`
8. `refuses one natural card plus two jokers`
9. `allows two consecutive jokers in a run of four or more`
10. `pays 11 for an ace, 10 for a face card and 20 for a joker in a meld`
11. `refuses a first meld under 40 points and allows one at 40`
12. `counts a joker in a first meld at the value of the card it replaces`
13. `refuses a layoff before the player has made a first meld`
14. `allows a layoff in the same turn as the first meld`
15. `extends a run at either end and a set to four cards`
16. `ends the round when a player lays their last card`
17. `charges each loser the value of the cards left in hand`
18. `awards the winner the sum of the losers' losses`
19. `doubles every value for a hand-rommé`
20. `charges every player their hand value when the talon runs out first`
21. `has the bot meld its best 40-point combination, lay off and discard its highest unmelded card`
22. `returns the same state for an illegal meld, layoff or discard`
23. `never mutates the state it was given`

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesRommeRules.test.js`
  prints 1 suite, 23 tests passing.
- **Human, by reading**: read `meldValue` and `scoreRound` against D12 and the header comment of
  `botMove`.

### Commit message

```
feat(romme): add the pure Rommé rules module

110 cards, sets and runs with jokers, the 40-point first meld, layoffs after
the first meld, going out and the D12 scoring including the hand-rommé double.
Gate: 1 suite, 23 tests passing.
```

## 3. Slice S9. Rommé screen, route, hub card, locales, e2e rows

**Goal.** A human plays Rommé against 1 to 3 bots with a seat picker, the hub opens the screen, and
the a11y and i18n sweeps cover it.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/(tabs)/games/romme.tsx` | create | the screen with the seat picker |
| `app/(tabs)/games/_layout.tsx` | edit | `Stack.Screen name="romme"` |
| `app/(tabs)/games/index.tsx` | edit | route, entry, `penalty` metric arm |
| `components/locales/{en,de,fi}.json` | edit | rommé keys |
| `e2e/games.spec.ts` | edit | GAME_CARDS entry and the group expectation |
| `e2e/games-a11y.spec.ts` | edit | ScreenName, SCREENS, ROWS, FIT_BOARDS |
| `e2e/i18n-coverage.spec.ts` | edit | games-romme screen |

### Rules and shapes

- `index.tsx`: `GameRoute` gains `'/games/romme'`; `GameEntry.metric` gains `'penalty'`; the entry
  uses `metric: 'penalty'`, `bestKey: 'kids_game_best_penalty'`, `group: 'cards'`, `accent: ACCENTS.romme`;
  `bestLine` gains `case 'penalty': return result.bestTries !== undefined ? t(game.bestKey, { points: result.bestTries }) : undefined;`.
- `romme.tsx`: seat count state `2 | 3 | 4` default 4 (D1), chosen from three chips 44 pt tall with
  `aria-pressed` (an inline chip row like `components/games/LevelPicker.tsx:18,74`, not the level
  picker itself since the values are seat counts), starting a fresh deal when changed before a round
  or on the next round. `dealRomme(seatCount, dealer)` on mount; dealer rotates each round.
  Bot timers run for every bot seat in turn (the `dame.tsx` effect pattern, one timer ref, cleared on
  unmount). Selected cards for a meld are multi-selected; contextual action button (testID
  `romme-action`) follows the phase: `draw`, `meld`, `lay off`, `discard`. testIDs: `romme-table`,
  `romme-turn`, `romme-hint`, `romme-result`, `romme-next`, hand cards `romme-card-<id>`.
- Progress: `record('romme', { tries: scored.humanPenalty })` once per round guarded by a `settled`
  ref; `awardGameXp(rewardFor(improved))`. Hub best line is smaller-is-better.
- a11y rows: `{ screen: 'romme', selector: 'body', kind: 'text' }`, `{ screen: 'romme', selector: '[data-testid="romme-turn"]', kind: 'text' }`,
  and `{ screen: 'romme', selector: '[data-testid="romme-seat-2"]', kind: 'text' }` for the seat
  chips. `FIT_BOARDS.romme = 'romme-table'`. `SCREENS` gains `{ name: 'romme', path: '/games/romme' }`;
  `ScreenName` gains `'romme'`. `e2e/i18n-coverage.spec.ts` gains `{ name: 'games-romme', path: '/games/romme' }`.
  `e2e/games.spec.ts`: card entry and one more `'games-group-cards'` in the group expectation.
- i18n keys: `kids_game_romme_title`, `_desc`, `_rules`, `kids_game_best_penalty`, seat labels,
  phase/action labels, hint lines, result lines, next round. All three locales, de/fi differing.

### Checks

- **Automated**: `timeout 900 bash -c 'npm run check && npx playwright test e2e/games-a11y.spec.ts -g "romme:" --workers=1'`
  passes all romme rows and the fit test.
- **Human, by reading**: confirm the seat chips are at least 44 pt and carry `aria-pressed`, the
  screen holds no rule logic, and the payout is guarded by `settled`.

### Commit message

```
feat(romme): play Rommé against one to three bots

Screen with a seat picker, route, hub card, de/en/fi keys, a11y rows and
i18n sweep entry. Gate: check passes, romme a11y rows pass.
```

## 3. Slice S10. Doppelkopf rules module

**Goal.** One pure module plays a Doppelkopf Normalspiel per D16 (Dullen, trumps, Re/Kontra,
Ansagen, Fuchs, Doppelkopf) with a jest suite pinning every rule and the bot.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/doppelkopfRules.ts` | create | trumps, tricks, parties, announcements, scoring, bot |
| `services/__tests__/gamesDoppelkopfRules.test.js` | create | the Doppelkopf cases |

### Rules and shapes

```ts
export type DokoSeat = 0 | 1 | 2 | 3;   // 0 = human, Vorhand
export type DokoSide = 're' | 'kontra';
export interface DokoState {
  hands: readonly (readonly Card[])[];
  turn: DokoSeat;
  trick: readonly PlayedCard[];
  leader: DokoSeat;
  tricks: readonly { cards: readonly PlayedCard[]; winner: DokoSeat; points: number }[];
  phase: 'announce' | 'play' | 'scored';
  announcements: { re: boolean; kontra: boolean; no90: DokoSide | null; no60: DokoSide | null; no30: DokoSide | null; schwarz: DokoSide | null };
  parties: readonly [DokoSide, DokoSide, DokoSide, DokoSide];
}
export function dealDoppelkopf(random?: () => number): DokoState;
export function isTrump(card: Card): boolean;
export function trumpRank(card: Card): number;         // higher wins
export function legalCards(state: DokoState, seat: DokoSeat): Card[];
export function trickWinner(trick: readonly PlayedCard[]): DokoSeat;
export function applyMove(state: DokoState, seat: DokoSeat, move: DokoMove): DokoState;
export function scoreRound(state: DokoState): { winner: DokoSide; value: number; humanPoints: number };
export function botMove(state: DokoState, seat: DokoSeat): DokoMove | null;
```

Rules (D16, research R3):

- Deck: `rommeDeck()`? No: 48 cards = two copies of A, K, Q, J, 10, 9 in each suit (built in this
  module from `SUITS` and a `DOKO_RANKS` constant, not from `rommeDeck`). 12 each, `shuffleCards`.
- Trump order, highest first: both Herz-10 (Dullen; first Dulle beats second), then Damen C, S, H, D,
  then Buben C, S, H, D, then Karo A, 10, K, 9. Plain suits: A > 10 > K > 9.
- Points: A 11, 10 10, K 4, Q 3, J 2, 9 0; 240 in the deck.
- Following: trumps count as one suit; must follow the led suit (trump when trump led), any card when
  void. Trick winner: highest trump if any, otherwise highest of the led suit.
- Parties: a seat holding at least one Kreuz-Dame is `re`; both Kreuz-Damen in one hand makes that seat
  `re` and the other three `kontra`.
- Announcements (phase `announce`, before trick one): `re` or `kontra` by a player of that side, and
  `no90`, `no60`, `no30`, `schwarz` by a side. Human gets buttons for the options their side has;
  bots announce on a documented heuristic (Re with 7+ trumps or both Dullen, Kontra with 4+ trumps and
  two aces; keine 90 with 8+ trumps and both Dullen).
- Settlement: `re` wins at 121+, `kontra` at 120-. Extras: +1 per caught Fuchs (trick holds a Karo
  Ass played by a member of the losing side and won by the winning side), +1 per 40+ point trick
  (Doppelkopf) won. Announcements: each fulfilled one adds +1 and requires its threshold (Re 121,
  Kontra 120, keine 90 → 151, keine 60 → 181, keine 30 → 211, schwarz → 240); a side that misses its
  announcement loses the game and the announcement's point is not counted. `value = 1 + fuchs +
  doppelkopfTricks + fulfilledAnnouncements`. `humanPoints` = +value when the human's party wins and
  -value otherwise. Solos, Hochzeit, Armut, Karlchen and Schweine are absent.
- Bot policy (documented in the header, deterministic, ties by card id): announce by the heuristic
  above; lead trump while holding four or more, otherwise the highest plain-suit card; second seat
  plays the lowest legal card unless it can cheaply beat a low trick; third seat wins as cheaply as
  possible; fourth seat takes a trick worth 10+ points when it can; dump points to the partner when
  the partner is winning.
- Illegal moves (wrong phase, a card not held, a play out of turn, an announcement by the wrong side)
  return the same state.

### Jest cases

1. `builds the 48-card deck as two copies of every rank in every suit`
2. `deals 12 cards to each of the four seats`
3. `counts 240 points across the deck`
4. `ranks the two Dullen above all Damen, then Buben, then Karo ace, ten, king, nine`
5. `lets the first Dulle beat the second`
6. `ranks the plain suits ace above ten above king above nine`
7. `requires following suit and treats trumps as one suit`
8. `awards the trick to the highest trump or the highest led-suit card`
9. `marks every holder of a Kreuz-Dame as Re`
10. `makes a seat holding both Kreuz-Damen the whole Re party`
11. `lets Re win at 121 and Kontra at 120`
12. `counts a caught Fuchs when the opposing party wins a trick holding a Karo ace`
13. `counts a Doppelkopf for a trick of 40 points or more`
14. `sets the game value to one base point plus Fuchs, Doppelkopf and fulfilled announcements`
15. `requires 121 for a Re announcement and 120 for a Kontra announcement`
16. `requires 151, 181, 211 and 240 for keine 90, 60, 30 and schwarz`
17. `adds one point for each fulfilled announcement`
18. `awards the game to the other side when an announcement is missed`
19. `pays the game value to the winning party and its negative to the other`
20. `returns the same state for an illegal play, a wrong-side announcement or a move after scoring`
21. `announces Re on a strong hand and stays quiet on a weak one`
22. `plays its cheapest winning card in third seat and dumps points when the partner wins`
23. `never mutates the state it was given`

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesDoppelkopfRules.test.js`
  prints 1 suite, 23 tests passing.
- **Human, by reading**: read `scoreRound` against D16 and the header comment of `botMove`.

### Commit message

```
feat(doppelkopf): add the pure Doppelkopf rules module

Dullen, trump order, Re/Kontra parties, Ansagen, Fuchs and Doppelkopf tricks,
D16 settlement and a documented heuristic bot. Gate: 1 suite, 23 tests passing.
```

## 3. Slice S11. Doppelkopf screen, route, hub card, locales, e2e rows

**Goal.** A human plays a Doppelkopf Normalspiel against three bots, the hub opens the screen, and
the a11y and i18n sweeps cover it.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/(tabs)/games/doppelkopf.tsx` | create | the screen with the announcement phase |
| `app/(tabs)/games/_layout.tsx` | edit | `Stack.Screen name="doppelkopf"` |
| `app/(tabs)/games/index.tsx` | edit | route and entry |
| `components/locales/{en,de,fi}.json` | edit | doppelkopf keys |
| `e2e/games.spec.ts` | edit | GAME_CARDS entry and the group expectation |
| `e2e/games-a11y.spec.ts` | edit | ScreenName, SCREENS, ROWS, FIT_BOARDS |
| `e2e/i18n-coverage.spec.ts` | edit | games-doppelkopf screen |

### Rules and shapes

- `index.tsx`: `GameRoute` gains `'/games/doppelkopf'`; the entry uses `metric: 'points'`
  (arm exists from S7), `bestKey: 'kids_game_best_points'`, `group: 'cards'`,
  `accent: ACCENTS.doppelkopf`.
- `doppelkopf.tsx`: `dealDoppelkopf()` on mount; announcement phase exposes the human's legal
  announcements as 44 pt chips (Re/Kontra and keine 90/60/30/schwarz as applicable) plus `continue`
  (the `doppelkopf-action` button); bot announcements resolve on a timer with the same
  `BOT_DELAY_MS = 700` pattern. Then play with two-tap confirm, trick centre, last trick review, the
  Re/Kontra party badge on each seat once known (D16, `Player.vue` pattern in research R4), and the
  `GameResultPanel` overlay (testIDs `doppelkopf-result`, `doppelkopf-next`, table
  `doppelkopf-table`, turn `doppelkopf-turn`, hint `doppelkopf-hint`, hand cards
  `doppelkopf-card-<id>`). Progress: `record('doppelkopf', { points: scored.humanPoints })` once per
  round, guarded by `settled`, plus `awardGameXp(rewardFor(improved))`.
- a11y rows: `{ screen: 'doppelkopf', selector: 'body', kind: 'text' }` and
  `{ screen: 'doppelkopf', selector: '[data-testid="doppelkopf-turn"]', kind: 'text' }`.
  `FIT_BOARDS.doppelkopf = 'doppelkopf-table'`. `ScreenName` gains `'doppelkopf'`, `SCREENS` gains
  `{ name: 'doppelkopf', path: '/games/doppelkopf' }`, `e2e/i18n-coverage.spec.ts` gains
  `{ name: 'games-doppelkopf', path: '/games/doppelkopf' }`, `e2e/games.spec.ts` gains the card entry
  and the last `'games-group-cards'` in the group expectation (three cards, ten in total).
- i18n keys: `kids_game_doppelkopf_title`, `_desc`, `_rules`, announcement labels, party badges,
  turn and phase labels, hint lines, result lines, next round. All three locales, de/fi differing.

### Checks

- **Automated**: `timeout 900 bash -c 'npm run check && npx playwright test e2e/games-a11y.spec.ts -g "doppelkopf:" --workers=1'`
  passes all doppelkopf rows and the fit test.
- **Human, by reading**: confirm announcement chips are 44 pt and `aria-pressed`, the screen holds no
  rule logic, and the payout is guarded by `settled`.

### Commit message

```
feat(doppelkopf): play a Normalspiel against three bots

Screen with the announcement phase, route, hub card, de/en/fi keys, a11y
rows and i18n sweep entry. Gate: check passes, doppelkopf a11y rows pass.
```

## 3. Slice S12. Playwright card spec and CI step

**Goal.** One Playwright spec proves the three card screens deal deterministically, play a trick
through the bot turn, show a result panel, and draw faces and backs as non-zero boxes (D18).

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `e2e/cards.spec.ts` | create | the card-table spec |
| `.github/workflows/checks.yml` | edit | new step running `e2e/cards.spec.ts` with `--project=chromium --workers=1` |

### Rules and shapes

- Copy the `seedContext` pattern from `e2e/games.spec.ts` (onboarded English child, viewport 390x844)
  and write `window.localStorage.setItem('quizzy_random_seed', '7')` before load.
- Determinism: import `{ dealSkat }` from `../services/games/skatRules` and `randomFromSeed` from
  `../services/random`; compute the expected first hand for `dealer = 2`, then open `/games/skat` and
  assert the human hand cards (`[data-testid^="skat-card-"]`) match by id. The screen must make its
  first draw through `appRandom` so the seed reaches `dealSkat`.
- Card render (D18): on `/games/skat`, assert at least one `skat-card-` and one opponent back exist,
  each bounding box has width > 0 and height > 0, and the boxes differ in testID prefix (face vs
  back). No screenshot goldens.
- Play: tap the selected card, tap `skat-action`, wait for `skat-turn` to return to the human (bot
  played), assert the hand shrank by one and the trick area holds a card.
- Result: drive a round to scored by playing legal cards until `skat-result` is visible (bounded loop,
  step cap) and assert `skat-next` deals again; do the same for `romme` (seat count 2 for the shortest
  round) and `doppelkopf` (announcement continue first). Keep the loop bound explicit so a stuck
  screen fails on the cap.
- Also assert the hub shows the `games-group-cards` heading and all three cards open their tables.

### Checks

- **Automated**: `timeout 900 npx playwright test e2e/cards.spec.ts --workers=1` passes; and
  `timeout 420 npm run check` stays green.
- **Human, by reading**: confirm the spec selects only by testID, writes the seed before load, and
  carries no hard-coded card id that a rule module could derive.

### Commit message

```
test(cards): prove the three card tables in Playwright

Seeded deal, two-tap play, bot turn, result panel and a non-zero face and
back box for Skat, Rommé and Doppelkopf, plus the CI step.
Gate: cards spec passes, check green.
```

## 3. Slice S13. Docs and notices sync

**Goal.** One doc explains the card games for the next maintainer and the notices and rule text
agree with the shipped code.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `docs/CARD_GAMES.md` | create | deck provenance and fetch, fixed variant per game, metric mapping, test map |

### Rules and shapes

`docs/CARD_GAMES.md` states: the RevK CC0 deck and its options (and the fallback if used), each
game's fixed variant per D12/D13/D16 with the readings of section 0 spelled out, the metric mapping
(`points` and `bestPoints` for Skat and Doppelkopf, `penalty` and `bestTries` for Rommé), the rule
modules and their jest suites, the a11y and i18n spec entries, and the `e2e/cards.spec.ts` coverage.
Check that `THIRD-PARTY-NOTICES.md` matches the deck actually committed and that each locale's rule
text matches the scoring the code applies.

### Checks

- **Automated**: `timeout 420 npm run check` prints 52 suites and 933 tests (paste your counts).
- **Human, by reading**: read `docs/CARD_GAMES.md` beside tree.md D12, D13, D16 and confirm no rule
  text in the locales promises something the module does not do.

### Commit message

```
docs(cards): document the deck, the three variants and the test map

Gate: 52 suites, 933 tests passing.
```

## 9. Mutation table

| # | Guard | The one-line revert | The test that must go red |
| --- | --- | --- | --- |
| 1 | Deck completeness and byte ceiling | delete one `art/*.svg` | `checkCardDeck.js` names the missing file |
| 2 | Joker copies distinct by id | make `rommeDeck` reuse `${face}` for both copies | `keeps the two copies of one face distinct by id` |
| 3 | Shuffle copy, no input mutation | shuffle the input array in place | `never mutates the state it was given` / deck test 6 |
| 4 | Art map covers every deck id | drop one key from `CARD_ART` | `keys the map by every face fullDeck produces...` |
| 5 | Overlap keeps the hand inside the width | return `cardWidth` from `overlapStepFor` | `overlapStepFor keeps every card inside the available width` |
| 6 | Higher points win | flip `points > result.bestPoints` to `<` | `stores a higher bestPoints as an improvement` |
| 7 | Follow-suit obligation | remove the follow check in `legalCards` | `requires following the led suit while it is held` (Skat) |
| 8 | Overbid double | return the plain game value for a lost overbid | `scores a lost overbid at twice the lowest multiple that met the bid` |
| 9 | Skat counts at settlement | drop `skat` from the declarer's points | `counts the skat points for the declarer at settlement` |
| 10 | Rommé first meld 40 | accept a meld of 39 | `refuses a first meld under 40 points and allows one at 40` |
| 11 | Rommé layoff gate | allow a layoff before the first meld | `refuses a layoff before the player has made a first meld` |
| 12 | Hand-rommé double | skip the doubling | `doubles every value for a hand-rommé` |
| 13 | Doppelkopf Dulle order | rank Herz-10 as a plain ten | `ranks the two Dullen above all Damen...` |
| 14 | Doppelkopf announcement failure | award the game on card points anyway | `awards the game to the other side when an announcement is missed` |
| 15 | Rommé seat default 4 | default to 2 seats | `romme` fit/a11y rows and `e2e/cards.spec.ts` seat assertion |
| 16 | Deterministic deal from the seed | resolve the seed after the first draw | `e2e/cards.spec.ts` seeded hand assertion |

## 10. Risk register

| # | Risk | Mitigation |
| --- | --- | --- |
| 1 | The RevK generator form cannot be driven automatically | Documented fallback: AustinGabriel CC0 raw SVGs (F1), same stems, notices section names the repo |
| 2 | A RevK SVG uses a `<style>` block `react-native-svg` ignores, so a face renders blank or wrong | S12 proves a face and a back render with non-zero boxes; if a face fails, switch to the fallback deck and record the change in the notices |
| 3 | 56 SVG components inflate the web bundle | RevK is about 593 KB total (D11); `checkCardDeck.js` holds a 900,000 byte ceiling; the art map is one static record, no dynamic require |
| 4 | Card SVG text nodes enter the a11y text sweep and fail contrast | Rows identify measured elements; if a card's own text fails, the row set stays body/turn and the failure is recorded as a known gap only if the text is decorative; otherwise the label moves to `accessibilityLabel` only |
| 5 | Felt gradient drops white text under 4.5:1 | S7-S11 each run the a11y sweep on their own rows; gold stays on the rim and chips, text uses white or `SECONDARY_TEXT` |
| 6 | Skat bidding sequence disagrees with a store app | The bid table is generated from base × multiplier and pinned by test 1; the rules text names numeric Reizen |
| 7 | Bot plays illegally or loops | Every bot call goes through `legalCards` and `applyMove`; illegal moves return the same state; S12 caps the play loop |
| 8 | Bot strength makes every round unwinnable or trivial | Heuristics are documented per module; the human can choose contracts; metrics keep the best; S12 asserts a round can be driven to the result panel |
| 9 | New GameIds break a stored blob | `parseProgress` treats missing keys as empty results (existing behaviour); S5's round-trip case proves it |
| 10 | Rommé 110-card hand rendering overflows the phone | `cardLayout.overlapStepFor` keeps every card inside the width; the fit test holds `romme-table` at 390x844 |
| 11 | Playwright port 8081 busy from another checkout | Check `ss -ltnp | grep 8081`; stop own dev server before any spec run |

## 11. Definition of done

From a clean tree on `qrspi/card-games`:

1. `timeout 120 node scripts/checkCardDeck.js` prints `56 cards, <bytes> bytes, aspect <ratio>` and
   exits 0.
2. `timeout 420 npm run check` passes: typecheck, lint, jest with **52 suites, 933 tests** (paste the
   counts your run prints).
3. `timeout 900 npx playwright test e2e/games.spec.ts --project=chromium --workers=1` passes, the hub
   showing ten cards under three group headings.
4. `timeout 900 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1` passes,
   including the `skat`, `romme` and `doppelkopf` rows and fit tests.
5. `timeout 900 npx playwright test e2e/i18n-coverage.spec.ts --project=chromium` passes, including
   `games-skat`, `games-romme`, `games-doppelkopf`.
6. `timeout 900 npx playwright test e2e/cards.spec.ts --project=chromium --workers=1` passes.

What no automated test reaches: whether the felt table and the cards look premium to a person; how a
real phone renders the fanned hands and shadows; drag feel versus tap, since D14 ships two-tap
confirm; whether the bot policy makes a fun opponent; whether the rules text in three languages
teaches the variants clearly. Those need one human play-through of each game on the web build and on
a phone before release.
