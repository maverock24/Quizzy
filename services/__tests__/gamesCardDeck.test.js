import {
  RANKS,
  SUITS,
  dealCards,
  fullDeck,
  isJoker,
  rankOf,
  rommeDeck,
  shuffleCards,
  suitOf,
} from '../games/cardDeck';

/** A linear congruential step: the same seed always deals the same order. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function idsOf(cards) {
  return cards.map((card) => card.id);
}

describe('cardDeck', () => {
  it('lists the four suits and the thirteen ranks in the canonical order', () => {
    expect(SUITS).toEqual(['C', 'S', 'H', 'D']);
    expect(RANKS).toEqual([
      'A',
      'K',
      'Q',
      'J',
      '10',
      '9',
      '8',
      '7',
      '6',
      '5',
      '4',
      '3',
      '2',
    ]);
  });

  it('builds the 52-card deck with 52 unique faces', () => {
    const deck = fullDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((card) => card.face)).size).toBe(52);
    expect(new Set(idsOf(deck)).size).toBe(52);
    expect(deck[0].face).toBe('AC');
    expect(deck[1].face).toBe('AS');
    expect(deck[4].face).toBe('KC');
    expect(deck.every((card) => card.copy === 0 && card.id === card.face)).toBe(
      true,
    );
  });

  it('builds the 110-card Rommé deck with six jokers and two copies of each face', () => {
    const deck = rommeDeck();
    expect(deck).toHaveLength(110);
    expect(new Set(idsOf(deck)).size).toBe(110);
    expect(deck.filter((card) => isJoker(card.face))).toHaveLength(6);
    const byFace = new Map();
    for (const card of deck) {
      if (isJoker(card.face)) {
        continue;
      }
      byFace.set(card.face, (byFace.get(card.face) ?? 0) + 1);
    }
    expect(byFace.size).toBe(52);
    expect([...byFace.values()].every((count) => count === 2)).toBe(true);
  });

  it('returns null from suitOf and rankOf for a joker', () => {
    expect(suitOf('1J')).toBeNull();
    expect(rankOf('1J')).toBeNull();
    expect(suitOf('2J')).toBeNull();
    expect(rankOf('2J')).toBeNull();
    expect(suitOf('AS')).toBe('S');
    expect(rankOf('AS')).toBe('A');
    expect(suitOf('10H')).toBe('H');
    expect(rankOf('10H')).toBe('10');
  });

  it('keeps the two copies of one face distinct by id', () => {
    const deck = rommeDeck();
    const aces = deck.filter((card) => card.face === 'AS');
    expect(aces.map((card) => card.id)).toEqual(['AS', 'AS#2']);
    expect(aces.map((card) => card.copy)).toEqual([0, 1]);
    const jokers = deck.filter((card) => card.face === '1J');
    expect(jokers.map((card) => card.id)).toEqual(['1J', '1J#2', '1J#3']);
  });

  it('deals exact hand sizes and returns the rest without touching the deck it was given', () => {
    const deck = fullDeck();
    const snapshot = deck.map((card) => ({ ...card }));
    const { hands, rest } = dealCards(deck, [10, 10, 10]);
    expect(hands.map((hand) => hand.length)).toEqual([10, 10, 10]);
    expect(rest).toHaveLength(22);
    expect(hands.flat()).toHaveLength(30);
    expect(idsOf([...hands.flat(), ...rest])).toEqual(idsOf(deck));
    expect(deck).toEqual(snapshot);
  });

  it('gives every card once and empty hands when the counts ask for more than the deck holds', () => {
    const deck = fullDeck();
    const { hands, rest } = dealCards(deck, [30, 30, 10]);
    expect(hands.map((hand) => hand.length)).toEqual([30, 22, 0]);
    expect(rest).toEqual([]);
    const seen = idsOf(hands.flat());
    expect(seen).toHaveLength(52);
    expect(new Set(seen).size).toBe(52);
    expect(idsOf(deck)).toEqual(idsOf(fullDeck()));
  });

  it('deals the same order twice from the same seed', () => {
    const first = shuffleCards(fullDeck(), seeded(2024));
    const second = shuffleCards(fullDeck(), seeded(2024));
    expect(idsOf(first)).toEqual(idsOf(second));
    expect(idsOf(first)).not.toEqual(idsOf(fullDeck()));
  });

  it('returns every card once even when the random source never moves', () => {
    const deck = fullDeck();
    const shuffled = shuffleCards(deck, () => 0);
    expect(shuffled).toHaveLength(52);
    expect(new Set(idsOf(shuffled)).size).toBe(52);
    expect(idsOf([...shuffled].sort())).toEqual(idsOf([...deck].sort()));
    expect(deck).toEqual(fullDeck());
  });

  it('places the jokers of the Rommé deck as three of each face', () => {
    const deck = rommeDeck();
    const oneJ = deck.filter((card) => card.face === '1J');
    const twoJ = deck.filter((card) => card.face === '2J');
    expect(oneJ.map((card) => card.id)).toEqual(['1J', '1J#2', '1J#3']);
    expect(oneJ.map((card) => card.copy)).toEqual([0, 1, 2]);
    expect(twoJ.map((card) => card.id)).toEqual(['2J', '2J#2', '2J#3']);
    expect(twoJ.map((card) => card.copy)).toEqual([0, 1, 2]);
  });
});
