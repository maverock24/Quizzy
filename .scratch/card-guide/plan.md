# Card guides, readable hands and clear status

- **Slug**: card-guide
- **Branch**: `qrspi/card-guide`, cut from `master` at `1b45c5c`
- **Stage**: Plan. Implement follows, one commit per slice, trailer `QRSPI: card-guide`
- **Spec**: `.scratch/card-guide/tree.md`, decisions D1 to D9, all settled and binding
- **Critical**: no
- **Written for**: an implementer with no context. Every path exists today or is created by the
  slice that names it. There are no blocking gaps.

## 0. Readings before the first commit

Places where the plan reads a decision rather than copying it. Each reading names the measurement
behind it.

1. **D4 "illegal cards dimmed" over existing D14 "no card is dimmed".** `CardHand.tsx:35-36` and
   `romme.tsx:275` say no card is dimmed and the gold ring marks legal cards. D4 is later and
   binding, so the plan dims cards that are illegal on the human's turn: Skat play, Doppelkopf play
   and Mau-Mau play. The gold ring stays on playable cards. Rommé keeps full colour because any
   single card can be discarded, so no card is illegal while the human is in `play`
   (`romme.tsx:298-318`). Update both comments to say this. Illegal cards stay pressable (a tap
   shows the illegal hint); do not mark them `aria-disabled`, because `games-a11y.spec.ts` reads
   `aria-disabled` controls as out of play.
2. **D3 "about 64 to 92 px on a phone" against the fit budgets.** The 64 px floor is kept when it
   fits the height budget at the arrival state. At 375x667 Doppelkopf the floor gives a two-row
   12-card hand of about 209 px, the reserved announcement chips cost 108 px
   (`doppelkopf.tsx:72-89`), and the table is left about 16 px. That still passes the fit test,
   which asserts no scroll, not a table floor. On the short desktop window 1280x600 the helper may
   pick a width below 64 px (about 66 px, one row) so the screen does not overflow. The Playwright
   width floor runs at 390x844 and 375x667 at arrival states, where 64 px or more holds.
3. **D7 "screens keep summing their chrome" with a dynamic hand height.** `HAND_MAX_HEIGHT = 92`
   (`cardScreen.ts:31`) stops being a constant. Each screen declares a base chrome without a hand,
   asks `handGeometryFor` for the current hand at `contentHeight - baseChrome`, and uses
   `baseChrome + geometry.height` in `boardSideFor`. No screen hard-codes a card height.
4. **D5 "guide states what the app actually does" against research copy.** The Rommé hand-rommé
   double in `research/4.md:107` is omitted from the guide. `rommeRules.ts:671-675` also needs
   `firstTurnMelded !== true`, and a Vorhand with 13 cards cannot empty the hand without melding
   first, so the double cannot trigger in a real deal. The docs state the code condition and the
   reachability limit. The guide keeps the other corrected facts: Skat automatic loss on any
   overbid, bids only the single next value, declaration before the skat pick-up; Doppelkopf Fuchs
   per Karo Ace entry and Schwarz at 240 own-side points; Mau-Mau Finnish "Jätkä (J)" and "toive".
5. **D6 guide back row.** `GamesScreenShell` always calls `router.dismissTo('/games')`
   (`GamesScreenShell.tsx:67`). Opened from a live game that drops the round. The guide passes an
   optional `onBack` to the shell: `router.canGoBack() ? router.back() : router.dismissTo('/games')`.
   The back row keeps its 44 px total height, so the fit tests do not move.
6. **D6 registration.** The guide is exempt from the no-scroll fit test like the hub: add its
   SCREENS entries and ROWS rows, do not add `FIT_BOARDS` keys, and extend the skip to
   `screen.name === 'hub' || screen.name.startsWith('guide-')`. One guide entry runs the layout
   tests; the other three use `layout: false`.

## 1. Gate, commands, standing constraints

The gate command is `timeout 120 npm run check` (`npm run typecheck && npm run lint && npm run
test:ci`). It was measured on this checkout on 2026-12-26: 58 suites, 1027 tests, 8.83 s, typecheck
and lint clean. That matches the ticket baseline. The `44 suites / 787 tests` line in
`AGENTS.md` is stale.

Per-slice commands are in each slice. Long Playwright runs use the timeout shown in the slice.

Standing constraints, each enforceable by the gate or a named spec:

1. **Gate before every commit:** `timeout 120 npm run check`. Paste the counts your run prints
   when they differ from the plan.
2. **Commit trailer:** every slice commit ends with `QRSPI: card-guide`. Never push, never merge.
3. **No rules change:** `services/games/{skat,romme,doppelkopf,mauMau}Rules.ts` stay untouched.
   `SEED = 7`, the seeded deals and bot policies stay as they are (D8).
4. **Pure helpers only in `services/games/`:** a helper with jest cases lives in
   `services/games/<name>.ts` and its test in `services/__tests__/<name>.test.js`. No helper
   imports React, components, or `cardArt.ts`; jest must never load an SVG at module scope.
5. **i18n parity:** every new key exists in `components/locales/{en,de,fi}.json`; de and fi values
   never equal English except proper names in `IDENTICAL_TO_ENGLISH_ALLOWED` (`localeParity.test.js`
   lines 17-37); placeholders match; template-built keys are out of the parity scan, so data tables
   use `key`, `*Key` property names. Append new keys at the end of each JSON so existing line
   references in the docs stay valid. Finnish Mau-Mau uses "Jätkä (J)" and "toive".
6. **A11y:** every control is at least 44 px in both dimensions (`CONTROL_HEIGHT = 44`), text
   measures at least 4.5:1, borders and marks at least 3:1, and disabled controls dim below 0.7
   (`games-a11y.spec.ts:63-67`). Reuse `GOLD`, `CREAM`, `SURFACE`, `SURFACE_BORDER`,
   `CONTROL_BORDER`, `SECONDARY_TEXT`, `BEST_TEXT` and white. The only new token is
   `ILLEGAL_CARD_OPACITY = 0.5` in `theme.ts`.
7. **Fit:** the four card screens pass the existing fit test at 390x844, 375x667, 1280x720,
   1024x768 and 1280x600 in the arrival state. Their `FIT_BOARDS` names stay `skat-table`,
   `romme-table`, `doppelkopf-table`, `maumau-table`. The guide is exempt by name prefix.
8. **Playwright harness:** no `expo start --web` of your own may run; check `ss -ltnp | grep 8081`
   first. Specs start their own server (`reuseExistingServer: false`). Seeds, `speechSynthesis`
   stub and `seedContext` stay unchanged. CI is unchanged: extend `e2e/cards.spec.ts`,
   `e2e/games-a11y.spec.ts` and `e2e/i18n-coverage.spec.ts`; add no spec file and no workflow step.
9. **Existing testIDs survive:** `skat-turn`, `romme-turn`, `doppelkopf-turn`, `maumau-turn`, every
   `-hint`, every `-table`, every `<prefix>-card-<id>`, `games-back` and `game-card-<id>`. New
   testIDs are listed in the slice that creates them.
10. **Sizing (D3, D7, D9):** hand card width scales from the viewport floor 64 up to 92, the
    desired overlap is one third, the visible strip never drops below 0.6 of a card width when a
    row can hold the hand, two rows replace a row that cannot, and the enlarge control opens a
    single-card overlay that never changes selection or plays a card.

## 2. The slices at a glance

| Slice | What it is | Needs |
| --- | --- | --- |
| S1 | Hand geometry and peek sizing helpers | none |
| S2 | Card event helpers | none |
| S3 | Bigger two-row hand, readable overlap and enlarge peek on all four screens | S1 |
| S4 | Clarity package: phase banner, prompts, event line, trick result, illegal-card dimming | S2, S3 |
| S5 | In-app guide route, content and three-locale copy | S4 (locale file order; content independent) |
| S6 | Guide entry controls on the four game screens and the hub cards | S5 |
| S7 | Playwright proofs, a11y and i18n registration | S1 to S6 |
| S8 | Docs corrected to code and `docs/CARD_GUIDE.md` | S1 to S7 |

