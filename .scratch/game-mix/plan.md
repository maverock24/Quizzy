# Game mix: five more games across card, board/dice and parlour

- **Slug**: game-mix
- **Branch**: `qrspi/game-mix`, cut from `master` at `2c13cbc` (after `fd50882`)
- **Stage**: Plan. Implement follows, one commit per slice, trailer `QRSPI: game-mix`
- **Spec**: `.scratch/game-mix/tree.md`, decisions D1 to D9, all settled and binding
- **Critical**: no
- **Written for**: an implementer with no context. Every path exists today or is created by the
  slice that names it

The five games are Set A (D1): Mau-Mau, Kniffel, Mensch ärgere dich nicht, Stadt Land Fluss and
Galgenmännchen. Every screen is offline, one player, and draws its board, dice and gallows in
`react-native-svg`; no new asset file ships.

## 0. Readings before the first commit

Places where the plan reads a settled decision further, each with the measurement or code fact behind
it. None is an open question; each is pinned by a jest case or a doc line in the slice named.

1. **D6, Mau-Mau metric.** `GameResult` has no "games won" field
   (`services/games/gameProgress.ts:26-47`), and `points` is the only higher-is-better best
   (`:44`, merge `:338-344`). D8 makes one hand one round, so `points = 1` would freeze the best at
   1 for ever. Reading: Mau-Mau records `points =` the total cards left in the two bot hands when
   the human goes out, and `0` when a bot wins. `positive()` (`:137-142`) admits only the human win
   as a best; the `plays` counter still moves.
2. **D6, Mensch metric.** `moves` is lower-is-better through `bestMoves`
   (`gameProgress.ts:31-33`, hub arm `app/(tabs)/games/index.tsx:268-273`). Reading: Mensch records
   `moves =` the dice rolls the human's game took, and records only on a human win. This is the Dame
   precedent: a bot win records nothing (`app/(tabs)/games/dame.tsx:142-152`).
3. **D6, Galgenmännchen metric.** `misses` is already a hub arm that reads `bestTries`
   (`app/(tabs)/games/index.tsx:274-283`). Reading: the screen records `tries =` the round's misses
   only when the word is won, so a lost round with 6 misses never prints "Fewest misses: 6".
4. **D8, Galgenmännchen letters.** "A to Z plus umlauts" is 29 tiles: A-Z, Ä, Ö, Ü. No word in the
   list contains `ß`, so every letter of every word is tappable.
5. **D8, Mensch board.** Research R2 called "40 fields per lap" unverified and the start paragraph
   inconsistent. Pinned here: 40 ring cells on an 11 x 11 grid, 4 x 4 home cells, start cells at
   ring indices `[0, 10, 20, 30]` (the four corners). The rules module owns the coordinate tables
   and the jest suite pins adjacency, so the screen cannot drift from the rules.
6. **D8, Mau-Mau details D8 does not spell out.** A drawn card is not played in the same turn (the
   draw ends the turn); a player who reaches one card without pressing Mau draws 2 as penalty;
   the opening discard is taken from the shuffled stock, and a 7, 8 or J is put at the bottom until
   a plain card shows; a talon refill moves the discard minus its top card under the talon in
   reverse order, with no random source inside `applyMove` (D9).
7. **D8, Kniffel details R2 left open.** No second-Kniffel bonus; a five-of-a-kind is not a Full
   House; a category may be scored only after at least one roll in the turn; a fresh sheet's
   maximum is 375 and a jest case pins it.
8. **D3, Stadt Land Fluss uniqueness casefold.** Uniqueness is not scored in this cut, but the
   normaliser is pinned anyway because the spec and the tests use it: trim, collapse inner spaces,
   lowercase, `ß` to `ss`, umlauts kept (`München` stays distinct from `Munchen`).
9. **D4, accent hues.** `ACCENTS` has ten entries and only teal was called free
   (`components/games/theme.ts:40-41`). Five distinct hues are added in S2:
   `maumau '#E57373'`, `kniffel '#FFD54F'`, `mensch '#64B5F6'`, `stadtlandfluss '#AED581'`,
   `galgenmaennchen '#B0BEC5'`. Accents stay off measured text (`theme.ts` `BEST_TEXT` note), so a
   distinct hue is the only requirement and `theme.test.js` adds the one-accent-per-id guard.
10. **D9, bot determinism.** `botMove` consumes no random source and returns the game's move type or
    `null`, as `skatRules.ts:1127-1160` and `dameRules.ts:458-471` do. Mensch's dice come from
    `services/games/dice.ts` whose default source is `services/random.ts`, so a seeded page rolls a
    deterministic game for humans and bots alike.
11. **D7, no new metric.** `GameEntry.metric` (`app/(tabs)/games/index.tsx:57-75`) already carries
    `moves`, `misses` and `points`; no game adds a metric arm or a `GameResult` field. Only
    `gameProgress.ts` ids, `ACCENTS`, hub groups and entries change.

## 1. Gate, commands, standing constraints

**Gate today** (ticket): `npm run check` = `npm run typecheck` (`tsc --noEmit`), `npm run lint`
(`eslint . --ext .js,.jsx,.ts,.tsx`), `npm run test:ci` (`jest --ci`). Baseline measured on
`2c13cbc`: 52 suites, 937 tests. `.githooks/pre-commit` refuses an untracked source file and runs
`npm run check` on every commit that stages source (`docs/environment.md:66-70`); this plan names
one focused command per slice on top of that hook.

**Commands used in this plan**

| Slice | Command | Timeout |
| --- | --- | --- |
| S1 | `npx jest --ci --runTestsByPath services/__tests__/gamesProgress.test.js` | `timeout 300` |
| S2 | `npx jest --ci --runTestsByPath components/games/__tests__/theme.test.js components/locales/__tests__/localeParity.test.js` | `timeout 300` |
| S3 | `npx jest --ci --runTestsByPath services/__tests__/gamesDice.test.js` | `timeout 300` |
| S4, S6, S8, S10, S12 | `npx jest --ci --runTestsByPath services/__tests__/games<Name>Rules.test.js` | `timeout 300` |
| S5, S7, S9, S11, S13 | `npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g "<screen>"` | `timeout 600` |
| S14 | `npx playwright test e2e/game-mix.spec.ts --project=chromium --workers=1` | `timeout 900` |
| S15 | `timeout 420 npm run check` | `timeout 420` |

Before any Playwright command: stop your own `expo start --web` and check
`ss -ltnp | grep 8081`; `playwright.config.ts` sets `reuseExistingServer: false`.

**Standing constraints (each a red gate, not a taste call)**

1. **Gate.** Every commit passes `npm run check`; paste the counts the run prints when they differ
   from the expected ones (`AGENTS.md`).
2. **Pure rules modules.** `services/games/*Rules.ts` and `services/games/dice.ts` import no React,
   no `react-native`, no `react-native-svg` and no asset (`jest-expo` stubs `.svg`, so a module a
   jest test imports must stay free of them). Components import them, never the reverse.
3. **No SVG at module scope in jest-imported modules.** `Dice.tsx`, `MenschBoard.tsx` and
   `Gallows.tsx` use `Svg`, `Rect`, `Circle`, `Line`, `Polygon` from `react-native-svg` and are
   never imported by a jest test; no new asset map, so `__tests__/assetGuard.test.js` is untouched.
4. **Randomness.** Every shuffle, die roll, letter draw and word draw goes through
   `services/random.ts` (default argument `appRandom`), so `quizzy_random_seed` pins the page and a
   spec derives the same value in Node with `randomFromSeed` (`services/random.ts:104-114`).
5. **Purity.** `applyMove`, `scoreFor` and every state helper return a new object and never mutate
   their argument; an illegal move returns the input state unchanged (pinned by jest).
6. **Progress.** `record(gameId, outcome)` is called once per finished round behind a `settled` ref,
   and `awardGameXp(rewardFor(improved))` once beside it (`dame.tsx:142-152`, `skat.tsx:295-302`).
   Only the win condition the plan names records; `positive()` dropping a 0 is expected.
7. **i18n.** Every visible string is a `kids_game_*` key present in `components/locales/{en,de,fi}.json`
   with matching placeholders; a de/fi value equal to English fails
   `components/locales/__tests__/localeParity.test.js:146-157` unless listed in
   `IDENTICAL_TO_ENGLISH_ALLOWED` (`:26-29`). No string is translated inside a rules module except
   data labels the screen resolves through `t`.
8. **Look and a11y.** Reuse `GamesScreenShell`, `GameResultPanel`, `theme.ts` tokens and
   `CARD_CONTROL_STYLES` where a card control fits; text clears 4.5:1, marks 3:1, controls are at
   least 44 pt tall, and a disabled control is `aria-disabled` plus dimmed. `e2e/games-a11y.spec.ts`
   measures rendered pixels and is the arbiter.
9. **Fit.** Every new `SCREENS` entry has a `FIT_BOARDS` testID for its board container and must
   pass the no-scroll fit test at all five `FIT_VIEWPORTS` (`e2e/games-a11y.spec.ts:1128-1134`,
   `:1343-1416`), including 1280 x 600 where the shell leaves 490 px in total.
10. **Selectors.** `testID` forwards to `data-testid`; a spec selects only `testID`s and pure-module
    values, never its own literals for a deal, roll, letter or word. Stub `window.speechSynthesis`
    in every seeded context (`e2e/cards.spec.ts:47-68`).
11. **Docs.** The house rules D8 live in `docs/GAME_MIX.md`, written in S15; no
    `THIRD-PARTY-NOTICES.md` change because nothing new is bundled.

## 2. The slices at a glance

| Slice | What it is | Needs |
| --- | --- | --- |
| S1 | Progress ids for the five new games | none |
| S2 | Five accents, `board`/`parlour` hub groups, group and title locale keys | S1 |
| S3 | Shared dice: pure roll/pip module and SVG `Dice` component | none |
| S4 | Mau-Mau rules module, bot and jest suite | S1 |
| S5 | Mau-Mau screen, route, hub card, locales, e2e and a11y rows | S2, S4 |
| S6 | Kniffel rules module and score sheet maths, jest suite | S1, S3 |
| S7 | Kniffel screen, route, hub card, locales, e2e and a11y rows | S2, S6 |
| S8 | Mensch rules module, ring geometry, bot and jest suite | S1, S3 |
| S9 | Mensch screen, board component, route, hub card, locales, rows | S2, S8 |
| S10 | Stadt Land Fluss rules module, letter draw, self-review scoring, jest suite | S1 |
| S11 | Stadt Land Fluss screen, route, hub card, locales, e2e and a11y rows | S2, S10 |
| S12 | Galgenmännchen rules module and curated word list, jest suite | S1 |
| S13 | Galgenmännchen screen, Gallows component, route, hub card, locales, rows | S2, S12 |
| S14 | `e2e/game-mix.spec.ts` driving all five games, and its CI step | S5, S7, S9, S11, S13 |
| S15 | `docs/GAME_MIX.md`, repo `AGENTS.md` pointer, final gate | S14 |

**Order is binding inside each chain.** The rules-only slices S1, S3, S4, S10 and S12 touch disjoint
files and may run in worktree-parallel; S6 and S8 follow S3. The five screen slices S5, S7, S9, S11
and S13 each edit `app/(tabs)/games/index.tsx`, `_layout.tsx`, the three locale files, and the three
`e2e/` specs, so they run in the order S5, S7, S9, S11, S13 unless each is rebased before merge. S14
needs all five screens; S15 needs S14.

