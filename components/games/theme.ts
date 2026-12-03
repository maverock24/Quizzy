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

/** One accent per game, so a hub card and its screen share a colour. */
export const ACCENTS = {
  memory: '#4FC3F7',
  puzzle: '#FFB74D',
  board: '#81C784',
  dame: '#81C784',
} as const;

/** A card's body: the white every raised surface is made of. */
export const SURFACE = 'rgba(255,255,255,0.06)';

/** The edge of a raised surface inside a screen: a tile, the die. */
export const SURFACE_BORDER = 'rgba(255,255,255,0.18)';

/** Text that supports a title: instructions, HUD labels, card bodies. */
export const SECONDARY_TEXT = 'rgba(255,255,255,0.65)';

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
  /** The best line, in the game's accent; the caller supplies the colour. */
  best: { fontSize: 13, fontWeight: '600' },
} satisfies Record<string, TextStyle>;

/** How long an entrance takes, and how far apart two items start. */
export const MOTION = {
  /** The first item's delay, before the stagger below is added. */
  entranceDelay: 60,
  /** One item's delay past the one above it. */
  entranceStep: 55,
  /** Past this many items a screen arrives as one burst, not a cascade. */
  entranceMaxSteps: 8,
  entranceDuration: 340,
} as const;

/**
 * The one shadow the app draws: five props rather than `boxShadow`, so the
 * same style serves a phone and the web build.
 */
export const SHADOW: ViewStyle = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.5,
  shadowRadius: 20,
  elevation: 10,
};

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

/** Side of the square board: the content width itself, in whole pixels. */
export function boardSideFor(windowWidth: number): number {
  return Math.max(Math.floor(contentWidth(windowWidth)), 1);
}

/**
 * Side of one tile: `count` of them plus their gaps fill the content width, so
 * one scale factor serves a phone and a desktop window alike.
 */
export function tileSideFor(
  windowWidth: number,
  gap: number,
  count: number,
): number {
  const side = (contentWidth(windowWidth) - gap * (count - 1)) / count;
  return Math.max(Math.floor(side), 1);
}
