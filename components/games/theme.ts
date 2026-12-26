import { TextStyle, ViewStyle } from 'react-native';

/**
 * The games' visual language, in one place. Names, not a `StyleSheet`: a
 * consumer spreads a token into its own style, so nothing here is registered
 * twice, and the quiz side never reads it.
 */

type GradientColors = readonly [string, string, ...string[]];

/** The gradient behind the hub and every game screen. */
export const GAMES_GRADIENT: GradientColors = [
  'rgb(63, 82, 108)',
  'rgb(29, 40, 54)',
];

/** The felt table's gradient: deep casino green, from the top down. */
export const FELT_GRADIENT: GradientColors = [
  'rgb(24, 74, 54)',
  'rgb(10, 38, 28)',
];

/**
 * The gold on the felt: the playable ring, the turn pill and the table's
 * highlights. Clears 4.5:1 on `FELT_GRADIENT`; accents stay off measured text.
 */
export const GOLD = '#F1D589';

/**
 * A card that cannot be played right now, dimmed rather than disabled (D4
 * supersedes D14). 0.5 measured from rendered pixels: the black card
 * watermark on the white card still clears 4.5:1 over the dark felt at 0.5.
 * The card stays pressable so a tap shows the illegal hint and is never marked
 * `aria-disabled`.
 */
export const ILLEGAL_CARD_OPACITY = 0.5;

/** The table rim: a warm cream that reads against the felt and the page. */
export const CREAM = '#F4E8CE';

/** One accent per game, so a hub card and its screen share a colour. */
export const ACCENTS = {
  memory: '#4FC3F7',
  puzzle: '#FFB74D',
  dame: '#81C784',
  words: '#BA68C8',
  spelling: '#F06292',
  listening: '#FFF176',
  /** Teal, the one hue left free: no existing card and no quiz screen uses it. */
  grammar: '#4DB6AC',
  skat: '#F2B880',
  romme: '#9FA8DA',
  doppelkopf: '#B39DDB',
  maumau: '#E57373',
  kniffel: '#FFD54F',
  mensch: '#64B5F6',
  stadtlandfluss: '#AED581',
  galgenmaennchen: '#B0BEC5',
} as const;

/** A card's body: the white every raised surface is made of. */
export const SURFACE = 'rgba(255,255,255,0.06)';

/** The edge of a raised surface inside a screen: a tile, a control. */
export const SURFACE_BORDER = 'rgba(255,255,255,0.18)';

/**
 * The edge of a control a child has to find and press: a letter tile, the box
 * a letter lands in, an audio button. A control boundary needs 3:1 against
 * what is on both sides of it, and an accent-tinted edge cannot give that: at
 * 0.45 alpha the spelling tile's edge measured 1.74:1 against its own fill and
 * 2.10:1 against the page, and the listening buttons 1.95:1 and 2.39:1, from
 * rendered pixels at 390 px. A light neutral clears both sides on every one of
 * them, so the boundary is drawn in one and the accent stays on the fill and
 * on the label.
 */
export const CONTROL_BORDER = 'rgba(255,255,255,0.85)';

/**
 * Text that supports a title: instructions, HUD labels, card bodies.
 *
 * 0.75, not the 0.65 this started at. Measured from rendered pixels, 0.65 white
 * clears 4.5:1 only where the gradient has already darkened: on the hub's header
 * subtitle, which sits at the top of it, it measured 4.21:1 against
 * `rgb(60,79,104)`, under the floor a 15 px line needs. 0.75 white measures
 * 5.03:1 against the lightest point of that gradient, so a supporting line can
 * be put anywhere on the screen and still be read.
 */
export const SECONDARY_TEXT = 'rgba(255,255,255,0.75)';

/**
 * The best line: a light neutral, not the game's accent. The hub's gradient
 * runs `rgb(63,82,108)` to `rgb(29,40,54)`, so the same accent renders over a
 * lighter background near the top of the list than near the bottom: `words`
 * measured 2.61:1 at 13 px and `spelling` 3.50:1 on the hub, and 3.09:1 in
 * the result panel. No accent light enough to clear 4.5:1 at the top of that
 * range still reads as its own colour, so the line is neutral and the accent
 * is left to the panel's border and its action button.
 */
export const BEST_TEXT = 'rgba(255,255,255,0.75)';

/** The radius ladder, smallest first: a tile up to a modal. */
export const RADIUS = {
  tile: 8,
  chip: 12,
  icon: 14,
  card: 16,
  pill: 20,
  modal: 24,
} as const;

/** The gaps and paddings a games surface uses, named by what holds them. */
export const SPACING = {
  /** Padding inside a card or a zone such as a result panel. */
  card: 18,
  /** The gap between two stacked cards, chips or rows. */
  section: 12,
  /** The gap under a HUD row, before the board it labels. */
  hud: 14,
  /** A control's padding, horizontal and vertical. */
  buttonX: 18,
  buttonY: 10,
} as const;

/** The shell's own geometry: the cap it fits into and the room it leaves. */
export const SHELL_MAX_WIDTH = 550;
export const SHELL_PADDING = 20;
/** The absolute tab bar is 70 px tall, so content must clear it. */
export const CONTENT_BOTTOM_PADDING = 90;