Shared files and the order they are edited: `services/games/gameProgress.ts` and
`services/__tests__/gamesProgress.test.js` (S1 only); `components/games/theme.ts` and
`components/games/__tests__/theme.test.js` (S2 only);
`components/locales/__tests__/localeParity.test.js` (S2 only); `app/(tabs)/games/index.tsx`,
`app/(tabs)/games/_layout.tsx`, `components/locales/{en,de,fi}.json`, `e2e/games.spec.ts`,
`e2e/games-a11y.spec.ts`, `e2e/i18n-coverage.spec.ts` (S2 then S5, S7, S9, S11, S13);
`.github/workflows/checks.yml` (S14 only); repo `AGENTS.md` (S15 only).

## 3. Slice S1. Progress ids for the five new games

**Goal.** `parseProgress`, `mergeResult` and the hook accept the five ids with the existing metrics
and no new field.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/gameProgress.ts` | edit | Add `maumau`, `kniffel`, `mensch`, `stadtlandfluss`, `galgenmaennchen` to `GameId` (`:14-25`), `GAME_IDS` (`:84-97`), `EMPTY_PROGRESS` (`:99-111`), `EMPTY_LEVELS` (`:113-125`), `readLevels` (`:197-213`) and `parseProgress` (`:236-254`) |
| `services/__tests__/gamesProgress.test.js` | edit | Append the five ids to the local `GAME_IDS` list (`:12-24`); add three cases below |

### Rules and shapes

- Names are exactly `maumau`, `kniffel`, `mensch`, `stadtlandfluss`, `galgenmaennchen`; the screens'
  `record` calls and the hub `GameEntry.id` use the same strings.
- No type change: `GameResult` gains no field, `GameOutcome` gains none, `mergeResult` is untouched.
- `parseProgress` keeps the legacy `board` to `dame` fallback (`:243-247`); a stored blob holding
  `{ kniffel: { bestPoints: 210, stars: 1, plays: 2 } }` reads back under `kniffel` and every new
  id with no key reads as `EMPTY_RESULT`.
- `readLevels` maps every new id through `readLevel`, so `parseProgress(JSON.stringify({levels:{kniffel:'hard'}}))`
  returns `levels.kniffel === 'hard'` and `galgenmaennchen` (and the rest) `'easy'`.

### Jest cases

1. `EMPTY_PROGRESS and EMPTY_LEVELS cover the five new ids with the empty shape` (already guaranteed
   by the key-set cases at `:36` and `:45` once the list is extended).
2. `parseProgress keeps a stored bestPoints for a new id`.
3. `parseProgress reads a stored hard level for a new id and leaves the other new ids easy`.
4. `mergeResult records a first no-best round for a new id as a play and no improved flag`.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesProgress.test.js`
  (expect the existing 40-plus cases plus the 3 new ones green, 0 skipped).
- **Human, by reading**: `git diff services/games/gameProgress.ts` touches the seven longhand spots
  from R1 and touches no merge branch; `theme.ts` and `index.tsx` are absent from the diff.

### Commit message

```
feat(games): add five game ids to stored progress

Extend GameId, GAME_IDS, the empty results and levels maps, readLevels and
parseProgress for maumau, kniffel, mensch, stadtlandfluss and
galgenmaennchen. No new metric or GameResult field: points, moves and misses
already cover the five games. Jest: gamesProgress green.

QRSPI: game-mix
```

## 3. Slice S2. Accents, hub groups, group and title locale keys

**Goal.** The hub can render two more groups and the five game names exist in every locale, with no
new game card yet.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/games/theme.ts` | edit | Five `ACCENTS` entries after `doppelkopf` (`:44`): `maumau: '#E57373'`, `kniffel: '#FFD54F'`, `mensch: '#64B5F6'`, `stadtlandfluss: '#AED581'`, `galgenmaennchen: '#B0BEC5'` |
| `components/games/__tests__/theme.test.js` | edit | Add `describe('ACCENTS')`: keys equal `[...GAME_IDS].sort()`, every value a `#RRGGBB` string |
| `app/(tabs)/games/index.tsx` | edit | `GameGroupId` (`:55`) gains `'board' | 'parlour'`; `GAME_GROUPS` (`:246-254`) gains `{ id: 'board', titleKey: 'kids_game_group_board', headingIndex: 11 }` and `{ id: 'parlour', titleKey: 'kids_game_group_parlour', headingIndex: 13 }`; no `GAMES` entry yet |
| `components/locales/en.json` | edit | `kids_game_group_board` "Board and dice", `kids_game_group_parlour` "Words and guessing", plus the five `kids_game_<id>_title` keys |
| `components/locales/de.json` | edit | `kids_game_group_board` "Brett- und Würfelspiele", `kids_game_group_parlour` "Wort- und Ratespiele", plus the five titles |
| `components/locales/fi.json` | edit | `kids_game_group_board` "Lauta- ja noppapelit", `kids_game_group_parlour` "Sana- ja arvauspelit", plus the five titles |
| `components/locales/__tests__/localeParity.test.js` | edit | Add the five `kids_game_<id>_title` keys to `IDENTICAL_TO_ENGLISH_ALLOWED` for `de` and `fi` with a comment that they are proper game names (like the existing `quiz_title` entries) |

### Rules and shapes

- Titles in `en`: `Mau-Mau`, `Kniffel`, `Mensch ärgere dich nicht`, `Stadt Land Fluss`,
  `Galgenmännchen`. `de` and `fi` keep the same proper names, hence the allowlist entries; `localeParity`
  only scans keys that exist, so the allowlist edit and the locale keys land in the same commit.
- `kids_game_group_board` and `kids_game_group_parlour` are added where the other two group keys
  sit (`en.json:511-513`); the `GAME_GROUPS` order is `classics`, `english`, `cards`, `board`,
  `parlour`, and `headingIndex` values stay increasing (0, 3, 7, 11, 13).
- Empty groups draw nothing (`index.tsx` guards `cards.length === 0`), so `e2e/games.spec.ts:638-640`
  keeps passing and the hub shows ten cards until S5.
- `theme.test.js` imports `GAME_IDS` from `../../services/games/gameProgress` (pure, no React);
  keeping the guard here fails a future id that forgets an accent.

### Jest cases

1. `ACCENTS has one entry for every GameId and no extra key`.
2. `ACCENTS values are six-digit hex colours` (so `withAlpha` can parse them; `theme.ts:169-176`).
3. Existing `theme.test.js` arithmetic cases stay green.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath components/games/__tests__/theme.test.js components/locales/__tests__/localeParity.test.js`
  (both suites green; parity reports no missing key and no identical value outside the allowlist).
- **Human, by reading**: the three locale files carry the same two group keys and five titles;
  `git diff app/(tabs)/games/index.tsx` adds no `GAMES` entry and no route string.

### Commit message

```
feat(games): add accents, hub groups and game titles for the mix

Five accent hues, the board and parlour hub group ids with heading keys in
en/de/fi, and the five game titles in all three locales with the proper-name
allowlist entries. Empty groups render nothing, so the hub is unchanged until
the first card lands. Jest: theme and localeParity green.

QRSPI: game-mix
```

## 3. Slice S3. Shared dice: pure roll module and SVG die

**Goal.** One die model and one drawn die face serve Kniffel and Mensch.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/dice.ts` | create | `DieValue`, `rollDie`, `rollDice`, `pipCentres` |
| `services/__tests__/gamesDice.test.js` | create | The cases below |
| `components/games/Dice.tsx` | create | SVG die component with pips, optional held state and optional press |

### Rules and shapes

`services/games/dice.ts` (pure, imports `random as appRandom` from `../random`):

```ts
export const DIE_FACES = [1, 2, 3, 4, 5, 6] as const;
export type DieValue = (typeof DIE_FACES)[number];
export function rollDie(source: () => number = appRandom): DieValue;
export function rollDice(count: number, source: () => number = appRandom): DieValue[];
export function pipCentres(value: DieValue): readonly (readonly [number, number])[];
```

- `rollDie` is `DIE_FACES[clamp(Math.floor(source() * 6), 0, 5)]`: a source answering exactly `1`
  must not produce a 7, and `-0.5` must not produce an index below 0.
- `rollDice` floors and clamps `count` into `0..5`, calls `rollDie` once per die, returns a fresh
  array; two calls with the same fresh `randomFromSeed(n)` return equal arrays.
- `pipCentres` returns 1, 2, 3, 4, 5 and 6 centres in normalised `0..1` coordinates, symmetric about
  `(0.5, 0.5)`, every coordinate between 0.15 and 0.85 (the D4 drawn faces: 1 centre, 2 top-left and
  bottom-right, 3 plus centre, 4 four corners, 5 plus centre, 6 two columns of three).

`components/games/Dice.tsx` (never imported by jest):

- Props: `{ value: DieValue; size: number; label: string; held?: boolean; onPress?: () => void; testID?: string }`.
- Draws a rounded `Svg` square with a cream face (`CREAM` from `theme.ts`) and dark pips
  (`#1B2430`), pip radius from `size`, positions from `pipCentres(value)`. Held: 3 px gold ring
  (`GOLD`), `opacity 0.65` on the face, `aria-selected`, and the label already says held.
- With `onPress`: a `Pressable` with `accessibilityRole="button"`, `accessibilityLabel={label}`,
  `style={{ width: size, height: size }}`; callers keep `size >= 44` for a pressable die. Without
  `onPress`: a `View` with `accessibilityRole="image"`.
- Mark contrast: pips `#1B2430` on `CREAM` `#F4E8CE` measures far above 3:1; the die border is
  `CONTROL_BORDER` (`rgba(255,255,255,0.85)`) so the die edge clears 3:1 on the page gradient.

### Jest cases

1. `rollDie maps 0 to 1 and 0.999 to 6`.
2. `rollDie clamps a source that answers 1 or below 0` (returns 6 for 1, 1 for -0.5).
3. `rollDice rolls five dice from the source and consumes five draws`.
4. `rollDice with the same seed returns the same five dice` (via `randomFromSeed(7)`).
5. `rollDice clamps a non-finite or out-of-range count` (`-1`, `NaN` gives `[]`; `99` gives 5 dice).
6. `pipCentres returns 1 to 6 pips, each inside the safe margin`.
7. `pipCentres is symmetric about the centre for every value`.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesDice.test.js`
  (7 cases green).
- **Human, by reading**: `services/games/dice.ts` has no import from `react`, `react-native` or
  `react-native-svg`; `components/games/Dice.tsx` imports `Svg`, `Rect`, `Circle` only from
  `react-native-svg` and no asset.

### Commit message

```
feat(games): add a shared die model and drawn die face

Pure dice.ts rolls clamped 1..6 values from the app random source and returns
the pip layout; Dice.tsx draws the face with react-native-svg and carries the
held state through a ring, opacity and aria-selected. Jest: gamesDice green.

QRSPI: game-mix
```

## 3. Slice S4. Mau-Mau rules and bot

**Goal.** A pure rules module plays a complete three-seat, 32-card hand against two bots.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/mauMauRules.ts` | create | Deck, deal, playability, `applyMove`, `botMove`, `roundPoints` |
| `services/__tests__/gamesMauMauRules.test.js` | create | The cases below |

### Rules and shapes

Imports only `fullDeck, dealCards, rankOf, suitOf, shuffleCards` and `Card, Rank, Suit` from
`./cardDeck`, and `random as appRandom` from `../random`. Fixed house rules (D8 plus reading 6),
pinned in the module doc comment:

