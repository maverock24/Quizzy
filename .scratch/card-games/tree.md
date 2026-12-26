# Design tree: card games (Skat, Rommé, Doppelkopf)

## End state

Quizzy's games tab has a "Kartenspiele" group with three playable, offline card
games on one device: Skat, Rommé and Doppelkopf. Cards look like real playing
cards (a proper deck with court faces, pips, card backs), the table is a
premium felt layout, rules are enforced by pure TypeScript rule modules with
tests, and a human player faces AI opponents (with pass-and-play where the
chosen mode needs it). Everything is i18n'd (en/de/fi) and passes the repo's
a11y gate.

## Out of scope

- Online multiplayer (research R5: PeerJS is two-player, quiz-shaped and
  cannot redact per-player hands; not fit for this effort).
- Tournaments, ladders, chat, persistent stats beyond the existing game
  progress/best metric.
- German-suited (Doppeldeutsches) art unless D2 picks it: no verified open
  double-head deck exists (research R2).
- Full rule variants as user settings unless D3 picks it.

## Decisions

### D1. Play mode for the first release

- **Status**: settled
- **Blocked by**: none
- **Decision**: single device, human vs AI bots. Skat: 1 human + 2 bots.
  Doppelkopf: 1 human + 3 bots. Rommé: 1 human + 1 to 3 bots (seat count
  pickable, default 4 seats). No online, no hot-seat in this effort.

### D2. Card art and suits

- **Status**: settled
- **Blocked by**: none
- **Decision**: one premium French deck (spade, heart, diamond, club) for all
  three games, from a CC0 or public-domain source with court faces, 2 jokers
  and a card back. Exact source pending the deck fact check (D11).

### D3. Rule depth

- **Status**: settled
- **Blocked by**: none
- **Decision**: full standard rules, one fixed default variant per game, no
  variant switches in settings. Skat: Reizen, Hand, Schneider, Schwarz, Null,
  Grand, Ramsch, Kontra excluded. Doppelkopf: Normalspiel with Dullen, Re/Kontra
  by Kreuz-Dame, Ansagen, Sonderpunkte (Fuchs, Doppelkopf); no solos, no
  Karlchen, no Schweine. Rommé: 110 cards with jokers, 40-point first meld,
  laying off, going out.

### D4. Table look

- **Status**: settled
- **Blocked by**: none
- **Decision**: classic casino felt: deep green felt table gradient, cream and
  gold accents, white cards with soft shadow, red/blue patterned back, inside
  the existing gradient shell and contrast rules.

### D5. Where the games live in the hub

- **Status**: settled
- **Blocked by**: none
- **Decision**: new game group `cards` ("Kartenspiele") in
  `app/(tabs)/games/index.tsx` following the existing `GAME_GROUPS` pattern;
  three new routes `app/(tabs)/games/{skat,romme,doppelkopf}.tsx` registered in
  the games layout. New `GameId`s added to `gameProgress` (progress, best
  metric) so the existing XP/reward hook keeps working.

### D6. Card rendering technology

- **Status**: settled
- **Blocked by**: none
- **Decision**: cards are react-native-svg components (either generated SVG
  components from the chosen deck or hand-built). Reason: `react-native-svg` +
  transformer are already in the stack and every existing game asset that is
  vector is imported as an SVG component. The deck module must not build React
  elements from imported SVGs at module scope, because jest maps `.svg` to `1`
  (research R6). Keep the jest-tested rule/logic modules free of SVG imports.

### D7. Multiplayer

- **Status**: settled
- **Blocked by**: none
- **Decision**: single-device only for this effort; reuse no PeerJS code.

### D8. Rule engine architecture

- **Status**: settled
- **Blocked by**: D1 and D3
- **Decision**: one pure TypeScript module per game
  (`services/games/{skat,romme,doppelkopf}Rules.ts`) with the deck, deal,
  legal moves, apply-move, scoring and an AI policy function, tested by jest in
  `services/__tests__/`. A shared `cardDeck.ts` for deck model (rank, suit,
  ids, shuffle seeded via `services/random.ts`). Screens hold only view state
  and call the pure modules (same shape as `dameRules.ts` + `dame.tsx`).

### D9. Progression, i18n, a11y

- **Status**: settled
- **Blocked by**: none
- **Decision**: each game gets a `GameId`, an `EMPTY_PROGRESS` entry, a
  `metric` matching an existing kind (`moves`, `misses`, `right`, or new
  kinds if needed) with a `bestKey` line, i18n keys
  `kids_game_<id>_*` in all three locales, and a11y coverage in
  `e2e/games-a11y.spec.ts` and `e2e/games.spec.ts` like the other games.
  Asset guard entry only if a module requires an asset at import time.

### D10. AI opponents

