import { randomFromSeed } from '../random';
import {
  HOME_CELLS,
  HOME_ENTRY,
  HOME_GOAL,
  HUMAN,
  MENSCH_GRID,
  PIECES_PER_SEAT,
  RING_CELLS,
  START_INDEX,
  TRACK_SIZE,
  applyMove,
  botMove,
  legalMoves,
  newMensch,
  ringIndexFor,
  rollMensch,
  skipTurn,
} from '../games/menschRules';

/**
 * The Mensch rules, one case per clause of the design's D8 and plan reading 5,
 * in the plan's order. Positions are laid out by hand: a rule is a claim about
 * one position, and a hand-built position states that claim in a line. Piece
 * ids run `seat * 4 + i`, so id 0..3 is seat 0, id 4..7 is seat 1.
 */

/** A position: piece id to `pos` (`-1` yard default), plus state overrides. */
function state(posById = {}, overrides = {}) {
  const base = newMensch();
  const pieces = base.pieces.map((piece) => ({
    ...piece,
    pos: posById[piece.id] ?? -1,
  }));
  return { ...base, pieces, ...overrides };
}

/** The cell key `"row,col"` for set and membership checks. */
function key(cell) {
  return `${cell.row},${cell.col}`;
}

/** The edge distance between two cells; 1 means edge-adjacent. */
function distance(a, b) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

/** A source that answers `value` for the single die roll. */
function fixed(value) {
  return () => value;
}

/** A source that answers `0.9`, which `rollDie` maps to a 6. */
const SIX = fixed(0.9);

/** A source that answers `0`, which `rollDie` maps to a 1. */
const ONE = fixed(0);

it('newMensch starts sixteen pieces in the yards, seat zero to roll and no winner', () => {
  const start = newMensch();
  expect(PIECES_PER_SEAT).toBe(4);
  expect(HUMAN).toBe(0);
  expect(start.pieces).toHaveLength(16);
  expect(start.pieces.map((piece) => piece.id)).toEqual(
    Array.from({ length: 16 }, (_, index) => index),
  );
  expect(start.pieces.every((piece) => piece.pos === -1)).toBe(true);
  for (let seat = 0; seat < 4; seat += 1) {
    const own = start.pieces.filter((piece) => piece.seat === seat);
    expect(own).toHaveLength(4);
    expect(own.every((piece) => piece.id >= seat * 4)).toBe(true);
    expect(own.every((piece) => piece.id < seat * 4 + 4)).toBe(true);
  }
  expect(start.turn).toBe(0);
  expect(start.die).toBeNull();
  expect(start.sixes).toBe(0);
  expect(start.winner).toBeNull();
  expect(start.rolls).toBe(0);
});

it('the ring has forty unique edge-adjacent cells and the four start cells are corners', () => {
  expect(MENSCH_GRID).toBe(11);
  expect(TRACK_SIZE).toBe(40);
  expect(RING_CELLS).toHaveLength(TRACK_SIZE);
  expect(START_INDEX).toEqual([0, 10, 20, 30]);
  expect(new Set(RING_CELLS.map(key)).size).toBe(TRACK_SIZE);
  for (const cell of RING_CELLS) {
    expect(cell.row).toBeGreaterThanOrEqual(0);
    expect(cell.row).toBeLessThan(MENSCH_GRID);
    expect(cell.col).toBeGreaterThanOrEqual(0);
    expect(cell.col).toBeLessThan(MENSCH_GRID);
    const onPerimeter =
      cell.row === 0 ||
      cell.row === MENSCH_GRID - 1 ||
      cell.col === 0 ||
      cell.col === MENSCH_GRID - 1;
    expect(onPerimeter).toBe(true);
  }
  for (let index = 0; index < TRACK_SIZE; index += 1) {
    const next = (index + 1) % TRACK_SIZE;
    expect(distance(RING_CELLS[index], RING_CELLS[next])).toBe(1);
  }
  const corners = [
    { row: 0, col: 0 },
    { row: 0, col: 10 },
    { row: 10, col: 10 },
    { row: 10, col: 0 },
  ];
  START_INDEX.forEach((index, seat) => {
    expect(RING_CELLS[index]).toEqual(corners[seat]);
  });
});