```ts
export type MauMauSeat = 0 | 1 | 2;
export const MAU_MAU_SEATS = 3;
export const HAND_SIZE = 5;
export const MAU_MAU_RANKS: readonly Rank[] = ['A', 'K', 'Q', 'J', '10', '9', '8', '7'];

export interface MauMauState {
  hands: Card[][];            // one array per seat
  talon: Card[];              // face down, top is index 0
  discard: Card[];            // last entry is the top card
  turn: MauMauSeat;
  wish: Suit | null;          // a Bube's wished suit, cleared when the next card is played
  mauCalled: boolean[];       // one flag per seat, set by the mau move, consumed on that seat's next play
  phase: 'play' | 'finished';
  winner: MauMauSeat | null;
}

export type MauMauMove =
  | { type: 'play'; cardId: string; wish?: Suit }
  | { type: 'draw' }
  | { type: 'mau' };

export function mauMauDeck(): Card[];                 // fullDeck() filtered to MAU_MAU_RANKS, canonical order
export function dealMauMau(source?: () => number): MauMauState;
export function topCard(state: MauMauState): Card;
export function activeSuit(state: MauMauState): Suit | null;   // wish ?? suitOf(top)
export function isPlayable(state: MauMauState, card: Card): boolean;
export function legalPlays(state: MauMauState): Card[];
export function applyMove(state: MauMauState, move: MauMauMove): MauMauState;
export function botMove(state: MauMauState, seat: MauMauSeat): MauMauMove | null;
export function roundPoints(state: MauMauState, seat: MauMauSeat): number;
```

- `mauMauDeck`: 32 cards, ranks 7..A, four suits C/S/H/D, ids from `cardDeck`.
- `dealMauMau`: `shuffleCards(mauMauDeck(), source)`, `dealCards(shuffled, [5, 5, 5])`, then flip
  from `rest` to `discard`; while the top is a 7, 8 or J and `rest` still has cards, move that card to
  the bottom of `rest` and flip the next. `turn = 0`, `wish = null`, `mauCalled = [false,false,false]`,
  `phase = 'play'`. No other randomness.
- `isPlayable`: `suitOf(card) === activeSuit(state) || rankOf(card) === rankOf(topCard(state))`.
- `applyMove`:
  - `play`: illegal card id, finished phase or wrong seat membership returns `state`. Otherwise remove
    the card, push it on the discard, clear `wish` when the played card is not a J. A J sets
    `wish = move.wish ??` the suit with the most cards left in the actor's hand (ties by `SUITS` order
    C, S, H, D). Consume `mauCalled[seat]`. If the hand is now empty: `winner = seat`,
    `phase = 'finished'`, return. If the hand is now 1 and `mauCalled[seat]` was false: the actor
    draws 2 from the talon (or nothing when neither talon nor recyclable discard has cards). Then
    specials: 8 skips the next seat (`turn = (seat + 2) % 3`); 7 makes the next seat draw 2 and
    skips it (`turn = (seat + 2) % 3`); plain card and J advance `turn = (seat + 1) % 3`.
  - `draw`: allowed only when `legalPlays(state).length === 0`; takes one card (talon, or
    `discard.slice(0, -1).reverse()` moved under the talon when empty; the top discard stays), adds it
    to the actor's hand and advances the turn. Otherwise returns `state`.
  - `mau`: sets `mauCalled[seat] = true` only when it is that seat's turn and its hand length is 2;
    otherwise returns `state`.
- `botMove(state, seat)`: `null` when finished or `state.turn !== seat`. At hand length 2 and
  `!mauCalled[seat]`, returns `{ type: 'mau' }`. Else legal plays ranked: suit match before rank-only,
  then rank in order 8, 7, J, plain (so a special goes out before a plain card), then card id
  ascending; returns `{ type: 'play', cardId, wish }` with the same majority-suit wish for a J. With
  no legal play returns `{ type: 'draw' }`. Deterministic, no random.
- `roundPoints(state, seat)`: when `state.winner === seat`, the sum of the other seats' hand lengths;
  otherwise 0.

### Jest cases

1. `mauMauDeck has the 32 cards from 7 to Ace in four suits`.
2. `dealMauMau deals five cards to three seats, one discard and seventeen talon cards`.
3. `dealMauMau puts a special opening card at the bottom and shows a plain top`.
4. `dealMauMau with the same seed deals the same hand` (`randomFromSeed(7)`).
5. `isPlayable matches suit, matches rank and rejects a mismatch`.
6. `a Bube wish changes the active suit for the next player`.
7. `applyMove plays a card, clears a wish and advances the turn`.
8. `applyMove refuses a card that does not match` (same object).
9. `a 7 makes the next seat draw two and lose its turn, with no stacking`.
10. `an 8 skips the next seat`.
11. `playing a Bube stores the wished suit, and the majority suit when none is given`.
12. `draw takes one card and passes only when no play is legal`.
13. `an empty talon recycles the discard minus its top card in reverse order`.
14. `an empty hand wins and playing the penultimate card without Mau draws two`.
15. `a Mau call is accepted only at two cards and prevents the penalty`.
16. `botMove calls Mau first, plays a legal card, draws when stuck and wishes the majority suit`.
17. `botMove returns null on another seat's turn and after the hand ends`.
18. `roundPoints is the bots' card count on a human win and zero otherwise`.
19. `applyMove never mutates the state it was given`.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesMauMauRules.test.js`
  (19 cases green).
- **Human, by reading**: the doc comment states the D8 house rules and reading 6 in full; the module
  imports no React or SVG; `botMove` has no `random` call.

### Commit message

```
feat(games): add pure Mau-Mau rules and bot

Three seats, 32 cards, play on rank or suit, 7 draws two, 8 skips, Bube wishes
a suit, Mau on the penultimate card, empty hand wins. A pure botMove ranks the
same legal plays a child sees. Jest: gamesMauMauRules green.

QRSPI: game-mix
```

## 3. Slice S5. Mau-Mau screen, route, hub card, locales and Playwright rows

**Goal.** A child opens Mau-Mau from the hub, plays a hand against two bots on the existing card
table and sees a result panel.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/(tabs)/games/maumau.tsx` | create | The screen |
| `app/(tabs)/games/_layout.tsx` | edit | `<Stack.Screen name="maumau" options={{ headerShown: false }} />` after `doppelkopf` |
| `app/(tabs)/games/index.tsx` | edit | `GameRoute` gains `'/games/maumau'`; `GAMES` gains its entry at the end of the `cards` group |
| `components/locales/{en,de,fi}.json` | edit | The `kids_game_maumau_*` keys plus `desc` |
| `e2e/games.spec.ts` | edit | `GAME_CARDS` appends `{ id: 'maumau', path: '/games/maumau', boardTestId: 'maumau-table' }`; the expected group list (`:655-666`) appends `'games-group-cards'`; rename the test at `:620` to `the hub shows every game card and each opens its own screen` and fix the comment at `:636` |
| `e2e/games-a11y.spec.ts` | edit | `ScreenName` (`:80-92`) gains `'maumau'`; `SCREENS` (`:293-311`) gains `{ name: 'maumau', path: '/games/maumau' }`; `ROWS` gains body text, `[data-testid="maumau-turn"]` text and `[data-testid="maumau-draw"]`/`[data-testid="maumau-mau"]` border rows; `FIT_BOARDS` (`:1141-1152`) gains `maumau: 'maumau-table'` |
| `e2e/i18n-coverage.spec.ts` | edit | `{ name: 'games-maumau', path: '/games/maumau' }` after the doppelkopf entry (`:399`) |

### Rules and shapes