/** What the shell's back row costs: its 30 px line and the 14 px under it. */
export const BACK_ROW_HEIGHT = 44;

/** What a HUD row costs: its 13 px label line and the 14 px gap under it. */
export const HUD_HEIGHT = 29;

/**
 * A finished game's panel in the shell's overlay: capped so it reads as a
 * notice over the board rather than as a page of its own. The layer places it,
 * so the panel carries no gap of its own.
 */
export const OVERLAY_PANEL: ViewStyle = {
  width: '100%',
  maxWidth: 420,
};

/** The type scale, from a tab title down to a line inside a control. */
export const TYPE = {
  /** A tab-level title: the hub's header. */
  screen: { fontSize: 28, fontWeight: '800', color: 'white' },
  /** The glyph in a hub card's icon well. */
  icon: { fontSize: 28 },
  /** A game's title, as the shell prints it. */
  subscreen: { fontSize: 26, fontWeight: '800', color: 'white' },
  /** A card or section heading. */
  section: { fontSize: 18, fontWeight: '700', color: 'white' },
  /** A supporting line: a card's description, an instruction. */
  body: { fontSize: 14, lineHeight: 20 },
  /** A HUD label: the small uppercase counts and whose turn it is. */
  hud: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: SECONDARY_TEXT,
  },
  /** Plain text beside a control, such as the back label. */
  plain: { fontSize: 15, color: 'white' },
  /** A label inside a control. */
  label: { fontSize: 15, fontWeight: '700', color: 'white' },
  /** The finished-game panel's heading. */
  result: { fontSize: 20, fontWeight: '800', color: 'white' },
  /** A line inside the finished-game panel. */
  resultLine: { fontSize: 15, color: 'rgba(255,255,255,0.75)' },
  /** The best line: smaller than a result line, in `BEST_TEXT`'s neutral. */
  best: { fontSize: 13, fontWeight: '600', color: BEST_TEXT },
} satisfies Record<string, TextStyle>;

/**
 * The accent at a share of its alpha. The accents are six-digit hex, so reading
 * the three bytes is the whole conversion.
 */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const red = parseInt(value.slice(0, 2), 16);
  const green = parseInt(value.slice(2, 4), 16);
  const blue = parseInt(value.slice(4, 6), 16);
  return `rgba(${red},${green},${blue},${alpha})`;
}

/** The width the shell leaves for its content, after the cap and the padding. */
export function contentWidth(windowWidth: number): number {
  return Math.min(windowWidth, SHELL_MAX_WIDTH) - SHELL_PADDING * 2;
}

/**
 * The height the shell leaves a game: the window less its top padding and the
 * room it keeps clear of the absolute tab bar.
 */
export function contentHeight(windowHeight: number): number {
  return Math.max(windowHeight - SHELL_PADDING - CONTENT_BOTTOM_PADDING, 1);
}

/** Side of one tile across the content width, ignoring the height. */
export function widthTileSideFor(
  windowWidth: number,
  gap: number,
  columns: number,
): number {
  const side = (contentWidth(windowWidth) - gap * (columns - 1)) / columns;
  return Math.max(Math.floor(side), 1);
}

export type GridFit = {
  windowWidth: number;
  windowHeight: number;
  /** Gap between two tiles, in pixels. */
  gap: number;
  columns: number;
  rows: number;
  /** Vertical space the screen spends on everything that is not the grid. */
  chrome: number;
};

/**
 * Side of one tile in a `columns` x `rows` grid that fits both the width and the
 * height left after `chrome`.
 *
 * The width alone cannot size a board. `SHELL_MAX_WIDTH` caps the content at
 * 510 px, so the width budget stops moving at 550 px while the window keeps
 * getting shorter: a board that fills the content width is 510 px at
 * 1280 x 720, where the shell leaves 610 px of height and the dame screen
 * spends 181 of them on its back row, its two lines and its HUD, which ran the
 * board 42 px under the bottom of the window before this. The height the shell
 * leaves is `contentHeight`, and `chrome` is everything the screen spends on
 * the rest of itself: each screen declares it, summed from the tokens here and
 * from the heights its own controls export. A grid that fits the width but not
 * the height gets smaller; one that fits neither takes the smaller budget.
 */
export function tileSideFor(fit: GridFit): number {
  const byWidth = widthTileSideFor(fit.windowWidth, fit.gap, fit.columns);
  const byHeight =
    (contentHeight(fit.windowHeight) - fit.chrome - fit.gap * (fit.rows - 1)) /
    fit.rows;
  return Math.max(Math.floor(Math.min(byWidth, byHeight)), 1);
}

/**
 * Side of a square board: the content width, or the height left after `chrome`,
 * whichever is smaller.
 *
 * `windowHeight` and `chrome` are required, not defaulted: a board sized from
 * the width alone is a 510 px board on a 720 px window, where the dame screen
 * spends 181 px on its back row, its rules, its HUD and its hint, and the board
 * and the 70 px tab bar ran 42 px into each other. Every screen that draws a
 * board declares what it spends.
 */
export function boardSideFor(
  windowWidth: number,
  windowHeight: number,
  chrome: number,
): number {
  const byWidth = contentWidth(windowWidth);
  const byHeight = contentHeight(windowHeight) - chrome;
  return Math.max(Math.floor(Math.min(byWidth, byHeight)), 1);
}
