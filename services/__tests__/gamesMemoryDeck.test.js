import {
  CARDS_PER_BOARD,
  MEMORY_PAIR_COUNT,
  buildDeck,
} from '../games/memoryDeck';

/**
 * A small deterministic generator, the same shape the pair-source test uses.
 * A linear congruential step keeps it to one line and the same seed always
 * deals the same board.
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
  it('buildDeck() returns 16 cards, two for each of eight pairs', () => {
    const deck = buildDeck();

    expect(CARDS_PER_BOARD).toBe(16);
    expect(MEMORY_PAIR_COUNT).toBe(8);
    expect(deck).toHaveLength(CARDS_PER_BOARD);
    expect(new Set(deck.map((card) => card.pairId)).size).toBe(
      MEMORY_PAIR_COUNT,
    );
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

  it('buildDeck({ random: () => 0 }) does not return the solved order', () => {
    const deck = buildDeck({ random: () => 0 });

    expect(deck).toHaveLength(CARDS_PER_BOARD);
    expect(isPairedOrder(deck)).toBe(false);
  });

  it('buildDeck({ pairCount: 99 }) is clamped to 16 cards, not 198', () => {
    expect(buildDeck({ pairCount: 99, random: seeded(5) })).toHaveLength(
      CARDS_PER_BOARD,
    );
    // The other end of the clamp: no board deals less than one pair.
    expect(buildDeck({ pairCount: 0, random: seeded(5) })).toHaveLength(2);
  });

  it('buildDeck survives a random source that answers exactly 1', () => {
    // Pairs handed in, so the deck's own shuffle is the one being dealt: an
    // unclamped draw would read `copy[16]`, which is `undefined`, and the deck
    // would then hold cards that are not cards.
    const pairs = Array.from(
      { length: MEMORY_PAIR_COUNT },
      (_unused, index) => ({ a: `a${index}`, b: `b${index}` }),
    );

    const deck = buildDeck({ pairs, random: () => 1 });

    expect(deck).toHaveLength(CARDS_PER_BOARD);
    for (const card of deck) {
      expect(typeof card.pairId).toBe('string');
      expect(typeof card.label).toBe('string');
    }
    // The dealt-order guard still holds: no pair sits next to itself.
    expect(isPairedOrder(deck)).toBe(false);
  });

  it('buildDeck({ random: () => 1 }) deals the shipped content', () => {
    // The loader shuffles the content before the deck does, so the same
    // unclamped draw there put `undefined` into the dealt pairs and this threw
    // before a board existed. Pairs handed in never reach that path.
    let deck;
    expect(() => {
      deck = buildDeck({ random: () => 1 });
    }).not.toThrow();

    expect(deck).toHaveLength(CARDS_PER_BOARD);
    for (const card of deck) {
      expect(typeof card.pairId).toBe('string');
      expect(typeof card.label).toBe('string');
    }
  });
});
