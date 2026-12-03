import {
  PUZZLE_IMAGES,
  PUZZLE_SIZE,
  TILE_COUNT,
  isSolved,
  pickImage,
  shuffledOrder,
  sourceForTile,
  swapPieces,
} from '../games/puzzleTiles';

/**
 * A small deterministic generator, the same shape the pair-source and deck
 * tests use. A linear congruential step keeps it to one line and the same seed
 * always deals the same board.
 */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** The board before it is shuffled: slot `n` holds piece `n`. */
const SOLVED = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** The five pictures the plan names, recomputed here so the map cannot lie. */
const KNOWN_IMAGES = [
  'horse-running',
  'horse-head',
  'lake-dusk',
  'seceda',
  'mountain-lake',
];

describe('shuffledOrder', () => {
  it('shuffledOrder() deals nine slots covering every piece once', () => {
    const order = shuffledOrder();

    expect(PUZZLE_SIZE).toBe(3);
    expect(TILE_COUNT).toBe(9);
    expect(order).toHaveLength(TILE_COUNT);
    expect([...order].sort((first, second) => first - second)).toEqual(SOLVED);
  });

  it('shuffledOrder({ random: () => 0 }) is not the identity order', () => {
    const order = shuffledOrder({ random: () => 0 });

    expect(order).toHaveLength(TILE_COUNT);
    expect(order).not.toEqual(SOLVED);
  });

  it('the same seed deals the same order, a different seed a different one', () => {
    const first = shuffledOrder({ random: seeded(1) });
    const second = shuffledOrder({ random: seeded(1) });
    const other = shuffledOrder({ random: seeded(2) });

    expect(second).toEqual(first);
    expect(other).not.toEqual(first);
  });

  it('shuffledOrder deals TILE_COUNT slots, whatever board a caller asks for', () => {
    // The board is one size: `PUZZLE_SIZE`, the size `sourceForTile` bounds and
    // divides by. A size option would deal pieces that size refuses.
    expect(shuffledOrder()).toHaveLength(TILE_COUNT);
    expect(shuffledOrder({ size: 4 })).toHaveLength(TILE_COUNT);
  });

  it('every dealt slot maps to its own piece of the picture', () => {
    const order = shuffledOrder({ random: seeded(9) });
    const sources = order.map((_piece, slot) => sourceForTile(order, slot));
    const cells = sources.map(({ row, col }) => `${row},${col}`);

    expect(new Set(cells).size).toBe(TILE_COUNT);
    for (const { row, col } of sources) {
      expect(row).toBeGreaterThanOrEqual(0);
      expect(row).toBeLessThan(PUZZLE_SIZE);
      expect(col).toBeGreaterThanOrEqual(0);
      expect(col).toBeLessThan(PUZZLE_SIZE);
    }
  });
});

describe('swapPieces', () => {
  it('swapPieces(order, 0, 4) swaps exactly those two slots', () => {
    const order = [...SOLVED];
    const swapped = swapPieces(order, 0, 4);

    expect(swapped).toEqual([4, 1, 2, 3, 0, 5, 6, 7, 8]);
    // Nothing else moved, and the array handed in was not written to.
    expect(swapped.slice(1, 4)).toEqual(order.slice(1, 4));
    expect(swapped.slice(5)).toEqual(order.slice(5));
    expect(order).toEqual(SOLVED);
  });

  it('swapPieces returns a new array on a real swap', () => {
    const order = [...SOLVED];

    expect(swapPieces(order, 2, 6)).not.toBe(order);
  });

  it('swapPieces(order, -1, 4) returns the input reference unchanged', () => {
    const order = [...SOLVED];

    expect(swapPieces(order, -1, 4)).toBe(order);
    expect(swapPieces(order, 4, TILE_COUNT)).toBe(order);
    expect(order).toEqual(SOLVED);
  });

  it('swapPieces(order, 0, 0) returns the input reference unchanged', () => {
    const order = [...SOLVED];

    expect(swapPieces(order, 0, 0)).toBe(order);
  });
});

describe('isSolved', () => {
  it('isSolved is true for the identity order and false once two pieces swap', () => {
    expect(isSolved([...SOLVED])).toBe(true);
    expect(isSolved(swapPieces([...SOLVED], 0, 4))).toBe(false);
    expect(isSolved(shuffledOrder({ random: seeded(7) }))).toBe(false);
    expect(isSolved([])).toBe(false);
  });
});

describe('pickImage', () => {
  it('pickImage returns one of the five known pictures, and is seed-stable', () => {
    expect(Object.keys(PUZZLE_IMAGES).sort()).toEqual([...KNOWN_IMAGES].sort());

    const picked = pickImage({ random: seeded(3) });

    expect(KNOWN_IMAGES).toContain(picked);
    expect(pickImage({ random: seeded(3) })).toBe(picked);
  });

  it('pickImage({ exclude }) never hands back the picture it excludes', () => {
    for (const excluded of KNOWN_IMAGES) {
      const picked = pickImage({ exclude: excluded, random: seeded(3) });

      expect(KNOWN_IMAGES).toContain(picked);
      expect(picked).not.toBe(excluded);
    }
  });

  it('pickImage with a source that answers 1 still returns a picture', () => {
    expect(KNOWN_IMAGES).toContain(pickImage({ random: () => 1 }));
  });
});

describe('sourceForTile', () => {
  it('sourceForTile maps a known permutation slot to its row and column', () => {
    const order = [4, 0, 8, 2, 6, 1, 3, 7, 5];

    // Slot 6 holds piece 3, the second row and first column of the picture.
    expect(sourceForTile(order, 6)).toEqual({ row: 1, col: 0 });
    expect(sourceForTile(order, 2)).toEqual({ row: 2, col: 2 });
    expect(sourceForTile(order, 0)).toEqual({ row: 1, col: 1 });
  });
});
