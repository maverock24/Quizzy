# Card games: Skat, Rommé, Doppelkopf, Mau-Mau

Four card games share one deck of SVG cards, one felt table, one rules-per-game split and the
in-app guide route `/games/guide?game=<game>`: a screen renders state and delegates every rule to a
pure module in `services/games/`. Mau-Mau's house rules live in `docs/GAME_MIX.md`; the guide route,
entry points and registration checklist are recorded in `docs/CARD_GUIDE.md`. This document records
the deck provenance, the fixed variant each game ships, the progress metric mapping and the tests
that hold them. Every claim carries a `path:line` so a reader can check it in one pass.

## The deck

- **Files**: 56 SVGs in `components/games/cards/art/`, 52 faces (`as.svg`..`ks.svg` and the other
  three suits, `10s.svg` and so on), two jokers (`1j.svg`, `2j.svg`) and two backs (`1b.svg`,
  `2b.svg`).
- **Source**: the RevK generator form at https://www.me.uk/cards/makeadeck.cgi, published by RevK at
  https://www.me.uk/cards/. The ZIP was fetched through the agent Chrome from the form, not from a
  per-file URL (research F1 found no static per-file URL and the generator repo itself returns 403).
  The form options chosen: back Diamond, standard jokers (Ignis off), four colour off, symmetric
  pips on, super index off, no index off, top index only off, index only off, Duplimate off, poker
  size. None of the fallback deck (AustinGabriel CC0 raw SVGs, research F1) was used.
- **Modifications**: file names only. Stems are lowercased and the generator's `TC`/`TD`/`TH`/`TS`
  are stored as `10c.svg`..`10s.svg`; the bytes are otherwise unchanged.
- **Licence**: CC0 1.0, recorded in `THIRD-PARTY-NOTICES.md:23-44` under `## Playing card graphics`.
- **Audit**: `scripts/checkCardDeck.js` lists the 56 expected stems, checks each file for `<svg`
  and the absence of `<script`, `<image`, `<filter>`, `<mask` and remote `xlink:href`, asserts one
  shared `viewBox` aspect within 0.01, and fails above 900,000 bytes. It prints
  `56 cards, 593820 bytes, aspect 0.7143`.
- **Aspect**: `CARD_ASPECT = 240 / 336` (`services/games/cardLayout.ts:13`), measured from the
  fetched `viewBox` (`-120 -168 240 336`), never guessed. Every card height derives from the
  measured ratio (`services/games/cardLayout.ts:13-47,64-125`); the hand floor and ceiling are the
  named constants `HAND_CARD_MIN = 64` and `HAND_CARD_MAX = 92` (`:25-26`). The hub icon's width is
  `CARD_FACE_WIDTH = 22` with its height computed from `CARD_ASPECT`
  (`app/(tabs)/games/index.tsx:54-55`).
- **Art map**: `components/games/cards/cardArt.ts` is one plain record of imports keyed by the deck
  ids `services/games/cardDeck.ts` deals; `CardFace` and `CardBack` turn a key into an element. No
  JSX at module scope, so the jest asset guard can require the map despite `jest-expo` stubbing
  `.svg` imports.
- **Deck model**: `services/games/cardDeck.ts` owns `Card`, `fullDeck()` (52, canonical RANKS x
  SUITS), `rommeDeck()` (2 x 52 + 6 jokers, copies distinct by id) and the seeded shuffle/deal, all
  randomness through `services/random.ts` so `quizzy_random_seed` makes a deal deterministic.

## Fixed variant per game

The readings of plan section 0 are part of the fixed variant, not open choices.

### Skat (D13)

- 32-card pack, three seats (human plus two bots), 10 cards each plus a 2-card skat, deal
  3-3-3-2-4-4-4-3-3 from forehand `(dealer + 1) % 3` (`services/games/skatRules.ts:194-408`).
- Numeric Reizen over `SKAT_BID_VALUES` (multiples of 9..12 and 24, plus Null's 23/35/46/59, from
  18); only the single next value in `SKAT_BID_VALUES` may be bid
  (`services/games/skatRules.ts:16-24,218-242`); middlehand speaks first; three passes end in
  Ramsch (`:552-581`, no forehand throw-in branch).
- Contracts: suit (base D 9, H 10, S 11, C 12), Grand (24), Null (23, Hand 35), Hand, plus
  Schneider/Schwarz announcements in any suit or Grand game, Hand or not. The declarer declares the
  contract first; a non-Hand declarer then receives the 2 skat cards (12 in hand) and discards
  exactly 2 face down, which become the final skat (`services/games/skatRules.ts:584-648`). The
  skat belongs to the declarer and counts for it at settlement, in a Hand game too
  (`services/games/skatRules.ts:823-827`).
