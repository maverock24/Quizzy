# Card games: in-app guides, mobile-sized cards and clearer UX

- **Slug**: card-guide
- **Tier**: full
- **Critical**: no
- **Stage**: Research

## What the owner asked

> "there shuold be a guide especially for the card games that explain how the
> games is played. Also it seems that the games are not optimzed for mobile
> use. The cards are very small and it is difficult to see what is on them.
> The UX could be more intuitive. It is often difficult to understand what is
> happening"

Three jobs: (1) an in-app guide that explains how the card games are played,
(2) cards big enough to read on a phone, (3) a UX where the player can see
whose turn it is and what is happening.

## Evidence gathered in this window

- Shared card geometry: `components/games/cards/cardScreen.ts` — `HAND_CARD_MAX
  = 56` (line 21), `HAND_GAP = 6` (line 23), `handWidthFor(availableWidth,
  count)` (line 47) returns `min(availableWidth, 56*count + 6*(count-1))` and
  `CardHand` then divides that width among the cards. On a 390 px phone a
  10-card Skat hand gives about 28 to 30 px per card (height ~40 px): the
  cards are tiny.
- Trick cards: `services/games/cardLayout.ts:82` `trickWidthFor(availableWidth)`;
  seats positioned by angle in `components/games/cards/CardTable.tsx:58-130`.
- Screens: `app/(tabs)/games/{skat,romme,doppelkopf,maumau}.tsx` hold a
  one-line rules hint plus the table; no guide screen exists anywhere for the
  card games (the rules live only in `docs/CARD_GAMES.md`, a developer doc,
  and in the rules modules' headers).
- Fit and a11y tests constrain any size change: `e2e/games-a11y.spec.ts`
  holds screens to five viewports (390x844, 375x667, 1280x720, 1024x768,
  1280x600) with "fits the window without a scroll" and measures contrast;
  `e2e/cards.spec.ts` asserts non-zero card boxes. Memory notes:
  `~/.pi/agent/projects-memory/Quizzy/MEMORY.md` (board sized from both
  dimensions, chrome constants name every band, a11y contrast rules).
- i18n: `components/locales/{en,de,fi}.json` plus parity test; every literal
  `t('key')` needs a value in all three locales.
- Current baseline: `npm run check` 58 suites, 1027 tests.

## Questions research must answer

R1. What does each card screen look like today at 390x844 and 375x667
    (measured, not guessed): hand card width/height, trick card width, seat
    backs size, chrome heights, controls; what the hint and HUD show; which
    states exist (Skat: Reizen, Skat pick, discard, contract choice,
    announcements, trick play, result; Rommé: draw, meld, lay off, discard;
    Doppelkopf: announce, play; Mau-Mau: play, suit wish, Mau). What does a
    new player not understand: list the transitions with no visible status.
R2. How do respected mobile card games solve small screens: card width floors,
    overlapping fans, tap-to-enlarge or peek, two-row hands, zoom; trick
    display and last trick; turn indicators and status lines; how they teach
    bidding (Reizen) and special phases. Cite open-source code and concrete
    numbers (card px, overlap) where visible.
R3. Repo constraints on a bigger card and a guide: what exactly the fit tests
    assert for the four card screens (viewport list, allowed scroll?), the
    a11y contrast checks and 44 pt control rules; how a guide screen or modal
    should be built in this stack (existing modal/screen patterns, ScrollView,
    focus, a11y roles, back navigation); i18n and a11y coverage specs need the
    new route listed where; where game docs/rules text lives so the guide is
    consistent with the rules modules and `docs/CARD_GAMES.md`.
R4. Guide content per card game (Skat, Rommé, Doppelkopf, Mau-Mau): the
    minimum a child or casual adult needs to start: objective, deal, turn
    order, trumps, legal plays, the special phases, scoring, one worked
    example each. Use `docs/CARD_GAMES.md` and the rules headers as the source
    of truth; note any mismatch. Also state how much text that is (word count
    per game) and how it should be laid out for reading on a phone.