it('each home arm has four unique cells, the first beside its start predecessor cell', () => {
  expect(HOME_CELLS).toHaveLength(4);
  const ringKeys = new Set(RING_CELLS.map(key));
  const armKeys = [];
  for (let seat = 0; seat < 4; seat += 1) {
    const arm = HOME_CELLS[seat];
    expect(arm).toHaveLength(4);
    armKeys.push(...arm.map(key));
    const rows = new Set(arm.map((cell) => cell.row));
    const cols = new Set(arm.map((cell) => cell.col));
    expect(rows.size === 1 || cols.size === 1).toBe(true);
    for (let index = 1; index < arm.length; index += 1) {
      expect(distance(arm[index], arm[index - 1])).toBe(1);
    }
    const predecessor =
      RING_CELLS[(START_INDEX[seat] + TRACK_SIZE - 1) % TRACK_SIZE];
    expect(distance(arm[0], predecessor)).toBe(1);
    for (const cell of arm) {
      expect(ringKeys.has(key(cell))).toBe(false);
    }
  }
  expect(new Set(armKeys).size).toBe(16);
});

it('ringIndexFor maps seat 2 start to ring 20 and wraps at 40', () => {
  expect(ringIndexFor(0, 0)).toBe(0);
  expect(ringIndexFor(2, 0)).toBe(20);
  expect(ringIndexFor(3, 0)).toBe(30);
  expect(ringIndexFor(1, 30)).toBe(0);
  expect(ringIndexFor(3, 15)).toBe(5);
  expect(ringIndexFor(0, 39)).toBe(39);
  for (let seat = 0; seat < 4; seat += 1) {
    expect(ringIndexFor(seat, 0)).toBe(START_INDEX[seat]);
  }
});

it('rollMensch sets the die from the source and counts one roll', () => {
  let draws = 0;
  const source = () => {
    draws += 1;
    return 0;
  };
  const rolled = rollMensch(newMensch(), source);
  expect(draws).toBe(1);
  expect(rolled.die).toBe(1);
  expect(rolled.rolls).toBe(1);
  expect(rolled.turn).toBe(0);
  expect(rolled.sixes).toBe(0);
  // A die already showing refuses another roll.
  expect(rollMensch(rolled, SIX)).toBe(rolled);
  const six = rollMensch(newMensch(), SIX);
  expect(six.die).toBe(6);
  expect(six.rolls).toBe(1);
  expect(six.sixes).toBe(1);
  expect(six.turn).toBe(0);
  // Two fresh sources of the same seed roll the same face.
  const seededA = rollMensch(newMensch(), randomFromSeed(7));
  const seededB = rollMensch(newMensch(), randomFromSeed(7));
  expect(seededA.die).toBe(seededB.die);
});

it('three consecutive sixes lose the turn without a move and reset the streak', () => {
  let turn = rollMensch(newMensch(), SIX);
  expect(turn.sixes).toBe(1);
  turn = applyMove(turn, { pieceId: 0, steps: 6 });
  expect(turn.pieces[0].pos).toBe(0);
  expect(turn.turn).toBe(0);
  expect(turn.sixes).toBe(1);
  turn = rollMensch(turn, SIX);
  expect(turn.sixes).toBe(2);
  turn = applyMove(turn, { pieceId: 0, steps: 6 });
  expect(turn.pieces[0].pos).toBe(6);
  expect(turn.turn).toBe(0);
  expect(turn.sixes).toBe(2);
  turn = rollMensch(turn, SIX);
  expect(turn.rolls).toBe(3);
  expect(turn.die).toBeNull();
  expect(turn.sixes).toBe(0);
  expect(turn.turn).toBe(1);
  // No move happened on the third six: no piece advanced and none may move.
  expect(turn.pieces[0].pos).toBe(6);
  expect(turn.pieces[1].pos).toBe(-1);
  expect(legalMoves(turn)).toEqual([]);
});

it('a non-six passes the turn and resets the six streak', () => {
  let turn = rollMensch(newMensch(), SIX);
  turn = applyMove(turn, { pieceId: 0, steps: 6 });
  expect(turn.sixes).toBe(1);
  expect(turn.turn).toBe(0);
  turn = rollMensch(turn, ONE);
  expect(turn.die).toBe(1);
  expect(turn.sixes).toBe(0);
  expect(turn.turn).toBe(0);
  turn = applyMove(turn, { pieceId: 0, steps: 1 });
  expect(turn.pieces[0].pos).toBe(1);
  expect(turn.turn).toBe(1);
  expect(turn.die).toBeNull();
  expect(turn.sixes).toBe(0);
});

