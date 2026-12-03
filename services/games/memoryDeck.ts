/**
 * The memory board's deck: eight pairs dealt as sixteen cards.
 *
 * Pure like the rest of `services/games/`. Nothing here throws and nothing
 * writes its input: a silly pair count is clamped, a random source that never
 * moves anything still gets a board that is not already solved, and the source
 * itself is injected so a test can deal the same board twice.
 */

import { loadPairSet, Pair } from './pairSource';

/** Pairs on one board: four rows of four cards on a phone. */
export const MEMORY_PAIR_COUNT = 8;

/** Cards on one board, two per pair. */
export const CARDS_PER_BOARD = MEMORY_PAIR_COUNT * 2;

/** How often a deal is retried before the board is turned over by hand. */
const MAX_RESHUFFLES = 3;

/** One card. The two cards that match each other share a `pairId`. */
export interface MemoryCard {
  id: string;
  pairId: string;
  label: string;
}

export interface BuildDeckOptions {
  /** Pairs to deal from. Omitted deals from the loaded content. */
  pairs?: Pair[];
  /** How many pairs to deal. Clamped into `1..MEMORY_PAIR_COUNT`. */
  pairCount?: number;
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/** A count that cannot be dealt is the full board; one that is too big is the
 * full board too, and nothing deals less than a single pair. */
function clampPairCount(pairCount: number | undefined): number {
  if (pairCount === undefined || !Number.isFinite(pairCount)) {
    return MEMORY_PAIR_COUNT;
  }
  return Math.min(Math.max(Math.floor(pairCount), 1), MEMORY_PAIR_COUNT);
}

/**
 * Fisher-Yates over a copy. The index is drawn forwards, so a random source
 * that never moves anything (`() => 0`) leaves the array it was handed alone,
 * which is the worst case the dealt-order guard below has to survive. The draw
 * is clamped into the array, the way `services/games/puzzleTiles.ts` clamps the
 * same step, so a source that answers exactly 1 cannot read past the end.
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

/** Two cards per pair: the pair's two words, one on each card. */
function cardsForPair(pair: Pair): MemoryCard[] {
  return [
    { id: `${pair.a}-1`, pairId: pair.a, label: pair.a },
    { id: `${pair.a}-2`, pairId: pair.a, label: pair.b },
  ];
}

/** True when the pairs sit two by two, so one sweep down the board wins. */
function isPairedOrder(cards: MemoryCard[]): boolean {
  return cards.every(
    (card, index) =>
      index % 2 === 1 || cards[index + 1]?.pairId === card.pairId,
  );
}

/** The board moved on by one card, which breaks a paired order. */
function rotateOnce(cards: MemoryCard[]): MemoryCard[] {
  return [...cards.slice(1), cards[0]];
}

/**
 * Deal one board: `pairCount` pairs through `loadPairSet`, two cards per pair,
 * shuffled. A deal that lands two by two would open the board solved, so it is
 * reshuffled; a source that keeps handing the sorted deck back gets the board
 * turned over by one instead, so the deal always terminates.
 */
export function buildDeck({
  pairs,
  pairCount,
  random = Math.random,
}: BuildDeckOptions = {}): MemoryCard[] {
  const count = clampPairCount(pairCount);
  const dealt =
    pairs === undefined
      ? loadPairSet({ count, random })
      : shuffle(pairs, random).slice(0, count);

  let order = shuffle(dealt.flatMap(cardsForPair), random);
  // A two-card board is its own pair, so there is nothing to break there.
  for (let retry = 0; order.length > 2 && isPairedOrder(order); retry += 1) {
    order = retry < MAX_RESHUFFLES ? shuffle(order, random) : rotateOnce(order);
  }
  return order;
}
