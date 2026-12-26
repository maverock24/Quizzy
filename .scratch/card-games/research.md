# Research merge: card-games (Skat, Rommé, Doppelkopf)

Sources: `.scratch/card-games/research/1.md` (R1, R6), `2.md` (R2), `3.md` (R3), `4.md` (R4, R5). Facts only, carried over with their references. No new research here.

## R1. What a new game touches end to end

Touch set, 16 places: `services/games/<name>Rules.ts`; a deck module if the game bundles art (`services/games/memoryDeck.ts:23-36`); a board component (`components/games/DameBoard.tsx`); `app/(tabs)/games/<name>.tsx`; `app/(tabs)/games/_layout.tsx:5-14`; `app/(tabs)/games/index.tsx:27-34` (`GameRoute`) and `:68-152` (`GAMES`); `components/games/theme.ts:18-27` (`ACCENTS`); `services/games/gameProgress.ts` (`GameId` `:14-21`, `GAME_IDS` `:74-82`, `EMPTY_PROGRESS` `:86-94`, `EMPTY_LEVELS` `:97-105`, `readLevels` `:195-207`, `parseProgress` `:210-231`); `components/locales/{en,de,fi}.json`; `services/__tests__/games<Name>Rules.test.js`; `services/__tests__/gamesProgress.test.js:11-20,28-34`; `__tests__/assetGuard.test.js` when art loads at import; `e2e/games.spec.ts:32-44,613-655`; `e2e/games-a11y.spec.ts:124-284`; `e2e/i18n-coverage.spec.ts:384-417`; `THIRD-PARTY-NOTICES.md`. `app/(tabs)/_layout.tsx:136-144` needs no edit.

Hub and route: `GameEntry` fields `id`, `titleKey`, `descKey`, `bestKey`, `metric` (`'moves'|'hints'|'misses'|'right'` `:60`, arms `:176-206`), `group` (`classics|english` `:41`, `GAME_GROUPS` `:159-166`), `icon` (`ReactNode`, `:63-64`; Dame uses two SVGs `:97-102`), `accent`, `route` (`:47-66`). `router.push(game.route)` at `:240`; the hub re-reads progress on focus (`hooks/useGameProgress.ts:90-95`).

Progress and rewards: storage key `quizzy_kids_games` (`hooks/useGameProgress.ts:19`); `GameResult` `:23-41`, `GameOutcome` `:44-53`, `GameLevel` `:58`, `mergeResult` returns `{ result, improved }` `:264+`; `GAME_FINISH_XP = 10`, `GAME_BEST_XP = 15`, `MAX_GAME_XP = 15`, `rewardFor` (`services/games/gameRewards.ts:11-18`). The screen pays `awardGameXp(rewardFor(improved))` once, guarded by a `settled` ref (`app/(tabs)/games/dame.tsx:106-107,143-151`).

Screen and theme: `GamesScreenShell` (`components/games/GamesScreenShell.tsx:33-52`, `dismissTo('/games')` `:67-76`, `aria-hidden` `:81`), `GameResultPanel` (`:11-38`, `role="alert"` `:72`), `LevelPicker` (44 px segments `:18`, `aria-pressed` `:74`), `Entrance` with `entranceBase={2}` (`components/Entrance.tsx:24-42`). Tokens in `components/games/theme.ts`: gradient `:12-15`, accents `:18-27` (`grammar` marked "the one hue left free" `:25`), `SURFACE` `:30`, `RADIUS` `:71-79`, `SPACING` `:81-92`, `SHELL_MAX_WIDTH = 550` `:94`, `BACK_ROW_HEIGHT = 44` `:100`, `HUD_HEIGHT = 29` `:103`, `OVERLAY_PANEL` `:110-113`, `TYPE` `:116-148`, `boardSideFor` `:226-235`.

i18n: keys `kids_game_<id>_title|_desc|...` in the `translation` namespace, `fallbackLng: 'en'` (`components/i18n.ts:33-44`; examples `en.json:510-527,560`). Keys never resolve at module scope (`index.tsx:50-51`). `localeParity.test.js` enforces identical key sets (`:139-149`), no value equal to English for de/fi (`:151-162`), identical `{{placeholder}}` sets (`:257-273`), a value for every literal `t('key')` (`:29-33,231-240`) and for `*Key`/`key:` data keys (`:89-99,242-255`).