it('legalMoves offers only a bring-out on a six for a yard piece', () => {
  expect(legalMoves(state({}, { die: 2 }))).toEqual([]);
  expect(legalMoves(state({}, { die: 5 }))).toEqual([]);
  const moves = legalMoves(state({}, { die: 6 }));
  expect(moves).toEqual([
    { pieceId: 0, steps: 6 },
    { pieceId: 1, steps: 6 },
    { pieceId: 2, steps: 6 },
    { pieceId: 3, steps: 6 },
  ]);
  // With a piece on the ring, a small die moves it and never brings one out.
  expect(legalMoves(state({ 0: 5 }, { die: 2 }))).toEqual([
    { pieceId: 0, steps: 2 },
  ]);
  // A six cannot bring a piece out onto the seat's own start cell.
  const blocked = legalMoves(state({ 0: 0 }, { die: 6 }));
  expect(blocked.some((move) => move.pieceId !== 0)).toBe(false);
  expect(blocked).toEqual([{ pieceId: 0, steps: 6 }]);
  // The die belongs to the seat to move: seat 1's yard pieces are not offered.
  expect(legalMoves(state({}, { die: 6, turn: 1 }))).toEqual([
    { pieceId: 4, steps: 6 },
    { pieceId: 5, steps: 6 },
    { pieceId: 6, steps: 6 },
    { pieceId: 7, steps: 6 },
  ]);
});

it('legalMoves requires exact landing and refuses overshooting the goal', () => {
  expect(HOME_ENTRY).toBe(40);
  expect(HOME_GOAL).toBe(43);
  expect(legalMoves(state({ 0: 41 }, { die: 2 }))).toEqual([
    { pieceId: 0, steps: 2 },
  ]);
  expect(legalMoves(state({ 0: 42 }, { die: 1 }))).toEqual([
    { pieceId: 0, steps: 1 },
  ]);
  expect(legalMoves(state({ 0: 42 }, { die: 2 }))).toEqual([]);
  expect(legalMoves(state({ 0: 43 }, { die: 1 }))).toEqual([]);
  expect(legalMoves(state({ 0: 39 }, { die: 4 }))).toEqual([
    { pieceId: 0, steps: 4 },
  ]);
  expect(legalMoves(state({ 0: 39 }, { die: 5 }))).toEqual([]);
});

it('legalMoves refuses an own piece on the target and refuses overtaking in home', () => {
  // Own piece on the target ring cell blocks the move.
  const ringBlock = legalMoves(state({ 0: 5, 1: 8 }, { die: 3 }));
  expect(ringBlock.some((move) => move.pieceId === 0)).toBe(false);
  expect(ringBlock).toEqual([{ pieceId: 1, steps: 3 }]);
  // Own piece on the target home cell blocks the move (but the goal stacks).
  const homeBlock = legalMoves(state({ 0: 40, 1: 42 }, { die: 2 }));
  expect(homeBlock).toEqual([]);
  const stacking = legalMoves(state({ 0: 42, 1: 43, 2: 43 }, { die: 1 }));
  expect(stacking).toEqual([{ pieceId: 0, steps: 1 }]);
  // Own piece in the home arm blocks passing over it.
  const overtake = legalMoves(state({ 0: 40, 1: 41 }, { die: 2 }));
  expect(overtake.some((move) => move.pieceId === 0)).toBe(false);
  expect(overtake).toEqual([{ pieceId: 1, steps: 2 }]);
  // From the ring into home, an own piece on a home cell in the path blocks.
  const entryBlock = legalMoves(state({ 0: 38, 1: 40 }, { die: 4 }));
  expect(entryBlock.some((move) => move.pieceId === 0)).toBe(false);
  expect(entryBlock).toEqual([]);
});

