# Card guide

The in-app guide for the four card-table games: Skat, Rommé, Doppelkopf and Mau-Mau. The guide
states what the app actually does: the rule modules are the source of truth, and `docs/CARD_GAMES.md`
and `docs/GAME_MIX.md` are corrected to match them.

## Route

- Route: `/games/guide?game=<game>` (`app/(tabs)/games/guide.tsx`), registered as `guide` in
  `app/(tabs)/games/_layout.tsx:18`.
- Accepted `game` values: `skat`, `romme`, `doppelkopf`, `maumau` (`GUIDE_GAMES`,
  `services/games/cardGuide.ts:12`).
- `guideGameFromParam` (`services/games/cardGuide.ts:37-46`) takes a string or the first element of
  a string array and matches it exactly; every other input is `null`. The screen falls back to Skat
  (`app/(tabs)/games/guide.tsx:36`), so a missing or unknown parameter renders the Skat guide rather
  than an error.

## Entry points

- Hub card: `game-guide-<id>` (`components/games/GameCard.tsx:127`), wired in
  `app/(tabs)/games/index.tsx:433-443` for the four card entries.
- Game screen header: `<game>-guide` (`skat-guide`, `romme-guide`, `doppelkopf-guide`,
  `maumau-guide`) as `GamesScreenShell` `rightAction`; see `app/(tabs)/games/skat.tsx:799-810` and
  the equivalent on the other three screens.
- Both push `/games/guide` with `params: { game }`. Only the four card entries carry `guide`.

## Back behaviour

- `app/(tabs)/games/guide.tsx:26-32` passes `onBack` to `GamesScreenShell`: `router.canGoBack() ?
  router.back() : router.dismissTo('/games')`. Opened from a live game, back returns to the mounted
  round with its state; opened from a URL, the stack has nothing to pop, so it falls back to the
  hub.
- `GamesScreenShell` keeps the 44 px back row and still defaults to `router.dismissTo('/games')`
  when no `onBack` is passed (`components/games/GamesScreenShell.tsx:80`).

## Content source and key naming

- Content follows the rule modules `services/games/{skat,romme,doppelkopf,mauMau}Rules.ts`,
  `docs/CARD_GAMES.md` and `docs/GAME_MIX.md`; where the docs disagreed with the code, the docs were
  corrected and the guide states the code behaviour. No rules behaviour changed (D8).
- `GUIDE_CONTENT` (`services/games/cardGuide.ts:48`) holds one entry per game: `titleKey`, `steps`
  (`{ key }`), and `sections` (`{ titleKey, bodyKey, exampleKey? }`). Every indirect locale key is
  held in a `key`, `titleKey`, `bodyKey` or `exampleKey` property so the parity scan sees it.
- Copy lives in `components/locales/{en,de,fi}.json` (`:998-1081` in `en.json`), appended at the end
  so earlier line references stay valid.
- Key naming: shared labels are `kids_game_guide_*` (`kids_game_guide_title`,
  `kids_game_guide_steps_title`, `kids_game_guide_example_title`, `kids_game_guide_open`); per-game
  keys are `kids_game_<game>_guide_*` (`..._guide_step_<n>`, `..._guide_<name>`,
  `..._guide_<name>_title`, `..._guide_example`).
- Deliberate omissions: the Rommé hand-rommé double is left out because `rommeRules.ts:671-675`
  also requires `firstTurnMelded !== true`, and a real 13-card Vorhand cannot empty the hand without
  melding first, so the double cannot trigger in a real deal. Skat's overbid and bidding order,
  Doppelkopf's Fuchs and announcement thresholds, and the Finnish Mau-Mau terms ("Jätkä (J)",
  "toive") match the code and the corrected docs.

## Phone layout rules

- `guide.tsx` renders inside `GamesScreenShell`, which supplies the vertical `ScrollView`, the back
  row and the 70 px tab-bar clearance; the guide is exempt from the no-scroll fit test by the
  `guide-` prefix (`e2e/games-a11y.spec.ts:1518`).
- Steps come first, numbered from 1 under `guide-steps`; each section has a heading and body; a
  worked example sits in the tinted `SURFACE` box with a `CONTROL_BORDER` edge and
  `testID="guide-example"`.
- Text uses the existing theme type and colour tokens (`TYPE`, white, `SURFACE`, `CONTROL_BORDER`);
  controls are at least 44 px (`CONTROL_HEIGHT = 44`), and no new colour literal exists.
- Shared game-screen behaviour the guide accompanies: hand sizing from `cardLayout.ts` (64 to 92 px
  viewport-scaled width, one-third target overlap, 0.6 minimum visible strip, two rows when one row
  cannot hold the hand, 48 px table reserve when the height allows) and the `CardPeek` enlarge
  overlay (`card-peek`, `card-peek-face`, `card-peek-close`), which never changes selection or plays
  a card. The clarity package renders `CardStatus` (`<prefix>-hint` plus the `<prefix>-event` line
  derived from `cardStatus.ts` diffs) and dims illegal cards at `ILLEGAL_CARD_OPACITY = 0.5`
  (`components/games/theme.ts:36`); illegal cards stay pressable and are never marked
  `aria-disabled`.

## Registration checklist for a new guide screen

1. `app/(tabs)/games/_layout.tsx`: add the screen with `headerShown: false`.
2. `services/games/cardGuide.ts`: add the id to `GUIDE_GAMES` and its `GUIDE_CONTENT` entry, keeping
   every locale key in a `key`, `titleKey`, `bodyKey` or `exampleKey` property.
3. `components/locales/{en,de,fi}.json`: append every `kids_game_<game>_guide_*` key in all three
   locales; `localeParity.test.js` requires matching placeholders and distinct de/fi values.
4. `e2e/games-a11y.spec.ts`: extend `ScreenName`, add the `SCREENS` entry (with `layout: false`
   where needed), add `ROWS` for `body` and `guide-example`, add the guide border row, add no
   `FIT_BOARDS` key, and keep the `guide-` fit skip.
5. `e2e/i18n-coverage.spec.ts`: add the route entry and keep `'guide'` in `ROUTE_NAMES`.
6. `e2e/cards.spec.ts`: prove reachability from the hub (`game-guide-<id>`) and the game screen
   (`<game>-guide`).
7. Run `timeout 120 npm run check` and the Playwright cards, a11y and i18n specs.