- Any bid above the game value is an automatic loss, even with 61 or more card points; the loss is
  2 x the smallest multiple of the base value at or above the bid, for each defender
  (`services/games/skatRules.ts:849-857`).
- **Ramsch** is Differenzramsch (plan reading 2): seat totals are trick points, the highest total
  loses and pays each opponent the difference between the loser's total and that opponent's total;
  tied highest totals are all losers (`services/games/skatRules.ts:774-795`).
- Kontra/Rekontra, Bock and Schenken are absent. Module: `services/games/skatRules.ts`; screen:
  `app/(tabs)/games/skat.tsx`.

### Rommé (D12)

- 110 cards (2 x 52 + 6 jokers), 2 to 4 seats (default 4) with 13 each, dealer 14, Vorhand starts.
  Card values: 2 to 10 rank value, J/Q/K 10, A 11, joker 20 (`services/games/rommeRules.ts:167-177`).
- First meld at least 40 points (joker counts its replaced value); laying off only after the first
  meld, including in the same turn (`services/games/rommeRules.ts:271-420`). Joker exchange and
  Kasino scoring are not in this variant.
- Each loser loses the sum of remaining hand values, the winner gains the sum of all losses; a
  hand-rommé doubles every value when the winner is Vorhand, at most the opening discard is on the
  table (no other seat acted and none melded), and `firstTurnMelded` is false
  (`services/games/rommeRules.ts:42-54,556-557,600-601,671-675`); if the talon runs out first every
  player loses their hand value and there is no winner (`services/games/rommeRules.ts:654-681`). A
  real 13-card Vorhand cannot empty the hand without melding first (one draw and one discard leave
  13 cards), so the double cannot trigger in a real deal and the guide omits it. Module:
  `services/games/rommeRules.ts`; screen: `app/(tabs)/games/romme.tsx`.

### Doppelkopf (D16)

- 4 seats (human plus three bots), 48 cards (2 x 24), 12 each, 240 points. Trumps highest first:
  both Herz-10 (Dullen), then Damen C > S > H > D, then Buben C > S > H > D, then Karo A > 10 > K >
  9 (`services/games/doppelkopfRules.ts:1-20`).
- Re seats hold at least one Kreuz-Dame, the rest Kontra; Re wins at 121+, Kontra at 120-
  (`services/games/doppelkopfRules.ts:586-599,617`).
- Announcements Re/Kontra and keine 90/60/30/schwarz before trick one; each announcement has a
  threshold on its own side's card points: Re 121, Kontra 120, Keine 90 151, Keine 60 181, Keine 30
  211, Schwarz 240 (`services/games/doppelkopfRules.ts:139-146,581-608`). Schwarz is 240 points on
  the own side, not every trick. A side that misses any announcement it made loses the game; if
  both sides miss, card points decide; only fulfilled announcements of the winning side add +1
  (`services/games/doppelkopfRules.ts:565-636`).
- Settlement (plan reading 3): base 1, plus 1 for each Fuchs (a Karo Ace entry played by the losing
  side in a trick the winning side won, so two Karo Asses in one trick count two), plus 1 per 40+
  trick, plus 1 per fulfilled announcement;
  `value = 1 + fuchs + doppelkopfTricks + fulfilledAnnouncements`. A missed announcement's point is
  not counted (`services/games/doppelkopfRules.ts:47-49,627-651`).
- Solos, Hochzeit, Armut, Karlchen and Schweine are absent. Module:
  `services/games/doppelkopfRules.ts`; screen: `app/(tabs)/games/doppelkopf.tsx`.

### Mau-Mau (D8)

Mau-Mau's fixed house rules, metric mapping, module and tests are in `docs/GAME_MIX.md`; its guide
opens at `/games/guide?game=maumau`.

## Metric mapping (D17, plan reading 1)

One deal is one round and gives one `GameResult` through `useGameProgress` (D17). `GameResult` gained
one field, `bestPoints` (higher wins, `positive` guard, so zero or negative round points never
become a best while the play still counts), `services/games/gameProgress.ts:44,49,343-345`.

