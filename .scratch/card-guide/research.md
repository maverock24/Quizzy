# Card guide: merged research

Effort `card-guide`, 2026-12-26. Merged from research/1.md to 4.md.

## R1. Card screens today at 390x844 and 375x667

Sizes are formula-derived, not browser-measured.

Geometry: `CARD_ASPECT = 240/336` (`services/games/cardLayout.ts:12`).
`HAND_CARD_MAX = 56`, `HAND_GAP = 6` (`components/games/cards/cardScreen.ts:21,23`).
`handWidthFor = min(availableWidth, 56*count + 6*(count-1))` (`:47-53`);
`cardWidthFor` floors per card and `overlapStepFor` overlaps only when the page
width caps the hand. `HAND_MAX_HEIGHT = 92` (`:28-32`).
Chrome tokens (`cardScreen.ts:35-43`, `theme.ts:123`): `CONTROL_HEIGHT = 44`,
`CONTROL_GAP = 8`, `RULES_HEIGHT = 48`, `HUD_ROW_HEIGHT = 32`,
`HINT_HEIGHT = 32`, `BACK_ROW_HEIGHT = 44`, `SPACING.section = 12`.
Content box: `contentWidth = min(w, 550) - 40`, `contentHeight = h - 110`
(`theme.ts:183-190`). 390x844 gives 350x734; 375x667 gives 335x557.
`boardSideFor = floor(min(contentWidth, contentHeight - chrome))`
(`theme.ts:249-257`); `trickWidthFor = floor((side-36)/7)` (`cardLayout.ts:82-84`).
Seat box `0.36*side` x `0.34*side`, orbit `0.32*side`
(`components/games/cards/CardTable.tsx:81-130`); last-trick card
`floor(0.7*trickWidth)` (`:88-90`). The human seat is never drawn.

Chrome sums (two `SPACING.section` plus `CONTROL_HEIGHT`):

| Screen | Chrome | Value | Sub-state extra |
|---|---|---|---|
| Skat | `skat.tsx:80-89` | 316 | contract chooser +160 suit/grand, +108 null (`:72,74`) |
| Rommé | `romme.tsx:83-92` | 372 | none (seat picker 56 always shown, `:74`) |
| Doppelkopf | `doppelkopf.tsx:80-89` | 424 | none (108 px reserved even in play) |
| Mau-Mau | `maumau.tsx:68-76` | 316 | Jack wish +56 (`:61,156`) |

| Screen / state | 390 side | Hand card | Trick/back | 375 side | Hand card | Trick/back |
|---|---|---|---|---|---|---|
| Skat normal (10) | 350 | 29x41 | 44x62 | 241 | 28x39 | 29x41 |
| Skat discard (12) | 350 | 23x32 | 44x62 | 241 | 22x31 | 29x41 |
| Skat chooser null | 310 | 29x41 | 39x55 | 133 | 28x39 | 13x18 |
| Skat chooser suit/grand | 258 | 29x41 | 31x43 | 81 | 28x39 | 6x8 |
| Rommé (13-14) | 350 | 21x29 / 19x27 | 44x62 | 185 | 20x28 / 18x25 | 21x29 |
| Doppelkopf (12) | 310 | 23x32 | 39x55 | 133 | 22x31 | 13x18 |
| Mau-Mau (5) | 350 | 56x78 | 44x62 | 241 | 56x78 | 29x41 |
| Mau-Mau (7) | 350 | 42x59 | 44x62 | 241 | 42x59 | 29x41 |

Rommé: 16 cards = 15x21 (390) / 14x20 (375); 20 cards = 11x15. At 375 the
Doppelkopf seat box is 48x45 and the seat name truncates ("Left bot" to
"Bot 1"). The playable ring is a fixed 3 px border (`CardFace.tsx:99-103`), one
third of a 19 px card. Cards are `Pressable` with
`accessibilityRole="button"`, `aria-selected` and label "A Spades"
(`CardFace.tsx:66-82`); no text alternative exists.

Controls use `CARD_CONTROL_STYLES` with `minHeight: 44` (`cardScreen.ts:56-91`).
Shell `ScrollView` is vertical (`GamesScreenShell.tsx:95-99`). HUD shows turn, a
second line (Skat bid, Rommé talon, Doppelkopf party, Mau-Mau best) and a hint;
the rules line is 13 px.
Skat: sort `Trump`/`Suit` (`:857-880`), contract chips only when declarer and
`contract === null` (`:742-849`), `Bid N` (`:652-656`), `Declare`, `Discard` at
2 picked cards, `Play`, `Pass` (`:881-891`), `Next round`.
Rommé: 2/3/4 seat picker (`:556-576`), sort `Suit`/`Rank` (`:722-745`),
`Draw`/`Meld`/`Discard` (`:297-318`), `Lay off` (`:678-690`), `Meld N: cards`
chips (`:632-662`).
Doppelkopf: announcement chips (`:544-564`), sort (`:615-630`), `Continue`,
`Play` (`:487-498`).
Mau-Mau: `Draw` (`:152`), `Mau!` (`:153-154`), suit chips (`:430-449`);
disabled style is only `opacity: 0.55` (`:469`).