Order is binding because S3/S4 share components and screens, S5/S6/S7 share locale files and
registration, and S8 describes what S1 to S7 shipped. S1 and S2 touch different new files and can
run in parallel worktrees; every other slice follows in order.

## 3. Slice S1. Hand geometry and peek sizing helpers

**Goal.** Pure hand sizing and peek sizing that can be tested in Node before any screen changes.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/cardLayout.ts` | edit | add the hand and peek constants and the five new pure functions below; keep every existing export and formula |
| `services/__tests__/gamesCardLayout.test.js` | edit | add six cases; the nine existing cases stay green |

### Rules and shapes

```ts
export const HAND_CARD_MIN = 64;
export const HAND_CARD_MAX = 92;
export const HAND_WIDTH_RATIO = 0.2;
export const HAND_OVERLAP = 1 / 3;
export const HAND_MIN_STRIP_RATIO = 0.6;
export const HAND_ROW_GAP = 4;
export const HAND_MIN_TABLE_SIDE = 48;
export const PEEK_WIDTH_RATIO = 0.78;
export const PEEK_RESERVED_HEIGHT = 160;

export type HandRowPlan = { rows: 1 | 2; perRow: number; step: number };
export type HandGeometry = HandRowPlan & {
  availableWidth: number;
  cardWidth: number;
  cardHeight: number;
  lift: number;
  height: number;
};

export function handCardWidthFor(availableWidth: number): number;
export function handRowsFor(cardWidth: number, count: number, availableWidth: number): HandRowPlan;
export function handGeometryFor(availableWidth: number, count: number, availableHeight: number): HandGeometry;
export function peekCardSizeFor(availableWidth: number, availableHeight: number): { width: number; height: number };
```

- **Card width.** `scaled = Math.round(availableWidth * 0.2)`; return
  `Math.min(Math.max(scaled, 64), 92, Math.max(Math.floor(availableWidth), 1))`, with 1 for a
  non-finite or zero width. Measured at content widths: 350 gives 70, 335 gives 67, 510 gives 92.
  The cap by the available width prevents a card wider than its box on a tiny viewport.
- **Row plan.** `desiredStep = max(1, floor(cardWidth * (1 - HAND_OVERLAP)))`;
  `minStep = max(1, floor(cardWidth * HAND_MIN_STRIP_RATIO))`;
  `fitStep(n) = n <= 1 ? cardWidth : floor((availableWidth - cardWidth) / (n - 1))`;
  `maxPerRow = max(1, floor((availableWidth - cardWidth) / minStep) + 1)`.
  If `count <= maxPerRow`: `rows = 1`, `perRow = count`, `step = count <= 1 ? cardWidth
  : min(desiredStep, fitStep(count))`. Otherwise `rows = 2`, `perRow = ceil(count / 2)`,
  `step = max(1, min(desiredStep, fitStep(perRow)))`. The step never exceeds the desired one-third
  overlap, and it drops toward the 0.6 strip only to keep a row inside the width.
- **Geometry.** `cardHeight = max(ceil(cardWidth / CARD_ASPECT), 1)`;
  `lift = liftFor(cardWidth)`; `height = rows * cardHeight + (rows - 1) * HAND_ROW_GAP + lift +
  ceil(cardWidth * 0.12)`; `availableWidth` is carried for `CardHand`.
- **Height budget.** Let `cap = handCardWidthFor(availableWidth)` and `floorWidth =
  min(HAND_CARD_MIN, cap)`. Build geometry for a width with `handRowsFor`. In order: (1) choose the
  largest width in `[floorWidth, cap]` whose `height <= availableHeight - HAND_MIN_TABLE_SIDE`;
  (2) else, if the geometry at `cap` has `height <= availableHeight - 1`, return it;
  (3) else decrement the width from `cap - 1` down to 1 and return the first width whose height
  is `<= availableHeight - 1`. Never return a height above `availableHeight`. Step 1 prefers a
  table of at least 48 px; step 2 keeps the viewport-scaled width when no table can be reserved.
- **Peek.** `byWidth = floor(availableWidth * 0.78)`;
  `byHeight = floor(max(availableHeight - 160, 1) * CARD_ASPECT)`; width is
  `max(1, min(byWidth, byHeight))`; height is `max(ceil(width / CARD_ASPECT), 1)`. Non-finite
  arguments count as 0. Measured: 350x734 gives 273x383; 335x557 gives 261x366.
- Every function guards non-finite input, returns a fresh object, and mutates no argument.

### Jest cases

1. `handCardWidthFor scales with the phone width between 64 and 92` (350 to 70, 335 to 67, 510 to
   92, 200 to 64, 40 to 40, 0 and NaN to 1).
2. `handRowsFor overlaps by a readable strip and keeps every row inside the width` (for counts
   5, 7, 10, 12, 14 at 350 and 335: step is positive, at least `floor(0.6 * width)` when the row
   fits, at most `floor(2/3 * width)`, and `width + (perRow - 1) * step <= availableWidth`).
3. `handRowsFor splits into two rows when one row cannot hold the hand` (5 at 70/350 is one row;
   8 at 70/350 is two rows of 4 with step 46; 12 at 64/510 is one row because 12 cards fit with
   step 40; 14 at 70/350 is two rows of 7 with step 46).
4. `handGeometryFor keeps the 64 px floor on the phone and reserves the table` (350, 10, 734-224
   gives width 70, rows 2, height 217, table 293; 335, 12, 557-332 gives width 67, rows 2, height
   209, table 16 at that tight arrival state).
5. `handGeometryFor shrinks below the floor only when the height budget cannot hold it` (510, 12,
   490-332 = 158 gives width 66, rows 1, height 109, table 49; 510, 12, 610-332 = 278 gives width
   74, rows 2, height 230, table 48).
6. `peekCardSizeFor fits the enlarged card inside the shell height` (350x734 gives 273x383 and
   height plus 160 is at most 734; 335x557 gives 261x366; 0x0 gives a positive box and never
   throws).

### Checks

- **Automated:** `timeout 120 npx jest services/__tests__/gamesCardLayout.test.js --ci`, expected
  15 tests in one suite (9 old plus 6 new).
- **Human, by reading:** read `handRowsFor` and `handGeometryFor` and confirm no literal card size
  other than the named floor, ceiling, ratio, gap and table reservation; confirm the two-row split
  only happens when one row cannot keep the 0.6 strip.

### Commit message

```
feat(cards): add viewport-scaled hand and peek geometry helpers

Add handCardWidthFor, handRowsFor, handGeometryFor and peekCardSizeFor to
cardLayout with six jest cases. The hand width scales from 64 to 92 px, the
overlap targets one third with a 0.6 visible strip, a hand falls back to two
rows, and the height budget reserves at least 48 px for the table when it can.
```

## 3. Slice S2. Card event helpers

**Goal.** Pure transition-to-event functions so the screens can say what just happened without
duplicating rules in JSX.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/cardStatus.ts` | create | event union and one diff function per card game |
| `services/__tests__/gamesCardStatus.test.js` | create | eight jest cases |

### Rules and shapes