| Game     | Screen record call                              | `GameOutcome` | `GameResult` best | Hub `metric`                                      | Hub best line |
| -------- | ----------------------------------------------- | ------------- | ----------------- | ------------------------------------------------- | ------------- |
| Skat     | `record('skat', { points: scored.humanPoints })` (`app/(tabs)/games/skat.tsx:319`) | `points` | `bestPoints` | `points` (`app/(tabs)/games/index.tsx:175`) | `kids_game_best_points` |
| Rommé    | `record('romme', { tries: scored.humanPenalty })` (`app/(tabs)/games/romme.tsx:250`) | `tries` | `bestTries` | `penalty` (`app/(tabs)/games/index.tsx:202`) | `kids_game_best_penalty` |
| Doppelkopf | `record('doppelkopf', { points: scored.humanPoints })` (`app/(tabs)/games/doppelkopf.tsx:235`) | `points` | `bestPoints` | `points` (`app/(tabs)/games/index.tsx:229`) | `kids_game_best_points` |
| Mau-Mau  | `record('maumau', { points: roundPoints(state, HUMAN) })` (`app/(tabs)/games/maumau.tsx:154`) | `points` | `bestPoints` | `points` (`app/(tabs)/games/index.tsx:256`) | `kids_game_best_points` |

Each card screen records once per round behind a `settled` ref and pays
`awardGameXp(rewardFor(improved))` once. The hub `bestLine` reads `result.bestPoints` for `points`
and `result.bestTries` for `penalty` (`app/(tabs)/games/index.tsx:377-385`). The four card-game ids
and the `bestPoints` merge are covered in `services/__tests__/gamesProgress.test.js`; Mau-Mau's
record call and metric also appear in `docs/GAME_MIX.md`.

## Module and test map

| Path | Holds | Test |
| --- | --- | --- |
| `services/games/cardDeck.ts` | card types, `fullDeck`, `rommeDeck`, seeded `shuffleCards`, `dealCards` | `services/__tests__/gamesCardDeck.test.js` (10) |
| `services/games/cardLayout.ts` | `CARD_ASPECT`, `cardWidthFor`, `overlapStepFor`, `fanAngleFor`, `liftFor`, `trickWidthFor`, hand and peek geometry (`handCardWidthFor`, `handRowsFor`, `handGeometryFor`, `peekCardSizeFor`) | `services/__tests__/gamesCardLayout.test.js` (15) |
| `services/games/cardStatus.ts` | `CardEvent`, `eventForSkat`, `eventForRomme`, `eventForDoppelkopf`, `eventForMauMau`, `trickResultFor` | `services/__tests__/gamesCardStatus.test.js` (8) |
| `services/games/cardGuide.ts` | `GUIDE_GAMES`, `guideGameFromParam`, `GUIDE_CONTENT` | `services/__tests__/gamesCardGuide.test.js` (4) |
| `services/games/skatRules.ts` | Skat state, bidding, contracts, tricks, `gameValue`, `scoreRound`, `botMove` | `services/__tests__/gamesSkatRules.test.js` (29) |
| `services/games/rommeRules.ts` | Rommé melds, layoffs, turns, `scoreRound`, `botMove` | `services/__tests__/gamesRommeRules.test.js` (23) |
| `services/games/doppelkopfRules.ts` | Doppelkopf trumps, parties, announcements, `scoreRound`, `botMove` | `services/__tests__/gamesDoppelkopfRules.test.js` (23) |
| `services/games/gameProgress.ts` | `bestPoints`, `points`, per-game result merge | `services/__tests__/gamesProgress.test.js` |
| `components/games/cards/cardArt.ts` | the 56-art record | `__tests__/assetGuard.test.js:90` (seventh case) |
| `components/games/cards/{CardFace,CardBack,CardHand,CardTable,CardPeek,CardStatus}.tsx` | card element, back, two-row fanned hand, felt table, single-card peek overlay, shared hint/event status block | rendered by `e2e/cards.spec.ts` |
| `components/games/GuideButton.tsx`, `components/games/GamesScreenShell.tsx` | 44 px `?` guide control; shell `rightAction`, `onBack` override and `overlay` layer | rendered by `e2e/cards.spec.ts`, `e2e/games-a11y.spec.ts` |
| `app/(tabs)/games/guide.tsx` | the scrolling four-game guide screen (`/games/guide?game=<game>`) | `e2e/cards.spec.ts` (guide reachability) |
| `components/locales/{en,de,fi}.json` | rule text `kids_game_skat_rules` (`:575`), `kids_game_romme_rules` (`:620`), `kids_game_doppelkopf_rules` (`:656`), `kids_game_maumau_rules` (`:692`), `kids_game_maumau_hint_wish` (`:707`), guide keys `kids_game_guide_*` and `kids_game_<game>_guide_*` (`:998-1081`) and all screen labels | `components/locales/__tests__/localeParity.test.js` |

## Playwright map

