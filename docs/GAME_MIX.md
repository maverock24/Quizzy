# Game mix: Mau-Mau, Kniffel, Mensch ärgere dich nicht, Stadt Land Fluss, Galgenmännchen

Five offline, one-player games share one split: a screen holds React state, timers and rendering and
delegates every rule, shuffle and draw to a pure module in `services/games/`
(`services/games/mauMauRules.ts:1-8`). The modules import no React, no `react-native`, no
`react-native-svg` and no asset; every random draw goes through `services/random.ts`, so a seeded
page and a Node replay with `randomFromSeed` agree (`services/games/dice.ts:1-5`,
`services/random.ts:106-121`). This document records the fixed house rules (D8), the drawn assets,
the progress metric mapping, the module and test map and the Playwright map. Every claim carries a
`path:line`.

## House rules (D8)

### Mau-Mau (D8, plan reading 6)

- 32-card French pack, 7 to Ace, three seats (human seat 0 plus two bots), five cards each. The
  opening discard comes from the shuffled stock; while the top card is a 7, 8 or J and the talon has
  a card, it is buried at the bottom until a plain card shows
  (`services/games/mauMauRules.ts:11-16`, `:53-54`, `:96-135`).
- Play on the active suit or the top card's rank. A Bube opens a wish; with no wish given the suit
  the actor holds most of wins, ties in SUITS order (`services/games/mauMauRules.ts:17-21`).
- A seat with no legal play draws exactly one card and the draw ends its turn; a drawn card is never
  played in the same turn. A talon refill turns the discard minus its top card over under the talon
  in reverse order, and `applyMove` uses no random source (`services/games/mauMauRules.ts:22-27`,
  `:223-241`).
- An 8 skips the next seat; a 7 makes the next seat draw two and lose its turn, with no stacking of
  sevens; a Bube opens a wish and the turn advances (`services/games/mauMauRules.ts:28-30`,
  `:285-292`).
- The Mau button is live at hand length 2 on the seat's own turn. A seat that plays down to one
  card without having called Mau draws two as a penalty, unless neither the talon nor the
  recyclable discard has a card left; the call is consumed by that seat's next play
  (`services/games/mauMauRules.ts:31-35`, `:280-283`).
- The first seat to empty its hand wins the round (`services/games/mauMauRules.ts:36-38`).
  `roundPoints` is the number of cards left in the other two hands when `seat` has won, and zero
  otherwise (`services/games/mauMauRules.ts:365-377`).
- The in-app guide opens at `/games/guide?game=maumau`; its route, entry points and registration
  checklist are in `docs/CARD_GUIDE.md`. The Finnish rule line uses "Jätkä (J)" and "toive" to
  match `kids_game_maumau_hint_wish` (`components/locales/fi.json:692`, `:707`).

### Kniffel (D8, plan reading 7)

- Five dice, thirteen categories, three rolls per turn; held dice stay and the rest reroll
  (`services/games/kniffelRules.ts:14-18`, `:52-54`).
- The six upper categories score face value times matching dice; an upper sum of 63 or more earns
  the 35 point bonus. The upper maximum is 105, so the bonus brings 140 and the highest possible
  sheet is 375 (`services/games/kniffelRules.ts:19-24`, `:55-56`, `:288-303`).
- Lower section: three of a kind and four of a kind sum all five dice at three or four matching
  faces; full house is 25 only for a strict three plus two; small straight 30, large straight 40,
  Kniffel 50, chance 0 or more (`services/games/kniffelRules.ts:25-31`, `:205-244`).
- No joker rule and no second-Kniffel bonus; a five-of-a-kind is not a full house; a category may be
  scored only after at least one roll in the turn; scoring a zero crosses the category out; the
  thirteenth score finishes the sheet (`services/games/kniffelRules.ts:32-33`, `:252-285`).

### Mensch ärgere dich nicht (D8, plan reading 5)

