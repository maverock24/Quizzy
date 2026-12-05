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
 * The six photos under `assets/games/puzzle/`, five of them horses, reached
 * through a static `require` map because React Native only resolves
 * compile-time paths (`components/EssayReader.tsx:21-30`). The map only reads
 * those files: nothing in the games writes under `assets/`.
 */
export const PUZZLE_IMAGES: Record<string, number> = {
  'horse-running': require('../../assets/games/puzzle/horse-running.jpg'),
  'horse-head': require('../../assets/games/puzzle/horse-head.jpg'),
  'mare-and-foal': require('../../assets/games/puzzle/mare-and-foal.jpg'),
  'horse-meadow': require('../../assets/games/puzzle/horse-meadow.jpg'),
  'snow-horses': require('../../assets/games/puzzle/snow-horses.jpg'),
  'mountain-lake': require('../../assets/games/puzzle/mountain-lake.jpg'),
};

export interface ShuffleOptions {
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/** Where one piece of the picture sits: its row and column in the original. */
export interface TileSource {
  row: number;
  col: number;
}

/** The image names the board deals from. */
function imageNames(): string[] {
  return Object.keys(PUZZLE_IMAGES);
}

/** True when `name` is a picture on the board. Not a prototype key. */
function isPicture(name: string): boolean {
  return Object.prototype.hasOwnProperty.call(PUZZLE_IMAGES, name);
}

/**
 * A whole cycle of pictures, shuffled: the bag the screen starts a session and
 * every later cycle with. Nothing is dealt here, so a caller can hold it.
 */
export function shuffledPictures({
  random = Math.random,
}: ShuffleOptions = {}): string[] {
  return shuffle(imageNames(), random);
}

/** One deal: the picture that goes on the board, and the bag it came out of. */
export interface PictureDeal {
  /** The picture to draw, a name from `PUZZLE_IMAGES`. */
  picture: string;
  /** What is left of the bag: never empty, so the next deal has a top. */
  bag: string[];
}

/**
 * A full bag, shuffled, that does not open on the picture just dealt, so the
 * seventh play cannot repeat the sixth. A set of one picture has nothing to
 * rotate onto the top, and there the repeat is unavoidable rather than wrong.
 */
function nextBag(previous: string, random: () => number): string[] {
  const cycle = shuffledPictures({ random });
  return cycle[0] === previous ? rotateOnce(cycle) : cycle;
}

/**
 * Deal the top picture off the bag. The bag is dealt from its first element and
 * not from a random position, because the bag was shuffled when it was made:
 * that is what makes a session show every picture before any of them repeats.
 *
 * A name that is not a picture is dropped rather than dealt, so a bag written
 * by an older build cannot put `undefined` on the board. An empty bag is a new
 * cycle. The last deal of a cycle already puts the next cycle on the bag, built
 * so it does not open on the picture just dealt: that is what keeps the seventh
 * play from repeating the sixth.
 */
export function drawPicture(
  bag: readonly string[] = [],
  { random = Math.random }: ShuffleOptions = {},
): PictureDeal {
  const remaining = bag.filter(isPicture);
  const pool = remaining.length > 0 ? remaining : shuffledPictures({ random });
  const [picture = '', ...rest] = pool;
  return {
    picture,
    bag: rest.length > 0 ? rest : nextBag(picture, random),
  };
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
 * Fisher-Yates over a copy, clamped. The index is drawn forwards, so a random
 * source that never moves anything (`() => 0`) leaves the array it was handed
 * alone, which is the worst case the solved-order guard below has to survive;
 * a source that answers `1` would index one past the end, so the drawn index
 * is clamped into the array.
 */
function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = 0; i < copy.length - 1; i += 1) {
    const drawn = i + Math.floor(random() * (copy.length - i));
    const j = Math.min(Math.max(drawn, i), copy.length - 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** The set moved on by one, which breaks an order starting on `items[0]`. */
function rotateOnce<T>(items: readonly T[]): T[] {
  return [...items.slice(1), items[0]];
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