```ts
export type CardEvent =
  | { kind: 'bid'; seat: number; value: number }
  | { kind: 'pass'; seat: number }
  | { kind: 'ramsch' }
  | { kind: 'declare'; seat: number; contract: 'suit' | 'grand' | 'null' }
  | { kind: 'discard'; seat: number }
  | { kind: 'play'; seat: number; card: Card }
  | { kind: 'trick'; seat: number; points: number }
  | { kind: 'announce'; announcement: 're' | 'kontra' | 'no90' | 'no60' | 'no30' | 'schwarz' }
  | { kind: 'leads'; seat: number }
  | { kind: 'draw'; seat: number }
  | { kind: 'meld'; seat: number; count: number }
  | { kind: 'layoff'; seat: number; count: number }
  | { kind: 'discardCard'; seat: number; card: Card }
  | { kind: 'wish'; seat: number; suit: Suit }
  | { kind: 'drawTwo'; seat: number }
  | { kind: 'skip'; seat: number }
  | { kind: 'mau'; seat: number }
  | { kind: 'penalty'; seat: number };

export function eventForSkat(prev: SkatState, next: SkatState): CardEvent | null;
export function eventForDoppelkopf(prev: DokoState, next: DokoState): CardEvent | null;
export function eventForRomme(prev: RommeState, next: RommeState): CardEvent | null;
export function eventForMauMau(prev: MauMauState, next: MauMauState): CardEvent | null;
export function trickResultFor(tricks: readonly { winner: number; points: number }[]):
  { winnerSeat: number; points: number } | null;
```

Only rule types are imported as types; the module loads no React, no component, no asset. Each
diff function returns `null` when `prev === next` or when nothing observable changed. The exact
detection rules:

- **Skat:** bid when `next.bid.value > prev.bid.value` (actor `prev.bid.turn`); pass when
  `next.bid.passed` gained a seat (actor `prev.bid.turn`); Ramsch when `next.phase === 'play'` and
  `prev.phase === 'bidding'` and `next.contract?.kind === 'ramsch'`; declare when `prev.contract
  === null` and `next.contract !== null` in `discard`; discard when `discard` becomes `play` with
  a non-Hand contract and the declarer's hand drops to 10; trick when `next.tricks.length >
  prev.tricks.length` (last entry); play when `next.trick.length > prev.trick.length` (last
  played card).
- **Doppelkopf:** announcements when `next.announcements` differs from `prev.announcements`; the
  first changed field gives the announcement kind (`re`/`kontra`/one of the four Absagen); leads
  when `prev.phase === 'announce'` and `next.phase === 'play'` with `next.leader`; trick and play
  as in Skat.
- **Rommé:** draw when `next.phase === 'play'` and `prev.phase === 'draw'` with `prev.turn`'s hand
  one card larger; meld when `next.melds.length > prev.melds.length` (actor `prev.turn`, count is
  the new meld's card count); layoff when the meld count is equal and the total meld cards grew
  (actor `prev.turn`); discardCard when `next.discards.length > prev.discards.length` (actor
  `prev.turn`, card last discard).
- **Mau-Mau:** play or special card when the discard top changes (actor `prev.turn`); wish when
  `prev.wish === null` and `next.wish !== null`; drawTwo when another seat's hand grew by 2 in the
  same move; skip when the discard grew and the turn skipped the seat after `prev.turn`; draw when
  `prev.turn`'s hand grew by 1; penalty when `prev.turn`'s hand grew by 2 after playing; mau when
  `next.mauCalled[prev.turn]` became true.
- `trickResultFor` returns the last trick's winner seat and points, or null for an empty list.
- A guard error must never be thrown for a missing array; read only fields the types promise.

### Jest cases

1. `eventForSkat reports a pass with the passing seat`
2. `eventForSkat reports the next bid value and its actor`
3. `eventForSkat reports Ramsch when the third pass ends the auction`
4. `eventForSkat reports declare, discard, play and a completed trick in order`
5. `eventForDoppelkopf reports an announcement, who leads and a trick result`
6. `eventForRomme reports draw, meld, layoff and discard`
7. `eventForMauMau reports play, wish, draw and a special card`
8. `eventForDoppelkopf and eventForSkat return null for an unchanged state and mutate nothing`

Build states through the rule modules with `randomFromSeed` as the existing rule tests do; do not
hand-write partial states that the rules would reject.

### Checks

- **Automated:** `timeout 120 npx jest services/__tests__/gamesCardStatus.test.js --ci`, expected
  8 tests in one new suite (suite count 59 after this slice).
- **Human, by reading:** confirm every event kind has one detection branch and that no branch
  mutates `prev`, `next` or any nested array; confirm only type imports come from the rule modules.

### Commit message

```
feat(cards): derive status events from rule state transitions

Add cardStatus with four pure diff functions and trickResultFor, plus eight
jest cases over seeded deals. The screens can now name bids, passes, Ramsch,
declarations, discards, announcements, draws, melds, tricks and Mau-Mau
effects without repeating rule logic in JSX.
```

## 3. Slice S3. Bigger two-row hand, readable overlap and enlarge peek on all four screens

**Goal.** Every card screen draws a hand between 64 and 92 px wide on a phone, overlaps by about a
third, falls back to two rows, keeps the fit tests green, and opens a large single-card peek from
a dedicated control.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/games/cards/cardScreen.ts` | edit | remove `HAND_CARD_MAX`, `HAND_GAP`, `handHeightFor`, `HAND_MAX_HEIGHT`, `handWidthFor`; keep the control tokens and `CARD_CONTROL_STYLES` |
| `components/games/cards/CardHand.tsx` | edit | accept `geometry: HandGeometry`; render one or two rows; use `geometry.lift`, `geometry.step`, `geometry.cardHeight`; keep every card testID `-card-<id>` |
| `components/games/cards/CardPeek.tsx` | create | large single-card overlay with one 44 px close control |
| `components/locales/{en,de,fi}.json` | edit | append `kids_game_card_enlarge`, `kids_game_card_close` |
| `app/(tabs)/games/skat.tsx` | edit | base chrome without a hand, geometry call, peek state, enlarge control |
| `app/(tabs)/games/romme.tsx` | edit | same, with `HUMAN` count and existing selection model |
| `app/(tabs)/games/doppelkopf.tsx` | edit | same, keeping the current announcement reserve for now |
| `app/(tabs)/games/maumau.tsx` | edit | same, with the pending-wish state |

S4 owns `CardStatus.tsx`; it has no consumer until then.

### Rules and shapes

- **CardHand rendering.** `const { cardWidth, cardHeight, step, perRow, rows, lift, height,
  availableWidth } = geometry; const row = Math.floor(index / perRow); const col = index %
  perRow;`. Place each card `left: Math.round(col * step)`, `bottom: lift + row * (cardHeight +
  HAND_ROW_GAP)` (row 0 at the bottom, row 1 above), `zIndex: selected ? count + 1 : row * perRow +
  col + 1`. The container is `{ width: availableWidth, height }`. Keep the fan rotation
  (`transformOrigin: '50% 150%'`), the selected lift and shadow, and the gold `ring` for playable
  cards. Two rows use the same step in both rows; no half-step offset, so every row stays inside
  `availableWidth`.
- **Screen layout.** Replace the screen chrome constant with a base constant that omits the hand:

  | Screen | Current chrome | Base without hand | Arrival hand count |
  | --- | --- | --- | --- |
  | Skat | 316 (`skat.tsx:80-89`) | 224 | 10, later 12 in discard |
  | Rommé | 372 (`romme.tsx:83-92`) | 280 | 13 (dealer 14 on their turn) |
  | Doppelkopf | 424 (`doppelkopf.tsx:80-89`) | 332 | 12 |
  | Mau-Mau | 316 (`maumau.tsx:68-76`) | 224 | 5 |

  In each screen, let `extraRows` be the conditional rows that exist today (Skat contract chips,
  Mau-Mau suit row):
  ```ts
  const baseChrome = BASE_CHROME + extraRows;
  const hand = handGeometryFor(
    contentWidth(width),
    Math.max(humanCards.length, 1),
    contentHeight(height) - baseChrome,
  );
  const chrome = baseChrome + hand.height;
  const tableSide = boardSideFor(width, height, chrome);
  ```
  Do not pass `handHeightFor`. Pass `geometry={hand}` to `CardHand`; remove the `handWidthFor`
  call and `handWidth` variable.
