import {
  HOME_COLUMN_CELLS,
  HOME_STEP,
  RING_CELLS,
  TOKENS_PER_PLAYER,
  applyMove,
  boardGeometry,
  botChoice,
  createBoard,
  isFinished,
  legalMoves,
  rollDie,
  tokenPoint,
  winnerOf,
} from '../games/boardRules';

/**
 * The board rules, one case per line of the plan's slice 6 list.
 *
 * Boards are laid out by hand rather than played into position: a rule is a
 * claim about one board, and a hand-built board states the claim in a line.
 * `START` is recomputed here rather than imported, the way the puzzle test
 * recomputes its image list, so a change inside the rules cannot quietly move
 * the fixtures along with it.
 */

/** A token waiting in its yard. */
const YARD = -1;

/** The ring cell each player's first step sits on: half a ring apart. */
const START = { 0: 36, 1: 16 };

/** Four tokens of one owner, on the given steps. */
function tokensFor(owner, steps) {
  return steps.map((step) => ({ owner, step }));
}

/** A board whose tokens are given as two step lists, plus any overrides. */
function board(steps0, steps1, overrides = {}) {
  return {
    tokens: [...tokensFor(0, steps0), ...tokensFor(1, steps1)],
    turn: 0,
    roll: null,
    extraTurn: false,
    winner: null,
    ...overrides,
  };
}

/** How far a point is from the middle of the board. */
function distance(point) {
  return Math.hypot(point.x - 0.5, point.y - 0.5);
}