- `GamesScreenShell` with `overlay={resultPanel}`, `entranceBase={2}`, over `ACCENTS.maumau`.
- `CardTable` for the two bot seats and the discard, `CardHand` for the human hand, `CardFace` inside
  both; `cardScreen.ts` supplies `CONTROL_HEIGHT`, `CARD_CONTROL_STYLES`, `RULES_HEIGHT`,
  `HUD_ROW_HEIGHT`, `HINT_HEIGHT`; `handWidthFor` / `boardSideFor` (`theme.ts:244`) size hand and
  table; export `MAUMAU_CHROME` beside the screen like `DAME_CHROME` (`dame.tsx:69`) and pass it as
  `chrome`, so `maumau-table` fits at every viewport (S5's a11y run is the proof).
- Layout top to bottom: rules line (`kids_game_maumau_rules`), HUD with `maumau-turn` and a seat/best
  line, hint (`maumau-hint`), `CardTable testID="maumau-table"`, hand (`testIDPrefix="maumau-hand"`),
  control row (`maumau-draw` enabled only when the human has no legal play and it is their turn;
  `maumau-mau` enabled only at hand length 2 and not yet called), suit chips `maumau-suit-c/s/h/d`
  (44 pt, shown only while a played Bube waits for a wish).
- Card labels: a local `cardLabel(card)` like `skat.tsx:492` (already translated symbols) and
  `cardBackLabel`; no key needed for a card face.
- Bots: one `setTimeout` effect with `BOT_DELAY_MS = 700`, recomputing the acting bot seat from the
  state it is handed (`skat.tsx:262-294`), cleanups on unmount, no `random` call in the screen except
  through `dealMauMau()`.
- Human J: tapping a playable Bube sets a local pending card and shows the suit chips; pressing a
  chip dispatches `{ type: 'play', cardId, wish }`.
- Finish: effect on `state.phase === 'finished'` behind a `settled` ref calls
  `record('maumau', { points: roundPoints(state, 0) })` and
  `awardGameXp(rewardFor(improved))`; result panel `testID="maumau-result"`,
  `actionTestID="maumau-new-game"`, lines from `kids_game_maumau_result_win/lose` and
  `kids_game_maumau_result_points`; `onAction` deals a new hand and resets the refs.
- Hub entry: `id: 'maumau'`, `titleKey: 'kids_game_maumau_title'`, `descKey: 'kids_game_maumau_desc'`,
  `bestKey: 'kids_game_best_points'`, `metric: 'points'`, `group: 'cards'`,
  `route: '/games/maumau'`, `accent: ACCENTS.maumau`, icon two `CardFace` faces (`7H`, `JH`) like the
  Skat card (`index.tsx:145-158`).
- Locale keys added in all three files: `kids_game_maumau_title` (exists from S2),
  `_desc`, `_rules`, `_turn_you`, `_turn_bot`, `_seat_you`, `_seat_bot` (one `{{seat}}` placeholder),
  `_suit_choose`, `_suit_c`, `_suit_s`, `_suit_h`, `_suit_d`, `_draw`, `_mau`, `_hint_wait`,
  `_hint_illegal`, `_hint_draw`, `_hint_wish`, `_result_win`, `_result_lose`, `_result_points`
  (one `{{points}}`). Reuse shared `kids_game_card_back`, `kids_game_card_hidden`,
  `kids_game_new_game`.

### Jest cases

None: the screen is covered by the a11y and hub rows here and by `e2e/game-mix.spec.ts` in S14; the
locale parity suite inside the gate holds every key.

### Checks

- **Automated**: `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g "maumau"`
  (5 tests green: contrast, no-live-disabled, no sideways scroll or tab-bar hiding, and the 5-viewport
  fit test). Stop your own `expo start --web` first.
- **Human, by reading**: open `/games/maumau` in a browser, confirm the hand fans, a bot plays after
  the human, the Mau button is disabled at five cards and live at two, and the rules line names the
  D8 house rules; read `app/(tabs)/games/maumau.tsx` for the cleared timer and the `settled` ref.

### Commit message

```
feat(games): add the Mau-Mau screen and hub card

Reuse the card table, hand and face components with two seeded bots, a Mau
button, Bube wish chips and a result panel that records the bots' leftover
cards as points. Route, cards group entry, en/de/fi keys and Playwright rows.
Playwright a11y: maumau green.

QRSPI: game-mix
```

## 3. Slice S6. Kniffel rules and score sheet maths

**Goal.** A pure solo score sheet scores every category, the upper bonus and the 375 maximum.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/kniffelRules.ts` | create | Categories, state, roll, hold, score, apply, totals |
| `services/__tests__/gamesKniffelRules.test.js` | create | The cases below |

### Rules and shapes

Imports `DieValue, rollDice` from `./dice` and `random as appRandom` from `../random`.

```ts
export const KNIFFEL_CATEGORIES = [
  'ones', 'twos', 'threes', 'fours', 'fives', 'sixes',
  'threeOfAKind', 'fourOfAKind', 'fullHouse',
  'smallStraight', 'largeStraight', 'kniffel', 'chance',
] as const;
export type KniffelCategory = (typeof KNIFFEL_CATEGORIES)[number];
export const KNIFFEL_DICE = 5;
export const KNIFFEL_ROUNDS = 13;
export const MAX_ROLLS = 3;
export const UPPER_BONUS_THRESHOLD = 63;
export const UPPER_BONUS = 35;

export interface KniffelState {
  dice: DieValue[];                                         // five faces, [1,1,1,1,1] before the first roll
  held: boolean[];                                          // five flags
  rollsLeft: number;                                        // 3 at the start of a turn
  scores: Partial<Record<KniffelCategory, number>>;
  rollsThisTurn: number;                                    // 0..3, reset when a category is scored
  finished: boolean;
}

export function newKniffel(): KniffelState;
export function rollKniffel(state: KniffelState, source?: () => number): KniffelState;
export function toggleHold(state: KniffelState, index: number): KniffelState;
export function scoreFor(category: KniffelCategory, dice: readonly DieValue[]): number;
export function applyScore(state: KniffelState, category: KniffelCategory): KniffelState;
export function openCategories(state: KniffelState): KniffelCategory[];
export function upperBonus(scores: KniffelState['scores']): number;
export function totalScore(scores: KniffelState['scores']): number;
```

- `rollKniffel`: finished, `rollsLeft === 0` or a non-5 dice array returns `state`. Else reroll every
  die where `held[i]` is false via `rollDice`, decrement `rollsLeft`, increment `rollsThisTurn`.
- `toggleHold`: only when a roll has happened this turn (`rollsThisTurn > 0`) and `rollsLeft > 0` and
  `!finished` and the index is `0..4`; toggles one flag.
- `scoreFor`: upper categories = face value x count; `threeOfAKind`/`fourOfAKind` = sum of all five
  dice when some face appears at least 3/4 times, else 0; `fullHouse` = 25 only for counts sorted
  `[2, 3]`; `smallStraight` = 30 when four consecutive distinct faces exist (1-4, 2-5 or 3-6);
  `largeStraight` = 40 when the distinct set is 1-5 or 2-6; `kniffel` = 50 when all five equal;
  `chance` = sum. No joker or second-Kniffel bonus (reading 7).
- `applyScore`: requires `rollsThisTurn > 0`, `!finished`, and the category open; else returns
  `state`. Stores `scoreFor` (0 crosses the category out), resets `dice` to the rolled faces, clears
  `held`, sets `rollsLeft = 3`, `rollsThisTurn = 0`, and sets `finished = true` when all 13
  categories are filled.
- `upperBonus`: sum of the six upper scores `>= 63` is 35, else 0; missing counts as 0.
- `totalScore`: sum of every scored category plus `upperBonus`.

### Jest cases

1. `newKniffel opens with thirteen rounds, three rolls and no scores`.
2. `rollKniffel rolls five dice from the source and spends one roll`.
3. `rollKniffel with the same seed rolls the same faces` (`randomFromSeed(7)`).
4. `rollKniffel keeps held dice and rerolls the others`.
5. `rollKniffel refuses a fourth roll`.
6. `toggleHold works only after a roll and before the last roll is spent`.
7. `scoreFor upper categories counts matching pips` (three threes = 9; no six = 0).
8. `scoreFor three and four of a kind sum all five dice only at three or four matching`.
9. `scoreFor full house is 25 only for three plus two` (five equal = 0).
10. `scoreFor small straight is 30 and large straight is 40 on the right runs`.
11. `scoreFor kniffel is 50 only for five equal and chance always sums`.
12. `applyScore crosses a category out at zero and advances the turn`.
13. `applyScore refuses a category before a roll and refuses a filled one`.
14. `upperBonus is 35 at 63 and 0 at 62`.
15. `totalScore sums the sheet and a maximum sheet reaches 375`.
16. `the thirteenth score finishes the sheet and later rolls do nothing`.
17. `rollKniffel and applyScore never mutate the state they were given`.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesKniffelRules.test.js`
  (17 cases green).
- **Human, by reading**: the `scoreFor` comment cites the Kniffel rules (five dice, 13 categories,
  3 rolls, 63 for 35, maximum 375) and names reading 7's exclusions; no React or SVG import.

### Commit message

```
feat(games): add pure Kniffel rules and score sheet maths

Thirteen categories, three rolls, hold flags, the 63-point upper bonus at 35,
strict full house and no second-Kniffel bonus. Jest: gamesKniffelRules green.

QRSPI: game-mix
```

## 3. Slice S7. Kniffel screen, route, hub card, locales and Playwright rows

**Goal.** A child rolls five drawn dice, holds dice, scores a category per turn on a compact
three-column sheet and sees the sheet total saved as a best.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/(tabs)/games/kniffel.tsx` | create | The screen |
| `app/(tabs)/games/_layout.tsx` | edit | `Stack.Screen name="kniffel"` |
| `app/(tabs)/games/index.tsx` | edit | `GameRoute` gains `'/games/kniffel'`; `GAMES` entry in the new `board` group |
| `components/locales/{en,de,fi}.json` | edit | `kids_game_kniffel_*` keys plus `desc` |
| `e2e/games.spec.ts` | edit | `GAME_CARDS` appends `{ id: 'kniffel', path: '/games/kniffel', boardTestId: 'kniffel-sheet' }`; expected groups array appends `'games-group-board'`; heading visible assertion gains `games-group-board` |
| `e2e/games-a11y.spec.ts` | edit | `'kniffel'` ScreenName, `SCREENS` entry, `ROWS` body, `[data-testid="kniffel-total"]` text, `[data-testid^="kniffel-die-"]` mark and `[data-testid="kniffel-roll"]` border; `FIT_BOARDS.kniffel = 'kniffel-sheet'` |
| `e2e/i18n-coverage.spec.ts` | edit | `{ name: 'games-kniffel', path: '/games/kniffel' }` |

### Rules and shapes

- Uses `Dice` (size at least 44 because a die is pressable to hold), `GamesScreenShell`,
  `GameResultPanel`, `ACCENTS.kniffel`.
- **Fit budget (must pass the no-scroll fit test at 1280 x 600, where 490 px total leaves 446 px
  after the back row).** Layout top to bottom: HUD line (`kniffel-hud`, 20 px: round and total,
  `testID="kniffel-total"`), dice row sized with
  `tileSideFor({ windowWidth, windowHeight, gap: 6, columns: 5, rows: 1, chrome: KNIFFEL_CHROME })`
  (44-62 px), roll button row (`kniffel-roll`, 44 pt; label switches Roll / Roll again and is
  disabled at `rollsLeft === 0`), then the sheet inside `testID="kniffel-sheet"`.
- **Sheet**: a 3-column grid of 15 44-pt cells in 5 rows with 4 px gaps (13 category cells,
  `kniffel-bonus` and `kniffel-total-cell`). Each open category cell is a `Pressable`
  (`testID="kniffel-cell-${category}"`, `accessibilityLabel` naming the category and the points it
  would take) showing a short label and the current preview; a filled cell is `aria-disabled`,
  dimmed to `opacity 0.55`, and shows its stored score. `KNIFFEL_CHROME` excludes the dice row and is
  the sum of `BACK_ROW_HEIGHT` plus the HUD, roll row, sheet height and gaps.
- Each die is `<Dice value={dice[i]} size={dieSide} held={held[i]} onPress={() => toggleHold(i)} label={t('kids_game_kniffel_die_a11y', { value: dice[i], state: ... })} testID={`kniffel-die-${i}-${dice[i]}`} />`
  so a spec reads the five values from the testID suffixes.
- Roll press: `rollKniffel(state)`. Category press: `applyScore(state, category)`. On
  `state.finished`, a `settled` ref calls `record('kniffel', { points: totalScore(state.scores) })`
  and `awardGameXp(rewardFor(improved))`; result panel `kniffel-result` / `kniffel-new-game`, lines
  `kids_game_kniffel_result_points` and the bonus line.
- Hub entry: `id: 'kniffel'`, `metric: 'points'`, `bestKey: 'kids_game_best_points'`,
  `group: 'board'`, `route: '/games/kniffel'`, `accent: ACCENTS.kniffel`, icon a `Text` glyph `🎲`.
- Locale keys: `kids_game_kniffel_title` (S2), `_desc`, `_hud` (`Round {{round}} / 13`),
  `_total` (`Total {{points}}`), `_bonus` (`63+ = 35`), `_bonus_label`, `_total_label`, `_roll`,
  `_roll_again`, `_die_a11y` (`Die {{value}}`, plus a held variant or `_die_held`), `_cat_ones`,
  `_cat_twos`, `_cat_threes`, `_cat_fours`, `_cat_fives`, `_cat_sixes`, `_cat_threeOfAKind`,
  `_cat_fourOfAKind`, `_cat_fullHouse`, `_cat_smallStraight`, `_cat_largeStraight`, `_cat_kniffel`,
  `_cat_chance`, `_result_title`, `_result_points`, `_result_bonus`. Short German labels for the
  narrow cells: `3er-Pasch`, `4er-Pasch`, `Kl. Straße`, `Gr. Straße`.

### Jest cases

None: covered by the a11y rows here and `e2e/game-mix.spec.ts` in S14.

### Checks

- **Automated**: `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g "kniffel"`
  (contrast, inactive check, sideways/tab-bar check and the 5-viewport no-scroll fit test green).
- **Human, by reading**: the sheet is 13 categories plus bonus and total, no label wraps past one
  line at 375 px, the roll button is disabled and dimmed at `rollsLeft === 0`, and every locale
  label is short enough for a 109 px cell.

### Commit message

```
feat(games): add the Kniffel screen and hub card

Roll five drawn dice, hold them, score or cross out one of thirteen categories
per turn on a three-column 44 pt sheet, and record the sheet total as a best.
Route, board group entry, en/de/fi keys and Playwright rows. Playwright a11y:
kniffel green.

QRSPI: game-mix
```

## 3. Slice S8. Mensch rules, board geometry and bot

**Goal.** A pure module plays a four-seat race home on a 40-cell ring with three deterministic bots.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/menschRules.ts` | create | State, ring/home geometry tables, roll, legal moves, apply, skip, bot |
| `services/__tests__/gamesMenschRules.test.js` | create | The cases below |

### Rules and shapes

Imports `DieValue, rollDie` from `./dice` and `random as appRandom` from `../random`. Fixed rules
(D8 plus reading 5):

```ts
export type MenschSeat = 0 | 1 | 2 | 3;
export const TRACK_SIZE = 40;
export const PIECES_PER_SEAT = 4;
export const HOME_ENTRY = 40;        // first home cell, relative position
export const HOME_GOAL = 43;         // last home cell, the goal
export const START_INDEX: readonly number[] = [0, 10, 20, 30];
export const HUMAN: MenschSeat = 0;

// 11 x 11 logical grid; ring of 40 perimeter cells clockwise from (0,0).
export const MENSCH_GRID = 11;
export const RING_CELLS: readonly { row: number; col: number }[];          // length 40
export const HOME_CELLS: readonly (readonly { row: number; col: number }[])[]; // 4 x 4

export interface MenschPiece { id: number; seat: MenschSeat; pos: number; } // -1 yard, 0..39 ring, 40..43 home
export interface MenschState {
  pieces: MenschPiece[];   // 16 pieces, id = seat * 4 + i
  turn: MenschSeat;
  die: DieValue | null;
  sixes: number;           // consecutive sixes in this turn
  winner: MenschSeat | null;
  rolls: number;           // total dice rolls, the moves metric
}
export interface MenschMove { pieceId: number; steps: number; }

export function newMensch(): MenschState;
export function ringIndexFor(seat: MenschSeat, pos: number): number;   // pos 0..39
export function rollMensch(state: MenschState, source?: () => number): MenschState;
export function legalMoves(state: MenschState): MenschMove[];
export function applyMove(state: MenschState, move: MenschMove): MenschState;
export function skipTurn(state: MenschState): MenschState;
export function botMove(state: MenschState, seat: MenschSeat): MenschMove | null;
```

- Geometry invariants (pinned by jest): `RING_CELLS` has 40 unique cells on the 11 x 11 grid,
  consecutive cells including the wrap are edge-adjacent, and `START_INDEX` cells are the four
  corners. `HOME_CELLS[seat]` has 4 cells forming a straight arm, all 16 unique, disjoint from the
  ring, with `HOME_CELLS[seat][0]` edge-adjacent to ring cell
  `(START_INDEX[seat] + TRACK_SIZE - 1) % TRACK_SIZE`.
- `ringIndexFor(seat, pos) = (START_INDEX[seat] + pos) % TRACK_SIZE`.
- `rollMensch`: finished or `die !== null` returns `state`. Rolls `rollDie(source)`, adds 1 to
  `rolls`; if the roll is 6, `sixes + 1`; if that reaches 3, the turn passes
  (`turn = (turn + 1) % 4`, `die = null`, `sixes = 0`) and no move happens; otherwise `die = roll`
  and the same seat keeps the turn on a 6 (`sixes` kept) or passes on a non-6 (`sixes = 0`).
- `legalMoves`: requires `die !== null` and no winner. For each own piece: in the yard (`pos === -1`),
  only a 6 is legal and moves it to `pos = 0` (its start cell); on the track or in home,
  `target = pos + die`, illegal when `target > HOME_GOAL` (exact landing required), illegal when the
  target cell on the ring or in home holds an own piece, illegal when the path through the home arm
  passes over an own piece (no overtaking in home). Landing on an opponent piece is a capture:
  the opponent piece returns to its yard (`pos = -1`).
- `applyMove`: validates the move against `legalMoves`, else returns `state`; applies it, resolves a
  capture, sets `winner = seat` when all four of that seat's pieces are at `HOME_GOAL`, and otherwise
  keeps the turn with `die = null` when the die was a 6, or advances the turn and clears `sixes`.
- `skipTurn`: only when `die !== null`, no winner and `legalMoves(state).length === 0`; ends the
  turn, clears the die and the six streak.
- `botMove(state, seat)`: null when not that seat's turn, no die, finished or no legal move. Rank:
  bring a piece out (yard piece with a 6), then a capture (target ring cell holds an opponent), then
  a move into home (`target >= HOME_ENTRY`), then the piece with the highest `pos`; ties by `pieceId`
  ascending. Deterministic, no random.

### Jest cases

1. `newMensch starts sixteen pieces in the yards, seat zero to roll and no winner`.
2. `the ring has forty unique edge-adjacent cells and the four start cells are corners`.
3. `each home arm has four unique cells, the first beside its start's predecessor cell`.
4. `ringIndexFor maps seat 2 start to ring 20 and wraps at 40`.
5. `rollMensch sets the die from the source and counts one roll`.
6. `three consecutive sixes lose the turn without a move and reset the streak`.
7. `a non-six passes the turn and resets the six streak`.
8. `legalMoves offers only a bring-out on a six for a yard piece`.
9. `legalMoves requires exact landing and refuses overshooting the goal`.
10. `legalMoves refuses an own piece on the target and refuses overtaking in home`.
11. `legalMoves allows an opponent target and applyMove sends it to its yard`.
12. `a six grants another roll and a non-six passes the turn`.
13. `the fourth piece on 43 wins and later rolls and moves are refused`.
14. `applyMove refuses an illegal move and skipTurn ends only an empty turn`.
15. `botMove prefers bring-out, then capture, then home entry, then the most advanced piece`.
16. `botMove returns null on another seat's turn and when no move exists`.
17. `rollMensch, applyMove and skipTurn never mutate their input`.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesMenschRules.test.js`
  (17 cases green).
- **Human, by reading**: the module doc comment names D8 and reading 5's 40-cell ring, 11 x 11 grid
  and start cells; `botMove` and `legalMoves` share the same function; no React or SVG import.

### Commit message

```
feat(games): add pure Mensch rules, ring geometry and bot

Four seats, four pieces, 40 ring cells on an 11 x 11 grid, exact landing into
four home cells, capture on landing, three sixes lose the turn, four pieces
home win. A deterministic botMove ranks the same legalMoves a child sees.
Jest: gamesMenschRules green.

QRSPI: game-mix
```

## 3. Slice S9. Mensch screen, board component, route, hub card, locales and Playwright rows

**Goal.** A child rolls, taps a movable piece on a drawn cross board, watches three bots take their
turns and sees the rolls saved on a win.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/games/MenschBoard.tsx` | create | SVG ring, home arms, pieces and destination marks |
| `app/(tabs)/games/mensch.tsx` | create | The screen |
| `app/(tabs)/games/_layout.tsx` | edit | `Stack.Screen name="mensch"` |
| `app/(tabs)/games/index.tsx` | edit | `GameRoute` gains `'/games/mensch'`; `GAMES` entry in the `board` group after Kniffel |
| `components/locales/{en,de,fi}.json` | edit | `kids_game_mensch_*` keys plus `desc` |
| `e2e/games.spec.ts` | edit | `GAME_CARDS` appends `{ id: 'mensch', path: '/games/mensch', boardTestId: 'mensch-board' }`; expected groups array appends `'games-group-board'` |
| `e2e/games-a11y.spec.ts` | edit | `'mensch'` ScreenName, `SCREENS` entry, `ROWS` body, `[data-testid="mensch-turn"]` text, `[data-testid="mensch-roll"]` border; `FIT_BOARDS.mensch = 'mensch-board'` |
| `e2e/i18n-coverage.spec.ts` | edit | `{ name: 'games-mensch', path: '/games/mensch' }` |

### Rules and shapes

- `MenschBoard.tsx` follows `DameBoard.tsx` structurally (`:73-88` table, `:183-194` `cell = side / 11`,
  `:269-310` two SVG layers, `:230-262` absolutely positioned transparent `Pressable`s with
  `accessibilityLabel` and `role="button"`). Props:
  `{ state, movablePieceIds, destinations, labels, chrome, onPiecePress, onDestinationPress }`,
  where `labels` is a resolved `MenschBoardLabels` from the screen and `chrome` comes from
  `boardSideFor` with the screen's `MENSCH_CHROME`. Every ring cell has `testID="mensch-ring-${index}"`
  (40 present, assertable), every piece `testID="mensch-piece-${id}"` and an accessibility label
  naming seat and square, and destination dots carry `role="button"` and an accessible move label.
  Mark and fill colours are local constants like `DameBoard.tsx:25-68` (cream/dark ring, four seat
  hues, `ACCENTS.mensch` reserved for text), measured by the a11y run.
- Screen top to bottom: rules line (`kids_game_mensch_rules`: 6 brings a piece out, landing on an
  opponent sends it back, three 6s lose the turn, four home win), HUD (`mensch-turn`, rolls
  `mensch-rolls`), hint line (`mensch-hint`), control row with the die
  (`mensch-die-${state.die ?? 0}`) and the 44 pt roll button (`mensch-roll`, disabled when a die is
  awaiting a move or the game is over), then `<MenschBoard chrome={MENSCH_CHROME} testID="mensch-board" />`.
  `MENSCH_CHROME` = `BACK_ROW_HEIGHT` plus rules, HUD, hint and roll row heights from `SPACING`,
  exported like `DAME_CHROME` (`dame.tsx:69`); the a11y fit test is the arbiter.
- Turns: human press on `mensch-roll` calls `rollMensch(state)`; with a die and legal moves, movable
  piece ids come from `legalMoves(state)`; pressing a movable piece calls `applyMove(state, move)`.
  When human `legalMoves` is empty and a die is set, the hint says no move and a press on
  `mensch-roll` (label switches to Continue) calls `skipTurn(state)`.
- Bots: one `setTimeout` effect, `BOT_DELAY_MS = 700`, recomputing the acting bot seat from state it
  is handed (`dame.tsx:101-140`): bot with `die === null` calls `rollMensch(state)`, bot with a die
  calls `applyMove(state, botMove(state, seat))` or `skipTurn(state)`. Timer cleared on unmount.
- Finish: effect on `state.winner === HUMAN` behind a `settled` ref calls
  `record('mensch', { moves: state.rolls })` and `awardGameXp(rewardFor(improved))`. A bot win
  records nothing (reading 2). Result panel `mensch-result` / `mensch-new-game`, title win or
  `kids_game_mensch_result_lose`, line `kids_game_mensch_result_rolls` (`{{moves}}`).
- Hub entry: `id: 'mensch'`, `metric: 'moves'`, `bestKey: 'kids_game_best_moves'`,
  `group: 'board'`, `route: '/games/mensch'`, `accent: ACCENTS.mensch`, icon `Text` `♟️`.
- Locale keys: `kids_game_mensch_title` (S2), `_desc`, `_rules`, `_turn_you`, `_turn_bot`
  (`{{seat}}`), `_seat_you`, `_seat_bot`, `_rolls` (`Rolls: {{moves}}`), `_roll`, `_continue`,
  `_die_a11y` (`Die {{value}}`), `_piece_a11y` (`Piece {{n}}`), `_move_here`, `_hint_roll_first`,
  `_hint_wait`, `_hint_no_move`, `_result_win`, `_result_lose`, `_result_rolls` (`{{moves}}`).

### Jest cases

None: covered by the a11y rows here and `e2e/game-mix.spec.ts` in S14.

### Checks

- **Automated**: `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g "mensch"`
  (contrast, inactive, sideways/tab-bar and the 5-viewport fit test green).
- **Human, by reading**: the board draws the 40-cell ring, four coloured home arms and four pieces per
  seat; a 6 lights the yard pieces; a bot rolls and moves after 700 ms; the roll button dims while a
  move is awaited.

### Commit message

```
feat(games): add the Mensch screen and drawn cross board

Draw the ring, home arms, pieces and destinations with react-native-svg from
the pure geometry tables, drive three 700 ms bots through the same legal moves
a child sees, and record the human's rolls on a win. Route, board group entry,
en/de/fi keys and Playwright rows. Playwright a11y: mensch green.

QRSPI: game-mix
```

## 3. Slice S10. Stadt Land Fluss rules, letter draw and self-review scoring

**Goal.** A pure module draws a letter, normalises answers, prefills a self-review and scores 10
points per valid answer.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/stadtLandFlussRules.ts` | create | Categories, letters, deadline, normaliser, review and score |
| `services/__tests__/gamesStadtLandFlussRules.test.js` | create | The cases below |

### Rules and shapes

Imports `roundDeadline, remainingSeconds` from `../timedRound` and `random as appRandom` from
`../random`.

```ts
export const SLF_CATEGORIES = ['city', 'country', 'river', 'animal', 'plant', 'job'] as const;
export type SlfCategory = (typeof SLF_CATEGORIES)[number];
export const SLF_LETTERS: readonly string[];          // 26 uppercase letters A..Z
export const SLF_ROUND_MS = 90 * 1000;
export const SLF_VALID_POINTS = 10;

export type SlfAnswers = Record<SlfCategory, string>;
export type SlfReview = Record<SlfCategory, boolean>;

export function emptyAnswers(): SlfAnswers;
export function drawLetter(source?: () => number): string;
export function slfDeadline(now: number): number;
export function normaliseAnswer(raw: string): string;
export function startsWithLetter(answer: string, letter: string): boolean;
export function prefillReview(answers: SlfAnswers, letter: string): SlfReview;
export function scoreSlf(answers: SlfAnswers, review: SlfReview): number;
```

- Categories are D8's six in order: Stadt, Land, Fluss, Tier, Pflanze, Beruf; the screen maps them
  to `kids_game_stadtlandfluss_cat_city` .. `_cat_job`.
- `SLF_LETTERS` is `'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')`; `drawLetter` clamps the index like
  `rollDie` so a source answering 1 returns `Z`.
- `slfDeadline(now) = now + SLF_ROUND_MS` (90 s); the screen shows it through
  `remainingSeconds(deadline, now)` in `QuizTimer`'s deadline mode (`components/QuizTimer.tsx:60-70`).
- `normaliseAnswer`: trim, collapse inner whitespace to one space, lowercase, `ß` to `ss`; umlauts
  stay (reading 8).
- `startsWithLetter`: both sides normalised, non-empty answer whose first character equals the
  letter.
- `prefillReview`: true where the answer is non-empty and `startsWithLetter` holds; false otherwise.
  The player can flip any row at review, and the screen says the app does not check spellings (D3).
- `scoreSlf`: 10 points per category whose `review` is true and whose answer is non-empty; maximum
  60; an empty field marked valid scores 0.

### Jest cases

1. `SLF_CATEGORIES lists the six D8 categories in order`.
2. `SLF_LETTERS has 26 unique uppercase letters from A to Z`.
3. `drawLetter maps 0 to A and 0.999 to Z and clamps a bad source`.
4. `slfDeadline is now plus ninety seconds`.
5. `remainingSeconds reads ninety at the start and zero at the deadline`.
6. `normaliseAnswer trims, collapses spaces, lowercases and maps sharp s to ss`.
7. `normaliseAnswer keeps umlauts apart from plain vowels`.
8. `startsWithLetter accepts the right initial in either case and rejects another`.
9. `emptyAnswers has one empty string per category`.
10. `prefillReview marks filled right-letter answers valid and others invalid`.
11. `scoreSlf counts ten per valid non-empty answer and zero for a valid-marked empty field`.
12. `scoreSlf never exceeds sixty`.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesStadtLandFlussRules.test.js`
  (12 cases green).
