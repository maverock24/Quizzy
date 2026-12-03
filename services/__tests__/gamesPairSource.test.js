import pairContent from '../../assets/games_pairs_en.json';
import {
  allPairs,
  loadPairSet,
  PAIR_TOPICS,
  pairsForTopic,
} from '../games/pairSource';

/**
 * A small deterministic generator, because the repo has no shared seed helper.
 * A linear congruential step keeps it to one line and the same seed always
 * deals the same shuffle.
 */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('the content', () => {
  it('allPairs() has at least 60 pairs and no duplicate left-hand word', () => {
    const pairs = allPairs();
    expect(pairs.length).toBeGreaterThanOrEqual(60);

    const leftHandWords = pairs.map((pair) => pair.a);
    expect(new Set(leftHandWords).size).toBe(leftHandWords.length);
  });

  it('every pair has two different words of 1 to 12 characters', () => {
    for (const pair of allPairs()) {
      expect(pair.a).not.toBe(pair.b);
      expect(pair.a.length).toBeGreaterThan(0);
      expect(pair.b.length).toBeGreaterThan(0);
      expect(pair.a.length).toBeLessThanOrEqual(12);
      expect(pair.b.length).toBeLessThanOrEqual(12);
    }
  });

  it('no word labels two different pairs', () => {
    // A board is dealt from every topic, so a word used by two pairs can put
    // two identical tiles on one board and neither of them matches the other.
    const seen = new Map();
    for (const pair of allPairs()) {
      for (const word of [pair.a, pair.b]) {
        seen.set(word, (seen.get(word) || 0) + 1);
      }
    }

    const repeated = [...seen].filter(([, count]) => count > 1);
    expect(repeated).toEqual([]);
  });

  it('PAIR_TOPICS matches the keys of the JSON file exactly', () => {
    expect([...PAIR_TOPICS].sort()).toEqual(Object.keys(pairContent).sort());
  });
});

describe('loadPairSet', () => {
  it('deals exactly six distinct pairs when asked for six', () => {
    const dealt = loadPairSet({ count: 6, random: seeded(1) });
    expect(dealt).toHaveLength(6);

    const leftHandWords = dealt.map((pair) => pair.a);
    expect(new Set(leftHandWords).size).toBe(6);
  });

  it('deals the same six pairs in the same order for the same seed', () => {
    const first = loadPairSet({ count: 6, random: seeded(5) });
    const second = loadPairSet({ count: 6, random: seeded(5) });
    expect(second).toEqual(first);
  });

  it('loadPairSet({ count: 99, topic: food }) clamps instead of throwing', () => {
    const foodCount = pairContent.food.length;
    let dealt;
    expect(() => {
      dealt = loadPairSet({ count: 99, topic: 'food' });
    }).not.toThrow();

    // Exactly the whole topic: no padded repeat past the end of the shuffle.
    expect(dealt).toHaveLength(foodCount);
    expect(dealt.map((pair) => pair.a).sort()).toEqual(
      pairContent.food.map((pair) => pair.a).sort(),
    );
  });

  it('loadPairSet({ count: 0 }) deals nothing', () => {
    expect(loadPairSet({ count: 0 })).toEqual([]);
  });

  it('loadPairSet({ random: () => 1 }) deals no undefined pair', () => {
    // A source that answers exactly 1 draws one past the end of the array. The
    // draw is clamped, so the deal is still made of pairs.
    const dealt = loadPairSet({ count: 6, random: () => 1 });

    expect(dealt).toHaveLength(6);
    for (const pair of dealt) {
      expect(typeof pair.a).toBe('string');
      expect(typeof pair.b).toBe('string');
    }
  });
});

describe('the copy', () => {
  it('pairsForTopic with an unknown topic returns an empty array', () => {
    expect(pairsForTopic('nonsense')).toEqual([]);
  });

  it('returns a new array, and mutating it leaves allPairs() untouched', () => {
    const dealt = loadPairSet({ count: 6, random: seeded(3) });
    expect(dealt).not.toBe(allPairs());

    // A snapshot of its own: copying the pairs as well, so a loader that hands
    // back the JSON objects cannot make this comparison pass by identity.
    const before = allPairs().map((pair) => ({ ...pair }));
    dealt[0].a = 'mutated';
    dealt.push({ a: 'pushed', b: 'pushed' });

    expect(allPairs()).toEqual(before);
  });
});