- Four seats (human seat 0 plus three bots), four pieces each. The board is a 40-cell ring on an
  11 x 11 grid with four home arms of four cells; start cells sit at ring indices 0, 10, 20 and 30,
  and `ringIndexFor` maps a relative position onto the ring (`services/games/menschRules.ts:12-19`,
  `:41-59`, `:89-96`).
- A 6 brings a piece out of the yard and grants another roll; a non-6 passes the turn; three sixes
  in a row lose the turn with no move. `rolls` counts every die roll and is the moves metric
  (`services/games/menschRules.ts:20-26`, `:231-254`).
- Landing requires the exact die count: a target beyond the goal is illegal, a piece may not land
  on an own piece except the goal cell where own pieces stack, and it may not pass an own piece in
  the home arm. Landing on an opponent on the ring sends that opponent back to its yard
  (`services/games/menschRules.ts:27-30`, `:265-353`).
- The first seat with all four pieces on the goal wins; the game then ends
  (`services/games/menschRules.ts:30-32`, `:337-343`).

### Stadt Land Fluss (D8, D3, plan reading 8)

- Six fixed categories in order: Stadt, Land, Fluss, Tier, Pflanze, Beruf. One letter is drawn from
  A to Z, and a round lasts 90 seconds measured from a deadline
  (`services/games/stadtLandFlussRules.ts:7-11`, `:22-41`).
- The app checks no spelling and has no dictionary or lexicon. At review the player marks each
  answer valid or invalid; every valid non-empty answer earns 10 points, maximum 60, and an empty
  field marked valid earns 0 (`services/games/stadtLandFlussRules.ts:12-14`, `:103-113`).
- The normaliser trims, collapses inner spaces, lowercases and maps `ß` to `ss`, keeping umlauts so
  München and Munchen stay distinct (`services/games/stadtLandFlussRules.ts:15-16`, `:71-77`).

### Galgenmännchen (D8, D2, plan reading 4)

- One curated uppercase German word per round, drawn through the app random source so a seeded page
  draws the same word. The list holds words of four to ten letters, only characters from the tile
  set, no duplicates, no sharp s and no spaces (`services/games/galgenmaennchenRules.ts:10-17`,
  `:36-64`).
- 29 letter tiles: A to Z plus Ä, Ö, Ü. A guess is trimmed and uppercased, then refused unless it
  is an unguessed tile in a round still playing; a refused guess returns the same state
  (`services/games/galgenmaennchenRules.ts:18-24`, `:26-30`, `:103-131`).
- Six wrong letters lose the round. A hit reveals every occurrence of the letter, and the round is
  won once every character of the word is guessed (`services/games/galgenmaennchenRules.ts:25-27`,
  `:133-142`). The stored metric is `misses`, recorded only on a win
  (`app/(tabs)/games/galgenmaennchen.tsx:108-115`).

## Assets

- `Dice.tsx`, `MenschBoard.tsx` and `Gallows.tsx` draw with `react-native-svg`
  (`components/games/Dice.tsx:3`, `components/games/MenschBoard.tsx:3`,
  `components/games/Gallows.tsx:3`). Mau-Mau reuses the existing SVG card art through
  `components/games/cards/`; no file was added under `components/games/cards/art/` or `assets/`
  since `2c13cbc`.
- The Galgenmännchen letter tiles are text on `Pressable` buttons
  (`app/(tabs)/games/galgenmaennchen.tsx:192-218`), not an SVG or image asset.
- `MenschBoard.tsx` imports `RING_CELLS`, `HOME_CELLS` and `ringIndexFor` from the rules module
  (`components/games/MenschBoard.tsx:6-13`), so no coordinate is repeated in the component.
- `THIRD-PARTY-NOTICES.md` is unchanged; no new third-party asset is bundled.

## Metric mapping (D6, D7, plan readings 1, 2, 3)

One hand or game is one round and gives one `GameResult` through `useGameProgress`. No metric arm
and no `GameResult` or `GameOutcome` field was added (`services/games/gameProgress.ts:31-66`); the
five ids were appended to `GameId` (`:25-29`), `GAME_IDS` (`:100-104`), `EMPTY_PROGRESS`
(`:120-124`) and `EMPTY_LEVELS` (`:139-143`).