- **Status**: settled
- **Blocked by**: none (was D1)
- **Decision**: heuristic bots. Per game a pure function `botMove(state,
  seat)` in the rules module: legal moves scored by a documented rule set,
  ties and any randomness drawn from `services/random.ts` so a seeded deal is
  deterministic. The screen runs a bot turn after a short delay like
  `app/(tabs)/games/dame.tsx:129-154`.

### D11. Which deck and how it is bundled

- **Status**: settled
- **Blocked by**: none (was D2)
- **Decision**: RevK SVG playing cards (me.uk/cards), CC0, Goodall & Son court
  faces, 52 faces + 2 jokers + card back, 56 SVG files, about 593 KB total.
  Source verified in research/5-facts.md F1 (only path/use/symbol/pattern,
  no filters/masks). Bundle the SVGs as imported components under
  `components/games/cards/art/`; plan must state how the ZIP is fetched
  (generator form via the agent Chrome, or the AustinGabriel CC0 raw SVGs as
  fallback) and add the licence section to `THIRD-PARTY-NOTICES.md`.

### D12. Rommé scoring and meld timing (fixed default variant)

- **Status**: settled
- **Blocked by**: none (was D3)
- **Decision** (source: romme-palast.de Punkte zählen, verified in this window):
  card values 2 to 10 = rank value, J/Q/K = 10, A = 11, joker = 20. Each loser
  loses the sum of remaining hand card values; the winner gains the sum of all
  losses; a hand-rommé (out on the first turn before anyone melded) doubles all
  values; if the talon runs out first, every player loses their hand value.
  First meld at least 40 points (joker counts its replaced value). Laying off
  is allowed only after the player has made a first meld, including in that
  same turn. Joker exchange and Kasino scoring are not in this variant.
  110 cards (2 x 52 + 6 jokers), 13 per player, dealer 14, Vorhand starts.

### D13. Skat bidding and settlement (fixed default variant)

- **Status**: settled
- **Blocked by**: none (was D3)
- **Decision**: standard numeric Reizen (Pagat), Forehand (left of dealer)
  leads the first trick, Skat belongs to the declarer; a Hand game plays the
  original 10 cards and the unseen Skat still counts for the declarer; a lost
  overbid is scored at 2 x the lowest valid multiple of the base value that
  met the bid. Contracts: suit, Grand, Null, Hand, Schneider/Schwarz and Ramsch
  when all pass. Kontra/Rekontra, Bock and Schenken are out.

### D14. Shared card table UX patterns

- **Status**: settled
- **Blocked by**: none (evidence R4)
- **Decision**: fan the own hand with overlapping cards and sort buttons
  (suit/trump order); select lifts the card; play is a two-tap confirm (tap
  to select, tap again or a contextual primary button to play); legal moves
  are highlighted, not dimmed; opponents show card backs fanned; the trick
  sits in the centre in seat order; last trick can be reviewed; animations
  200 to 300 ms; the screen holds one contextual action button per state.

### D16. Doppelkopf fixed default variant

- **Status**: settled
- **Blocked by**: none (was D3)
- **Decision**: 4 players (1 human + 3 bots), 48 cards (2 x 24), 12 each, 240
  points; Normalspiel trumps: Herz-Zehnen (Dullen), Damen (Kreuz, Pik, Herz,
  Karo), Buben (Kreuz, Pik, Herz, Karo), Karo A/10/K/9; Re = Kreuz-Dame
  holders, Kontra the rest; Re wins at 121+, Kontra at 120-; Ansagen Re/Kontra
  and keine 90/60/30/schwarz; Sonderpunkte Fuchs fangen and Doppelkopf trick
  (40+); 1 base point plus extras. Solos, Hochzeit, Armut, Karlchen, Schweine
  are out.

### D17. Round length and result metric

- **Status**: settled
- **Blocked by**: none
- **Decision**: one deal is one round and gives one game result through
  `useGameProgress` (same pattern as Dame). The screen shows the round result
  and a "next round" action that deals again with the same settings. Skat and
  Doppelkopf score the round in card points (GameResult score or an existing
  metric); Rommé scores the round in minus points. The exact metric mapping is
  in the plan.

### D18. Deck art verification

- **Status**: settled
- **Blocked by**: none
- **Decision**: the implement stage proves the card rendering in a Playwright
  check on the web build (a card renders with non-zero box, a face and a back
  differ) and keeps the check; no screenshot goldens.

### D15. Card components

- **Status**: settled
- **Blocked by**: none (D2, D4)
- **Decision**: `components/games/cards/` holds `CardFace.tsx`, `CardBack.tsx`,
  `CardHand.tsx`, `CardTable.tsx` (SVG cards, felt table, seat layout). Sizes
  scale from the measured screen width like `boardSideFor` in theme.ts; no
  fixed pixel card sizes.