- `e2e/games.spec.ts` lists all four card hub entries in `GAME_CARDS` (`:44-51`, with `maumau` at
  `:51`) and asserts the five group headings and the card-to-group placement, with the four cards
  in `games-group-cards` (`:649-686`).
- `e2e/games-a11y.spec.ts` carries the four card screen rows plus the `<game>-guide` border rows
  (`skat` `:278-284`, `romme` `:287-298`, `doppelkopf` `:301-311`, `maumau` `:316-332`; hub guide
  border at `:142`), the four guide `ROWS` entries for `body` and `guide-example` (`:337-358`),
  `SCREENS` entries for `skat`, `romme`, `doppelkopf`, `maumau` and `guide-skat` to `guide-maumau`
  (`:450-461`), and fit boards `skat-table`, `romme-table`, `doppelkopf-table` and `maumau-table`
  (`:1320-1323`). No `FIT_BOARDS` key exists for a guide and the fit test skips them with
  `screen.name === 'hub' || screen.name.startsWith('guide-')` (`:1518`).
- `e2e/i18n-coverage.spec.ts` sweeps the four card screens (`:398-401`) and the four guide routes
  (`:402-405`), and lists `'guide'` in `ROUTE_NAMES` (`:102`).
- `e2e/cards.spec.ts` is the card render proof (D18, no screenshot goldens): the four original
  tests cover the hub, Skat, Rommé and Doppelkopf (`:287-530`); the four new tests cover readable
  hands at 390x844 and 375x667 (`:532`), status text changes (`:619`), the enlarge peek without
  selecting or playing (`:655`), and the guide opening from the hub card and the game screen
  (`:695`). CI runs it at `.github/workflows/checks.yml:70`, with the a11y spec at `:64` and the
  i18n sweep at `:104`; no workflow step was added.

## Module and test map

| Path | Holds | Test |
| --- | --- | --- |
| `services/games/cardDeck.ts` | card types, `fullDeck`, `rommeDeck`, seeded `shuffleCards`, `dealCards` | `services/__tests__/gamesCardDeck.test.js` (10) |
| `services/games/cardLayout.ts` | `CARD_ASPECT`, `cardWidthFor`, `overlapStepFor`, `fanAngleFor`, `liftFor`, `trickWidthFor` | `services/__tests__/gamesCardLayout.test.js` (9) |
| `services/games/skatRules.ts` | Skat state, bidding, contracts, tricks, `gameValue`, `scoreRound`, `botMove` | `services/__tests__/gamesSkatRules.test.js` (29) |
| `services/games/rommeRules.ts` | Rommé melds, layoffs, turns, `scoreRound`, `botMove` | `services/__tests__/gamesRommeRules.test.js` (23) |
| `services/games/doppelkopfRules.ts` | Doppelkopf trumps, parties, announcements, `scoreRound`, `botMove` | `services/__tests__/gamesDoppelkopfRules.test.js` (23) |
| `services/games/gameProgress.ts` | `bestPoints`, `points`, per-game result merge | `services/__tests__/gamesProgress.test.js` |
| `components/games/cards/cardArt.ts` | the 56-art record | `__tests__/assetGuard.test.js:90` (seventh case) |
| `components/games/cards/{CardFace,CardBack,CardHand,CardTable}.tsx` | card element, back, fanned hand, felt table | rendered by `e2e/cards.spec.ts` |
| `components/locales/{en,de,fi}.json` | rule text `kids_game_skat_rules` (`:572`), `kids_game_romme_rules` (`:617`), `kids_game_doppelkopf_rules` (`:647`) and all screen labels | `components/locales/__tests__/localeParity.test.js` |

## Playwright map

- `e2e/games.spec.ts` lists the three card hub entries in `GAME_CARDS` and asserts the `cards`
  group heading with ten cards in three groups.
- `e2e/games-a11y.spec.ts` carries the `skat`, `romme` and `doppelkopf` rows (body, turn line, and
  the `romme-seat-2` chip), `SCREENS` entries and fit boards `skat-table`, `romme-table`,
  `doppelkopf-table`.
- `e2e/i18n-coverage.spec.ts` sweeps `games-skat`, `games-romme` and `games-doppelkopf`.
- `e2e/cards.spec.ts` is the card render proof (D18, no screenshot goldens): the hub opens the three
  tables; Skat deals the seeded hand, renders both a face and a back with non-zero boxes, and plays
  to a result; Rommé plays a two-seat round to a result; Doppelkopf continues past announcements and
  plays to a result. CI runs it at `.github/workflows/checks.yml:70`.
