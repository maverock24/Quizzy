/**
 * Pair content for the memory game, and the loader that deals a set of it.
 *
 * The words live in `assets/games_pairs_en.json` as content, not interface, so
 * they are neither translated nor reached through `t()`. Nothing here throws:
 * an unknown topic, a silly count or a missing random source is refused by
 * returning a defensible value, because the caller is a screen on a child's
 * device.
 */

import pairsByTopic from '@/assets/games_pairs_en.json';

/** One memory pair: two words that belong together. */
export interface Pair {
  a: string;
  b: string;
}

export interface PairSetOptions {
  /** How many pairs to deal. Clamped to what the topic holds. */
  count?: number;
  /** Topic to deal from. Omitted deals from every topic. */
  topic?: string;
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/** Pairs dealt when the caller does not ask for a count. */
export const DEFAULT_PAIR_COUNT = 6;

const CONTENT: Record<string, Pair[]> = pairsByTopic;

/** Topic names, sorted, so the loader and a picker agree on the order. */
export const PAIR_TOPICS: readonly string[] = Object.keys(CONTENT).sort();

/** Pairs are copied on the way out, so no caller can write to the JSON. */
function copyPair(pair: Pair): Pair {
  return { a: pair.a, b: pair.b };
}

/** Every pair in the content, in topic order. */
export function allPairs(): Pair[] {
  return PAIR_TOPICS.flatMap((topic) => CONTENT[topic].map(copyPair));
}

/** One topic's pairs. An unknown topic has no pairs rather than an error. */
export function pairsForTopic(topic: string): Pair[] {
  const pairs = CONTENT[topic];
  return Array.isArray(pairs) ? pairs.map(copyPair) : [];
}

/**
 * Deal `count` pairs, shuffled, from one topic or from all of them.
 *
 * Fisher-Yates over the copy `allPairs`/`pairsForTopic` already handed back, so
 * the JSON is never written to and the same seed deals the same set in the
 * same order. A count larger than the topic holds is clamped instead of
 * throwing, and a count that is not a positive number deals nothing. The draw
 * is clamped into the array, the way `memoryDeck.ts` and `puzzleTiles.ts` clamp
 * the same step, so a source that answers exactly 1 cannot read past the end
 * and deal `undefined` into a board.
 */
export function loadPairSet({
  count = DEFAULT_PAIR_COUNT,
  topic,
  random = Math.random,
}: PairSetOptions = {}): Pair[] {
  const available = topic === undefined ? allPairs() : pairsForTopic(topic);
  const wanted = Number.isFinite(count) ? Math.floor(count) : 0;
  const size = Math.min(Math.max(wanted, 0), available.length);

  for (let i = available.length - 1; i > 0; i--) {
    const drawn = Math.floor(random() * (i + 1));
    const j = Math.min(Math.max(drawn, 0), i);
    [available[i], available[j]] = [available[j], available[i]];
  }

  return available.slice(0, size);
}