it('legalMoves allows an opponent target and applyMove sends it to its yard', () => {
  // Seat 0 piece 0 at 5 moves 3 to ring 8; seat 1 piece 4 at 38 sits on ring 8.
  const target = state({ 0: 5, 4: 38 }, { die: 3 });
  expect(target.pieces[4].seat).toBe(1);
  expect(ringIndexFor(1, 38)).toBe(ringIndexFor(0, 8));
  expect(legalMoves(target)).toContainEqual({ pieceId: 0, steps: 3 });
  const captured = applyMove(target, { pieceId: 0, steps: 3 });
  expect(captured.pieces[0].pos).toBe(8);
  expect(captured.pieces[4].pos).toBe(-1);
  expect(captured.turn).toBe(1);
  // A bring-out on a six also captures an opponent on the start cell.
  const start = state({ 4: 30 }, { die: 6 });
  expect(ringIndexFor(1, 30)).toBe(0);
  const out = applyMove(start, { pieceId: 0, steps: 6 });
  expect(out.pieces[0].pos).toBe(0);
  expect(out.pieces[4].pos).toBe(-1);
});

it('a six grants another roll and a non-six passes the turn', () => {
  let turn = rollMensch(newMensch(), SIX);
  expect(turn.die).toBe(6);
  turn = applyMove(turn, { pieceId: 0, steps: 6 });
  expect(turn.pieces[0].pos).toBe(0);
  expect(turn.die).toBeNull();
  expect(turn.sixes).toBe(1);
  expect(turn.turn).toBe(0);
  // The same seat rolls again and stays on the die.
  const again = rollMensch(turn, SIX);
  expect(again.turn).toBe(0);
  expect(again.die).toBe(6);
  expect(again.sixes).toBe(2);
  // A non-six move hands the turn to the next seat.
  const moved = applyMove(state({ 0: 0 }, { die: 1 }), {
    pieceId: 0,
    steps: 1,
  });
  expect(moved.pieces[0].pos).toBe(1);
  expect(moved.turn).toBe(1);
  expect(moved.die).toBeNull();
  expect(moved.sixes).toBe(0);
});

it('the fourth piece on 43 wins and later rolls and moves are refused', () => {
  const near = state({ 0: 43, 1: 43, 2: 43, 3: 42 }, { die: 1 });
  expect(legalMoves(near)).toEqual([{ pieceId: 3, steps: 1 }]);
  const won = applyMove(near, { pieceId: 3, steps: 1 });
  expect(won.winner).toBe(0);
  expect(won.pieces.filter((piece) => piece.pos === HOME_GOAL)).toHaveLength(4);
  expect(legalMoves(won)).toEqual([]);
  expect(rollMensch(won, SIX)).toBe(won);
  expect(applyMove(won, { pieceId: 3, steps: 1 })).toBe(won);
  expect(skipTurn(won)).toBe(won);
  expect(botMove(won, 0)).toBeNull();
  // Three home is not a win yet.
  const partial = applyMove(state({ 0: 43, 1: 43, 2: 43 }, { die: 6 }), {
    pieceId: 3,
    steps: 6,
  });
  expect(partial.winner).toBeNull();
  expect(partial.pieces[3].pos).toBe(0);
});

it('applyMove refuses an illegal move and skipTurn ends only an empty turn', () => {
  const open = state({ 0: 0 }, { die: 2 });
  expect(applyMove(open, { pieceId: 1, steps: 2 })).toBe(open);
  expect(applyMove(open, { pieceId: 0, steps: 3 })).toBe(open);
  expect(applyMove(open, { pieceId: 4, steps: 2 })).toBe(open);
  expect(applyMove(open, { pieceId: 99, steps: 2 })).toBe(open);
  expect(applyMove(state({}, { die: null }), { pieceId: 0, steps: 6 })).toEqual(
    state({}, { die: null }),
  );
  // skipTurn accepts a turn with a die and no legal move, never one with a move.
  expect(skipTurn(open)).toBe(open);
  const noDie = state({}, { die: null });
  expect(skipTurn(noDie)).toBe(noDie);
  // An empty turn: die 2 with every piece still in its yard.
  const stuck = state({}, { die: 2, sixes: 1 });
  expect(legalMoves(stuck)).toEqual([]);
  const skipped = skipTurn(stuck);
  expect(skipped).not.toBe(stuck);
  expect(skipped.turn).toBe(1);
  expect(skipped.die).toBeNull();
  expect(skipped.sixes).toBe(0);
  expect(skipped.rolls).toBe(0);
});