- **Human, by reading**: the module doc comment states the D8 house rules, the 90 s round and D3's
  self-review with no lexicon; no React or SVG import, no word list.

### Commit message

```
feat(games): add pure Stadt Land Fluss rules and self-review scoring

Six categories, a letter drawn from the app random source, a 90-second
deadline on timedRound, a German-aware normaliser, prefill for the self-review
and ten points per valid non-empty answer. Jest: gamesStadtLandFlussRules
green.

QRSPI: game-mix
```

## 3. Slice S11. Stadt Land Fluss screen, route, hub card, locales and Playwright rows

**Goal.** A child types six answers in 90 seconds, marks each answer valid or not, and sees the
score saved as a best.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/(tabs)/games/stadtlandfluss.tsx` | create | The screen |
| `app/(tabs)/games/_layout.tsx` | edit | `Stack.Screen name="stadtlandfluss"` |
| `app/(tabs)/games/index.tsx` | edit | `GameRoute` gains `'/games/stadtlandfluss'`; `GAMES` entry in the new `parlour` group |
| `components/locales/{en,de,fi}.json` | edit | `kids_game_stadtlandfluss_*` keys plus `desc` |
| `e2e/games.spec.ts` | edit | `GAME_CARDS` appends `{ id: 'stadtlandfluss', path: '/games/stadtlandfluss', boardTestId: 'slf-form' }`; expected groups array appends `'games-group-parlour'`; heading visible assertion gains `games-group-parlour` |
| `e2e/games-a11y.spec.ts` | edit | `'stadtlandfluss'` ScreenName, `SCREENS` entry, `ROWS` body text, `[data-testid="slf-field-city"]` border, `[data-testid="slf-finish"]` border; `FIT_BOARDS.stadtlandfluss = 'slf-form'` |
| `e2e/i18n-coverage.spec.ts` | edit | `{ name: 'games-stadtlandfluss', path: '/games/stadtlandfluss' }` and a second entry `games:stadtlandfluss-review` whose `enter` clicks `slf-finish` and waits for `slf-review` |

### Rules and shapes

- Phases: `'fill' | 'review' | 'done'`. `'fill'` shows the timer, the drawn letter, six text fields
  and the finish button. `'review'` shows the six answers with a valid/invalid toggle per row, the
  "no spelling check" note and a submit button. `'done'` opens the result panel.
- **Fit budget (490 px at 1280 x 600, 446 px after the back row).** Layout top to bottom: top row
  (max of `QuizTimer`'s 30 px line and the letter) 30 px, one 20 px rules line
  (`kids_game_stadtlandfluss_rules`), six 44 pt fields with 6 px gaps (264 + 30 = 294), the 44 pt
  finish button (`slf-finish`); total about 432 px, inside 446. The form container carries
  `testID="slf-form"` and is `FIT_BOARDS.stadtlandfluss`.
- Fields follow the `Question.tsx:939-958` input contract: controlled value, `editable` false outside
  `'fill'`, `onSubmitEditing` blurs, `returnKeyType="done"`, `autoCapitalize="words"`,
  `autoCorrect={false}`, placeholder in `SECONDARY_TEXT`, `testID="slf-field-${category}"`,
  `accessibilityLabel` from the category key, styles from `Question.tsx:1385-1402` with
  `CONTROL_BORDER`, `SURFACE`, `fontSize 18`, `minHeight 44`. Wrapped in a `KeyboardAvoidingView`
  with `behavior={Platform.OS === 'ios' ? 'padding' : undefined}` (as `app/multiplayer/index.tsx:289`).
- Clock: `deadline = slfDeadline(Date.now())` stored in a ref/state at round start; `QuizTimer` with
  `durationMinutes={90 / 60}`, `isActive={phase === 'fill'}`, `deadline={deadline}` and a no-op
  `onTimeUp` (deadline mode never calls it, `QuizTimer.tsx:57-67`); one `setTimeout` for
  `deadline - Date.now()` moves to `'review'`, cleared on unmount and on early finish. Letter in
  `testID="slf-letter"`; timer inside `slf-timer`.
- Review rows: `testID="slf-review"` container; per category a row showing the answer (or an empty
  dash) and a 44 pt toggle `slf-valid-${category}` / `slf-invalid-${category}` with `aria-pressed`
  and accessible names from `kids_game_stadtlandfluss_valid` / `_invalid`; the note
  `kids_game_stadtlandfluss_no_spelling` says the app does not check spellings (D3).
- Submit: `record('stadtlandfluss', { points: scoreSlf(answers, review) })` behind a `settled` ref
  and `awardGameXp(rewardFor(improved))`; result panel `slf-result` / `slf-new-game`, lines
  `kids_game_stadtlandfluss_result_points` (`{{points}}`) and `_result_note`. New round clears
  answers, review, settles ref, draws a new letter and sets a new deadline.
- Hub entry: `id: 'stadtlandfluss'`, `metric: 'points'`, `bestKey: 'kids_game_best_points'`,
  `group: 'parlour'`, `route: '/games/stadtlandfluss'`, `accent: ACCENTS.stadtlandfluss`, icon `Text`
  `📝`.
- Locale keys: `kids_game_stadtlandfluss_title` (S2), `_desc`, `_rules`, `_letter` (`Letter: {{letter}}`),
  `_cat_city`, `_cat_country`, `_cat_river`, `_cat_animal`, `_cat_plant`, `_cat_job`, `_finish`,
  `_review_title`, `_no_spelling`, `_valid`, `_invalid`, `_submit`, `_timer_a11y`,
  `_result_points` (`{{points}}`), `_result_note`.

### Jest cases

None: covered by the a11y rows here and `e2e/game-mix.spec.ts` in S14.

### Checks

- **Automated**: `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g "stadtlandfluss"`
  (contrast, inactive, sideways/tab-bar and the 5-viewport no-scroll fit test green).
- **Human, by reading**: typing shows a readable field border and placeholder; the timer counts down
  from 01:30; finishing early opens the review; the note about spellings is visible; the timer and
  keyboard timeout are cleared on unmount and on New round.

### Commit message

```
feat(games): add the Stadt Land Fluss screen and hub card