| Game | Screen record call | `GameOutcome` | `GameResult` best | Hub `metric` | Hub `bestKey` |
| --- | --- | --- | --- | --- | --- |
| Mau-Mau | `record('maumau', { points: roundPoints(state, HUMAN) })` (`app/(tabs)/games/maumau.tsx:144`) | `points` | `bestPoints` | `points` (`app/(tabs)/games/index.tsx:250`) | `kids_game_best_points` (`app/(tabs)/games/index.tsx:249`) |
| Kniffel | `record('kniffel', { points: totalScore(state.scores) })` (`app/(tabs)/games/kniffel.tsx:123`) | `points` | `bestPoints` | `points` (`app/(tabs)/games/index.tsx:276`) | `kids_game_best_points` (`app/(tabs)/games/index.tsx:275`) |
| Mensch ärgere dich nicht | `record('mensch', { moves: state.rolls })` (`app/(tabs)/games/mensch.tsx:140`) | `moves` | `bestMoves` | `moves` (`app/(tabs)/games/index.tsx:287`) | `kids_game_best_moves` (`app/(tabs)/games/index.tsx:286`) |
| Stadt Land Fluss | `record('stadtlandfluss', { points })` (`app/(tabs)/games/stadtlandfluss.tsx:148`) | `points` | `bestPoints` | `points` (`app/(tabs)/games/index.tsx:298`) | `kids_game_best_points` (`app/(tabs)/games/index.tsx:297`) |
| Galgenmännchen | `record('galgenmaennchen', { tries: next.misses })` (`app/(tabs)/games/galgenmaennchen.tsx:113`) | `tries` | `bestTries` | `misses` (`app/(tabs)/games/index.tsx:309`) | `kids_game_best_misses` (`app/(tabs)/games/index.tsx:308`) |

Each screen records once per finished round behind a `settled` ref and calls
`awardGameXp(rewardFor(improved))` once beside it (`app/(tabs)/games/maumau.tsx:139-146`,
`app/(tabs)/games/kniffel.tsx:119-125`, `app/(tabs)/games/mensch.tsx:134-142`,
`app/(tabs)/games/stadtlandfluss.tsx:146-149`,
`app/(tabs)/games/galgenmaennchen.tsx:108-115`).

- Mau-Mau's `points` is the total cards left in the two bot hands when the human goes out, and 0
  when a bot wins (`services/games/mauMauRules.ts:365-377`). Mensch records only on a human win
  (`app/(tabs)/games/mensch.tsx:134-142`); Galgenmännchen records only when the word is won, so a
  lost round with six misses never prints a best (`app/(tabs)/games/galgenmaennchen.tsx:108-115`).
- `positive()` drops a stored or round value of 0 (`services/games/gameProgress.ts:154-158`), so a
  0-point Kniffel sheet, a 0-point Stadt Land Fluss round and a Mau-Mau bot win never become
  `bestPoints`, while `plays` still counts (`services/games/gameProgress.ts:333`, `:374-381`).
  `bestMoves` uses the same positive guard (`:347-354`). `bestTries` uses `wholeNumber`
  (`:165-169`, `:365-372`), so a flawless 0-miss Galgenmännchen win is a real best.
- The hub `bestLine` reads `bestMoves`, `bestTries` and `bestPoints` (`app/(tabs)/games/index.tsx:342-379`).
  The new accents are `components/games/theme.ts:45-49`; the `board` and `parlour` groups are
  `app/(tabs)/games/index.tsx:326-330`.

## Module and test map