- **Peek control.** Each screen keeps `selected` as today and adds `peekId: string | null`.
  When `selected !== null`, the control row renders a `Pressable` with
  `testID="<prefix>-peek-open"` (`skat-peek-open` etc.), `accessibilityRole="button"`,
  `accessibilityLabel={t('kids_game_card_enlarge')}`, `CARD_CONTROL_STYLES.control` and the label
  text. Its `onPress` sets `peekId = selected`. It never changes `selected`, never calls a move and
  never changes `hint`.
- **Overlay.** `const peekCard = humanCards.find(card => card.id === peekId) ?? null;` and
  `const peekSize = peekCardSizeFor(contentWidth(width), contentHeight(height));` Render
  `overlay={resultPanel ?? (peekCard ? <CardPeek ... /> : null)}`. `CardPeek` takes the card, its
  already translated label, `width`, `height`, `closeLabel` (`t('kids_game_card_close')`),
  `onClose`, and renders a panel with `testID="card-peek"`, the `CardFace` as a non-pressable image
  with `testID="card-peek-face"`, and a `Pressable` close button with `testID="card-peek-close"`,
  `minHeight: 44`, `minWidth: 44`, bordered `CONTROL_BORDER`. Because it sits in the shell
  `overlay`, the shell already hides the body from assistive technology and blocks body taps.
- **No long-press.** D9 allows a dedicated enlarge control; use only the control so a long press
  cannot fall through to a card press.
- **Cards are not dimmed yet.** `illegalIds` and dimming arrive in S4.

### Jest cases

None new. `gamesCardLayout.test.js` from S1 covers the helper; the four screens are covered by the
existing Playwright fit test in S7 and by the gate.

### Checks

- **Automated:** `timeout 120 npm run check`, expected 59 suites and 1041 tests (1027 baseline +
  6 layout + 8 status; no new tests in S3). Then run the existing fit proof later in S7; if time
  allows,
  `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g
  "fits the window"` after stopping your own web server.
- **Human, by reading:** in each screen, read the chrome base sum and the geometry call and
  confirm the same object supplies both the hand height and the table side; read the peek press
  handler and confirm it only sets `peekId`; confirm `HAND_MAX_HEIGHT` no longer exists anywhere
  (`grep -rn HAND_MAX_HEIGHT` is empty).

### Commit message

```
feat(cards): draw bigger two-row hands and add an enlarge peek

Replace the 56 px hand cap with the viewport geometry helper on Skat, Romme,
Doppelkopf and Mau-Mau. Hands overlap by about a third, fall back to two rows,
sum their real height into the screen chrome, and open a 44 px enlarge control
that shows one large card in the shell overlay without changing selection.
```

## 3. Slice S4. Clarity package: phase banner, prompts, event line, trick result and illegal-card dimming

