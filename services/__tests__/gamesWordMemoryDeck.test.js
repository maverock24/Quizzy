import { MEMORY_PAIR_COUNT } from '../games/memoryDeck';
import { isMatch } from '../games/memoryRules';
import { buildWordDeck } from '../games/wordMemoryDeck';

/**
 * Eight invented words, so a case can deal a board without reading the bundled
 * content. The deck only carries `word` and `image`, so a stand-in handle is as
 * good as a `require` to it.
 */
function wordsOf(count = MEMORY_PAIR_COUNT) {
  return Array.from({ length: count }, (_unused, index) => ({
    word: `word-${index}`,
    image: index,
  }));
}

/**
 * A small deterministic generator, the same shape the other game tests use. A
 * linear congruential step keeps it to one line and the same seed always deals
 * the same board.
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

/** The two cards sharing a `pairId`, which is what a match is. */
function cardsOfPair(cards, pairId) {
  return cards.filter((card) => card.pairId === pairId);
}

describe('buildWordDeck', () => {
  it('buildWordDeck deals sixteen cards from eight words, one photo card and one word card for each', () => {
    const deck = buildWordDeck();

    expect(deck).toHaveLength(16);
    expect(new Set(deck.map((card) => card.pairId)).size).toBe(
      MEMORY_PAIR_COUNT,
    );
    for (const card of deck) {
      expect(['photo', 'word']).toContain(card.kind);
      expect(typeof card.word).toBe('string');
      // The asset transformer decides what a `require` handle is, so the deck
      // only promises that one is there.
      expect(card.image).toBeDefined();
    }
  });

  it('every pairId appears exactly twice, once as a photo and once as a word', () => {
    const deck = buildWordDeck({ random: seeded(3) });
    const pairIds = [...new Set(deck.map((card) => card.pairId))];

    expect(pairIds).toHaveLength(MEMORY_PAIR_COUNT);
    for (const pairId of pairIds) {
      const cards = cardsOfPair(deck, pairId);
      expect(cards).toHaveLength(2);
      expect(cards.map((card) => card.kind).sort()).toEqual(['photo', 'word']);
    }
  });

  it('both cards of a pair carry the same word, and only the word card prints it', () => {
    // Distinct image handles handed in, so the two cards really prove it.
    const deck = buildWordDeck({ words: wordsOf(), random: seeded(7) });

    for (const pairId of new Set(deck.map((card) => card.pairId))) {
      const cards = cardsOfPair(deck, pairId);
      expect(cards[0].word).toBe(cards[1].word);
      expect(cards[0].image).toBe(cards[1].image);
      expect(cards[0].pairId).toBe(cards[0].word);
      // The photograph is the face of one card and the printed word the other,
      // which is the whole of the game.
      const photo = cards.find((card) => card.kind === 'photo');
      const printed = cards.find((card) => card.kind === 'word');
      expect(photo.word).toBe(printed.word);
      expect(photo.kind).not.toBe(printed.kind);
    }
  });

  it('card ids are unique across the deck', () => {
    const deck = buildWordDeck({ random: seeded(4) });
    const ids = deck.map((card) => card.id);

    expect(new Set(ids).size).toBe(deck.length);
  });

  it('a word card matches its own photo card and nothing else', () => {
    const deck = buildWordDeck({ words: wordsOf(), random: seeded(6) });
    const [first, second] = [...new Set(deck.map((card) => card.pairId))];
    const photo = deck.findIndex(
      (card) => card.pairId === first && card.kind === 'photo',
    );
    const word = deck.findIndex(
      (card) => card.pairId === first && card.kind === 'word',
    );
    const stranger = deck.findIndex((card) => card.pairId === second);

    expect(isMatch(deck, photo, word)).toBe(true);
    expect(isMatch(deck, photo, stranger)).toBe(false);
    expect(isMatch(deck, word, stranger)).toBe(false);
  });

  it('the same seed deals the same board, and the board never opens paired', () => {
    const first = buildWordDeck({ random: seeded(11) });
    const second = buildWordDeck({ random: seeded(11) });
    const other = buildWordDeck({ random: seeded(12) });
    const still = buildWordDeck({ random: () => 0 });

    expect(second).toEqual(first);
    expect(other).not.toEqual(first);
    // A source that never moves anything would deal every pair two by two, so
    // the guard has to break it rather than hand over a solved board.
    expect(still).toHaveLength(16);
    expect(isPairedOrder(still)).toBe(false);
  });

  it('buildWordDeck({ pairCount: 99 }) is clamped to sixteen cards, and a random source that answers exactly 1 deals a full deck', () => {
    expect(buildWordDeck({ pairCount: 99, random: seeded(5) })).toHaveLength(
      16,
    );

    // An unclamped draw would read past the end of the array and deal
    // `undefined` as a card.
    const deck = buildWordDeck({ words: wordsOf(), random: () => 1 });
    expect(deck).toHaveLength(16);
    for (const card of deck) {
      expect(typeof card.pairId).toBe('string');
      expect(typeof card.word).toBe('string');
      expect(typeof card.image).toBe('number');
    }
    expect(isPairedOrder(deck)).toBe(false);
  });

  it('buildWordDeck({ words }) deals from the words it is handed, so a test needs no content file', () => {
    const words = wordsOf();
    const deck = buildWordDeck({ words, random: seeded(9) });

    expect(new Set(deck.map((card) => card.pairId))).toEqual(
      new Set(words.map((entry) => entry.word)),
    );
    // And a short pool is a smaller board rather than a throw.
    expect(buildWordDeck({ words: words.slice(0, 2) })).toHaveLength(4);
  });

  it('two entries with the same word deal duplicate ids and one shared pairId, which is why the content test forbids a duplicate', () => {
    // The hazard, documented: `pairId` is the word, so a duplicate word does
    // not deal two pairs, it deals four cards in one pair, and the two halves
    // of what looks like one pair carry the same id. The screen keys its tiles
    // by that id, so two records with one word are a React key collision and a
    // board a child cannot read. Only the content test prevents it.
    const deck = buildWordDeck({
      words: [
        { word: 'cat', image: 1 },
        { word: 'cat', image: 1 },
      ],
      random: seeded(2),
    });

    expect(deck).toHaveLength(4);
    expect(new Set(deck.map((card) => card.pairId))).toEqual(new Set(['cat']));
    // Two identical photographs and two identical words, and only two ids
    // between the four of them.
    expect(deck.map((card) => card.kind).sort()).toEqual([
      'photo',
      'photo',
      'word',
      'word',
    ]);
    expect(new Set(deck.map((card) => card.id)).size).toBe(2);
  });
});