A11y (`e2e/games-a11y.spec.ts`, CI at `.github/workflows/checks.yml:63-64`): text 4.5:1 (`:63`), meaningful marks 3:1 (`:20-21,105-116`), disabled controls dimmed under 0.7 or absent (`:22-23`), no sideways scroll and no control under the tab bar at 390x844 and 1024x768 (`:24-25`), named selectors fail never skip (`:50-53`), `SCREENS`/`ROWS` gain the new screen (`:58-59`, kinds `:67-77`), result panels excluded on purpose (`:121-122`), `Math.random` pinned and `window.speechSynthesis` stubbed not deleted (`:292-322`, `docs/environment.md:78-80`). Conventions: `accessibilityRole="button"` plus `accessibilityLabel` (`dame.tsx:303-305`), `testID` on measured elements, 44 pt minimum control height (`LevelPicker.tsx:14-18`).

Jest: preset `jest-expo`, `jest.setup.js:1`, `e2e` ignored (`package.json:31-38`), tests `*.test.js` in `services/__tests__/`, screens have no render harness (`AGENTS.md:4`). Gate `npm run check` = typecheck, lint, `jest --ci` (`package.json:11`); ticket baseline 46 suites, 831 tests (`ticket.md:41`); coverage report-only (`AGENTS.md:4`).

Playwright: `testDir ./e2e`, `fullyParallel: true`, `baseURL http://localhost:8081`, own server with `reuseExistingServer: false` (`playwright.config.ts:10-44`); CI runs both games specs `--workers=1` (`.github/workflows/checks.yml:63-67`); `e2e/games.spec.ts` serial, 180 s timeout (`:592-593`). Deterministic deal: `localStorage.setItem('quizzy_random_seed', '7')`, mulberry32 (`services/random.ts:14,56-70,104-116,131-138`), seed ignored outside `__DEV__`.

## R2. Open card art and licences

Candidates, licence, format, coverage:

- RevK SVG playing cards, https://www.me.uk/cards/ - page says artwork CC0, "No attribution required", Goodall & Son courts, options incl. 4 colour/symmetric/super index; generator `codeberg.org/RevK/SVG-playing-cards` GPL-3.0 (repo `LICENSE`), so take the SVGs. Jokers, backs, exact count unstated.
- htdebeer/SVG-cards, https://github.com/htdebeer/SVG-cards - LGPL-2.1; sprite `svg-cards.svg` 962 KB plus PNG 1x/2x; 52 + 2 jokers + 17 backs; Bellot 2005-era courts; 187 stars, pushed 2026-08-04.
- notpeter/Vector-Playing-Cards - public domain (Byron Knoll, Commons metadata); 54 SVG, viewBox 167.09 x 242.67, 5 KB to 1.1 MB; no back.
- hayeah/playing-cards-assets - MIT repo, PD art; PNG + SVG, 54 cards, `back.png` + `back@2x`, red/black jokers.
- AustinGabriel/Public-Domain-and-CC0-Playing-Cards - CC0; SVG 7 KB to 1.1 MB, PNG ~50 KB to ~1 MB; 52 + 2 jokers + 2 backs; 54 stars.
- seeligd/svg-playing-cards - MIT repo, PD Byron Knoll art; SVG per card, no back; Arial variant has no free licence.
- Tek Eye, https://tekeye.uk/playing_cards/svg-playing-cards - PD dedication on page; 52 + 2 jokers + blank + backs; provenance conflict in the comments.
- deck-of-cards/deck-of-cards - MIT code, LGPL-3.0 cards (Chris Aguilar); 52 faces + `back.png`, no jokers; 3,149 stars. richardschneider/cardsJS - MIT code, LGPL-3.0 cards; 52 + 2 backs, no jokers.
- Kenney Playing Cards Pack, https://opengameart.org/content/playing-cards-pack - CC0, 270+ pixel-art PNG, vector source disputed; jokers/backs unverified.
- cardmeister/cardmeister.github.io - Unlicense, 52 SVGs in one 500 KB JS web component.
- Commons "German Skat cards (SVG set by Mfrasca)", https://commons.wikimedia.org/wiki/Category:German_Skat_cards_(SVG_set_by_Mfrasca) - CC BY-SA 3.0 per file; 68 SVG, 158 x 246 viewBox, 15-40 KB; 36 single-head (Daus, 6-10, Unter, Ober, König) + 32 vertical-cut; artist Gunter Gerhardt, adaptation of the xskat cardset; no back; single-head only.
- benni0815/SchafKopf `carddecks/svg` - CC BY-NC-SA 2.0 DE; German suits 1, 2, 6-10, Sau, König, Ober, Unter; non-commercial.
- UteHaus/doppelkopf-multi - repo MIT, asset provenance unstated; 24 PNG (9, 10, Ass, König, Ober, Unter in Blatt/Eichel/Herz/Schell) + `default-card.png`.
- mnk7/Schafkopf - repo GPL-2.0, art licence unclear; 24 low-res JPG + back. DoppelkopfProjekt/Kartenstapel - no licence, French 32 JPG. hamvocke/doppelkopf - MIT code, no art (CSS + Unicode suits).