/** A repeatable random source in `[0, 1)`, enough to shake out the die range. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

it('createBoard() gives eight tokens in both yards, player 0 to roll', () => {
  const state = createBoard();

  expect(TOKENS_PER_PLAYER).toBe(4);
  expect(state.tokens).toHaveLength(8);
  expect(state.tokens.every((token) => token.step === YARD)).toBe(true);
  expect(state.tokens.map((token) => token.owner)).toEqual([
    0, 0, 0, 0, 1, 1, 1, 1,
  ]);
  expect(state.turn).toBe(0);
  expect(state.roll).toBeNull();
  expect(state.extraTurn).toBe(false);
  expect(state.winner).toBeNull();
});

it('rollDie(() => 0) is 1 and rollDie(() => 0.999) is 6, and 100 draws stay in 1 to 6', () => {
  expect(rollDie(() => 0)).toBe(1);
  expect(rollDie(() => 0.999)).toBe(6);

  const random = seeded(7);
  for (let draw = 0; draw < 100; draw++) {
    const face = rollDie(random);
    expect(Number.isInteger(face)).toBe(true);
    expect(face).toBeGreaterThanOrEqual(1);
    expect(face).toBeLessThanOrEqual(6);
  }
});

it('legalMoves is empty when roll is null', () => {
  expect(legalMoves(createBoard())).toEqual([]);
  expect(legalMoves(board([20, 21, YARD, YARD], [], { roll: null }))).toEqual(
    [],
  );
});

it('with roll 3 and every token in the yard legalMoves is empty', () => {
  const state = { ...createBoard(), roll: 3 };

  expect(legalMoves(state)).toEqual([]);
});

it('with roll 6 and every token in the yard all four can leave', () => {
  const state = { ...createBoard(), roll: 6 };

  expect(legalMoves(state).map((move) => move.tokenId)).toEqual([0, 1, 2, 3]);
});

it('legalMoves refuses the overshoot', () => {
  const steps = [43, HOME_STEP, HOME_STEP, HOME_STEP];

  expect(legalMoves(board(steps, [], { roll: 1 }))).toEqual([{ tokenId: 0 }]);
  expect(legalMoves(board(steps, [], { roll: 2 }))).toEqual([]);
});

it('applyMove returns the same reference for an illegal move', () => {
  const state = board([20, HOME_STEP, YARD, YARD], [YARD, YARD, YARD, YARD], {
    roll: 3,
  });

  // The opponent's token, a token that is already home, a token that does not
  // exist, and a board whose die has not been rolled yet.
  expect(applyMove(state, { tokenId: 4 })).toBe(state);
  expect(applyMove(state, { tokenId: 1 })).toBe(state);
  expect(applyMove(state, { tokenId: 99 })).toBe(state);
  const unrolled = { ...state, roll: null };
  expect(applyMove(unrolled, { tokenId: 0 })).toBe(unrolled);
});

it('applyMove never mutates the input state', () => {
  // A capture, so the branch that sends a token back to its yard also runs.
  const state = board([20, YARD, YARD, YARD], [1, YARD, YARD, YARD], {
    roll: 1,
  });
  const before = JSON.parse(JSON.stringify(state));

  applyMove(state, { tokenId: 0 });

  expect(state).toEqual(before);
});

it('a six sets extraTurn true and keeps the turn, while a three switches it', () => {
  const steps0 = [20, YARD, YARD, YARD];
  const steps1 = [YARD, YARD, YARD, YARD];

  const afterSix = applyMove(board(steps0, steps1, { roll: 6 }), {
    tokenId: 0,
  });
  expect(afterSix.extraTurn).toBe(true);
  expect(afterSix.turn).toBe(0);
  expect(afterSix.roll).toBeNull();

  const afterThree = applyMove(board(steps0, steps1, { roll: 3 }), {
    tokenId: 0,
  });
  expect(afterThree.extraTurn).toBe(false);
  expect(afterThree.turn).toBe(1);
  expect(afterThree.roll).toBeNull();
});

it('landing on an opponent sends that token to the yard and keeps the mover', () => {
  // Player 0 stands on cell 16 (36 + 20) and rolls a one onto cell 17, where
  // player 1's token stands (16 + 1).
  const state = board([20, YARD, YARD, YARD], [1, YARD, YARD, YARD], {
    roll: 1,
  });

  const next = applyMove(state, { tokenId: 0 });

  expect(next.tokens[0]).toEqual({ owner: 0, step: 21 });
  expect(next.tokens[4]).toEqual({ owner: 1, step: YARD });
});

it('landing on an own token does not block', () => {
  // Player 0 has tokens on cells 16 (36 + 20) and 17 (36 + 21). A one walks
  // the first onto the second: both stay on the ring, and both stay put.
  const state = board([20, 21, YARD, YARD], [], { roll: 1 });

  // The first token's landing cell already holds the second one: still legal.
  expect(legalMoves(state).map((move) => move.tokenId)).toContain(0);

  const next = applyMove(state, { tokenId: 0 });

  expect(next.tokens[0]).toEqual({ owner: 0, step: 21 });
  expect(next.tokens[1]).toEqual({ owner: 0, step: 21 });
});

it('isFinished is false with three tokens home and true with four, and winnerOf names the owner', () => {
  const three = board([HOME_STEP, HOME_STEP, HOME_STEP, 20], []);
  expect(isFinished(three)).toBe(false);
  expect(winnerOf(three)).toBeNull();

  const four = board(
    [HOME_STEP, HOME_STEP, HOME_STEP, HOME_STEP],
    [HOME_STEP, HOME_STEP, HOME_STEP, 41],
  );
  expect(isFinished(four)).toBe(true);
  expect(winnerOf(four)).toBe(0);

  // The move that gets the fourth token home is the one that finishes the game.
  const won = applyMove(
    board([HOME_STEP, HOME_STEP, HOME_STEP, 43], [], {
      roll: 1,
    }),
    { tokenId: 3 },
  );
  expect(won.winner).toBe(0);
  expect(legalMoves(won)).toEqual([]);
});

it('botChoice prefers the finishing move, then a capture, then a yard exit, then the lowest id', () => {
  // Every bot token is a step away from one of the four ranks: 7 finishes,
  // 6 captures the player's token on cell 27, 5 leaves the yard, 4 walks on.
  const steps1 = [30, YARD, 5, 38];
  const steps0 = [YARD, YARD, YARD, 31];
  const roll = 6;
  const turn = 1;

  const best = board(steps0, steps1, { roll, turn });
  expect(botChoice(best)).toEqual({ tokenId: 7 });

  const capture = board(steps0, [30, YARD, 5, HOME_STEP], { roll, turn });
  expect(botChoice(capture)).toEqual({ tokenId: 6 });

  const yardExit = board([YARD, YARD, YARD, YARD], [30, YARD, 5, HOME_STEP], {
    roll,
    turn,
  });
  expect(botChoice(yardExit)).toEqual({ tokenId: 5 });

  const anyMove = board([YARD, YARD, YARD, YARD], [30, 0, 5, HOME_STEP], {
    roll,
    turn,
  });
  expect(botChoice(anyMove)).toEqual({ tokenId: 4 });
});

it('boardGeometry() gives 72 distinct cells inside the board, each home arm closing on the middle', () => {
  const geometry = boardGeometry();
  const all = [...geometry.ring, ...geometry.home, ...geometry.yard];

  expect(geometry.ring).toHaveLength(RING_CELLS);
  expect(geometry.home).toHaveLength(16);
  expect(geometry.yard).toHaveLength(16);
  expect(all).toHaveLength(72);

  const keys = new Set(all.map((point) => `${point.x},${point.y}`));
  expect(keys.size).toBe(72);
  for (const point of all) {
    expect(point.x).toBeGreaterThanOrEqual(0);
    expect(point.x).toBeLessThanOrEqual(1);
    expect(point.y).toBeGreaterThanOrEqual(0);
    expect(point.y).toBeLessThanOrEqual(1);
  }

  for (let arm = 0; arm < 4; arm++) {
    const cells = geometry.home.slice(
      arm * HOME_COLUMN_CELLS,
      (arm + 1) * HOME_COLUMN_CELLS,
    );
    for (let index = 1; index < cells.length; index++) {
      expect(distance(cells[index])).toBeLessThan(distance(cells[index - 1]));
    }
  }

  // Every kind of token lands on the list it should: yard slot, ring cell,
  // home cell, and the middle once it is home.
  expect(tokenPoint({ owner: 0, step: YARD }, 2)).toEqual(geometry.yard[2]);
  expect(tokenPoint({ owner: 1, step: YARD }, 5)).toEqual(geometry.yard[9]);
  expect(tokenPoint({ owner: 0, step: 0 }, 0)).toEqual(geometry.ring[START[0]]);
  expect(tokenPoint({ owner: 1, step: 0 }, 4)).toEqual(geometry.ring[START[1]]);
  expect(tokenPoint({ owner: 1, step: RING_CELLS + 3 }, 4)).toEqual(
    geometry.home[7],
  );
  expect(tokenPoint({ owner: 0, step: HOME_STEP }, 0)).toEqual({
    x: 0.5,
    y: 0.5,
  });
});