States: Skat `bidding`, `discard`, `play`, `scored` (`skatRules.ts:133`) plus
Ramsch (`:551-558`). Rommé `draw`, `play`, `scored` (`rommeRules.ts:85`).
Doppelkopf `announce`, `play`, `scored` (`doppelkopfRules.ts:125`).
Mau-Mau `play`, `finished` (`mauMauRules.ts:79`), with `pendingCard` wish.

Transitions with no visible status:
1. Bot turns show only "Bot N is thinking" for 700 ms (`skat.tsx:61`,
  `romme.tsx:58`, `doppelkopf.tsx:66`, `maumau.tsx:55`). No move log anywhere.
2. Skat bidding: hint empty (`skat.tsx:547-563`), no message on bot pass, bot
  win or final bid. Bot declarer declares and discards in silence.
3. Skat Declare adds 2 cards and shrinks cards 29 to 23 px (28 to 22 at 375)
  with one hint. All pass to Ramsch has no message. `Hand`, `Schneider`, `Schwarz`, `Null` chips carry no explanation. Trick ends silently: no winner name, no trick points; Doppelkopf has no score row in play (`:528-534`).
4. Rommé draws nothing on the table (`romme.tsx:590-597`), so melds, layoffs
  and discards are invisible. Two selected cards give no button and no hint (`:297-309`). Seat count change redeals with no warning (`:425-440`).
5. Doppelkopf announce phase: fixed HUD prompt (`:401-403`), no turn pill
  (`turnSeat={HUMAN}`, `:571`), bot announcements silent, no end summary, no line saying who leads.
6. Mau-Mau: 7 and 8 effects silent, `state.wish` never rendered, wish state
  ignores all hand taps (`:175`), missed Mau auto-draws 2 with no hint (`mauMauRules.ts:274-278`), only the top discard is drawn (`:319`).
7. No in-app guide, no first-time explainer.

## R2. How mobile card games solve this

- CardsWithCats: https://github.com/dozingcat/CardsWithCats (`lib/common_ui.dart`)
  card height `0.2 * displayHeight`; overlap `1/3` (67% strip visible); hand cap `0.95 * width`; two-row fallback `n ~/ 2` plus half-step offset; trick card `0.4 * cardArea` side; illegal cards at 50% opacity, trumps gold; dialogs scale `shortestSide/350` clamped 1 to 2. On 390x844: trick 121x161; 10-card hand as 5+5 gives 92x123; 13-card hand 7+6 gives 74x99.
- hamvocke/doppelkopf: https://github.com/hamvocke/doppelkopf
  `Card.vue` mobile 38x55, others 26x38; `Hand.vue` 32% overlap mobile (`margin-left: -12px`); two-tap confirm with lift (`top: -6px`); `ShowPreviousTrick.vue` rewind button opens last-trick modal with winner; `Player.vue` winner badge; `FlashMessage.vue` phase flash; `Reservations.vue` phase modal: your hand above, one question, options with one-sentence consequences, unavailable options disabled with a badge; `AnnouncementsButton.vue` lists only legal announcements.
- KDE KPat: https://github.com/KDE/kpat sets one scale from
  `min(scaleX, scaleY)`; `klondike.cpp:109` spread `0.33` of a card width. Overlap is a fraction of card size, never a pixel value.
