/**
 * The memory board's deck: eight animal photos dealt as sixteen cards, the same
 * photo on both cards of its pair.
 *
 * Pure like the rest of `services/games/`. Nothing here throws and nothing
 * writes its input: a silly pair count is clamped, a random source that never
 * moves anything still gets a board that is not already solved, and the source
 * itself is injected so a test can deal the same board twice.
 */

import { random as appRandom } from '../random';

/** Pairs on one board: four rows of four cards on a phone. */
export const MEMORY_PAIR_COUNT = 8;

/** Cards on one board, two per pair. */
export const CARDS_PER_BOARD = MEMORY_PAIR_COUNT * 2;

/** How often a deal is retried before the board is turned over by hand. */
const MAX_RESHUFFLES = 3;

/**
 * The eight animal photographs, reached through a static `require` map because
 * React Native only resolves compile-time paths
 * (`services/games/puzzleTiles.ts:26-32`). The map only reads those files:
 * nothing in the games writes under `assets/`.
 */
export const MEMORY_PHOTOS: Record<string, number> = {
  kitten: require('../../assets/games/memory/kitten.jpg'),
  puppy: require('../../assets/games/memory/puppy.jpg'),
  rabbit: require('../../assets/games/memory/rabbit.jpg'),
  hedgehog: require('../../assets/games/memory/hedgehog.jpg'),
  fawn: require('../../assets/games/memory/fawn.jpg'),
  lamb: require('../../assets/games/memory/lamb.jpg'),
  duckling: require('../../assets/games/memory/duckling.jpg'),
  'red-panda': require('../../assets/games/memory/red-panda.jpg'),
};

/**
 * What each photo is called inside a card's accessible name. Content, not
 * interface: the same English word on a German or Finnish screen, the way the
 * pair words used to sit on a card untranslated. Nothing renders it.
 */
export const MEMORY_SUBJECTS: Record<string, string> = {
  kitten: 'kitten',
  puppy: 'puppy',
  rabbit: 'rabbit',
  hedgehog: 'hedgehog',
  fawn: 'fawn',
  lamb: 'lamb',
  duckling: 'duckling',
  'red-panda': 'red panda',
};

/** One photo a pair is dealt from: what it shows, and its bundled image. */
export interface MemoryPhoto {
  /** The name spoken for this photo, held in `MEMORY_SUBJECTS`. */
  subject: string;
  /** The `require` handle of the bundled photograph. */
  image: number;
}

/** One card. The two cards that match each other share a `pairId`. */
export interface MemoryCard {
  id: string;
  pairId: string;
  subject: string;
  image: number;
}

export interface BuildDeckOptions {
  /** Photos to deal from. Omitted deals from the bundled eight. */
  photos?: readonly MemoryPhoto[];
  /** How many pairs to deal. Clamped into `1..MEMORY_PAIR_COUNT`. */
  pairCount?: number;
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/** The photos a board deals when the caller does not name any. */
function bundledPhotos(): MemoryPhoto[] {
  return Object.keys(MEMORY_PHOTOS).map((name) => ({
    subject: MEMORY_SUBJECTS[name] ?? name,
    image: MEMORY_PHOTOS[name],
  }));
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

/** Two cards per pair: the same photo twice, so a match is a photograph. */
function cardsForPair(photo: MemoryPhoto): MemoryCard[] {
  return [
    {
      id: `${photo.subject}-1`,
      pairId: photo.subject,
      subject: photo.subject,
      image: photo.image,
    },
    {
      id: `${photo.subject}-2`,
      pairId: photo.subject,
      subject: photo.subject,
      image: photo.image,
    },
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
 * Deal one board: `pairCount` photos, both cards of a pair showing the same
 * one, shuffled. A deal that lands two by two would open the board solved, so
 * it is reshuffled; a source that keeps handing the sorted deck back gets the
 * board turned over by one instead, so the deal always terminates.
 */
export function buildDeck({
  photos,
  pairCount,
  random = appRandom,
}: BuildDeckOptions = {}): MemoryCard[] {
  const count = clampPairCount(pairCount);
  const dealt = shuffle(photos ?? bundledPhotos(), random).slice(0, count);

  let order = shuffle(dealt.flatMap(cardsForPair), random);
  // A two-card board is its own pair, so there is nothing to break there.
  //
  // Bounded on purpose, the same way `wordMemoryDeck` is: when every card
  // shares one `pairId` the pairing is universal, no permutation can break it,
  // and an unbounded `while` would spin instead of returning a board.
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
