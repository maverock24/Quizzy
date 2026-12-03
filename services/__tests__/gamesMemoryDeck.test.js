import {
  CARDS_PER_BOARD,
  MEMORY_PAIR_COUNT,
  buildDeck,
} from '../games/memoryDeck';

/**
 * Eight invented photos, so a case can deal a board without reading the
 * bundled content. The deck only carries `subject` and `image`, so a stand-in
 * handle is as good as a `require` to it.
 */
function photosOf(count = MEMORY_PAIR_COUNT) {
  return Array.from({ length: count }, (_unused, index) => ({
    subject: `photo-${index}`,
    image: index,
  }));
}

/**
 * A small deterministic generator, the same shape the puzzle test uses. A linear
 * congruential step keeps it to one line and the same seed always deals the
 * same board.
 */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * True when every pair sits next to itself, which is the order a player would
 * clear in one sweep down the board. Recomputed here rather than imported, so
 * the deck's own idea of "solved" cannot vouch for itself.
 */
function isPairedOrder(cards) {
  return cards.every((card, index) => {
    const next = cards[index + 1];
    return (
      index % 2 === 1 || (next !== undefined && next.pairId === card.pairId)
    );
  });
}

describe('buildDeck', () => {
  it('buildDeck() deals sixteen cards from eight photos', () => {
    const deck = buildDeck();

    expect(CARDS_PER_BOARD).toBe(16);
    expect(MEMORY_PAIR_COUNT).toBe(8);
    expect(deck).toHaveLength(CARDS_PER_BOARD);
    expect(new Set(deck.map((card) => card.pairId)).size).toBe(
      MEMORY_PAIR_COUNT,
    );
    for (const card of deck) {
      // The asset transformer decides what a `require` handle is, so the deck
      // only promises that one is there.
      expect(card.image).toBeDefined();
      expect(typeof card.subject).toBe('string');
    }
  });

  it('every pairId appears exactly twice', () => {
    const deck = buildDeck({ random: seeded(3) });
    const counts = new Map();
    for (const card of deck) {
      counts.set(card.pairId, (counts.get(card.pairId) || 0) + 1);
    }

    expect(counts.size).toBe(MEMORY_PAIR_COUNT);
    for (const count of counts.values()) {
      expect(count).toBe(2);
    }
  });

  it('both cards of a pair show the same photo', () => {
    // Distinct image handles handed in, so the two cards really prove it.
    const deck = buildDeck({ photos: photosOf(), random: seeded(7) });
    const byPair = new Map();
    for (const card of deck) {
      byPair.set(card.pairId, [...(byPair.get(card.pairId) || []), card]);
    }

    expect(byPair.size).toBe(MEMORY_PAIR_COUNT);
    for (const cards of byPair.values()) {
      expect(cards).toHaveLength(2);
      expect(cards[0].image).toBe(cards[1].image);
      expect(cards[0].subject).toBe(cards[1].subject);
    }
  });

  it('card ids are unique across the deck', () => {
    const deck = buildDeck({ random: seeded(4) });
    const ids = deck.map((card) => card.id);

    expect(new Set(ids).size).toBe(deck.length);
  });

  it('the same seed deals the same order, a different seed a different one', () => {
    const first = buildDeck({ random: seeded(11) });
    const second = buildDeck({ random: seeded(11) });
    const other = buildDeck({ random: seeded(12) });

    expect(second).toEqual(first);
    expect(other).not.toEqual(first);
  });

  it('buildDeck({ random: () => 0 }) does not return a paired order', () => {
    const deck = buildDeck({ random: () => 0 });

    expect(deck).toHaveLength(CARDS_PER_BOARD);
    expect(isPairedOrder(deck)).toBe(false);
  });

  it('buildDeck({ pairCount: 99 }) is clamped to sixteen cards, not one hundred and ninety eight', () => {
    expect(buildDeck({ pairCount: 99, random: seeded(5) })).toHaveLength(
      CARDS_PER_BOARD,
    );
  });

  it('buildDeck({ pairCount: 0 }) deals a single pair', () => {
    const deck = buildDeck({ pairCount: 0, random: seeded(5) });

    expect(deck).toHaveLength(2);
    expect(deck[0].pairId).toBe(deck[1].pairId);
    expect(deck[0].image).toBe(deck[1].image);
  });

  it('buildDeck survives a random source that answers exactly 1', () => {
    // Photos handed in, so the deck's own shuffle is the one being dealt: an
    // unclamped draw would read `copy[8]`, which is `undefined`, and the deck
    // would then hold cards that are not cards.
    const deck = buildDeck({ photos: photosOf(), random: () => 1 });

    expect(deck).toHaveLength(CARDS_PER_BOARD);
    for (const card of deck) {
      expect(typeof card.pairId).toBe('string');
      expect(typeof card.subject).toBe('string');
      expect(typeof card.image).toBe('number');
    }
    // The dealt-order guard still holds: no pair sits next to itself.
    expect(isPairedOrder(deck)).toBe(false);
  });

  it('buildDeck({ photos }) deals from the photos it is handed, so a test needs no content file', () => {
    const photos = photosOf();
    const deck = buildDeck({ photos, random: seeded(9) });

    expect(new Set(deck.map((card) => card.pairId))).toEqual(
      new Set(photos.map((photo) => photo.subject)),
    );
    for (const card of deck) {
      const photo = photos.find((one) => one.subject === card.subject);
      expect(card.image).toBe(photo.image);
    }
  });
});