Coverage: French 52/54 serves Rommé (double the 54-card deck) and French Skat; jokers in 2, 3, 4, 5, 6, 7; backs in 2, 4, 5, 7, 8, 9. German 32 Skat: only candidate 12 is SVG with a sharing-clean licence. German 48 Doppelkopf is 2 x 24 cards; candidates 12 and 14 cover the ranks. No open 4-colour German-suited deck; French 4-colour only on RevK. No verified open double-head Doppeldeutsches Blatt.

Technical fit: `react-native-svg` 15.8.0 (`package.json:101`), `react-native-svg-transformer` `^1.5.0` (`:102`); `metro.config.js:8-18` uses `react-native-svg-transformer/expo`, moves `svg` from `assetExts` to `sourceExts`; `declarations.d.ts:1-6` types `*.svg` as `React.FC<SvgProps>`; `app.json:14-31` repeats it. Existing imports `DameBoard.tsx:5-6`, `Score.tsx:11-12`, `app/(tabs)/games/index.tsx:17-18`. Byron Knoll court SVGs run 373 KB to 1.1 MB each, about 8 MB for 54 cards; Bellot sprite 962 KB; Commons German 15-40 KB per card. SVG feature support on web and native was not tested.

`THIRD-PARTY-NOTICES.md`: one `##` section per asset group (`## Twemoji graphics` `:3`, `## Photos` `:23`, `## Speech audio` `:90`), each with set name and bundled files, creator and copyright, exact licence name plus licence URL and repo licence text URL, source plus exact revision, modifications (byte for byte or described), no-warranty line, and per-file source/licence when revisions differ (`:3-18`, `:23-27`).

## R3. Canonical rules and common variants