- Floors: Apple HIG 44x44 pt
  (https://developer.apple.com/design/human-interface-guidelines/buttons), WCAG 2.2 SC 2.5.8 24 px AA and SC 2.5.5 44 px AAA (https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), Android 48 dp. Arithmetic: 10 cards in one row at 390 px is 36.6 px each, under 44 pt; two rows of 5 gives 73 px. Only a two-row hand, zoom or fewer cards meets 44 pt on a phone.
- Teaching: Kartenschule (https://kartenschule.com/en/) one-question practice
  cards; Skat Coach (https://apps.apple.com/de/app/skat-coach/id1223338319) bidding advice panel; Open Hearts (https://openhearts.game/) learn mode in the menu; Bridge Base Online last-trick via the trick counter (https://help.bridgebase.com/hc/en-us/articles/1500007904482).

Copy: one viewport-driven scale, not `HAND_CARD_MAX = 56`; ~33% overlap then a
two-row split; illegal cards at 50% opacity; two-tap confirm with a lift; last
trick button with winner name; phase modal with your hand and plain option
lines; only legal bids shown; teach with 5-6 short steps first.
Avoid: hard pixel cap; hand overflowing off screen; zoom as the only way to
read a card; computed legality never rendered (hamvocke dead `is-highlighted`
prop); vanished trick with no winner.

## R3. Repo constraints on bigger cards and a guide

- `e2e/games-a11y.spec.ts`: `ScreenName` `:80-100`; `SCREENS` `:381-410`;
  `FIT_BOARDS` `:1250-1264`; `ROWS` `:271-306`. Contrast `TEXT_MIN = 4.5`, `MARK_MIN = 3`, `INACTIVE_MAX_OPACITY = 0.7` (`:63-67`); every row selector must match; new text joins `body` and must clear 4.5:1; disabled controls must dim under 0.7 (`:1319-1370`). No sideways scroll at 390x844 and 1024x768: `scrollWidth <= viewport`, control right edge `<= viewport + 1` (`:1374-1450`).
- Fit test (`:1457-1531`): viewports `:1237-1243` = 390x844, 375x667, 1280x720,
  1024x768, 1280x600. Asserts `scrollable === false` (`scrollHeight <= clientHeight + 2`), `scrollTop === 0`, board bottom and lowest `testID`/button `<= tabTop + 1`. Arrival state only, no `drive`. Only `hub` is exempt (`:1455`). A taller hand must still fit inside chrome.
- No test asserts a card size floor or 44 pt target. `e2e/cards.spec.ts:49`
  uses 390x844; `expectFaceAndBack` `:138-159` checks only `width > 0` and `height > 0`. `e2e/games.spec.ts:1450-1530` covers only three English games.
- Guide shapes: route `app/(tabs)/games/guide.tsx` plus `Stack.Screen` in
  `app/(tabs)/games/_layout.tsx:5-23`, reusing `GamesScreenShell` for `ScrollView`, back row and 90 px bottom padding (`:66-70,123-127`); back uses `router.dismissTo('/games')` (`:67-77`). Modal shape: `components/GlossaryModal.tsx` (`Modal` `:167-172`, backdrop press, `popstate` back `:42-60`, `BackHandler` `:62-70`, input focus `:95`). Shell `overlay` (`GamesScreenShell.tsx:96-103`) does not scroll and sets body `aria-hidden` (`:74-78`); long text needs its own `ScrollView`. No focus trap or `role="dialog"` exists today. `isReduceMotionEnabled()` should gate motion.
- Registration for a new route: `app/(tabs)/games/_layout.tsx:8-21`;
  `games/index.tsx:28-42` if a hub card; `e2e/games-a11y.spec.ts` `SCREENS` and `ROWS` (adding `FIT_BOARDS` adds the fit test, which a scrolling guide fails unless exempted like `hub`); `e2e/i18n-coverage.spec.ts` `screensFor` `:358-535` and `ROUTE_NAMES` `:89-102`. A hub card also changes `GAME_CARDS` (`games.spec.ts:32-65`), `HUB_CARDS` (`cards.spec.ts:34-38`), the hub list (`games/index.tsx:188-230`) and `GameId`/`GAME_IDS` (`services/games/gameProgress.ts:14,89`). A modal needs no new entries.
- i18n: `localeParity.test.js` enforces key parity, no de/fi value equal to
  English except proper names (`:157-167`), literal `t('key')` coverage, `key`/`*Key` property names for data tables (`:104-112`), placeholder parity (`:245-260`); no length cap. `i18n-coverage.spec.ts` fails on English words, bare route names and any `lower_snake` token (`:616-648`).
- Rules sources: `docs/CARD_GAMES.md` (Skat `:41`, Rommé `:59`, Doppelkopf
  `:72`, Playwright map `:120`); module headers `services/games/{skat,romme,doppelkopf,mauMau}Rules.ts:1-30+`; `docs/GAME_MIX.md:14-36` for Mau-Mau; hints `en.json:575,620,656,692`; dynamic hints `skat.tsx:552-562`, `romme.tsx:322-339`, `doppelkopf.tsx:417-422`, `maumau.tsx:284-294`. `docs/CARD_GAMES.md` has drifted: `:118` cites locale lines 572/617/647 (actual 575/620/656) and `:122-127` says three card games where the repo has four.

## R4. Guide content per card game

Proposed English copy sits in `research/4.md` (four games, eight headings each).

| Game | Body | Steps | Total |
|---|---|---|---|
| Skat | 795 | 75 | 874 |
| Rommé | 601 | 68 | 673 |
| Doppelkopf | 598 | 74 | 676 |
| Mau-Mau | 492 | 63 | 559 |

Headings: Objective, Cards and deal, Turn order / legal plays, Values and
trumps, Special phases, Scoring with one worked example, then 5-6 numbered
"So spielst du" steps (40-70 words).

- Skat: 32 cards, 3 players, 10 each plus 2-card skat, 120 points, 61 to win.
  Bids are the single next value from 18 (`skatRules.ts:16-19,218-242`). Declare contract and Hand/Schneider/Schwarz before picking up the skat, then discard 2 (0 in Hand). Trumps: four Jacks, then the 7 cards of the chosen suit. Null pays 23 (35 Hand), no declarations. Ramsch on three passes. Value = base x (matadors + 1 + Hand + Schneider + Schwarz); any bid above value loses automatically (`skatRules.ts:840-857`).
- Rommé: 110 cards, 13 each, dealer 14, talon; draw, meld/lay off, discard.
  Sets of 3-4, runs of 3+ (A high, A-2-3 low, no K-A-2); jokers need 2 natural cards; first meld 40+; lay off only after own first meld; values 2-10 face, J/Q/K 10, A 11, joker 20. Going out wins the sum of losers' hands.
- Doppelkopf: 48 cards, 4 players, 12 each, 240 points; Re needs 121, Kontra
  120. Queens of Clubs decide parties. Trumps: Dullen, Queens, Jacks, all Diamonds. Announce phase then 12 tricks. Winner extras: each Fuchs (Karo Ace from the losing side in a won trick), each 40+ trick, each fulfilled announcement.
- Mau-Mau: 32 cards 7-A, 3 players, 5 each; match suit or rank, draw one if no
  play; 7 draws 2 (no stacking), 8 skips, Jack wishes a suit; Mau live at 2 cards; missed Mau draws 2; go out first to score bots' leftover cards.

Mismatches to resolve before writing copy:
1. Skat overbid: docs say "lowest multiple that met the bid"; code makes any bid
  above game value an automatic loss (`skatRules.ts:840-857`, `gamesSkatRules.test.js:571-584`). Guide follows code.
2. Rommé hand-rommé: docs omit `firstTurnMelded` (`rommeRules.ts:42-53,556-557`).
  As coded, Vorhand cannot empty a 13-card hand without melding first, so the double never triggers. Design must fix or omit it.
3. Doppelkopf Fuchs: code adds +1 per Karo Ace entry, not per trick
  (`doppelkopfRules.ts:47,627-651`).
4. Doppelkopf Schwarz: code checks 240 points only, not every trick
  (`doppelkopfRules.ts:141-146,600-608`).
5. Skat declares before picking up the skat (`skatRules.ts:466-497,573-642`);
  guide states the app order.
6. Skat docs omit the no-jump bid rule (`skatRules.ts:16-24`).
7. Mau-Mau is absent from `docs/CARD_GAMES.md`; it lives in `docs/GAME_MIX.md`.
8. Finnish Mau-Mau says `J:käsky` while `hint_wish` says "Jätkä toivoo"
  (`fi.json:692`). Use "Jätkä (J)" and "toive".

Phone layout: two layers. First entry shows "So spielst du" alone (40-70 words,
5-6 lines); full rules sit behind a Rules/Regeln button. Body copy of 492-795
words fits about 1.5-2 phone viewports of scroll at 390x844. Order: Objective,
steps, deal, legal plays, values/trumps, special phases, scoring with a worked
example in a tinted box. Reuse existing control and card terms from the
locales. One guide per game, own keys, no runtime concatenation.

## Unresolved

- All R1 sizes are formula-derived; a Playwright measure would confirm rounding
  and chip wrap counts only.
- CardsWithCats built-in aspect ratio was not located; derived sizes assume
  0.75 (0.714 is 3% narrower).
- Whether an open RN `Modal` text is caught by the i18n sweep needs one run.
- No test asserts a card size floor or 44 pt target.
- Whether a guide route joins `games-a11y.spec.ts` `SCREENS` is a Design call:
  a scrolling route fails the fit test unless exempted like `hub`.
- No open-source Skat or Doppelkopf app shows a Reizen walkthrough; the phase
  modal design is inference.
- The Rommé hand-rommé flag is dead in real deals; Design must pick fix or
  omit. The Doppelkopf 108 px announce reserve is also a Design call.
