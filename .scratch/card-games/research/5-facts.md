# Facts 5: card art, Rommé scoring, Skat bidding

Checked 2026-12-26. Anything not read at the source marked **UNVERIFIED**.

## F1. French 52-card deck candidates

### RevK SVG playing cards (recommended primary)

- Licence: CC0. https://www.me.uk/cards/ reads "Released under CC0 Public Domain licence", "No attribution required", court cards "based on 19th Century Goodall & Son designs".
- Deck contents verified by loading the generator view in Chrome (`https://www.me.uk/cards/makeadeck.cgi?view`, 593 KB DOM): 56 `svg.card` elements with faces `AS..KS, AH..KH, AC..KC, AD..KD` (52) + `1J, 2J` (2 jokers) + `1B, 2B` (2 backs).
- SVG features (same DOM): `<text>` 1 (single CSS/text block), `<style>` 1, `style=` attrs 56, `<use>` 679, `<symbol>` 182, `<path>` 185, `<pattern>` 2, 0 `<filter>`, 0 `<mask>`, 0 `<clipPath>`, 0 `<image>`, 0 gradients. Simple path/use/pattern art plus one style block.
- Options on the form (`makeadeck.cgi`): backs Diamond, Goodall, Arrows, Maze, Illusion, Marked, Plain; "Ignis (dragon) jokers"; 4 colour, symmetric, super index, no-index, Duplimate.
- Download: the form posts and the "Download zip file of SVG for web use" button returns the ZIP. No static per-file SVG URL was found, and `codeberg.org/RevK/SVG-playing-cards` (generator, GPL-3.0) returns 403 to this fetcher. So the concrete path is: open https://www.me.uk/cards/makeadeck.cgi, pick options, post the form, save the ZIP. **UNVERIFIED**: exact ZIP file names and per-file byte sizes.

### AustinGabriel/Public-Domain-and-CC0-Playing-Cards (best static URL fallback)

- CC0 per README: https://raw.githubusercontent.com/AustinGabriel/Public-Domain-and-CC0-Playing-Cards/main/README.md — "54-card deck (52 + 2 jokers)", "2 Jokers (black and red)", "2 card backs (blue and red)", SVG and PNG, "Ornate, court-style face cards".
- Tree verified: `svg cards/card backs`, `svg cards/card fronts/{bonuses,clubs,diamonds,hearts,jokers,spades}`; `hearts` holds `2..10, ace, jack, queen, king of hearts.svg`; `jokers` holds `black joker.svg` and `red joker.svg`.
- Size: `king of hearts.svg` is 50 lines, 536 KB (GitHub blob page header).
- Raw URL pattern (content-type `image/svg+xml`, so the text fetcher refuses it): `https://raw.githubusercontent.com/AustinGabriel/Public-Domain-and-CC0-Playing-Cards/main/svg%20cards/card%20fronts/hearts/king%20of%20hearts.svg`. Backs at `.../svg%20cards/card%20backs/<name>.svg`.
- **UNVERIFIED**: `<text>`/filter/mask/CSS usage in these SVGs (source text not read); the 50 lines suggest long path data, not text.

### Others (repo-API evidence from research/2.md, not re-read here)

- notpeter/Vector-Playing-Cards: 54 SVG, PD (Byron Knoll), **no back**. viewBox 167.09 x 242.67, 5 KB to 1.1 MB.
- hayeah/playing-cards-assets: MIT repo, PD art, 54 PNG + 54 SVG, `back.png` + `back@2x.png`, red/black jokers.
- htdebeer/SVG-cards: LGPL-2.1, 52 + 2 jokers + 17 backs, one sprite `svg-cards.svg` 962 KB plus PNG 1x/2x; share-alike duty makes it a weaker fit than CC0.
- **UNVERIFIED for all three**: `<text>`, filters, masks, CSS.

### Recommendation

Use **RevK** for the 52 faces + 2 jokers + 2 backs (CC0, Goodall courts, one style block, no filters/masks). Take the ZIP from the generator form. If a stable per-file URL is needed for a build script, use **AustinGabriel** (CC0, raw GitHub paths above); its court SVGs are 500 KB or more each, so check bundle weight.

## F2. Rommé end-of-round scoring

**UNVERIFIED.** R3 (`research/3.md:337-343`) records the formula as unchecked. The card values in circulation are 7-10 face value, J/Q/K 10, A 11 (1 in A-2-3), joker 20, first meld 40 points. The double-count penalty for cards left in hand, the pre-first-meld doubling, and whether a player may lay off in the turn of the first meld were not confirmed against de.wikipedia or the Deutscher Rommé-Verband. Do not encode a formula from this file.

## F3. Skat

- First trick leader: **Forehand (Vorhand), left of the dealer**, leads. Confirmed in R3 (`research/3.md:32-33`, `:176`) from Pagat `https://www.pagat.com/schafkopf/skat.html`.
- Hand game: declarer does not look at the Skat and plays the original 10 cards; the 2 Skat cards stay unknown, and the Skat still scores for the declarer at the end (`research/3.md:57-60`). Confirmed from Pagat.
- Lost overbid: automatic loss, scored at **2 x the lowest multiple of the base value that met the bid** (`research/3.md:100-108`, Pagat example: bid 46, base 12, value 36 → lowest multiple 48, loss 96). Confirmed from Pagat.
- **UNVERIFIED**: whether numeric Reizen (calling numbers up to the game value) is the default in German store apps (e.g. Skat.app, Skat-Palace). No store listing or app doc was read. Pagat describes numeric bidding as the standard game, but app defaults were not checked.