Six controlled fields from the Question input contract, a 90-second deadline
shown in QuizTimer's deadline mode, a self-review with valid/invalid toggles
and a score of ten per valid answer. Route, parlour group entry, en/de/fi keys
and Playwright rows. Playwright a11y: stadtlandfluss green.

QRSPI: game-mix
```

## 3. Slice S12. Galgenmännchen rules and word list

**Goal.** A pure module plays one word per round with 29 letter tiles and six lives.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/galgenmaennchenRules.ts` | create | Word list, letters, state, guess, mask, lives |
| `services/__tests__/gamesGalgenmaennchenRules.test.js` | create | The cases below |

### Rules and shapes

Imports `random as appRandom` from `../random`.

```ts
export const HANGMAN_WORDS: readonly string[];      // >= 20 curated German words, uppercase
export const HANGMAN_LETTERS: readonly string[];    // 29: A..Z, Ä, Ö, Ü
export const HANGMAN_LIVES = 6;

export interface HangmanState {
  word: string;
  guessed: readonly string[];
  misses: number;
  phase: 'playing' | 'won' | 'lost';
}

export function newHangman(source?: () => number): HangmanState;
export function guessLetter(state: HangmanState, letter: string): HangmanState;
export function maskedWord(state: HangmanState): string[];   // one entry per character, '_' hidden
export function remainingLives(state: HangmanState): number;
```

- Word list (D8, reading 4): at least 20 plain German words, uppercase, only characters from
  `HANGMAN_LETTERS`, length 4..10, no duplicates, no `ß`. Include umlaut words (`BÄCKER`, `BÜHNE`,
  `FÜCHSE`, `HÜGEL`, `LÖFFEL`, `MÜHLE`).
- `newHangman`: index `clamp(Math.floor(source() * HANGMAN_WORDS.length), 0, length - 1)`; starts
  `guessed = []`, `misses = 0`, `phase = 'playing'`.
- `guessLetter`: ignores a non-letter, a letter outside `HANGMAN_LETTERS`, an already guessed letter
  or a finished round (returns `state`). Adds the letter; a hit sets `phase = 'won'` when every word
  character is in `guessed`, a miss increments `misses` and sets `phase = 'lost'` at 6.
- `maskedWord`: `word.split('')` mapped to the character when guessed, else `'_'`; umlauts count as
  one character.
- `remainingLives`: `Math.max(0, HANGMAN_LIVES - misses)`.

### Jest cases

1. `HANGMAN_WORDS has at least twenty unique uppercase words`.
2. `every word uses only letters from the 29-tile set and is four to ten characters long`.
3. `HANGMAN_LETTERS holds twenty-nine unique tiles: A to Z plus three umlauts`.
4. `newHangman draws a word from the list and clamps a bad source`.
5. `newHangman with the same seed draws the same word` (`randomFromSeed(7)`).
6. `a correct guess reveals the letter and keeps misses at zero`.
7. `a wrong guess adds one miss`.
8. `a repeated, unknown or non-letter guess is refused` (same object).
9. `guessing after the word is won or lost is refused`.
10. `guessing every character sets the round won and keeps the misses`.
11. `the sixth wrong letter sets the round lost`.
12. `maskedWord hides unguessed letters and shows guessed umlauts`.
13. `remainingLives falls from six to zero and never goes negative`.

### Checks

- **Automated**: `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesGalgenmaennchenRules.test.js`
  (13 cases green).
- **Human, by reading**: the word list has no `ß` and no spaces; the doc comment states D8's one word,
  six lives and 29 tiles; no React or SVG import.

### Commit message