| Path | Holds | Test or proof |
| --- | --- | --- |
| `services/games/mauMauRules.ts` | `MauMauState`, `MauMauMove`, `mauMauDeck`, `dealMauMau`, `topCard`, `activeSuit`, `isPlayable`, `legalPlays`, `applyMove`, `botMove`, `roundPoints` | `services/__tests__/gamesMauMauRules.test.js` (19) |
| `services/games/kniffelRules.ts` | `KniffelState`, `newKniffel`, `rollKniffel`, `toggleHold`, `scoreFor`, `openCategories`, `applyScore`, `upperBonus`, `totalScore` | `services/__tests__/gamesKniffelRules.test.js` (17) |
| `services/games/menschRules.ts` | `MenschState`, `MenschMove`, `RING_CELLS`, `HOME_CELLS`, `START_INDEX`, `newMensch`, `ringIndexFor`, `rollMensch`, `legalMoves`, `applyMove`, `skipTurn`, `botMove` | `services/__tests__/gamesMenschRules.test.js` (17) |
| `services/games/stadtLandFlussRules.ts` | `SLF_CATEGORIES`, `SLF_LETTERS`, `emptyAnswers`, `drawLetter`, `slfDeadline`, `normaliseAnswer`, `startsWithLetter`, `prefillReview`, `scoreSlf` | `services/__tests__/gamesStadtLandFlussRules.test.js` (12) |
| `services/games/galgenmaennchenRules.ts` | `HANGMAN_LETTERS`, `HANGMAN_LIVES`, `HANGMAN_WORDS`, `HangmanState`, `newHangman`, `guessLetter`, `maskedWord`, `remainingLives` | `services/__tests__/gamesGalgenmaennchenRules.test.js` (13) |
| `services/games/dice.ts` | `DIE_FACES`, `MAX_DICE`, `rollDie`, `rollDice`, `pipCentres` | `services/__tests__/gamesDice.test.js` (7) |
| `services/games/gameProgress.ts` | the five ids, `parseProgress`, `mergeResult`, `positive`, `wholeNumber` | `services/__tests__/gamesProgress.test.js` (37) |
| `services/games/cardLayout.ts` | hand and peek sizing geometry helpers | `services/__tests__/gamesCardLayout.test.js` (15) |
| `services/games/cardStatus.ts` | `CardEvent`, `eventFor*`, `trickResultFor` | `services/__tests__/gamesCardStatus.test.js` (8) |
| `services/games/cardGuide.ts` | `GUIDE_GAMES`, `guideGameFromParam`, `GUIDE_CONTENT` | `services/__tests__/gamesCardGuide.test.js` (4) |
| `components/games/cards/{CardPeek,CardStatus}.tsx` | single-card peek overlay and shared hint/event block | rendered by `e2e/cards.spec.ts` |
| `components/games/GuideButton.tsx`, `components/games/GamesScreenShell.tsx` | guide `?` control; shell right action, back override and overlay | rendered by `e2e/cards.spec.ts`, `e2e/games-a11y.spec.ts` |
| `app/(tabs)/games/guide.tsx` | scrolling four-game guide route (`/games/guide?game=<game>`) | `e2e/cards.spec.ts` |
| `components/games/Dice.tsx` | the drawn die face for Kniffel and Mensch | rendered by `e2e/game-mix.spec.ts` |
| `components/games/MenschBoard.tsx` | the drawn 11 x 11 cross board and ring | rendered by `e2e/game-mix.spec.ts` |
| `components/games/Gallows.tsx` | the frame and the six body parts | rendered by `e2e/game-mix.spec.ts` |
| `app/(tabs)/games/{maumau,kniffel,mensch,stadtlandfluss,galgenmaennchen}.tsx` | the five screens | routes `app/(tabs)/games/_layout.tsx:17,19-22` |

`botMove` consumes no random source in Mau-Mau and Mensch (`services/games/mauMauRules.ts:324-334`,
`services/games/menschRules.ts:388-425`); the seeded die and word draws are the only randomness in
those screens. The rule text the screens show is in `components/locales/en.json:692` (Mau-Mau),
`components/locales/en.json:715` (Kniffel bonus label), `components/locales/en.json:740`
(Mensch), `components/locales/en.json:759` (Stadt Land Fluss) and
`components/locales/en.json:778` (Galgenmännchen), with `de.json` and `fi.json` at the same keys. Kniffel shows no `_rules` locale
line; its rule text lives in the module header (`services/games/kniffelRules.ts:1-33`).

