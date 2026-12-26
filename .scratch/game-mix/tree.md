# Design tree: game mix (five more games)

## End state

Five new playable, offline games in Quizzy's games hub, one card, two board/
dice, two parlour/word games (D1 picks the exact five), each with a pure rules
module and jest suite, a premium screen that fits the existing game theme,
i18n (en/de/fi), a11y and Playwright coverage. Dice, boards and gallows are
drawn in react-native-svg: no new third-party assets.

## Out of scope

- Online multiplayer (same evidence as the card-games effort).
- Gambling, real or virtual money, Bingo as a prize game.
- A German dictionary validator for word games (no lexicon in the repo, R3).
- Variant switches in settings.
- New bundled art or fonts: nothing new in THIRD-PARTY-NOTICES.md (R3).

## Decisions

### D1. Which five games

- **Status**: settled
- **Blocked by**: none
- **Decision**: Set A: Mau-Mau (card), Kniffel (dice), Mensch ärgere dich nicht
  (board), Stadt Land Fluss (word), Galgenmännchen (hangman).

### D2. Opponent model

- **Status**: settled
- **Blocked by**: none
- **Decision**: bots where they fit, solo elsewhere: Mau-Mau 1 human + 2 bots
  (French 32-card deck, 7 to A); Mensch ärgere dich nicht 1 human + 3 bots;
  Kniffel solo score chase against the local best; Stadt Land Fluss solo timed
  round; Galgenmännchen solo word puzzle.

### D3. Stadt Land Fluss answer judging

- **Status**: settled
- **Blocked by**: D1
- **Decision**: single-player timed round with self-review: the player marks
  each answer valid or not at the end and the score is saved (valid answer =
  10 points, invalid 0). The screen says the app does not check spellings.

### D4. Look and assets

- **Status**: settled
- **Blocked by**: none (evidence R3)
- **Decision**: reuse the existing game theme (gradients, tokens, shell,
  accent hues), draw dice pips, board tracks, gallows and letter tiles in
  react-native-svg or styled Views; no new third-party assets, no
  THIRD-PARTY-NOTICES.md change. Keep 4.5:1 text contrast and 44 pt controls.

### D5. Reuse of the card-games foundation

- **Status**: settled
- **Blocked by**: none (evidence R1)
- **Decision**: Mau-Mau (if D1 includes it) reuses `components/games/cards/`
  CardFace, CardHand, CardTable and `cardScreen.ts` helpers and `cardDeck.ts`,
  with a new `services/games/mauMauRules.ts`; no edits to Skat/Rommé/Doppelkopf
  rules. Dice and board games use `tileSideFor`/`DameBoard`-style geometry and
  their own screens; parlour games reuse the `Question.tsx` input contract and
  the timer patterns from `components/QuizTimer.tsx` / `services/timedRound.ts`.

### D6. Progress, metrics and hub groups

- **Status**: settled
- **Blocked by**: none
- **Decision**: new `GameId`s `maumau`, `kniffel`, `mensch`, `stadtlandfluss`,
  `galgenmaennchen` in all seven spots of `services/games/gameProgress.ts` and
  the test list. Metrics: `points` for Kniffel and Stadt Land Fluss,
  `moves` for Mensch ärgere dich nicht, `misses` for Galgenmännchen, `points`
  (or moves) for Mau-Mau; add no new metric unless one of these cannot
  represent the round outcome. Hub groups: `cards` (Mau-Mau joins it), new
  `board` (Kniffel, Mensch ärgere dich nicht) and new `parlour` (Stadt Land
  Fluss, Galgenmännchen), with i18n titles in all three locales.

### D7. Architecture per game

- **Status**: settled
- **Blocked by**: none
- **Decision**: one pure module per game in `services/games/<game>Rules.ts`
  with dice/deck, legal moves, apply-move, scoring and a deterministic
  `botMove` where D2 says bots (Mau-Mau, Mensch); jest suite in
  `services/__tests__/`; screen `app/(tabs)/games/<game>.tsx`; route in the
  games layout; hub entry; locale keys; a11y and Playwright rows. Pure modules
  import no React and no SVG.

### D8. House rules named and pinned

- **Status**: settled
- **Blocked by**: none
- **Decision**: for games without an official rulebook (Mau-Mau, Stadt Land
  Fluss, Galgenmännchen) the screen shows the fixed house rules in one line and
  the jest suite pins them. Fixed house rules: Mau-Mau with French 32 cards (7
  to A), 5 cards each, play on rank or suit, draw if none, 7 = next player
  draws 2 (no stacking), 8 = skip, Bube = wish a suit, Mau button on the
  second-to-last card, first empty hand wins. Stadt Land Fluss: 6 categories
  (Stadt, Land, Fluss, Tier, Pflanze, Beruf), letter drawn, 90 s round, 10
  points per self-marked valid answer. Galgenmännchen: German words from a
  curated list in the module, 6 lives, letter tiles A to Z plus umlauts, one
  word per round, misses counted. Kniffel and Mensch follow the standard
  rulebooks (63 upper bonus 35; 6 brings a piece out and rerolls, landing on an
  opponent sends it back, three 6s in a row lose the turn, four pieces home
  wins). Doc `docs/GAME_MIX.md` records these.

### D9. Determinism and tests

- **Status**: settled
- **Blocked by**: none
- **Decision**: dice rolls and shuffles come from `services/random.ts` so
  `quizzy_random_seed` makes deals and rolls deterministic; bots pick
  deterministically using the same source; Playwright seeds the RNG and
  asserts real attributes and non-zero boxes, never its own constants.
