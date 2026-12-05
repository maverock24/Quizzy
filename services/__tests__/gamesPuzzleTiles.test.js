import {
  PUZZLE_IMAGES,
  PUZZLE_SIZE,
  TILE_COUNT,
  drawPicture,
  drawSessionPicture,
  isSolved,
  resetSessionBag,
  shuffledOrder,
  shuffledPictures,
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
const SOLVED = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

/**
 * The sixteen pictures the board deals from, recomputed here so the map cannot
 * lie: twelve horses and four landscapes.
 */
const KNOWN_IMAGES = [
  'horse-running',
  'horse-head',
  'mare-and-foal',
  'horse-meadow',
  'snow-horses',
  'stable-horses',
  'horse-by-lake',
  'forest-horses',
  'dust-horse',
  'beach-gallop',
  'herd-field',
  'spiky-mane',
  'mountain-lake',
  'forest-falls',
  'shore-cliffs',
  'desert-dunes',
];

describe('shuffledOrder', () => {
  it('shuffledOrder() deals sixteen slots covering every piece once', () => {
    const order = shuffledOrder();

    expect(PUZZLE_SIZE).toBe(4);
    expect(TILE_COUNT).toBe(16);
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
    expect(shuffledOrder({ size: 3 })).toHaveLength(TILE_COUNT);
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

    expect(swapped).toEqual([
      4, 1, 2, 3, 0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ]);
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

describe('drawPicture', () => {
  /** Deal `count` pictures off one bag, the way the screen does it. */
  function deal(count, { bag, random }) {
    const pictures = [];
    let state = bag;
    for (let draw = 0; draw < count; draw += 1) {
      const next = drawPicture(state, { random });
      pictures.push(next.picture);
      state = next.bag;
    }
    return pictures;
  }

  it('the map holds exactly the sixteen known pictures', () => {
    expect(Object.keys(PUZZLE_IMAGES).sort()).toEqual([...KNOWN_IMAGES].sort());
  });

  it('shuffledPictures returns every picture once, and is seed-stable', () => {
    const bag = shuffledPictures({ random: seeded(3) });

    expect([...bag].sort()).toEqual([...KNOWN_IMAGES].sort());
    expect(shuffledPictures({ random: seeded(3) })).toEqual(bag);
  });

  it('sixteen consecutive draws cover all sixteen pictures without a repeat', () => {
    const pictures = deal(KNOWN_IMAGES.length, {
      bag: shuffledPictures({ random: seeded(11) }),
      random: seeded(11),
    });

    expect(pictures).toHaveLength(KNOWN_IMAGES.length);
    expect(new Set(pictures).size).toBe(KNOWN_IMAGES.length);
    for (const picture of pictures) {
      expect(KNOWN_IMAGES).toContain(picture);
    }
  });

  it('the seventeenth draw opens a fresh bag and does not repeat the sixteenth', () => {
    const random = seeded(4);
    const pictures = deal(KNOWN_IMAGES.length + 1, {
      bag: shuffledPictures({ random }),
      random,
    });

    expect(pictures[16]).not.toBe(pictures[15]);
    // The fresh bag is a whole cycle again: the next sixteen draws cover every
    // picture once, which is the rule the seam must not break.
    expect(new Set(pictures.slice(0, 16)).size).toBe(KNOWN_IMAGES.length);
    expect(KNOWN_IMAGES).toContain(pictures[16]);
  });

  it('no picture comes back within two deals of itself, over 96 deals', () => {
    // The rule the seam is built for: a picture that closes one cycle must not
    // be among the first two deals of the next, or a child sees the same photo
    // twice in three plays. Holding back only the closing picture let the one
    // dealt before it open the new cycle, a gap of 2; five seeds over six full
    // cycles so the pass is not one lucky shuffle.
    for (const seed of [17, 18, 19, 20, 21]) {
      const random = seeded(seed);
      const pictures = deal(96, {
        bag: shuffledPictures({ random }),
        random,
      });

      for (let index = 2; index < pictures.length; index += 1) {
        expect(pictures[index]).not.toBe(pictures[index - 2]);
      }
    }
  });

  it('a set of two pictures still holds the closed one back a deal', () => {
    // The shortest set where a hold-back is possible at all: the seam deals
    // the other picture, not the one just closed.
    const random = seeded(19);
    const cycle = shuffledPictures({ random }).slice(0, 2);
    const first = drawPicture(cycle, { random });
    const second = drawPicture(first.bag, { random });

    expect(second.picture).not.toBe(first.picture);
    expect(cycle).toContain(first.picture);
    expect(cycle).toContain(second.picture);
  });

  it('a source that answers exactly 1 still deals a known picture', () => {
    const dealt = drawPicture(shuffledPictures({ random: seeded(2) }), {
      random: () => 1,
    });

    expect(KNOWN_IMAGES).toContain(dealt.picture);
    // The reshuffle a deal makes on its last picture is clamped too: a source
    // that answers 1 cannot index one past the end of the set.
    const exhausted = drawPicture([], { random: () => 1 });
    expect(KNOWN_IMAGES).toContain(exhausted.picture);
    expect(exhausted.bag).toHaveLength(KNOWN_IMAGES.length - 1);
    for (const picture of exhausted.bag) {
      expect(KNOWN_IMAGES).toContain(picture);
    }
  });

  it('an exhausted bag still deals a picture and leaves a bag behind', () => {
    const dealt = drawPicture([], { random: seeded(5) });

    expect(KNOWN_IMAGES).toContain(dealt.picture);
    expect(dealt.bag).toHaveLength(KNOWN_IMAGES.length - 1);
  });

  it('a bag holding one picture still deals that picture', () => {
    // The single-picture set, which is the degenerate case: the deal has to
    // terminate and hand back the picture it was given, not `undefined`.
    expect(drawPicture(['horse-head'], { random: seeded(5) }).picture).toBe(
      'horse-head',
    );
  });

  it('a bag holding an unknown name ignores it rather than dealing it', () => {
    const dealt = drawPicture(['unicorn', 'horse-head'], {
      random: seeded(6),
    });

    expect(dealt.picture).toBe('horse-head');
    expect(dealt.bag).not.toContain('unicorn');
    for (const picture of dealt.bag) {
      expect(KNOWN_IMAGES).toContain(picture);
    }
  });
});

describe('the session bag', () => {
  afterEach(() => {
    resetSessionBag();
  });

  it('a draw after a remount deals a different picture, not the same one', () => {
    resetSessionBag();
    const first = drawSessionPicture({ random: seeded(23) });
    // A remount is a new component over the same module: the bag the first
    // visit left behind is what the second visit draws from.
    const second = drawSessionPicture({ random: seeded(23) });

    expect(second.picture).not.toBe(first.picture);
    expect(KNOWN_IMAGES).toContain(second.picture);
  });

  it('sixteen visits with a back press between them deal all sixteen before a repeat', () => {
    resetSessionBag();
    const random = seeded(29);
    const dealt = [];
    for (let visit = 0; visit < 18; visit += 1) {
      dealt.push(drawSessionPicture({ random }).picture);
    }

    expect(dealt).toHaveLength(18);
    // The first cycle is the whole set, in a shuffled order and without a
    // repeat: this is the property the screen lost when the bag was its state.
    expect(new Set(dealt.slice(0, KNOWN_IMAGES.length)).size).toBe(
      KNOWN_IMAGES.length,
    );
    // The sixteenth visit closes the cycle and the seventeenth opens the next
    // one, so the seam is not a reroll of the picture just dealt.
    expect(dealt[16]).not.toBe(dealt[15]);
  });

  it('resetSessionBag starts the session over from a full cycle', () => {
    resetSessionBag();
    const random = seeded(31);
    for (let visit = 0; visit < 4; visit += 1) {
      drawSessionPicture({ random });
    }
    resetSessionBag();

    const dealt = [];
    for (let visit = 0; visit < KNOWN_IMAGES.length; visit += 1) {
      dealt.push(drawSessionPicture({ random }).picture);
    }

    expect(new Set(dealt).size).toBe(KNOWN_IMAGES.length);
  });
});

describe('sourceForTile', () => {
  it('sourceForTile maps a known permutation slot to its row and column', () => {
    const order = [4, 0, 15, 2, 6, 1, 3, 7, 5, 8, 9, 12, 10, 11, 14, 13];

    // Slot 6 holds piece 3, the first row and last column of the picture.
    expect(sourceForTile(order, 6)).toEqual({ row: 0, col: 3 });
    // Slot 2 holds piece 15, the last row and last column.
    expect(sourceForTile(order, 2)).toEqual({ row: 3, col: 3 });
    // Slot 0 holds piece 4, the second row and first column.
    expect(sourceForTile(order, 0)).toEqual({ row: 1, col: 0 });
  });

  it('sourceForTile falls back to the top-left piece off the board', () => {
    const order = [4, 0, 15, 2, 6, 1, 3, 7, 5, 8, 9, 12, 10, 11, 14, 13];

    // A slot past the board, a piece past the board, and a piece that is not a
    // whole number: each is the top-left piece rather than an offset nowhere.
    expect(sourceForTile(order, TILE_COUNT)).toEqual({ row: 0, col: 0 });
    expect(sourceForTile([...order.slice(0, 15), 16], 15)).toEqual({
      row: 0,
      col: 0,
    });
    expect(sourceForTile([...order.slice(0, 15), 1.5], 15)).toEqual({
      row: 0,
      col: 0,
    });
  });
});