## Screen testIDs

- Mau-Mau: `maumau-result`, `maumau-turn`, `maumau-best`, `maumau-hint`, `maumau-table`, the
  `maumau-hand-card-<cardId>` hand cards, `maumau-draw`, `maumau-mau`, `maumau-suits` and
  `maumau-suit-<suit>` (`app/(tabs)/games/maumau.tsx:355-443`,
  `components/games/cards/CardHand.tsx:74`).
- Kniffel: `kniffel-result`, `kniffel-hud`, `kniffel-total`, `kniffel-die-<index>-<value>`,
  `kniffel-roll`, `kniffel-sheet`, `kniffel-cell-<category>`, `kniffel-bonus` and
  `kniffel-total-cell` (`app/(tabs)/games/kniffel.tsx:201-300`).
- Mensch: `mensch-result`, `mensch-turn`, `mensch-rolls`, `mensch-hint`, `mensch-die-<value>`,
  `mensch-roll`, `mensch-board`, plus the board's `mensch-ring-<index>`,
  `mensch-piece-<id>` and `mensch-destination-<pieceId>`
  (`app/(tabs)/games/mensch.tsx:255-305`, `components/games/MenschBoard.tsx:337-381`).
- Stadt Land Fluss: `slf-result`, `slf-timer`, `slf-letter`, `slf-form`, `slf-field-<category>`,
  `slf-finish`, `slf-no-spelling`, `slf-review`, `slf-valid-<category>`,
  `slf-invalid-<category>` and `slf-submit` (`app/(tabs)/games/stadtlandfluss.tsx:188-322`).
- Galgenmännchen: `galgenmaennchen-result`, `galgenmaennchen-misses`,
  `galgenmaennchen-word`, `galgenmaennchen-gallows`, `galgenmaennchen-board` and
  `galgenmaennchen-letter-<letter>` (`app/(tabs)/games/galgenmaennchen.tsx:159-215`).

## Playwright map

| Screen | `e2e/games.spec.ts` card | `e2e/games-a11y.spec.ts` rows, `SCREENS`, `FIT_BOARDS` | `e2e/i18n-coverage.spec.ts` |
| --- | --- | --- | --- |
| Mau-Mau | `:51` (`maumau-table`) | `:296-307`, `:399`, `:1261` | `:400` |
| Kniffel | `:52` (`kniffel-sheet`) | `:312-327`, `:400`, `:1262` | `:401` |
| Mensch | `:53` (`mensch-board`) | `:332-338`, `:401`, `:1263` | `:402` |
| Stadt Land Fluss | `:54-58` (`slf-form`) | `:343-353`, `:402`, `:1264` | `:403`, review at `:405-411` |
| Galgenmännchen | `:59-63` (`galgenmaennchen-board`) | `:358-372`, `:403`, `:1265`, guessed at `:404-409` | `:404` |

- `e2e/games.spec.ts` asserts all five group headings and the card-to-group placement
  (`:649-686`); the five new cards are in the `GAME_CARDS` list at `:51-63`.
- `e2e/games-a11y.spec.ts` measures contrast for the five opening states and the guessed
  Galgenmännchen tile (`:294-372`), runs the five routes plus `galgenmaennchen-guessed` in
  `SCREENS` (`:395-410`), and runs the no-scroll fit test at the five `FIT_VIEWPORTS` (`:1237-1243`,
  `:1457-1475`).
- `e2e/game-mix.spec.ts` is the seven-test serial suite (`:503-505`): the hub opens all five cards
  (`:515`), Mau-Mau (`:539`), Kniffel (`:616`), Mensch (`:677`), Stadt Land Fluss (`:762`),
  Galgenmännchen (`:803`) and the hub best lines (`:871`).
- CI runs the new spec at `.github/workflows/checks.yml:72-73` (`The game mix` step).
