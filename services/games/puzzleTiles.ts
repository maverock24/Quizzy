/**
 * The picture puzzle's sixteen pieces: which picture is dealt, which piece of
 * it sits in each slot, and the crop that piece needs.
 *
 * Pure like the rest of `services/games/`, with the one holder documented on
 * `sessionBag` below: the bag the screen deals from outlives the screen. Every
 * function that deals takes its bag and its random source as arguments, throws
 * nothing and writes no input, so a caller can hold the rules still.
 */

import { random as appRandom } from '../random';

/** Tiles along one edge of the board. Four makes a sixteen-piece puzzle. */
export const PUZZLE_SIZE = 4;

/** Tiles on one board. */
export const TILE_COUNT = PUZZLE_SIZE * PUZZLE_SIZE;

/** How often an identity order is retried before one is turned by hand. */
const MAX_RESHUFFLES = 3;

/**
 * The sixteen photos under `assets/games/puzzle/`, twelve of them horses,
 * reached through a static `require` map because React Native only resolves
 * compile-time paths (`components/EssayReader.tsx:21-30`). The map only reads
 * those files: nothing in the games writes under `assets/`.
 */
export const PUZZLE_IMAGES: Record<string, number> = {
  'horse-running': require('../../assets/games/puzzle/horse-running.jpg'),
  'horse-head': require('../../assets/games/puzzle/horse-head.jpg'),
  'mare-and-foal': require('../../assets/games/puzzle/mare-and-foal.jpg'),
  'horse-meadow': require('../../assets/games/puzzle/horse-meadow.jpg'),
  'snow-horses': require('../../assets/games/puzzle/snow-horses.jpg'),
  'stable-horses': require('../../assets/games/puzzle/stable-horses.jpg'),
  'horse-by-lake': require('../../assets/games/puzzle/horse-by-lake.jpg'),
  'forest-horses': require('../../assets/games/puzzle/forest-horses.jpg'),
  'dust-horse': require('../../assets/games/puzzle/dust-horse.jpg'),
  'beach-gallop': require('../../assets/games/puzzle/beach-gallop.jpg'),
  'herd-field': require('../../assets/games/puzzle/herd-field.jpg'),
  'spiky-mane': require('../../assets/games/puzzle/spiky-mane.jpg'),
  'mountain-lake': require('../../assets/games/puzzle/mountain-lake.jpg'),
  'forest-falls': require('../../assets/games/puzzle/forest-falls.jpg'),
  'shore-cliffs': require('../../assets/games/puzzle/shore-cliffs.jpg'),
  'desert-dunes': require('../../assets/games/puzzle/desert-dunes.jpg'),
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
  random = appRandom,
}: ShuffleOptions = {}): string[] {
  return shuffle(imageNames(), random);
}

/** One deal: the picture that goes on the board, and the bag it came out of. */
export interface PictureDeal {
  /**
   * The picture to draw, a name from `PUZZLE_IMAGES`, or the empty string when
   * the map holds no picture at all: indexing the map with that gives
   * `undefined`, which is an empty board rather than a wrong one. Unreachable
   * while the map is a sixteen-entry literal, and no throw is the wanted
   * answer.
   */
  picture: string;
  /** What is left of the bag: never empty, so the next deal has a top. */
  bag: string[];
}

/**
 * A full bag, shuffled, that keeps the two pictures dealt before it out of its
 * first two deals: those are put back below the others, in an order the random
 * source picks. That is what stops a cycle opening on the picture that closed
 * the one before it, and the picture that opened that one from coming back two
 * plays later: holding back only the closing picture was measured giving a gap
 * of 2 between two deals of one picture, which is the same photo twice in three
 * plays.
 *
 * A name that is not a picture, or a picture the set does not hold, is not
 * held back: there is nowhere to put it.
 */
function nextCycle(
  closing: string,
  previous: string,
  random: () => number,
): string[] {
  const held = [previous, closing].filter(
    (name, index, names) => isPicture(name) && names.indexOf(name) === index,
  );
  const others = shuffledPictures({ random }).filter(
    (name) => !held.includes(name),
  );
  return [...others, ...shuffle(held, random)];
}

/**
 * Deal the top picture off the bag. The bag is dealt from its first element and
 * not from a random position, because the bag was shuffled when it was made:
 * that is what makes a session show every picture before any of them repeats.
 *
 * A name that is not a picture is dropped rather than dealt, so a bag written
 * by an older build cannot put `undefined` on the board. An empty bag is a new
 * cycle.
 *
 * The next cycle is built one deal early, on the fifteenth deal of the one
 * before it, while the bag still shows the picture that will close that cycle:
 * the refill needs that one as well as the picture just dealt to keep both out
 * of the new cycle's first two deals, and the deal after this one would have
 * lost it. So the bag handed back holds the rest of this cycle, and then the
 * next one, and a cycle is still sixteen deals long.
 */
export function drawPicture(
  bag: readonly string[] = [],
  { random = appRandom }: ShuffleOptions = {},
): PictureDeal {
  const remaining = bag.filter(isPicture);
  const pool = remaining.length > 0 ? remaining : shuffledPictures({ random });
  const [picture = '', ...rest] = pool;
  const next =
    rest.length > 1
      ? rest
      : [...rest, ...nextCycle(rest[0] ?? picture, picture, random)];
  return { picture, bag: next };
}

/**
 * What is left of the session's bag, kept in the module on purpose. Screen
 * state dies with the screen, so a bag held there is thrown away by a back
 * press to the hub and rerolled on the way back in: measured over eight visits
 * with a back press between them, that dealt three distinct pictures with the
 * same one twice in a row. A session is the app's run, not one visit, so the
 * remainder lives here and a reload is what resets it. This is the one impure
 * thing in this module, and the only reason it holds anything.
 */
let sessionBag: string[] = [];

/**
 * Deal the next picture of the session, leaving the rest of its cycle on the
 * module's bag. The screen deals once when it mounts and once per new game, so
 * a child who leaves and comes back gets the next picture, not the same one.
 * The bag is still passed in and handed back by `drawPicture`: only the holder
 * is impure, and the random source is still the caller's.
 */
export function drawSessionPicture(options: ShuffleOptions = {}): PictureDeal {
  const deal = drawPicture(sessionBag, options);
  sessionBag = deal.bag;
  return deal;
}

/** Empty the session's bag, so the next draw opens a fresh cycle. Tests only. */
export function resetSessionBag(): void {
  sessionBag = [];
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
  random = appRandom,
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