Skat (https://www.pagat.com/schafkopf/skat.html; Wikipedia "Skat", "Skat scoring"): 3 players (4 with a sit-out dealer), 32 cards, French (A K Q J 10 9 8 7) or German suits (Eichel/Laub/Herz/Schellen; K=D, B=Ober/Unter). Deal 3-2(Skat)-4-3 = 10 each + 2 in the Skat; dealer rotates, left of dealer is Forehand. Suit games have 11 trumps J♣ J♠ J♥ J♦ then A 10 K Q 9 8 7 of trump; Grand has four jacks; Null has none and ranks A K Q J 10 9 8 7. Card points J 2, A 11, 10 10, K 4, Q 3, 9/8/7 0, total 120. Bid values 18, 20, 22, 23, 24, 27, 30, 33, 35, 36, ...; senior equals, junior raises; Forehand may play 18 or throw in. Skat game picks up the 2 and discards any 2; Hand plays the original 10. Game value = base (Diamonds 9, Hearts 10, Spades 11, Clubs 12, Grand 24) x multiplier (matadors + game + hand + Schneider + announced Schneider + Schwarz + announced Schwarz + open); Null fixed 23, 35, 46, 59; declarer wins at 61+, Schneider at <= 30, Schwarz is about tricks; overbid is an automatic loss at 2 x the lowest multiple of the base value that met the bid. Ramsch (Grand ranking, avoid points) when all pass; variants Schieberamsch, Skat points destination, Augenramsch, Jungfrau, Durchmarsch. Extras: Kontra/Rekontra, Bockrounds, Schenken, 4th player sits out. Report 3 marks the German-app default as UNVERIFIED against store listings.

Doppelkopf (https://www.doppelkopf-palast.de/doppelkopf-regeln/ following DDV rules; de.wikipedia "Doppelkopf"): 4 players, 48 cards (two copies of Ass König Dame Bube 10 9 per suit), 12 each, 240 Augen. Points Ass 11, 10 10, König 4, Dame 3, Bube 2, 9 0. Normalspiel trumps: Dullen (Herz-Zehnen), Damen Kreuz/Pik/Herz/Karo, Buben Kreuz/Pik/Herz/Karo, Karo A 10 K 9. Kreuz-Dame holders are Re (121), the others Kontra (120); Hochzeit, Stille Hochzeit, Farbsolo, Damensolo, Bubensolo, Fleischlos, Vorbehalte from Vorhand. Ansagen Re/Kontra at 11 cards (+2), Absagen keine 90/60/30/schwarz +1 each (thresholds 151/181/211/240). Scoring: 1 base point, Zusatzpunkte, Sonderpunkte (gegen die Alten, Doppelkopf 40+ trick, Fuchs fangen, Karlchen); solo pays 3x to the soloist and -1x to each opponent. Variants: Scharfer Doko, Schweine, Armut, Karlchen fangen, Pflichtsolo, Essener System.

Rommé (de.wikipedia "Rommé", citing Deutschen Skatverband and Rommégericht Deutscher Rommé-Verband): 2-6 players (ticket scope 2-4), no partnerships, 110 cards (2 x 52 + 6 jokers; "ohne Auslegen" 106 with 2 jokers), 13 each, dealer 14, rest is the Stoß. Melds of 3+: Satz (same rank, different suits) and Folge (run of 3+). Ace 11 in sets and scoring but 1 in A-2-3; K-A-2 ruled legal (Streitfall Nr. 6). Joker substitutes any card; one natural plus two jokers illegal; two consecutive jokers legal in a run of 4+. First meld at least 40 points (variants 30/35); joker counts as the replaced value there and 20 at scoring; after it, lay off on any meld own or opponent's. Joker exchange only after the first meld and must be laid again at once; DDV allows it in a set only once complete to 4 cards. Going out = first to lay all cards. End-of-round scoring formula UNVERIFIED. German default: Deutsches Rommé mit Auslegen, 110 cards, 2-4 players, 13 each, 40-point first meld, layoff anywhere, joker 20.

Cross-game: Skat 3 / 32 / 10 + 2 Skat / 61+ as declarer; Doppelkopf 4 / 48 / 12 / Re 121, Kontra 120; Rommé 2-4 (2-6) / 110 / 13, dealer 14 / empty hand first.

## R4. UI/UX patterns in open card games

hamvocke/doppelkopf (MIT, Vue, 59 stars, archived; rewritten as commercial Doppelkopf Club https://doppelkopf.club, blog https://hamvocke.github.io/blog/doppelkopf/): `Hand.vue` overlaps with negative margins (-24px, halved to -12px under 680px), top hand `row-reverse`, faded placeholder for an empty hand, leave animation `0.5s translateY(-120px) rotate(180deg)`; selection is a two-tap confirm, unplayable cards are not greyed out and playable cards get `highlight()`; `Card.vue` 58x85 px (38x55 under 680px, suit glyph hidden), selected lifts `top: -10px` plus shadow, transition `all 0.25s cubic-bezier(0.25,0.8,0.25,1)`; `Table.vue` CSS Grid with named areas and `minmax(140px, auto)` sides; `Trick.vue` 3x3 grid rotating each seat's card toward the centre, 1.2s enter animation; `Controls.vue` one contextual primary button per state; `ShowPreviousTrick.vue` rewind modal; `Player.vue` party badge, flags, trick count, award icon on the trick winner.

supermihi/karlchencloud (Apache-2.0, Go + React): photographic wood table `resources/Pine_wood_Table_Top.jpg` with `useResizeAwareRef`; hand card width `tableSize.width/5`, trick `tableSize.width/6`; one click plays, `onClickCard` passed only during `MatchPhase.GAME`; `OwnCardsView.tsx` fanned hand at `rotate(2.5deg * (i+1-n/2))` around a far origin, hover lifts 20px; `TrickView.tsx` enters from each seat (1000ms), pauses 1s, fades to the winner (2000ms); `PlayerView.tsx` hourglass for turn, offline bolt, translucent panel; every action goes through a redux-thunk wrapper with pending and error state.

HenriWahl/doko3000 (AGPL-3.0, Flask + socket.io): drag between `#hand` and `#table` with dragula, `revertOnSpill` and a `player_id`/`cards_locked` guard; a drop inside `#hand` emits `sorted-cards` for free drag-to-resort; table background `table.jpg`; `hud-player-current` pill; `.turn-indicator-message` overlay; `cards_timestamp` discards a card dragged from a stale deal (`static/js/doko3000.js:97-104`).

janaagaard75/desert-walk-solitaire (MIT, Expo + react-native-svg + TS, same stack as Quizzy): `PanResponder` + `Animated.ValueXY`, press vs drag by displacement, `Animated.spring` to the target, zIndex 1 to 2; each change is a pure `Turn` object over `GridState`.

Named, not read: gcedo/react-solitaire, pl12133/react-solitaire, ggomaeng/react-native-solitaire, heruka-urgyen/react-playing-cards (MIT, SVG faces as a component), ilov3/rummikub, rummikub-online/webapp, b0n541/jskat, b0n541/tddskat, nikku/skaat, HeikoStamer/secureskat, KDE lskat and KPatience. Anti-patterns the report notes: clickable cards out of turn, one-click play with no unambiguous selected state, fixed pixel sizes without a resize observer, drag-only input with no tap fallback, always-visible score panels, server-rendered HTML over socket.

## R5. Existing multiplayer and fitness for card games

Transport: PeerJS WebRTC data channels, no TURN/STUN config, `new Peer(...)` at `services/MultiplayerService.ts:199` (host id `quizzy-<CODE>`) and `:295` (client), `{ reliable: true }` at `:301`; room code 6 chars from `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` (`services/roomCode.ts:1-3`); presence and invites over HTTP to `netlify/functions/lobby.ts` (`@netlify/blobs`, 20 s presence timeout) via `services/PresenceService.ts`. `@supabase/supabase-js` sits in `package.json:47` and is imported by no source file.

Session: host-authoritative (host holds roster, quiz, scores; `services/MultiplayerService.ts:455-470`); two-player cap at `:407` and `services/multiplayerRules.ts:245` (`MAX_ROSTER = 8` is only an anti-abuse ceiling, comment `:501`); per-tab token (`services/sessionToken.ts`) with `REJOIN_GRACE_MS = 60000` (`MultiplayerService.ts:23,549-556`); closed message unions `parseClientMessage`/`parseHostMessage` (`services/multiplayerRules.ts:526+`); the whole quiz rides in `GAME_STATE` (`MultiplayerService.ts:702`) against a PeerJS payload ceiling near 16300 bytes (`services/__tests__/multiplayerQuizPayload.test.js:60`); web-only gate at `app/multiplayer/index.tsx:253` and `app/multiplayer/[code].tsx`.

Reconnect: manual rejoin with the same token revives score/progress (`app/multiplayer/[code].tsx:296-318`, `findJoinTarget` `services/multiplayerRules.ts:62-84`); a host refresh redirects to `/multiplayer` (`:174-178`); no host migration, no persisted state. Offline games are pure modules plus local screen state with a bot turn (`app/(tabs)/games/dame.tsx:129-154`).

Gaps for card games: two-player cap; `broadcast()` sends the same object to all connections (`MultiplayerService.ts:611-617`) so hands cannot be redacted per player; the union is quiz-shaped and would need a second protocol; web-only, no TURN, no host migration; no turn clock or ordering primitive. Report 4 concludes single-device (AI and/or pass-and-play) is the scope for this effort.

## R6. How large asset sets are handled today

Shipped today (`du -sh`, `ls -l`): `assets/games` 7.8 MB in 61 files (`puzzle` 6.1 MB 16 JPEG, `words` 1.2 MB 35 JPEG, `memory` 492 KB 8 JPEG, `pieces` 12 KB 2 SVG of 113 bytes each); `assets/images` 8.9 MB, `assets/sounds` 4.4 MB, quizzes 2.5 / 2.4 / 0.52 MB. Photos are fixed-size CDN crops (`THIRD-PARTY-NOTICES.md:23-27`, `scripts/gamePhotos.js:21-30`).

Build config: `metro.config.js:1-24` resolves `.svg` to a component, no asset size limit; `metro.config.js:8` pushes `json` into `assetExts`; `app.json:14-31` repeats the transformer, `web.bundler: metro`, `web.output: static`; `app.json:1-68` has no `assetBundlePatterns`; `@` maps to the repo root (`babel.config.js:16-26`, `tsconfig.json:4-12`). Offline support is a cache-first service worker (`public/sw.js:1-21`, `docs/OFFLINE_FEATURES.md:56-57,112-116`).

Photo import strategy: static `require` maps because React Native resolves only compile-time paths (`services/games/puzzleTiles.ts:22-40`, `services/games/memoryDeck.ts:23-36`; comment pointing at `components/EssayReader.tsx:21-30`). No screen imports a photo directly.

Asset guard: `__tests__/assetGuard.test.js` covers six modules in separate `it` cases (`:38-90`), requires inside the case on purpose (`:6-13`), checks load only (`:15-17`), mocks `async-storage` (`:31-35`). A module that requires an asset at import time must be added (`AGENTS.md:5`).

Metro vs jest trap: `jest-expo` lists `svg` in `defaultMetroAssetExts` (`node_modules/jest-expo/jest-preset.js:44`) and maps it to `assetFileTransformer` (`:83-86`), which returns `module.exports = 1` (`node_modules/jest-expo/src/preset/assetFileTransformer.js:4`). Under jest an `.svg` import is the number `1`, so a module a jest test imports must not build React elements from SVG imports. `package.json:31-38` sets no custom `transform` or `moduleNameMapper`.

Ceilings: `scripts/gamePhotos.js:1-14,17-57` holds per-file ceilings (memory 80 KiB `:32-33`, puzzle 500 KiB `:34-35`, words 80 KiB `:36-37`) and per-directory ceilings (memory 600 KiB, puzzle 8,000,000 bytes, words 1.5 MiB `:53-57`) with measured totals (`:44-51`). `node scripts/checkGamePhotos.js` re-audits outside `npm run check` (`package.json:5-13`).

## Unresolved

- No verified open double-head German-suited deck for Doppelkopf; UteHaus PNG provenance is unstated, benni0815 is CC BY-NC-SA.
- No open German-suited 4-colour deck.
- RevK page does not state joker and back coverage for Rommé.
- Pixel dimensions of htdebeer, AustinGabriel, UteHaus PNGs and mnk7 JPGs were not read.
- Kenney zip contents (jokers, backs, vector source) unverified.
- xskat original cardset licence was not read, only the Commons CC BY-SA 3.0 derivative.
- Commons German set file timestamps and back availability beyond the category listing were not fetched.
- Whether `react-native-svg` renders the chosen SVGs cleanly on web and native was not tested.
- Icon fonts as suit glyphs were not evaluated.
- Skat German-app defaults were not verified against store listings.
- Rommé end-of-round scoring formula and the pre-first-meld layout order detail are unverified.
- Balatro "juice" not verified; ilov3/rummikub and rummikub-online/webapp meld UI not read; KDE KPatience/lskat and b0n541/jskat UIs not inspected; no screenshots opened.
- PeerJS default cloud id scheme and TURN reachability in production not tested; `app/multiplayer/index.tsx` only skimmed; `netlify/functions/lobby.ts` invite flow read only at the head.