```
feat(games): add pure Galgenmaennchen rules and curated word list

Twenty-plus uppercase German words, 29 letter tiles with umlauts, six lives,
masked letters and a pure guess transition. Jest: gamesGalgenmaennchenRules
green.

QRSPI: game-mix
```

## 3. Slice S13. Galgenmännchen screen, Gallows component, route, hub card, locales and Playwright rows

**Goal.** A child taps letter tiles, sees gallows parts appear with each miss, and wins or loses one
word before recording misses on a win.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/games/Gallows.tsx` | create | SVG gallows frame and six body parts keyed to misses |
| `app/(tabs)/games/galgenmaennchen.tsx` | create | The screen |
| `app/(tabs)/games/_layout.tsx` | edit | `Stack.Screen name="galgenmaennchen"` |
| `app/(tabs)/games/index.tsx` | edit | `GameRoute` gains `'/games/galgenmaennchen'`; `GAMES` entry in the `parlour` group after Stadt Land Fluss |
| `components/locales/{en,de,fi}.json` | edit | `kids_game_galgenmaennchen_*` keys plus `desc` |
| `e2e/games.spec.ts` | edit | `GAME_CARDS` appends `{ id: 'galgenmaennchen', path: '/games/galgenmaennchen', boardTestId: 'galgenmaennchen-board' }`; expected groups array appends `'games-group-parlour'` |
| `e2e/games-a11y.spec.ts` | edit | `'galgenmaennchen'` ScreenName, `SCREENS` entry, a `'galgenmaennchen-guessed'` entry with `layout: false` and a `drive` clicking letter A, `ROWS` body text, `[data-testid="galgenmaennchen-word"]` text, `[data-testid="galgenmaennchen-gallows"]` mark, `[data-testid="galgenmaennchen-letter-A"]` inactive on the guessed entry; `FIT_BOARDS.galgenmaennchen = 'galgenmaennchen-board'` |
| `e2e/i18n-coverage.spec.ts` | edit | `{ name: 'games-galgenmaennchen', path: '/games/galgenmaennchen' }` |

### Rules and shapes

- `Gallows.tsx` draws with `Svg`, `Line`, `Circle` from `react-native-svg`: frame (base, post, beam,
  rope) always, then part 1 head, 2 body, 3 left arm, 4 right arm, 5 left leg, 6 right leg for
  `misses` 1..6. Props `{ misses: number; height: number; label: string; testID?: string }`; strokes in
  `CREAM` and `GOLD` (`theme.ts`), both measured against the gradient by the `mark` row. Height is
  capped at 88 px so the screen fits.
- **Fit budget (446 px after the back row at 1280 x 600).** Layout top to bottom: rules line
  (`kids_game_galgenmaennchen_rules`) 20 px, HUD line (`galgenmaennchen-misses`, misses of 6) 24 px,
  masked word line (`galgenmaennchen-word`, accessible label `kids_game_galgenmaennchen_word_a11y`)
  36 px, `Gallows` 88 px, then the tile grid inside `testID="galgenmaennchen-board"`. Tiles are
  sized by `tileSideFor({ windowWidth, windowHeight, gap: 4, columns: 7, rows: 5, chrome })`
  where `chrome` is `BACK_ROW_HEIGHT` plus the lines above and the gaps; 29 tiles in 7 columns is
  5 rows, and at 375 px the width budget is already 44 px, so the height budget must not go below 44.
  Each tile is a 44-pt `Pressable` `testID="galgenmaennchen-letter-${letter}"`,
  `accessibilityLabel` from `kids_game_galgenmaennchen_letter_a11y`; a guessed tile is
  `aria-disabled`, dimmed to `opacity 0.55`, and its label says guessed.
- Guess press calls `guessLetter(state, letter)`. Terminal phase `won` or `lost`: a `settled` ref
  records `record('galgenmaennchen', { tries: state.misses })` and
  `awardGameXp(rewardFor(improved))` only when `phase === 'won'` (reading 3); a lost round opens the
  result panel without recording. Result panel `galgenmaennchen-result` /
  `galgenmaennchen-new-game`, title `kids_game_win` or `kids_game_galgenmaennchen_result_lost`
  (`{{word}}`), line `kids_game_galgenmaennchen_result_misses` (`{{misses}}`); new word calls
  `newHangman()`.
- Hub entry: `id: 'galgenmaennchen'`, `metric: 'misses'`, `bestKey: 'kids_game_best_misses'`,
  `group: 'parlour'`, `route: '/games/galgenmaennchen'`, `accent: ACCENTS.galgenmaennchen`, icon
  `Text` `🔤`? `spelling` already uses `🔤`; use `Text` `🪢` or `⚰️`; pick `🪢`? The icon is any
  ReactNode, use `Text` `🪢`.
- Locale keys: `kids_game_galgenmaennchen_title` (S2), `_desc`, `_rules`, `_misses` (`Misses: {{misses}} / 6`),
  `_word_a11y` (`Word: {{word}}`), `_letter_a11y` (`Letter {{letter}}`), `_letter_guessed`,
  `_result_win`, `_result_lost` (`The word was {{word}}`), `_result_misses` (`{{misses}}`),
  `_new_word`.

### Jest cases

None: covered by the a11y rows here and `e2e/game-mix.spec.ts` in S14.

### Checks

- **Automated**: `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1 -g "galgenmaennchen"`
  (contrast on text and the gallows mark, the dimmed guessed tile, sideways/tab-bar and the 5-viewport
  no-scroll fit test green). 44 px tiles at every viewport: if `tileSideFor` returns less than 44,
  shrink `Gallows` height or the line heights; never drop the tile below 44.
- **Human, by reading**: each miss draws one more gallows part in order; the word line keeps its
  spaces between letters; a guessed tile looks clearly out of play; the rules line names six lives
  and the 29 letters.

### Commit message

```
feat(games): add the Galgenmaennchen screen and hub card

Draw the gallows frame and six body parts in SVG, show masked letters and 29
letter tiles, dim guessed tiles and record misses only on a won word. Route,
parlour group entry, en/de/fi keys and Playwright rows. Playwright a11y:
galgenmaennchen green.

QRSPI: game-mix
```

## 3. Slice S14. Playwright spec for the five new games and its CI step

**Goal.** `e2e/game-mix.spec.ts` drives all five new games in a seeded browser and CI runs it.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `e2e/game-mix.spec.ts` | create | Seeded spec for the five new games |
| `.github/workflows/checks.yml` | edit | New step after "The card tables" (`:70`): `The game mix`, `npx playwright test e2e/game-mix.spec.ts --project=chromium --workers=1` |
| `e2e/games-a11y.spec.ts` | edit | Comment at `:289` ("The hub and the seven games") and `:1337` ("ten cards") brought up to date; `e2e/games.spec.ts:620` test name already general in S5 |

### Rules and shapes

- `seedContext(browser)` copied from `e2e/cards.spec.ts:47-68`: viewport 390 x 844, onboarded
  English child, `quizzy_random_seed` = 7, stubbed `window.speechSynthesis`; `test.describe.configure({
  mode: 'serial' })` and a step cap per game (as `e2e/cards.spec.ts:29-32,251-252`).
- Expected values are derived in Node from the pure modules with `randomFromSeed(7)`, never typed
  in as card, die, letter or word literals. User-typed answers in Stadt Land Fluss are spec text.
- Every selector is a `testID`; tests wait on a visible testID, never a fixed sleep for a bot turn
  (700 ms is shorter than Playwright's default expect timeout of 5 s).
- Tests:
  1. `the hub opens the five new games from their cards`: click `game-card-maumau`, `-kniffel`,
     `-mensch`, `-stadtlandfluss`, `-galgenmaennchen`, assert the board `testID` and URL each time,
     go back between them; assert `games-group-board` and `games-group-parlour` are visible.
  2. `Mau-Mau deals the seeded hand, plays a card and reaches a result`: derive the full human move
     list offline with `dealMauMau`, `applyMove`, `botMove`, `legalPlays` from the same seed; in the
     browser assert the rendered hand ids match the derived seat-0 hand (cards have non-zero boxes,
     a bot back too), then replay each human move (card `maumau-hand-card-${id}`, `maumau-draw` or
     `maumau-mau`, suit chip for a Bube) and assert `maumau-result` at the end; `maumau-new-game`
     deals a fresh hand.
  3. `Kniffel rolls the seeded dice, holds one die and scores thirteen rounds`: derive the roll
     sequence offline with `newKniffel`, `rollKniffel`, `toggleHold` and `applyScore` (roll once
     per round, hold the first die on round one, score the first open category); assert the five
     `kniffel-die-*-*` suffixes equal the derived dice on the first two rolls, assert
     `kniffel-total` shows the derived running total at two checkpoints, and assert `kniffel-result`
     after the thirteenth category.
  4. `Mensch rolls the seeded die, moves a piece and the bots answer`: derive `rollMensch` and
     `legalMoves` offline; assert 40 ring cells exist; press `mensch-roll`, assert the die matches
     the derived value, press the derived movable piece if any, then wait for `mensch-turn` to read
     the human turn again and assert `mensch-rolls` advanced; repeat for a few turns under a step
     cap and assert a piece left the yard once a 6 arrives and `mensch-board` boxes stay non-zero.
  5. `Stadt Land Fluss draws the seeded letter, takes answers and scores the self-review`: assert
     `slf-letter` shows `drawLetter(randomFromSeed(7))`; type "Berlin" into `slf-field-city` and
     "Donau" into `slf-field-river`; press `slf-finish`; on `slf-review` mark the city invalid and
     the river valid, submit, assert `slf-result` and that the result points line equals
     `scoreSlf` with the same review; press `slf-new-game` and assert a new deadline timer is shown.
  6. `Galgenmaennchen shows the seeded word, reveals a hit, counts a miss and can be won`: derive
     `newHangman(randomFromSeed(7))`; assert `galgenmaennchen-word` renders one slot per character;
     click one correct letter from the word and assert the tile is disabled and the letter appears;
     click one letter not in the word and assert `galgenmaennchen-misses` shows 1; then click the
     remaining distinct correct letters and assert `galgenmaennchen-result`; assert `galgenmaennchen-new-game`
     deals a new word.
  7. `the hub best lines show the recorded results`: after the Kniffel or Galgenmaennchen test in the
     same seeded context, go back to `/games` and assert the card's best line text is non-empty
     (reuse the pattern of `e2e/games.spec.ts:685-726`).

### Jest cases

None.

### Checks

- **Automated**: `timeout 900 npx playwright test e2e/game-mix.spec.ts --project=chromium --workers=1`
  (all 7 tests green; the first run pays the cold bundle, `docs/environment.md:74-76`). Stop your own
  `expo start --web` and confirm port 8081 is free first.
- **Human, by reading**: the spec imports no literal dice, card, letter or word expectation; every
  bot wait is a visible-state expectation; the CI step sits inside `browser-specs` beside the cards
  step and uploads the same report artifact on failure.

### Commit message

```
test(games): drive the five new games in Playwright and CI

Seed the browser, derive every deal, roll, letter and word in Node from the
rules modules, drive each game to a real state and assert its testIDs, and run
the new spec in the browser job beside the card tables. Playwright: game-mix
green.

