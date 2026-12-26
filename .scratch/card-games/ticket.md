# Card games: Skat, Rommé, Doppelkopf

- **Slug**: card-games
- **Tier**: full
- **Critical**: no (no auth, payment, migration or other sensitive path)
- **Stage**: Research

## What the owner asked

> "i would like to include card games. Skat, Romme and doppelkopf should be the
> first. I would you to make sure to find suitable resources to give it a high
> premium game look and that playing cards are indeed looking like playing cards.
> Maybe you could get some UI and UX inspiration from existing games on github or
> elsewhere"

So: add Skat, Rommé and Doppelkopf to Quizzy's games. The visual bar is a
premium card table, and the cards must read as real playing cards. Look at
existing open card games for layout and interaction ideas. Owner explicitly
wants the asset resources found, not improvised.

## Evidence gathered in this window

- Games hub: `app/(tabs)/games/index.tsx` (GameRoute union near line 18,
  GameEntry list below), routes registered in `app/(tabs)/games/_layout.tsx`.
- Existing game screens: `app/(tabs)/games/{dame,memory,puzzle,words,spelling,listening,grammar}.tsx`.
- Shared shell and look: `components/games/GamesScreenShell.tsx`,
  `components/games/GameCard.tsx`, `components/games/theme.ts`,
  `components/games/GameResultPanel.tsx`, `components/games/LevelPicker.tsx`.
- Pure rule modules: `services/games/*.ts` (e.g. `dameRules.ts`,
  `memoryRules.ts`, `puzzleTiles.ts`), tests under `services/__tests__/`.
- Progress and rewards coupling: `services/games/gameProgress.ts` (`GameId`),
  `services/games/gameRewards.ts`, `hooks/useGameProgress`.
- i18n: `components/locales/{en,de,fi}.json` with
  `components/locales/__tests__/localeParity.test.js`.
- e2e: `e2e/games.spec.ts`, `e2e/games-a11y.spec.ts`, `e2e/i18n-coverage.spec.ts`
  (Playwright web build; see `AGENTS.md` for the port 8081 rule).
- Deps already there: `react-native-svg` + `react-native-svg-transformer`
  (`assets/games/pieces/*.svg` are imported as components), `react-native-reanimated`,
  `moti`, `@legendapp/motion`, `expo-linear-gradient`, `expo-haptics`.
  No card-game library present.
- Multiplayer exists: `app/multiplayer/[code].tsx`, `app/multiplayer/index.tsx`,
  deps `peerjs` and `@supabase/supabase-js`. Needs a look before deciding.
- Machine rules: `docs/environment.md` (no audio output, Playwright starts its
  own server, downloads only through the agent Chrome).
- Gate in the repo (`AGENTS.md`): `npm run check` = typecheck, eslint, jest --ci.
  Current baseline 46 suites, 831 tests.

## Questions research must answer

R1. How does a game plug into the app end to end: hub entry and route,
    `GameId`/progress/rewards, i18n keys and parity, theme tokens, a11y rules,
    jest and Playwright conventions? What does a new game touch, with file:line?
R2. What open playing-card art exists that we can legally use (French 52/54 and
    German-suited 32/48 decks incl. Skat/Doppelkopf suits, card backs, faces),
    what are the licences, how do the files look technically (SVG/PNG, sizes),
    and which fit `react-native-svg` / Expo web and native builds? What does
    `THIRD-PARTY-NOTICES.md` require for new bundled assets?
R3. What are the canonical rules and the common variants of Skat (3 players,
    32 cards, bidding/Reizen, Skat talon, hand/schneider/schwarz, Ramsch),
    Doppelkopf (4 players, 48 cards, trumps, Dullen, marriage, points, solos)
    and Rommé (players, 2 decks + jokers, melds, laying off, going out)? Which
    variants are standard in German apps?
R4. What UI/UX patterns do respected open card games use for table layout,
    hand sorting, legal-move feedback, card selection/drag, dealing animations,
    turn indicators and last-trick display? Links and concrete observations.
R5. How does existing multiplayer work (transport, session model, reconnect),
    and is it suitable for turn-based card games or should this effort stay
    single-device?
R6. How are large asset sets handled in this repo today (asset guard, Metro,
    size, import strategy) so a card deck does not break the build or tests?

## Scope in, scope out

- In: three playable games, cards that look like real playing cards, premium
  table look, rules enforced, tests, i18n, a11y.
- Settled in Design: play modes (AI, pass-and-play, online), suit system,
  rule depth per game, asset source.
- Out for this effort unless Design says otherwise: tournament modes, online
  ladders, chat.
