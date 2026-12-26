# Design tree: card guides, mobile card sizes, clearer UX

## End state

The card games are playable on a 390 px phone with cards a person can read: a
viewport-scaled hand with overlap and a two-row fallback, tap-to-enlarge peek,
clear phase/status lines, a trick-result message and a last-trick review. Each
card game has an in-app guide that explains how it is played (objective, deal,
turns, trumps, special phases, scoring, one worked example). All rules stay
unchanged; the guide matches the rules modules.

## Out of scope

- New games or rules variants.
- Online multiplayer.
- An interactive tutorial that walks a live round (unless D2 picks it).
- Changing the card deck art.

## Decisions

### D1. Guide scope

- **Status**: settled
- **Blocked by**: none
- **Decision**: the four card-table games: Skat, Rommé, Doppelkopf, Mau-Mau.

### D2. Guide format

- **Status**: settled
- **Blocked by**: none
- **Decision**: a scrolling guide screen per game with steps, trump/point
  tables, controls and one worked example, opened from a "?" control on the
  game screen and from the hub card.

### D3. Hand sizing strategy

- **Status**: settled
- **Blocked by**: none
- **Decision**: viewport-scaled card width (about 64 to 92 px on a phone),
  about 33% overlap with the corner index readable, two-row hand when one row
  cannot hold the hand, tap to enlarge/peek.

### D4. Clarity package

- **Status**: settled
- **Blocked by**: none
- **Decision**: full package: phase banner (whose turn, what to do), trick-result
  line with winner and points, last-trick review, illegal cards dimmed, explicit
  text when a bot acts or nothing happens (e.g. all pass to Ramsch).

### D5. Guide text source and consistency

- **Status**: settled
- **Decision**: the guide text lives in `components/locales/{en,de,fi}.json`
  like all child-facing text; content is derived from the rules modules and
  `docs/CARD_GAMES.md` / `docs/GAME_MIX.md` (source of truth = rules modules).
  Where the docs disagree with the code, the docs are corrected in this effort,
  and the guide states what the app actually does. No rules behaviour change.

### D6. Guide route and spec registration

- **Status**: settled
- **Decision**: one guide route under `app/(tabs)/games/` opened with a game
  parameter, reusing `GamesScreenShell` with a ScrollView; registered in
  `app/(tabs)/games/_layout.tsx`, added to `e2e/games-a11y.spec.ts` SCREENS and
  ROWS, exempt from the no-scroll fit test like the hub, and to
  `e2e/i18n-coverage.spec.ts`. Controls meet the 44 pt and 4.5:1 rules.

### D7. Card geometry and tests

- **Status**: settled
- **Decision**: the hand sizing becomes a pure helper (viewport-driven card
  width floor, overlap step, row count) with jest cases; screens keep summing
  their chrome and still pass the existing fit tests at all five viewports;
  new Playwright assertions measure the rendered hand card width at 390x844
  and 375x667 against a floor, assert the corner index strip is visible, and
  assert the status text changes across turns.

### D8. Rules and behaviour unchanged

- **Status**: settled
- **Decision**: bot policies, scoring, deals, seeds and e2e seeds keep working;
  the guide, sizing and status changes do not alter game outcomes for the same
  seed.

### D9. Peek / enlarge interaction

- **Status**: settled
- **Decision**: a tap selects a card as today; a long-press or a dedicated
  enlarge control opens a large single-card overlay with a close button; the
  peek never plays or deselects. Existing tap-to-select + action button stays.