QRSPI: game-mix
```

## 3. Slice S15. Docs and final gate

**Goal.** `docs/GAME_MIX.md` records the house rules, metrics, module and test map and Playwright
map with `path:line` evidence, and the repo points to it.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `docs/GAME_MIX.md` | create | The document below |
| `AGENTS.md` | edit | One bullet under the project instructions: "For any game in the mix: `docs/GAME_MIX.md` records the house rules D8, the metric mapping and the test map; the rules live in `services/games/<game>Rules.ts` with jest under `services/__tests__/`, and the screen testIDs are listed there." |

### Rules and shapes

`docs/GAME_MIX.md` follows the shape of `docs/CARD_GAMES.md` (checked claims with `path:line`):
- Header: five games, one paragraph on the pure-module/screen split.
- **House rules (D8)**: one subsection per game with the fixed rules and the pinned readings from
  section 0 (Mau-Mau 32 cards 7-A, 5 cards, 7 draws 2 no stacking, 8 skips, Bube wishes, Mau on the
  penultimate card, draw ends the turn; Kniffel 5 dice 13 categories 3 rolls 63 -> 35, strict full
  house, no second-Kniffel bonus, max 375; Mensch 40-cell ring, 11 x 11 grid, start 0/10/20/30,
  exact landing, capture on landing, three 6s lose the turn, four home win; Stadt Land Fluss six
  categories, A-Z letter, 90 s, 10 per self-marked valid answer, no spelling check, no lexicon;
  Galgenmännchen curated words, 29 tiles, six lives, misses counted on a win).
- **Assets**: dice, boards, gallows and letter tiles drawn with `react-native-svg`; no new files in
  `components/games/cards/art` or `assets/`; `THIRD-PARTY-NOTICES.md` unchanged.
- **Metric mapping**: a table like `docs/CARD_GAMES.md` for the five ids with the screen `record`
  call, `GameOutcome`, `GameResult` best, hub `metric`, hub `bestKey`, and the note that the
  `positive()` guard drops a 0-point best while `plays` counts.
- **Module and test map**: each `services/games/<rules>.ts` with its exported API and jest suite,
  `services/games/dice.ts`, and the components `Dice.tsx`, `MenschBoard.tsx`, `Gallows.tsx`.
- **Playwright map**: rows for the five screens in `e2e/games.spec.ts`, `e2e/games-a11y.spec.ts`,
  `e2e/i18n-coverage.spec.ts`, the new `e2e/game-mix.spec.ts` and the CI step line.

### Jest cases

None: `docs/GAME_MIX.md` is prose, and the final gate also re-runs `localeParity`, which reads the
source tree.

### Checks

- **Automated**: `timeout 420 npm run check` from a clean tree; paste the actual suite and test
  counts (expected about 58 suites, 1010-plus tests; the baseline was 52 suites, 937 tests).
- **Human, by reading**: every `path:line` in `docs/GAME_MIX.md` resolves; the house rules in the
  doc match the module doc comments and the locale rules lines, one line per game; `AGENTS.md`
  carries one bullet, not a table.

### Commit message

```
docs(games): record the game mix house rules, metrics and test map

Add docs/GAME_MIX.md with the pinned house rules, drawn-asset statement,
metric mapping, module/test map and Playwright map, and point AGENTS.md at it.
Gate: typecheck, lint and jest green.

QRSPI: game-mix
```

## Open

None blocking. Every decision D1 to D9 is settled; the eleven readings in section 0 close the
research gaps the tree left to the plan (Mau-Mau metric, Mensch and Galgenmännchen record rules,
Galgenmännchen alphabet, Mensch board size and start cells, Mau-Mau turn details, Kniffel joker and
full house, Stadt Land Fluss casefold, accent hues, bot determinism, no new metric).

## 9. Mutation table

| # | Guard | The one-line revert | The test that must go red |
| --- | --- | --- | --- |
| 1 | New ids in `GAME_IDS` and `EMPTY_LEVELS` | drop `kniffel` from `EMPTY_LEVELS` | `gamesProgress.test.js` `EMPTY_LEVELS has one easy level for each game` |
| 2 | New id reads its stored level | drop `kniffel: readLevel(...)` from `readLevels` | S1 case `parseProgress reads a stored hard level for a new id` and typecheck of the return type |
| 3 | One accent per game id | add `ACCENTS.extra` | `theme.test.js` `ACCENTS has one entry for every GameId` |
| 4 | Group titles in three locales | remove `kids_game_group_board` from `fi.json` | `localeParity.test.js` `has the same keys in every locale` |
| 5 | `rollDie` clamp | `DIE_FACES[Math.floor(source() * 6)]` | `gamesDice.test.js` `rollDie clamps a source that answers 1 or below 0` |
| 6 | Mau-Mau 7 penalty | remove the draw 2 for a 7 | `gamesMauMauRules.test.js` `a 7 makes the next seat draw two and lose its turn` |
| 7 | Mau-Mau Mau penalty | skip the 2-card penalty | `gamesMauMauRules.test.js` `an empty hand wins and playing the penultimate card without Mau draws two` |
| 8 | Mau-Mau draw guard | allow `draw` when `legalPlays` is non-empty | `gamesMauMauRules.test.js` `draw takes one card and passes only when no play is legal` |
| 9 | Mau-Mau bot determinism | replace the rank with a random pick | `gamesMauMauRules.test.js` `botMove calls Mau first, plays a legal card, draws when stuck` |
| 10 | Kniffel upper bonus threshold | change `>= 63` to `>= 64` | `gamesKniffelRules.test.js` `upperBonus is 35 at 63 and 0 at 62` |
| 11 | Kniffel strict full house | accept five of a kind as 25 | `gamesKniffelRules.test.js` `scoreFor full house is 25 only for three plus two` |
| 12 | Kniffel three-roll cap | allow a fourth roll | `gamesKniffelRules.test.js` `rollKniffel refuses a fourth roll` |
| 13 | Mensch three sixes | drop the third-six turn loss | `gamesMenschRules.test.js` `three consecutive sixes lose the turn without a move` |
| 14 | Mensch exact landing | allow `target > HOME_GOAL` | `gamesMenschRules.test.js` `legalMoves requires exact landing and refuses overshooting the goal` |
| 15 | Mensch capture | leave the opponent piece on the cell | `gamesMenschRules.test.js` `legalMoves allows an opponent target and applyMove sends it to its yard` |
| 16 | Mensch ring geometry | swap two `RING_CELLS` entries | `gamesMenschRules.test.js` adjacency case |
| 17 | Stadt Land Fluss sharp s | drop `ß` to `ss` in `normaliseAnswer` | `gamesStadtLandFlussRules.test.js` case 6 |
| 18 | Stadt Land Fluss empty valid field | count a valid-marked empty answer as 10 | `gamesStadtLandFlussRules.test.js` `scoreSlf counts ten per valid non-empty answer and zero for a valid-marked empty field` |
| 19 | Stadt Land Fluss letter clamp | `SLF_LETTERS[Math.floor(source() * 26)]` | `gamesStadtLandFlussRules.test.js` `drawLetter maps 0 to A and 0.999 to Z and clamps a bad source` |
| 20 | Galgenmännchen sixth miss | `misses > HANGMAN_LIVES` | `gamesGalgenmaennchenRules.test.js` `the sixth wrong letter sets the round lost` |
| 21 | Galgenmännchen repeat guess | allow a guessed letter to count again | `gamesGalgenmaennchenRules.test.js` `a repeated, unknown or non-letter guess is refused` |
| 22 | Galgenmännchen word list alphabet | add a word with `ß` | `gamesGalgenmaennchenRules.test.js` `every word uses only letters from the 29-tile set` |

## 10. Risk register

| # | Risk | Mitigation |
| --- | --- | --- |
| 1 | Local `tsc` fails on a new route string because `.expo/types/router.d.ts` is stale (it is gitignored and lists only today's routes) | Regenerate by starting `npx expo start --web` once or delete `.expo/types/router.d.ts`; CI has no generated file and passes; no committed change |
| 2 | Kniffel, Stadt Land Fluss or Galgenmännchen overflows the 490 px shell at 1280 x 600 and fails the a11y fit test | Section 3 budgets each screen (Kniffel 3-column 5-row sheet, SLF single column with merged top row, Galgenmännchen Gallows capped at 88 px and 44 px tiles at every viewport); the screen slice's filtered Playwright run is the arbiter, and the implementer shrinks the named constant, never the 44 pt floor |
| 3 | Kniffel cell label wraps at 375 px | Short German labels (`3er-Pasch`, `Kl. Straße`, ...); the fit run covers 375 x 667 and 390 x 844 |
| 4 | A de/fi title equals the English proper name and fails parity | S2 adds the five title keys and the de/fi allowlist entries in one commit |
| 5 | A jest-imported module pulls in SVG or an asset | Dice, MenschBoard and Gallows are components never imported by jest; rules modules import only pure modules; the asset guard suite is untouched and stays green |
| 6 | A screen leaks a timer or records twice | Bot and deadline timers live in one effect with cleanup and are cleared on unmount; `settled` ref guards `record` and `awardGameXp`, copied from `dame.tsx:136-152` |
| 7 | Playwright flakes on the 8081 port or a cold bundle | Stop own `expo start --web`, check `ss -ltnp | grep 8081`, `--workers=1`, serial spec, generous first timeout, wait on testIDs |
| 8 | Mau-Mau spec drift between the browser and Node simulation | The spec replays the pure module's own moves against the rendered testIDs and asserts a real result panel; any rule divergence fails at the mismatching move |
| 9 | A 0-point round (Kniffel crossed-out sheet, SLF all invalid, Mau-Mau bot win) never shows a best | Expected by `positive()`; `plays` still counts and `docs/GAME_MIX.md` states it |
| 10 | `MenschBoard` and `menschRules` disagree about ring orientation | The module owns `RING_CELLS`, `HOME_CELLS` and `START_INDEX`; the board imports them and no coordinate is repeated in the component; jest pins adjacency and the start/home invariant |
| 11 | Stadt Land Fluss text input is unusable behind a native keyboard or fails web contrast | `KeyboardAvoidingView` on iOS only, fields at the top of the screen, `CONTROL_BORDER` and `SECONDARY_TEXT` measured by the a11y run; native keyboard comfort is listed in the DoD as not automated |
| 12 | `npm run check` totals differ from the baseline after many slices | Each slice's commit message and the final DoD record the actual counts; AGENTS.md requires the printed counts when they differ |

## 11. Definition of done

From a clean tree with no own `expo start --web` running on 8081:

1. `timeout 300 npx jest --ci --runTestsByPath services/__tests__/gamesProgress.test.js services/__tests__/gamesDice.test.js services/__tests__/gamesMauMauRules.test.js services/__tests__/gamesKniffelRules.test.js services/__tests__/gamesMenschRules.test.js services/__tests__/gamesStadtLandFlussRules.test.js services/__tests__/gamesGalgenmaennchenRules.test.js`
   : every new and touched suite green.
2. `timeout 420 npm run check`: typecheck, lint and jest; expected about 58 suites and 1010-plus
   tests (baseline 52 suites, 937 tests); paste the printed counts.
3. `timeout 600 npx playwright test e2e/games-a11y.spec.ts --project=chromium --workers=1`: all
   contrast, dead-control, sideways/tab-bar and fit tests green, including the five new screens and
   the longer hub.
4. `timeout 900 npx playwright test e2e/games.spec.ts e2e/cards.spec.ts e2e/game-mix.spec.ts --project=chromium --workers=1`
   : the hub opens all fifteen cards in five groups, the landed card tables stay green, and the
   seven game-mix tests pass.
5. `timeout 900 npx playwright test e2e/i18n-coverage.spec.ts --project=chromium --workers=1`: no
   screen shows untranslated English text, including the Stadt Land Fluss review phase.
6. `npm run coverage` (report only, no threshold): note the summary, never read it as proof.
7. `git log --format=%B -n 15 | grep -c 'QRSPI: game-mix'`: fifteen commits on the branch, each with
   the trailer.

**What no automated test reaches:** the visual quality of the drawn dice, cross board and gallows
beyond contrast and fit numbers; the feel of the 700 ms bot delay and the 90-second round length
with a child; the German prose of the house-rule lines and descriptions; native iOS and Android
keyboards for Stadt Land Fluss (Playwright is web only), including the `KeyboardAvoidingView`
padding path; haptics; and audio, since the machine has no audio output (`docs/environment.md:6-18`).
