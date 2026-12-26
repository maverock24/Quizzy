# Game mix: five more games across card, board/dice and parlour

- **Slug**: game-mix
- **Tier**: full
- **Critical**: no
- **Stage**: Research

## What the owner asked

> "i want more games"

Asked which kind and how many: a mix of card, board/dice and parlour/word
games, five games in one full effort.

## Evidence gathered in this window

- The card-games effort just landed on master (`fd50882`): shared card
  foundation in `components/games/cards/` (`CardFace.tsx`, `CardBack.tsx`,
  `CardHand.tsx`, `CardTable.tsx`, `cardScreen.ts`, `cardArt.ts`, RevK CC0
  SVGs under `art/`), card rules in `services/games/{cardDeck,skatRules,rommeRules,doppelkopfRules}.ts`
  with jest suites, `docs/CARD_GAMES.md`, `e2e/cards.spec.ts`.
- Games hub: `app/(tabs)/games/index.tsx` (GameRoute, GameEntry, GAME_GROUPS
  with a `cards` group added by the last effort), routes in
  `app/(tabs)/games/_layout.tsx`.
- Progress/metrics: `services/games/gameProgress.ts` now has `skat`, `romme`,
  `doppelkopf` plus a `points` metric; hub best lines use `bestKey`.
- Shared look: `components/games/theme.ts` (gradients, GOLD, CREAM, FELT_
  GRADIENT, ACCENTS, SPACING, SHELL_MAX_WIDTH), `GamesScreenShell`,
  `GameCard`, `GameResultPanel`, `LevelPicker`.
- i18n: `components/locales/{en,de,fi}.json` parity test; a11y:
  `e2e/games-a11y.spec.ts`; e2e: `e2e/games.spec.ts`, `e2e/cards.spec.ts`;
  CI workflow `.github/workflows/checks.yml`.
- Existing non-card games to imitate: Dame (`app/(tabs)/games/dame.tsx`,
  `services/games/dameRules.ts`, `components/games/DameBoard.tsx`), plus
  memory/puzzle/words/spelling/listening/grammar.
- Deps available: react-native-svg + transformer, reanimated, moti,
  expo-linear-gradient, expo-haptics, react-native-gesture-handler.
- Machine rules: `docs/environment.md` (no audio output, Playwright owns 8081).
- Gate: `npm run check` = typecheck, eslint, jest --ci. Baseline today:
  52 suites, 937 tests.

## Candidate games (Design picks the five)

- Card: Mau-Mau (kid friendly, card foundation reusable), Schafkopf (German
  classic, 4 players, partners), Texas Hold'em (poker) or Canasta.
- Board/dice: Kniffel (dice, 1-6 players), Mensch ärgere dich nicht (board,
  race home), Backgammon (board, dice).
- Parlour/word: Stadt Land Fluss (categories + timer), Galgenmännchen
  (hangman), Wer bin ich (yes/no questions), Bingo.

## Questions research must answer

R1. What does the landed card-games effort give this effort for free: which
    components, helpers, theme tokens, progress/metric plumbing, i18n key
    patterns, e2e conventions and CI steps can a new game of a different genre
    reuse, and what must change in `gameProgress.ts` for new metrics or ids
    (with file:line)? Reusable tabular/board rendering patterns for a dice game
    and a board game (grid layout, geometry helpers like `cardLayout.ts`)?
R2. Rules and German defaults for the candidate games (Mau-Mau; Schafkopf;
    Texas Hold'em; Kniffel; Mensch ärgere dich nicht; Backgammon; Stadt Land
    Fluss; Galgenmännchen; Wer bin ich; Bingo): players, cards/dice, turn order,
    scoring, legal moves, common app defaults, edge cases an implementation
    must decide, primary sources.
R3. How should a dice game, a board game and a parlour/word game look and play
    in this app: which UI/UX patterns (dice rendering, board path, timer,
    text input, on-screen keyboard, category fields) fit React Native web +
    native, and which asset needs (dice faces, board art, timer, lexicon for
    Stadt Land Fluss) must be sourced from CC0/PD resources with a licence
    entry in THIRD-PARTY-NOTICES.md? How do existing Quizzy screens take text
    input and use timers (search the repo)?
R4. AI/bot opponents for each candidate: for which games does a bot make sense
    (Kniffel: solo solitaire vs bots; Mau-Mau: bots; Schafkopf: bots;
    Mensch ärgere dich nicht: bots; Backgammon: bots; parlour games: pass and
    play or single player)? Follow the pattern of the card-games bots (pure
    `botMove` in the rules module, seeded via `services/random.ts`).

## Scope

- In: five games playable end to end in the games hub, premium look, tests,
  i18n en/de/fi, a11y, Playwright.
- Out: online multiplayer (same evidence as last effort), tournaments,
  monetisation.