**Goal.** A player can see whose turn it is, what to do, what just happened and which cards are
illegal, on every one of the four card screens.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/cardStatus.ts` | edit only if S2 needs a branch the screen needs | keep the event union from S2 |
| `components/games/cards/CardStatus.tsx` | create | hint line, optional event line, shared styles |
| `components/games/cards/CardFace.tsx` | edit | add `dimmed?: boolean`; apply `opacity: ILLEGAL_CARD_OPACITY` to the frame; keep `accessibilityRole`, label, `aria-selected` and press |
| `components/games/cards/CardHand.tsx` | edit | add `illegalIds?: readonly string[]`; pass `dimmed` to `CardFace`; update the D14 comment to the S0.1 reading |
| `components/games/cards/cardScreen.ts` | edit | export `CARD_EVENT_HEIGHT = 20` (one event line) and `CARD_STATUS_HEIGHT = HINT_HEIGHT + CARD_EVENT_HEIGHT` |
| `components/games/theme.ts` | edit | export `ILLEGAL_CARD_OPACITY = 0.5` with a comment naming the 0.5 measurement and the pressable-but-illegal rule |
| `app/(tabs)/games/skat.tsx` | edit | phase banner, prompts, event line, trick result, dimming, chrome |
| `app/(tabs)/games/romme.tsx` | edit | phase banner, prompts, event line, two-card hint, redeal event, no dimming |
| `app/(tabs)/games/doppelkopf.tsx` | edit | phase banner, announce single-line status, play event/trick line, leads event, dimming, announce reserve only in announce |
| `app/(tabs)/games/maumau.tsx` | edit | phase banner, prompts, wish line, event line, dimming, chrome |
| `components/locales/{en,de,fi}.json` | edit | append phase, prompt, event and wish keys; fix `fi.json` `kids_game_maumau_rules` `J:käsky` to `Jätkä (J):toive` |

### Rules and shapes

- **CardStatus.** Props: `prefix: string`, `hint: string`, `event?: string`, `showEvent?: boolean`.
  It renders the hint `Text` with the existing `testID={`${prefix}-hint`}` (so every existing row
  and spec still finds it) and, when `showEvent !== false`, a second `Text` with
  `testID={`${prefix}-event`}` and `minHeight: 20`. The event line is a placeholder when `event`
  is empty so the reserved height is honest. `showEvent` defaults to true; only Doppelkopf
  announce passes false.
- **Phase banner.** Keep the existing turn `Text` and its testID (`skat-turn` etc.). Change its
  text to `${t(phaseKey)} · ${turnText}` using new keys
  `kids_game_skat_phase_{bidding,discard,play}`, `kids_game_romme_phase_{draw,play}`,
  `kids_game_doppelkopf_phase_{announce,play}`, `kids_game_maumau_phase_play`. The testID stays
  the same so the existing a11y rows and cards spec keep working.
- **Prompt in the hint line.** Priority: an error hint the human just triggered (illegal, wait,
  declareFirst, twoPicked, invalid meld, first meld, draw first) wins; otherwise show the phase
  prompt. Add `kids_game_skat_prompt_bid` ("Bid the next number or pass"),
  `kids_game_skat_prompt_play` ("Tap a legal card"), `kids_game_maumau_prompt_play` ("Play a
  matching card or tap Draw"), and `kids_game_romme_hint_two_picked` ("A meld needs at least three
  cards, or pick one card to discard"). Reuse existing prompts
  (`kids_game_skat_declare_prompt`, `kids_game_skat_discard_prompt`, `kids_game_romme_prompt_*`,
  `kids_game_doppelkopf_prompt_*`, `kids_game_maumau_hint_*`). Every blank hint state keeps a
  prompt or a wait line.
- **Event line.** Add `const prevStateRef = useRef(state); const [event, setEvent] = useState<CardEvent | null>(null);`
  and a `useEffect` on `state`: if `state === prevStateRef.current`, return; call the screen's
  `eventFor*`, store it when not null, set `prevStateRef.current = state`; clear `event` in
  `newRound` (and in `changeSeatCount` for Rommé after setting the redeal event). Render the event
  by mapping `CardEvent.kind` through a module-level data table whose entries use `key:
  'kids_game_event_<name>'` (so `localeParity.test.js` checks them), passing `seat` names from the
  screen's existing seat labels, `card` from `cardLabel`, `value`, `points`, `count`, `suit` from
  the existing suit keys and `announcement` from the existing announcement keys. Add shared event
  keys: `kids_game_event_bid`, `_pass`, `_ramsch`, `_declare`, `_discard`, `_play`, `_trick`,
  `_announce`, `_leads`, `_draw`, `_meld`, `_layoff`, `_discard_card`, `_wish`, `_draw_two`,
  `_skip`, `_mau`, `_penalty`. Each key is a short one-line sentence with the same placeholders in
  all three locales.
- **Per-game clarity:**
  - Skat: event line shows bids, passes, all-pass Ramsch, bot declaration, bot discard, trick
    result (winner and points) and the next play; trick result uses `eventForSkat`'s `trick`
    event. Illegal dimming passes `humanCards.filter(c => !legalIds.includes(c.id))` only while
    `state.phase === 'play' && isHumanTurn`. During bidding and discard no card is dimmed.
  - Rommé: event line shows bot/human draw, meld, layoff and discard; `changeSeatCount` sets a
    local redeal event `{ kind: 'redeal', count }` or a hint with key
    `kids_game_romme_hint_redeal` ("New deal with {{count}} players"). No card is dimmed; keep
    `playableIds` as today and update the D14 comment in `romme.tsx:275`.
  - Doppelkopf: in `announce`, pass `showEvent={false}` and show bot announcements and the
    announcement prompt in the hint line, so arrival chrome stays 332 and the 64 px hand floor
    still fits at 375x667. Make `ANNOUNCE_ROWS_HEIGHT` count in chrome only while
    `state.phase === 'announce'`. In `play`, add `CARD_EVENT_HEIGHT` to chrome, show the event
    line, emit `leads` on the announce-to-play change, trick results and plays, and dim illegal
    cards while `isHumanTurn` (`!legalIds.includes(id)`).
  - Mau-Mau: event line shows play, wish, draw, draw-two, skip, Mau and missed-Mau penalty.
    While `state.wish !== null`, replace the HUD second line with
    `t('kids_game_maumau_wish_line', { suit })` and `testID="maumau-wish"`; otherwise keep
    `kids_game_maumau_best`. Dim cards not in `plays` while `isHumanTurn && pendingCard ===
    null`. A tap on a card while a wish is open keeps the existing guard and shows the wish hint.
- **Chrome.** Add `CARD_EVENT_HEIGHT` to Skat, Rommé and Mau-Mau base chrome; add it to
  Doppelkopf only in `play`. All four keep the S3 formula `boardSideFor(width, height,
  baseChrome + hand.height)` with the new base. Fit tests run at arrival: Skat bidding has no
  event copy but reserves 20 px; Rommé draw, Mau-Mau play and Doppelkopf announce keep their
  arrival states inside the window.
- **Translations.** All new keys in en, de and fi; no de/fi value equals English; placeholders
  identical; Finnish uses "Jätkä (J)" and "toive". Append at the end of each JSON.

### Jest cases

None new in this slice. S2's eight cases cover the event derivation. The gate also runs the locale
parity suite over every new key.

### Checks

- **Automated:** `timeout 120 npm run check`, expected 59 suites and 1041 tests (1027 + 6 + 8),
  with the locale parity suite passing.
- **Human, by reading:** walk the seven gaps in `research.md` section R1 and point at the line in
  each screen that now shows text for it: bot turns, Skat bidding, bot declaration and discard,
  all-pass Ramsch, trick result, Rommé draw and two-card selection and redeal, Doppelkopf
  announcement and who leads, Mau-Mau wish and 7/8/missed-Mau. Confirm the rule modules have no
  diff (`git diff --stat services/games/*Rules.ts` empty).

### Commit message

```
feat(cards): add phase banner, event line and illegal-card dimming

Show phase plus turn in the existing turn line, fill the hint line with the
phase prompt, add a one-line event summary for bids, passes, Ramsch, bot
moves, announcements, draws, melds, wishes and trick results, show the active
Mau-Mau wish, and dim illegal cards on Skat, Doppelkopf and Mau-Mau. Doppelkopf
keeps a single-line announce status and frees the announcement reserve in play.
```

## 3. Slice S5. In-app guide route, content and three-locale copy

**Goal.** `/games/guide?game=<skat|romme|doppelkopf|maumau>` renders a scrolling guide whose
steps and rules match the app and read naturally in English, German and Finnish.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/cardGuide.ts` | create | game list, parameter parser and the content key table |
| `app/(tabs)/games/guide.tsx` | create | scrolling guide screen inside `GamesScreenShell` |
| `app/(tabs)/games/_layout.tsx` | edit | register `<Stack.Screen name="guide" options={{ headerShown: false }} />` |
| `components/locales/{en,de,fi}.json` | edit | append shared guide keys and per-game steps, sections and examples |
| `services/__tests__/gamesCardGuide.test.js` | create | four jest cases |

### Rules and shapes

- **Data module.** `GUIDE_GAMES = ['skat', 'romme', 'doppelkopf', 'maumau'] as const; export type
  GuideGame = (typeof GUIDE_GAMES)[number];` `guideGameFromParam(value: string | string[] |
  undefined): GuideGame | null` accepts a string or the first element of an array, trims nothing
  else, and returns null for everything else. `GUIDE_CONTENT: Record<GuideGame, { titleKey:
  string; steps: readonly { key: string }[]; sections: readonly { titleKey: string; bodyKey:
  string; exampleKey?: string }[] }>`.
  Use the existing `kids_game_<game>_title` keys as `titleKey` for the four games (all four
  already exist in every locale).
- **Keys.** Shared: `kids_game_guide_title` ("How to play"), `kids_game_guide_steps_title` ("Step
  by step"), `kids_game_guide_example_title` ("Example"). Per game: `kids_game_<game>_guide_step_1`
  to `_step_6` (Rommé and Mau-Mau may use 5), and body keys
  `kids_game_<game>_guide_<section>`. Sections per game:
  - Skat: `objective`, `deal`, `bidding`, `contract`, `trumps`, `plays`, `phases`, `scoring`,
    `example`.
  - Rommé: `objective`, `deal`, `turns`, `melds`, `values`, `going_out`, `example`.
  - Doppelkopf: `objective`, `deal`, `parties`, `trumps`, `plays`, `phases`, `scoring`,
    `example`.
  - Mau-Mau: `objective`, `deal`, `values`, `plays`, `phases`, `scoring`, `example`.

  Each body key is one short paragraph or a newline-separated bullet list; each `exampleKey` is the
  worked example that lands in the tinted box. Copy source is `research/4.md` with these
  corrections applied: Rommé omits the hand-rommé double; Skat states bids move only to the next
  value, declaration comes before the skat pick-up, and any bid above the game value loses
  automatically; Doppelkopf Fuchs counts each Karo Ace entry (two in one trick count two) and
  Schwarz means 240 own-side points, not every trick; Mau-Mau Finnish says "Jätkä (J)" and
  "toive". Steps name the real controls with the existing locale terms (Bid, Pass, Declare,
  Discard, Play, Draw, Meld, Lay off, Mau!, Continue) and never concatenate a key at runtime.
- **Route screen.** `const params = useLocalSearchParams<{ game?: string | string[] }>(); const
  game = guideGameFromParam(params.game) ?? 'skat';` Keep that fallback with a comment: the hub
  and game controls always pass a valid game. Render:
  ```tsx
  <GamesScreenShell title={t('kids_game_guide_title')}>
    <View testID="guide-screen">
      <Text testID="guide-title" accessibilityRole="header">{t(content.titleKey)}</Text>
      <Text testID="guide-steps" accessibilityRole="header">{t('kids_game_guide_steps_title')}</Text>
      {content.steps.map((step, index) => <Text key={step.key}>{`${index + 1}. ${t(step.key)}`}</Text>)}
      {content.sections.map((section) => (
        <View key={section.bodyKey}>
          <Text accessibilityRole="header">{t(section.titleKey)}</Text>
          <Text>{t(section.bodyKey)}</Text>
          {section.exampleKey ? (
            <View testID="guide-example" style={styles.example}>
              <Text accessibilityRole="header">{t('kids_game_guide_example_title')}</Text>
              <Text>{t(section.exampleKey)}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  </GamesScreenShell>
  ```
  The shell already supplies the vertical `ScrollView`, the back row and 90 px bottom padding. No
  extra control is added. `styles.example` uses `backgroundColor: SURFACE`, `borderWidth: 1`,
  `borderColor: CONTROL_BORDER`, `borderRadius: RADIUS.card`, `padding: SPACING.card`; body text
  is white and headings `TYPE.section`/`TYPE.body` with `SECONDARY_TEXT` for supporting lines.
  No new colour literal.
- **Layout registration:** only `_layout.tsx` in this slice. Guide entry controls come in S6; the
  a11y and i18n registration come in S7. The guide route is reachable by URL as soon as this
  lands.

### Jest cases

1. `guideGameFromParam accepts the four card games, arrays and nothing else`
2. `every guide game has 5 or 6 steps and a body section with a worked example`
3. `every guide key in the data table exists in en, de and fi`
4. `the guide data uses key properties for every indirect locale key` (walk the table and assert
   each key string appears in the source with a `key`/`*Key` property, so the parity scan catches
   typos)

### Checks

- **Automated:** `timeout 120 npm run check`, expected 60 suites and 1045 tests (58 + 2 new
  suites, 1027 + 6 + 8 + 4), with the locale parity suite passing and every new key present.
- **Human, by reading:** read one guide in each language and compare every rule claim against the
  matching rule module lines named in S8; confirm no string is left in English in de or fi, no
  runtime key concatenation exists, and the worked example box uses only existing colour tokens.

### Commit message

```
feat(cards): add the scrolling card guide route and its content

Add services/games/cardGuide with the four-game parameter parser and the key
table for steps, sections and worked examples, register app/(tabs)/games/guide
in the games stack, and add the complete English, German and Finnish copy with
the rules corrections from research (Romme hand-romme omitted, Skat overbid and
declare order, Doppelkopf Fuchs and Schwarz, Finnish Mau-Mau terms).
```

## 3. Slice S6. Guide entry controls on the four game screens and the hub cards

**Goal.** A player can open the guide from a `?` control on the game screen and from the hub
card, and back returns to the screen the guide came from.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/games/GuideButton.tsx` | create | 44x44 bordered `?` control with a translated accessible label |
| `components/games/GamesScreenShell.tsx` | edit | optional `rightAction` beside the back row, optional `onBack` |
| `components/games/GameCard.tsx` | edit | optional `onGuidePress`, `guideLabel`, `guideTestID`; sibling overlay control |
| `app/(tabs)/games/index.tsx` | edit | `guide` field on the four card game entries; pass guide press to `GameCard` |
| `app/(tabs)/games/guide.tsx` | edit | pass `onBack` using `router.canGoBack()` then `router.back()`, fallback `dismissTo('/games')` |
| `app/(tabs)/games/skat.tsx` | edit | `useRouter`, `rightAction` guide button, testID `skat-guide` |
| `app/(tabs)/games/romme.tsx` | edit | same, testID `romme-guide` |
| `app/(tabs)/games/doppelkopf.tsx` | edit | same, testID `doppelkopf-guide` |
| `app/(tabs)/games/maumau.tsx` | edit | same, testID `maumau-guide` |
| `components/locales/{en,de,fi}.json` | edit | append `kids_game_guide_open` ("How to play" and its translations) |

### Rules and shapes

- **GuideButton.** Props `testID`, `accessibilityLabel`, `onPress`, optional `style`. Renders a
  `Pressable` with `minWidth: 44`, `minHeight: 44`, `borderRadius: 22`, `borderWidth: 1`,
  `borderColor: CONTROL_BORDER`, `backgroundColor: SURFACE`, centred `Text` with `?` (20 px,
  bold, white), `accessibilityRole="button"`, `accessibilityLabel`. No emoji, no nested pressable.
- **Shell.** `GamesScreenShell` gains `rightAction?: ReactNode` and `onBack?: () => void`. Wrap
  the back `Pressable` and `rightAction` in a row with `height: BACK_ROW_HEIGHT` (44),
  `flexDirection: 'row'`, `alignItems: 'center'`, `justifyContent: 'space-between'`. Remove the
  14 px `marginBottom` from `backRow` (the 44 px row keeps the same total space the old 30 px line
  plus 14 px gap spent). The back press calls `onBack` when given, else `router.dismissTo('/games')`.
  This keeps `BACK_ROW_HEIGHT` and every chrome sum unchanged.
- **Hub card.** `GameCard` wraps its outer `Pressable` in a `View` with `position: 'relative'`.
  The guide control is a `GuideButton` sibling placed absolutely at `top: 10`, `right: 10`,
  `zIndex: 1`, so it is not a nested button inside the card `Pressable`. The outer card keeps
  `testID={`game-card-${id}`}` and the same press/scale behaviour. Guide testID is
  `game-guide-${id}` (it deliberately does not start with `game-card-`, so the hub row
  `[data-testid^="game-card-"]` still measures only card text).
- **Hub data.** Add `guide?: GuideGame` to `GameEntry`; set it on `skat`, `romme`, `doppelkopf`,
  `maumau` only. In the render loop pass
  `onGuidePress={game.guide ? () => router.push({ pathname: '/games/guide', params: { game: game.guide } }) : undefined}`,
  `guideLabel={t('kids_game_guide_open')}`, `guideTestID={`game-guide-${game.id}`}`. Other cards
  render exactly as today.
- **Game screens.** Each card screen adds `useRouter`, imports `GuideButton`, and sets
  `rightAction={<GuideButton testID="<game>-guide" accessibilityLabel={t('kids_game_guide_open')}
  onPress={() => router.push({ pathname: '/games/guide', params: { game: '<game>' } })} />}` on
  `GamesScreenShell`. No new control row, so arrival chrome and fit do not move.
- **Guide back.** `const router = useRouter(); const onBack = () => { if (router.canGoBack())
  router.back(); else router.dismissTo('/games'); };` passed to the shell. `canGoBack` exists on
  the expo-router imperative API (`node_modules/expo-router/build/imperative-api.d.ts:27`).
  Opening the guide from a live game pushes it on the stack, so back returns to that mounted game
  with its round state; opening from a URL falls back to the hub.

### Jest cases

None new. The gate covers typecheck, lint, existing suites and locale parity for the one new key.

### Checks

- **Automated:** `timeout 120 npm run check`, expected 60 suites and 1045 tests, unchanged.
- **Human, by reading:** check that the hub guide control is a sibling of the card pressable and
  not a child; check that the shell row height is still 44 px; check that all four game screens
  pass the same `guide` params and that no other game card gets a `?` control.

### Commit message

```
feat(cards): open the guide from game screens and hub cards

Add a shared 44 px GuideButton, render it beside the shell back row on the
four card screens and as a sibling overlay on the four hub cards, and send
back through router.back() when the guide was pushed from a live game.
```

## 3. Slice S7. Playwright proofs, a11y and i18n registration

**Goal.** Browser tests measure the hand width floor and corner strip, prove status text changes,
prove the peek overlay does not act, prove both guide entry points, and register the guide in the
contrast and translation sweeps.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `e2e/cards.spec.ts` | edit | four new tests; keep the four existing tests and the seed |
| `e2e/games-a11y.spec.ts` | edit | `ScreenName` union, `SCREENS` guide entries, `ROWS` rows for guide body/example, hub and game guide borders, fit skip, no `FIT_BOARDS` entry |
| `e2e/i18n-coverage.spec.ts` | edit | `ROUTE_NAMES` gains `'guide'`; `screensFor` gains four guide entries |

CI is unchanged: all three files already run in `.github/workflows/checks.yml` lines 64, 70, 73
and 103-104.

### Rules and shapes

- **cards.spec test 1, `each card game hand is readable at 390x844 and 375x667`.** Loop
  viewports `{390, 844}` and `{375, 667}` and routes `/games/skat`, `/games/romme`,
  `/games/doppelkopf`, `/games/maumau` with their card prefixes (`skat-hand`, `romme`,
  `doppelkopf`, `maumau-hand`). For each, set the viewport, goto, wait for the table, take every
  card box from `[data-testid^="<prefix>-card-"]`. Assert every box width is at least 64, every
  box right edge is at most `window.innerWidth + 1`, and at most two distinct row bands exist
  (group by rounded box centre y within a tolerance of a quarter card height). Sort each row by
  x; for each adjacent pair assert `dx >= Math.floor(cardWidth * 0.6) - 1`. The last card of a row
  has no next card and is skipped for the strip check.
- **cards.spec test 2, `status text changes across turns`.** Goto `/games/skat`; read the text of
  `[data-testid="skat-turn"]`; click `skat-pass`; poll until `skat-turn` differs from the first
  reading; then poll `[data-testid="skat-event"]` for non-empty text. This proves the phase banner
  changes and the event line speaks (a bot pass or the following bid). Do not assert a specific
  translated sentence; assert change and non-empty text.
- **cards.spec test 3, `the enlarge peek shows a card without selecting or playing`.** Use the
  Skat flow: goto `/games/skat`, click `skat-pass`, wait for human turn as the existing test does,
  pick `skatHumanPlays(SEED)[0]`, click its card testID, expect `skat-peek-open` visible, count the
  hand cards, click `skat-peek-open`, expect `card-peek`, `card-peek-face` and `card-peek-close`
  visible, assert the selected card still has `aria-selected="true"`, `skat-action` is still
  visible and the hand count is unchanged; click `card-peek-close`, expect `card-peek` hidden and
  the same card still selected.
- **cards.spec test 4, `the guide opens from the hub card and the game screen`.** For each of the
  four games: goto `/games`, click `game-guide-${id}`, expect URL matching
  `/games/guide\?game=${id}` and `guide-screen` plus `guide-title` visible; goto the game route,
  click `${id}-guide`, expect the same guide screen. For one game use `page.goBack()` or the
  shell back and assert the game table is visible again only if the stack keeps it; do not make
  that a hard assertion because a direct goto has no game history.
- **games-a11y.spec.ts.**
  - `ScreenName` union adds `'guide-skat' | 'guide-romme' | 'guide-doppelkopf' | 'guide-maumau'`.
  - `SCREENS` adds `{ name: 'guide-skat', path: '/games/guide?game=skat' }`,
    `{ name: 'guide-romme', path: '/games/guide?game=romme', layout: false }`, the same for
    doppelkopf and maumau. Do not add guide names to `FIT_BOARDS`.
  - `ROWS` adds: hub `[data-testid^="game-guide-"]` kind `border`;
    `[data-testid="skat-guide"]`, `romme-guide`, `doppelkopf-guide`, `maumau-guide` kind `border`
    on their screens; for each guide screen `body` kind `text` and
    `[data-testid="guide-example"]` kind `text`. Do not add rows for `-event` or `-wish` because
    they have no text at arrival and `targetsOf` fails a row that matches no readable text.
  - Fit skip becomes `if (screen.name === 'hub' || screen.name.startsWith('guide-')) continue;`.
  - Colours measured: all new text uses white, `SECONDARY_TEXT` or `BEST_TEXT` on the gradient or
    `SURFACE`; `guide-example` uses `SURFACE` and `CONTROL_BORDER`; `GuideButton` border uses
    `CONTROL_BORDER`; no new colour literal exists outside `theme.ts`.
- **i18n-coverage.spec.ts.** `ROUTE_NAMES` adds `'guide'`. `screensFor` adds four entries
  `{ name: 'games-guide-skat', path: '/games/guide?game=skat' }` and the same for romme,
  doppelkopf and maumau. The sweep then checks every guide screen in de and fi for English
  interface text, bare route names and raw `lower_snake` keys.
- **No seed changes:** `SEED = 7`, `seedContext`, `randomFromSeed` and the existing flow helpers
  stay untouched.

### Jest cases

None new; the jest totals stay 60 suites and 1045 tests.

### Checks

- **Automated:** stop your own `expo start --web`, check `ss -ltnp | grep 8081` is empty, then:
  - `timeout 300 npx playwright test e2e/cards.spec.ts --project=chromium --workers=1`, expected
    8 tests passing.
  - `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g
    "hub|skat|romme|doppelkopf|maumau|guide"`, expected the selected contrast, inactive,
    sideways and fit tests passing, with no fit test for any `guide-` screen.
  - `timeout 300 npx playwright test e2e/i18n-coverage.spec.ts --project=chromium -g
    "guide|games-(skat|romme|doppelkopf|maumau)"`, expected the four card screens and four guide
    screens clean.
- **Human, by reading:** read the four new cards tests and confirm they measure rendered boxes
  and text changes rather than hard-coded words or card ids; confirm the guide SCREENS entries
  were not added to `FIT_BOARDS`; confirm no workflow step was added.

### Commit message

```
test(cards): prove readable hands, status changes, peek and guide entry

Extend e2e/cards.spec.ts with hand width floor and corner strip measurements at
390x844 and 375x667, a status change and event line check, a peek test that
keeps selection, and guide reachability from the hub and the game screen.
Register the four guide screens in games-a11y and i18n-coverage and exempt them
from the no-scroll fit test like the hub.
```

## 3. Slice S8. Docs corrected to code and `docs/CARD_GUIDE.md`

**Goal.** The developer docs say what the code does, including the four card games, the corrected
rules, the guide and the new tests.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `docs/CARD_GAMES.md` | edit | title and intro cover four games; corrected rule bullets; line numbers; module/test map; Playwright map |
| `docs/GAME_MIX.md` | edit | Mau-Mau guide cross-reference, Finnish term note and new module/test rows |
| `docs/CARD_GUIDE.md` | create | route, entry points, content source, key naming, layout rules, registration checklist |

### Rules and shapes

- **`docs/CARD_GAMES.md` corrections, each to the code lines named:**
  1. Skat overbid: any bid above the game value loses automatically, even with 61 or more card
     points; the loss is `2 x` the smallest multiple of the base value at or above the bid
     (`skatRules.ts:849-857`). Add that only the single next value in `SKAT_BID_VALUES` may be bid
     (`skatRules.ts:16-24,218-242`) and that the declaration comes before the skat pick-up, then
     the declarer discards two non-Hand cards (`skatRules.ts:584-648`).
  2. Rommé hand-rommé: add that `firstTurnMelded` must be false
     (`rommeRules.ts:42-54,556-557,600-601,671-675`) and that a real 13-card Vorhand cannot empty
     the hand without melding first, so the double cannot trigger in a real deal and the guide
     omits it.
  3. Doppelkopf Fuchs: `+1` for each Karo Ace entry played by the losing side in a trick the
     winning side won, so two Karo Asses in one trick count two
     (`doppelkopfRules.ts:47-49,627-651`).
  4. Doppelkopf announcements: thresholds are own-side card points Re 121, Kontra 120, Keine 90
     151, Keine 60 181, Keine 30 211, Schwarz 240 (`doppelkopfRules.ts:139-146,600-608`); Schwarz
     is 240 points, not every trick; a missed announcement loses the game; only fulfilled
     announcements of the winning side add +1.
  5. Mau-Mau: the intro links `docs/GAME_MIX.md` for the house rules and states that four card
     games share the deck, table and guide route.
  6. Locale line references: `en.json` card rule text at lines 575, 620, 656, 692 (not 572, 617,
     647); `kids_game_maumau_hint_wish` at line 707. Append-only new keys keep these lines valid.
  7. Module and test map: add `cardStatus.ts` (`eventFor*`, `trickResultFor`,
     `gamesCardStatus.test.js` 8 cases), `cardGuide.ts` (`GUIDE_GAMES`, `guideGameFromParam`,
     `GUIDE_CONTENT`, `gamesCardGuide.test.js` 4 cases), `cardLayout.ts` geometry helpers (15
     cases), `CardStatus.tsx`, `CardPeek.tsx`, `GuideButton.tsx`, `GamesScreenShell` right action
     and back override, and `app/(tabs)/games/guide.tsx`.
  8. Playwright map: `games.spec.ts` `GAME_CARDS` lists all four card entries including maumau;
     `games-a11y.spec.ts` carries the four card rows plus the four guide screens, ROWS and the fit
     skip; `i18n-coverage.spec.ts` sweeps the four card screens, the four guide routes and the
     `'guide'` route name; `cards.spec.ts` holds the four new hand/status/peek/guide tests; CI
     runs the same files with no new step.
- **`docs/GAME_MIX.md`:** add a cross-reference from the Mau-Mau house rules to the guide route
  and to `docs/CARD_GUIDE.md`; record that the Finnish rule line uses "Jätkä (J)" and "toive" to
  match `kids_game_maumau_hint_wish`; add the new modules and tests to the module map.
- **`docs/CARD_GUIDE.md`:** short note with: the route `/games/guide?game=<game>` and the four
  accepted values plus the Skat fallback; both entry points (`game-guide-<id>` on the hub and
  `<game>-guide` in the shell header); the back behaviour (`canGoBack`/`back`, fallback
  `dismissTo('/games')`); the content source of truth (rule modules, `docs/CARD_GAMES.md`,
  `docs/GAME_MIX.md`, corrected to code); the key naming
  `kids_game_guide_*` and `kids_game_<game>_guide_*`; the phone layout rule (vertical scroll,
  steps first, worked example in the `SURFACE` box, 44 px controls, existing colour tokens); the
  registration checklist for a new guide screen (`_layout.tsx`, `cardGuide.ts`, three locales,
  a11y `ScreenName`/`SCREENS`/`ROWS`, fit skip, i18n sweep entries, cards spec reachability); and
  the deliberate omissions (Rommé hand-rommé, no rules behaviour change).
- No code change in this slice; only docs.

### Jest cases

None. Docs have no unit test; the gate stays at 60 suites and 1045 tests.

### Checks

- **Automated:** `timeout 120 npm run check` (60 suites, 1045 tests) and
  `git diff --check` (no whitespace errors). Both run from the repository root.
- **Human, by reading:** for every corrected bullet, open the cited file and line and read the
  matching code; check that the guide copy in `components/locales/*.json` makes the same claims as
  the corrected docs; check the Playwright map names the four new cards tests and the guide
  screens exactly as they exist in S7.

### Commit message

```
docs(cards): correct card rules drift and document the guide

Fix docs/CARD_GAMES.md and docs/GAME_MIX.md against the rule modules for Skat
overbids and bidding order, Romme hand-romme reachability, Doppelkopf Fuchs and
announcement thresholds, the four-game count, locale line numbers and the test
maps. Add docs/CARD_GUIDE.md for the guide route, entry points, content source
and registration checklist.
```

## 9. Mutation table

| # | Guard | The one-line revert | The test that must go red |
| --- | --- | --- | --- |
| 1 | 64 px hand floor | change `HAND_CARD_MIN` to 56 | `gamesCardLayout.test.js` `handCardWidthFor scales with the phone width between 64 and 92`; cards hand width test |
| 2 | Two-row fallback | make `handRowsFor` always return one row | `handRowsFor splits into two rows when one row cannot hold the hand`; cards width/overlap test |
| 3 | Height budget | delete the width reduction loop in `handGeometryFor` | `handGeometryFor shrinks below the floor only when the height budget cannot hold it`; fit test at 1280x600 |
| 4 | Readable strip | set `HAND_MIN_STRIP_RATIO` to 0.1 | `handRowsFor overlaps by a readable strip...`; cards corner strip test |
| 5 | Peek never acts | make `skat-peek-open` also call `handleCardPress` on the selected card | `the enlarge peek shows a card without selecting or playing` |
| 6 | Guide parameter guard | make `guideGameFromParam` return `'skat'` for any unknown input | `guideGameFromParam accepts the four card games, arrays and nothing else` |
| 7 | Guide key data scan | rename a `bodyKey` to a plain `body` in `cardGuide.ts` while keeping the value | `the guide data uses key properties for every indirect locale key` and `every guide key in the data table exists in en, de and fi` |
| 8 | Fit exemption | remove `screen.name.startsWith('guide-')` from the fit skip | `guide-skat: fits the window without a scroll` goes red because the guide scrolls |
| 9 | Event diff | make `eventForSkat` return null for a completed trick | `eventForSkat reports declare, discard, play and a completed trick in order`; status text change test |

## 10. Risk register

| # | Risk | Mitigation |
| --- | --- | --- |
| 1 | Dimmed card art fails the body text contrast row (Mau-Mau arrival dims illegal cards; the SVG watermark is a text node) | At `0.5` opacity, black watermark on a white card over the dark felt still measures above 4.5:1; run the existing `maumau: text and marks clear their contrast floor` test. If a language or viewport measures under 4.5:1, raise `ILLEGAL_CARD_OPACITY` within 0.5 to 0.65 and record the measured ratio in the `theme.ts` comment. Never mark cards `aria-disabled` |
| 2 | Fit test fails at 375x667 or 1280x600 after the geometry change | S1's height-budget algorithm reserves 48 px when it can and otherwise keeps the phone floor only when the body fits. Recompute every base chrome sum from the tokens; S3 checks the fit run |
| 3 | Doppelkopf table becomes tiny at 375x667 | Arrival announce keeps the floor and leaves about 16 px; play drops the 108 px announce reserve and adds the 20 px event line, leaving about 104 px. Recorded in S0.2; if the table feels unusable, the next effort can redesign the announce chips rather than lower the hand floor |
| 4 | `games-a11y` guide body row is slow or measures off-screen text | Rows run only for the guide screens; the guide is vertical scroll with white or `SECONDARY_TEXT` text on the dark gradient, so every leaf should clear 4.5:1. If a specific off-screen target is not measurable, keep the `body` row and drop only the extra `guide-example` row, never add a fit board |
| 5 | Hub guide overlay becomes a nested pressable | The guide `GuideButton` is a sibling of the card `Pressable`, positioned absolutely; the card testID and press stay unchanged and the guide uses `game-guide-<id>` |
| 6 | Playing a card after a peek changes selection | The peek button only sets `peekId`; the overlay sits in the shell overlay outside the scrolling body; the Peek test asserts selection, action button and hand count are unchanged |
| 7 | German or Finnish guide text still contains English or raw keys | Locale parity catches missing keys and identical values; the i18n sweep catches English words and `lower_snake` tokens on the four guide routes; append new keys at the end of JSON |
| 8 | A dev server on 8081 makes Playwright fail | Check `ss -ltnp | grep 8081` and stop your own `expo start --web` before each Playwright run; the config sets `reuseExistingServer: false` |
| 9 | Two-row hand hides the selected card's ring or lift under the row above | Row 0 sits at the bottom and row 1 above with `HAND_ROW_GAP = 4`; the selected card keeps `zIndex: count + 1` and the full lift, so it draws over both rows |
| 10 | Hidden breakage in docs line references after adding locale keys | Append all new locale keys at the end of each JSON; only edit existing lines for the Finnish Mau-Mau rule fix |

## 11. Definition of done

Run from a clean `qrspi/card-guide` tree, with no own web server on 8081:

```
ss -ltnp | grep 8081
timeout 120 npm run check
timeout 300 npx playwright test e2e/cards.spec.ts --project=chromium --workers=1
timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1
timeout 300 npx playwright test e2e/i18n-coverage.spec.ts --project=chromium
```

Expected: no listener on 8081; `npm run check` passes typecheck, lint and 60 suites with 1045 tests
(58 baseline suites and 1027 tests plus `gamesCardLayout` 6, `gamesCardStatus` 8 and
`gamesCardGuide` 4); `cards.spec.ts` passes 8 tests; `games-a11y.spec.ts` passes with the four
guide screens registered and no fit test for them; `i18n-coverage.spec.ts` passes with four guide
screens and `guide` in `ROUTE_NAMES`; CI is unchanged and picks up all three files.

What no automated test reaches, and a person must check:

- The quality and completeness of the German and Finnish guide copy, and that every rule sentence
  matches the app.
- Whether a two-row fan and the enlarge overlay look and feel right on a real phone, including a
  card selected in the top row.
- Whether back from a guide opened from a live game really returns to that round with state
  intact (the code path is read, not driven in Playwright).
- The tiny Doppelkopf table at 375x667 in the announce phase.
- Dimmed card art readability on a real screen, beyond the measured contrast floor.
- The docs line citations after later refactors.