it('botMove prefers bring-out, then capture, then home entry, then the most advanced piece', () => {
  // Bring-out beats a capture on the same six.
  const outOrCapture = state({ 1: 5, 4: 1 }, { die: 6 });
  expect(ringIndexFor(1, 1)).toBe(ringIndexFor(0, 11));
  expect(legalMoves(outOrCapture)).toEqual([
    { pieceId: 0, steps: 6 },
    { pieceId: 1, steps: 6 },
    { pieceId: 2, steps: 6 },
    { pieceId: 3, steps: 6 },
  ]);
  expect(botMove(outOrCapture, 0)).toEqual({ pieceId: 0, steps: 6 });
  // Capture beats a home entry on the same six.
  const captureOrHome = state({ 0: 37, 1: 5, 2: 20, 3: 25, 4: 1 }, { die: 6 });
  expect(legalMoves(captureOrHome).map((move) => move.pieceId)).toEqual([
    0, 1, 2, 3,
  ]);
  expect(botMove(captureOrHome, 0)).toEqual({ pieceId: 1, steps: 6 });
  // Home entry beats a plain ring move.
  const homeEntry = state({ 0: 39, 1: 10 }, { die: 1 });
  expect(botMove(homeEntry, 0)).toEqual({ pieceId: 0, steps: 1 });
  // Otherwise the most advanced piece, ties by piece id ascending.
  const advanced = state({ 0: 5, 1: 20, 2: 15, 3: 12 }, { die: 2 });
  expect(botMove(advanced, 0)).toEqual({ pieceId: 1, steps: 2 });
  const tied = state({ 0: 5, 1: 5 }, { die: 2 });
  expect(botMove(tied, 0)).toEqual({ pieceId: 0, steps: 2 });
  // Deterministic: the same position gives the same move.
  expect(botMove(advanced, 0)).toEqual(botMove(advanced, 0));
});

it("botMove returns null on another seat's turn and when no move exists", () => {
  const open = state({ 0: 0 }, { die: 2 });
  expect(botMove(open, 1)).toBeNull();
  expect(botMove(open, 2)).toBeNull();
  expect(botMove(open, 0)).toEqual({ pieceId: 0, steps: 2 });
  expect(botMove(state({ 0: 0 }, { die: null }), 0)).toBeNull();
  expect(botMove(state({}, { die: 2 }), 0)).toBeNull();
  const won = state({ 0: 43, 1: 43, 2: 43, 3: 43 }, { die: 1, winner: 0 });
  expect(botMove(won, 0)).toBeNull();
  const bot = state({ 4: 0 }, { die: 2, turn: 1 });
  expect(botMove(bot, 0)).toBeNull();
  expect(botMove(bot, 1)).toEqual({ pieceId: 4, steps: 2 });
});

it('rollMensch, applyMove and skipTurn never mutate their input', () => {
  const fresh = newMensch();
  const freshCopy = JSON.parse(JSON.stringify(fresh));
  const rolled = rollMensch(fresh, SIX);
  expect(fresh).toEqual(freshCopy);
  expect(rolled).not.toBe(fresh);
  expect(rolled.pieces[0]).toEqual(fresh.pieces[0]);

  const capture = state({ 0: 5, 4: 38 }, { die: 3 });
  const captureCopy = JSON.parse(JSON.stringify(capture));
  const after = applyMove(capture, { pieceId: 0, steps: 3 });
  expect(capture).toEqual(captureCopy);
  expect(after).not.toBe(capture);
  expect(after.pieces).not.toBe(capture.pieces);

  const refused = state({ 0: 0 }, { die: 2 });
  const refusedCopy = JSON.parse(JSON.stringify(refused));
  expect(applyMove(refused, { pieceId: 4, steps: 2 })).toBe(refused);
  expect(refused).toEqual(refusedCopy);

  const stuck = state({}, { die: 2 });
  const stuckCopy = JSON.parse(JSON.stringify(stuck));
  const skipped = skipTurn(stuck);
  expect(stuck).toEqual(stuckCopy);
  expect(skipped).not.toBe(stuck);
});
