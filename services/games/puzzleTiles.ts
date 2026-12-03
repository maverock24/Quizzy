/**
 * The picture puzzle's nine pieces: which picture is dealt, which piece of it
 * sits in each slot, and the crop that piece needs.
 *
 * Pure like the rest of `services/games/`. Nothing here throws and nothing
 * writes its input: the board is one fixed size, an out-of-range swap is
 * refused by returning the same array, and a random source that never moves
 * anything still gets an order that is not already solved.
 */

/** Tiles along one edge of the board. Three makes a nine-piece puzzle. */
export const PUZZLE_SIZE = 3;

/** Tiles on one board. */
export const TILE_COUNT = PUZZLE_SIZE * PUZZLE_SIZE;

/** How often an identity order is retried before one is turned by hand. */
const MAX_RESHUFFLES = 3;

/**
 * The five photos under `assets/games/puzzle/`, reached through a static
 * `require` map because React Native only resolves compile-time paths
 * (`components/EssayReader.tsx:21-30`). The map only reads those files: nothing
 * in the games writes under `assets/`.
 */
export const PUZZLE_IMAGES: Record<string, number> = {
  'horse-running': require('../../assets/games/puzzle/horse-running.jpg'),
  'horse-head': require('../../assets/games/puzzle/horse-head.jpg'),
  'lake-dusk': require('../../assets/games/puzzle/lake-dusk.jpg'),
  seceda: require('../../assets/games/puzzle/seceda.jpg'),
  'mountain-lake': require('../../assets/games/puzzle/mountain-lake.jpg'),
};

export interface PickImageOptions {
  /**
   * A picture to leave out, so a re-deal cannot hand back the one on screen.
   * Ignored when it is not one of the pictures, or the only one there is.
   */
  exclude?: string;
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

export interface ShuffleOptions {
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/** Where one piece of the picture sits: its row and column in the original. */
export interface TileSource {
  row: number;
  col: number;
}

/** The image names the board deals from, in the order `pickImage` walks them. */
function imageNames(): string[] {
  return Object.keys(PUZZLE_IMAGES);
}

/**
 * One picture for a new play. A source that answers out of range still gets a
 * real picture rather than `undefined`, because the board cannot show nothing.
 * An excluded picture is skipped, so a re-deal shows a different one.
 */
export function pickImage({
  exclude,
  random = Math.random,
}: PickImageOptions = {}): string {
  const names = imageNames();
  const others = names.filter((name) => name !== exclude);
  const pool = others.length > 0 ? others : names;
  const index = Math.floor(random() * pool.length);
  return pool[index] ?? pool[0];
}

/** The board before it is shuffled: slot 0 holds piece 0, and so on. */
function identityOrder(tileCount: number): number[] {
  return Array.from({ length: tileCount }, (_unused, index) => index);
}

/** True when every slot already holds its own piece. */
function isIdentity(order: number[]): boolean {
  return order.every((source, slot) => source === slot);
}

/**
 * Fisher-Yates over a copy. The index is drawn forwards, so a random source
 * that never moves anything (`() => 0`) leaves the array it was handed alone,
 * which is the worst case the solved-order guard below has to survive.
 */
function shuffle(items: readonly number[], random: () => number): number[] {
  const copy = [...items];
  for (let i = 0; i < copy.length - 1; i += 1) {
    const drawn = i + Math.floor(random() * (copy.length - i));
    const j = Math.min(Math.max(drawn, i), copy.length - 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** The board moved on by one piece, which breaks an identity order. */
function rotateOnce(order: number[]): number[] {
  return [...order.slice(1), order[0]];
}

/**
 * Deal one board as a slot-to-source permutation: `order[slot]` is the piece
 * of the picture that sits in that slot. The board is `PUZZLE_SIZE` on a side,
 * the one size `sourceForTile` bounds and divides by, so every slot it deals
 * maps to a real piece of the picture. A deal that lands in the solved order
 * would open the puzzle finished, so it is reshuffled; a source that keeps
 * handing the identity back gets the board turned by one instead, so the deal
 * always terminates.
 */
export function shuffledOrder({
  random = Math.random,
}: ShuffleOptions = {}): number[] {
  let order = shuffle(identityOrder(TILE_COUNT), random);
  for (let retry = 0; isIdentity(order); retry += 1) {
    order = retry < MAX_RESHUFFLES ? shuffle(order, random) : rotateOnce(order);
  }
  return order;
}

/**
 * Swap the pieces in two slots. A new array on a real swap; an index outside
 * the board, an index that is not a whole number, or two equal indices gives
 * the input reference back untouched, so a no-op costs no render.
 */
export function swapPieces(
  order: number[],
  first: number,
  second: number,
): number[] {
  const { length } = order;
  const inRange =
    Number.isInteger(first) &&
    Number.isInteger(second) &&
    first >= 0 &&
    second >= 0 &&
    first < length &&
    second < length;

  if (!inRange || first === second) {
    return order;
  }

  const next = [...order];
  next[first] = order[second];
  next[second] = order[first];
  return next;
}

/** True when the picture is whole again. An empty order is not a solved one. */
export function isSolved(order: number[]): boolean {
  return order.length > 0 && isIdentity(order);
}

/**
 * The piece in `slot`, as the row and column it came from, which is the crop
 * `components/games/PuzzleTile.tsx` shows. A slot or a piece that is not on the
 * board falls back to the top-left piece rather than an offset nowhere.
 */
export function sourceForTile(order: number[], slot: number): TileSource {
  const source = Number.isInteger(slot) ? order[slot] : undefined;
  if (
    typeof source !== 'number' ||
    !Number.isInteger(source) ||
    source < 0 ||
    source >= TILE_COUNT
  ) {
    return { row: 0, col: 0 };
  }
  return {
    row: Math.floor(source / PUZZLE_SIZE),
    col: source % PUZZLE_SIZE,
  };
}
