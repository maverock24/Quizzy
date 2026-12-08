/**
 * The word memory board's deck: eight words dealt as sixteen cards, one a
 * photograph of the thing and one the word printed. The two cards of a pair
 * share a `pairId`, which is the word itself.
 *
 * Pure like the rest of `services/games/`. Nothing here throws and nothing
 * writes its input: a silly pair count is clamped, a random source that never
 * moves anything still gets a board that is not already solved, and the source
 * is injected so a test can deal the same board twice.
 */

import { random as appRandom } from '../random';
import { PHOTO_WORDS } from './englishWords';
import { MEMORY_PAIR_COUNT } from './memoryDeck';

/** How often a deal is retried before the board is turned over by hand. */
const MAX_RESHUFFLES = 3;

/** Which side of a pair a card shows. */
export type WordMemoryFace = 'photo' | 'word';

/** One card. The two cards that match each other share a `pairId`. */
export interface WordMemoryCard {
  id: string;
  /**
   * The word, and the whole of the match: two records carrying the same word
   * would deal two pairs that show the same thing and still cannot match, which
   * is why `englishWords` is checked for duplicate words.
   */
  pairId: string;
  /** The word this card prints on its word face, and names on either face. */
  word: string;
  image: number;
  /** Which face it draws: the photograph, or the word. */
  kind: WordMemoryFace;
}

/**
 * What the deck needs from a word: what it prints and what it shows. Narrower
 * than `EnglishWord`, so a test can deal a board from stand-ins with no content
 * file, and the bundled records satisfy it as they are.
 */
export interface WordPairSource {
  word: string;
  image: number;
}

export interface BuildWordDeckOptions {
  /** Words to deal from. Omitted deals from the bundled thirty-six. */
  words?: readonly WordPairSource[];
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
 * Fisher-Yates over a copy, the same step `services/games/memoryDeck.ts` takes:
 * the index is drawn forwards, so a source that never moves anything leaves the
 * array it was handed alone, and the draw is clamped into the array so a source
 * that answers exactly 1 cannot read past the end.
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

/** One photograph and its printed word, both carrying the same image. */
function cardsForPair(entry: WordPairSource): WordMemoryCard[] {
  return [
    {
      id: `${entry.word}-photo`,
      pairId: entry.word,
      word: entry.word,
      image: entry.image,
      kind: 'photo',
    },
    {
      id: `${entry.word}-word`,
      pairId: entry.word,
      word: entry.word,
      image: entry.image,
      kind: 'word',
    },
  ];
}

/** True when the pairs sit two by two, so one sweep down the board wins. */
function isPairedOrder(cards: WordMemoryCard[]): boolean {
  return cards.every(
    (card, index) =>
      index % 2 === 1 || cards[index + 1]?.pairId === card.pairId,
  );
}

/** The board moved on by one card, which breaks a paired order. */
function rotateOnce(cards: WordMemoryCard[]): WordMemoryCard[] {
  return [...cards.slice(1), cards[0]];
}

/**
 * Deal one board: `pairCount` words, a photograph and a printed word for each,
 * shuffled. A deal that lands two by two would open the board solved, so it is
 * reshuffled; a source that keeps handing the sorted deck back gets the board
 * turned over by one instead, so the deal always terminates.
 */
export function buildWordDeck({
  words = PHOTO_WORDS,
  pairCount,
  random = appRandom,
}: BuildWordDeckOptions = {}): WordMemoryCard[] {
  const count = clampPairCount(pairCount);
  const dealt = shuffle(words, random).slice(0, count);

  let order = shuffle(dealt.flatMap(cardsForPair), random);
  // A two-card board is its own pair, so there is nothing to break there.
  //
  // The loop is bounded on purpose. Reshuffling and rotating can both fail to
  // break a paired order when every card shares one `pairId`, which is what a
  // duplicate word deals: the pairing is then universal and no permutation
  // helps, so an unbounded `while` would spin forever instead of returning a
  // board. Attempt the reshuffles, then one rotation, then accept the order.
  if (order.length > 2) {
    for (
      let retry = 0;
      retry < MAX_RESHUFFLES && isPairedOrder(order);
      retry += 1
    ) {
      order = shuffle(order, random);
    }
    if (isPairedOrder(order)) {
      order = rotateOnce(order);
    }
  }
  return order;
}
