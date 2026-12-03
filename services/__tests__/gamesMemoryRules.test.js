import { canFlip, isBoardSolved, isMatch } from '../games/memoryRules';

/**
 * A full sixteen-card board: cards 0 and 1 are one pair, 2 and 3 the next, and
 * so on, which is the shape `buildDeck` deals.
 */
const CARDS = Array.from({ length: 16 }, (_, index) => ({
  id: `pair-${Math.floor(index / 2)}-${index % 2}`,
  pairId: `pair-${Math.floor(index / 2)}`,
  subject: `photo-${index}`,
}));

const ALL = CARDS.map((_, index) => index);

describe('canFlip', () => {
  it('canFlip accepts a fresh index on an empty board', () => {
    expect(canFlip(CARDS, [], [], 0)).toBe(true);
    expect(canFlip(CARDS, [], [], 15)).toBe(true);
  });

  it('canFlip refuses an out-of-range index', () => {
    expect(canFlip(CARDS, [], [], -1)).toBe(false);
    expect(canFlip(CARDS, [], [], 16)).toBe(false);
  });

  it('canFlip refuses a card that is already matched', () => {
    expect(canFlip(CARDS, [], [3], 3)).toBe(false);
  });

  it('canFlip refuses a third card while two are face up', () => {
    expect(canFlip(CARDS, [0, 1], [], 2)).toBe(false);
    // And a tile that is one of the two face up cannot be flipped again.
    expect(canFlip(CARDS, [0], [], 0)).toBe(false);
  });
});

describe('isMatch', () => {
  it('isMatch is true for two cards of the same pairId', () => {
    expect(isMatch(CARDS, 0, 1)).toBe(true);
    expect(isMatch(CARDS, 14, 15)).toBe(true);
  });

  it('isMatch is false for the same index passed twice', () => {
    expect(isMatch(CARDS, 4, 4)).toBe(false);
  });

  it('isMatch is false for two cards of different pairs', () => {
    expect(isMatch(CARDS, 1, 2)).toBe(false);
  });
});

describe('isBoardSolved', () => {
  it('isBoardSolved is false for nothing matched and true only at the end', () => {
    expect(isBoardSolved([], 16)).toBe(false);
    expect(isBoardSolved(ALL.slice(0, 15), 16)).toBe(false);
    expect(isBoardSolved(ALL, 16)).toBe(true);
  });
});
