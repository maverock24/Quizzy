import {
  BOARD_SIZE,
  MEN_PER_SIDE,
  botChoice,
  createBoard,
  isFinished,
  isPlayable,
  legalMoves,
  movablePieceIds,
  moved,
  pieceAt,
  winnerOf,
} from '../games/dameRules';

/**
 * The Dame rules, one case per clause of the design's D5, in the plan's order.
 *
 * Boards are laid out by hand rather than played into position: a rule is a
 * claim about one board, and a hand-built board states the claim in a line.
 * `position()` takes pieces as `[owner, row, col, dame]` tuples and hands out
 * ids by tuple order, so a case can name the piece it means.
 */

/** A board whose pieces are given as tuples, plus any overrides. */
function position(tuples, overrides = {}) {
  return {
    pieces: tuples.map(([owner, row, col, dame], id) => ({
      id,
      owner,
      row,
      col,
      dame: dame === true,
    })),
    turn: 0,
    chain: null,
    winner: null,
    ...overrides,
  };
}

/** The squares a move list lands on, written `row,col`, in the order offered. */
function landings(moves) {
  return moves.map((move) => `${move.to.row},${move.to.col}`);
}

it('createBoard() gives twelve men a side on the dark squares and the child to move', () => {
  const state = createBoard();

  expect(BOARD_SIZE).toBe(8);
  expect(MEN_PER_SIDE).toBe(12);
  expect(state.pieces).toHaveLength(24);
  expect(state.pieces.map((piece) => piece.id)).toEqual(
    Array.from({ length: 24 }, (_, id) => id),
  );
  expect(state.pieces.every((piece) => isPlayable(piece.row, piece.col))).toBe(
    true,
  );
  expect(state.pieces.every((piece) => piece.dame === false)).toBe(true);
  expect(
    state.pieces.filter((piece) => piece.owner === 0).map((piece) => piece.row),
  ).toEqual([5, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7, 7]);
  expect(
    state.pieces.filter((piece) => piece.owner === 1).map((piece) => piece.row),
  ).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]);
  expect(state.turn).toBe(0);
  expect(state.chain).toBeNull();
  expect(state.winner).toBeNull();
});

it('isPlayable(7, 0) is true and isPlayable(7, 1) is false, so the dark square sits bottom left', () => {
  expect(isPlayable(7, 0)).toBe(true);
  expect(isPlayable(7, 1)).toBe(false);
  expect(isPlayable(7, 7)).toBe(false);
  expect(isPlayable(0, 1)).toBe(true);
  expect(isPlayable(0, 0)).toBe(false);
  expect(isPlayable(-1, 0)).toBe(false);
  expect(isPlayable(0, 8)).toBe(false);
});

it('a man steps one square diagonally forward and never backwards', () => {
  const white = position([[0, 4, 3]]);
  expect(landings(legalMoves(white))).toEqual(['3,2', '3,4']);

  const black = position([[1, 4, 3]], { turn: 1 });
  expect(landings(legalMoves(black))).toEqual(['5,2', '5,4']);
});

it('own pieces are never jumpable and two adjacent enemies are never jumpable', () => {
  // The man at 4,3 is boxed in: its own man holds one forward square, an enemy
  // holds the other, and the enemy behind that one blocks the landing.
  const state = position([
    [0, 4, 3],
    [0, 3, 4],
    [1, 3, 2],
    [1, 2, 1],
  ]);
  const moves = legalMoves(state);

  expect(moves.filter((move) => move.captures.length > 0)).toEqual([]);
  expect(landings(moves)).toEqual(['2,3', '2,5']);
});

it('legalMoves offers only captures while a capture exists', () => {
  const state = position([
    [0, 4, 3],
    [0, 6, 1],
    [1, 3, 2],
  ]);

  expect(legalMoves(state)).toEqual([
    { pieceId: 0, to: { row: 2, col: 1 }, captures: [{ row: 3, col: 2 }] },
  ]);
});

it('a quiet step is offered again once no capture exists', () => {
  const state = position([
    [0, 4, 3],
    [0, 6, 3],
  ]);
  const moves = legalMoves(state);

  expect(moves).toHaveLength(4);
  expect(moves.every((move) => move.captures.length === 0)).toBe(true);
  expect(landings(moves)).toEqual(['3,2', '3,4', '5,2', '5,4']);
});

it('a man captures backwards as well as forwards', () => {
  const state = position([
    [0, 4, 3],
    [1, 5, 4],
  ]);

  expect(legalMoves(state)).toEqual([
    { pieceId: 0, to: { row: 6, col: 5 }, captures: [{ row: 5, col: 4 }] },
  ]);
  const after = moved(state, legalMoves(state)[0]);
  expect(pieceAt(after, 6, 5).owner).toBe(0);
  expect(pieceAt(after, 5, 4)).toBeUndefined();
});

it('a jump that leaves a second jump keeps the turn with the same piece', () => {
  const state = position([
    [0, 5, 4],
    [1, 4, 3],
    [1, 4, 1],
  ]);

  const after = moved(state, legalMoves(state)[0]);

  expect(after.turn).toBe(0);
  expect(after.chain).toEqual({
    pieceId: 0,
    taken: [{ row: 4, col: 3 }],
  });
  expect(legalMoves(after)).toEqual([
    { pieceId: 0, to: { row: 5, col: 0 }, captures: [{ row: 4, col: 1 }] },
  ]);
});

it('moved takes the victims off the board only when the sequence ends', () => {
  const state = position([
    [0, 5, 4],
    [1, 4, 3],
    [1, 4, 1],
  ]);

  const after = moved(state, legalMoves(state)[0]);
  expect(pieceAt(after, 4, 3).owner).toBe(1);
  expect(after.pieces).toHaveLength(3);

  const ended = moved(after, legalMoves(after)[0]);
  expect(pieceAt(ended, 4, 3)).toBeUndefined();
  expect(pieceAt(ended, 4, 1)).toBeUndefined();
  expect(ended.pieces).toHaveLength(1);
  expect(ended.turn).toBe(1);
  expect(ended.chain).toBeNull();
});

it('a man may not jump the same victim twice in one sequence', () => {
  // Landing on 3,2 puts the man it just took at 4,3 back in reach: a generator
  // that forgot the taken squares would offer a jump back to 5,4 for ever.
  const state = position([
    [0, 5, 4],
    [1, 4, 3],
  ]);

  const after = moved(state, legalMoves(state)[0]);

  expect(after.chain).toBeNull();
  expect(pieceAt(after, 3, 2).owner).toBe(0);
  expect(pieceAt(after, 5, 4)).toBeUndefined();
  expect(pieceAt(after, 4, 3)).toBeUndefined();
});

it('the player may choose either of two capture sequences', () => {
  // Two ways out of 5,4: one takes two men, the other takes one. Neither is
  // compulsory, so `moved` accepts both.
  const state = position([
    [0, 5, 4],
    [1, 4, 3],
    [1, 2, 1],
    [1, 4, 5],
  ]);
  const moves = legalMoves(state);
  expect(landings(moves).sort()).toEqual(['3,2', '3,6']);

  const longer = moves.find((move) => move.to.col === 2);
  const shorter = moves.find((move) => move.to.col === 6);
  expect(moved(state, longer).chain).not.toBeNull();
  expect(moved(state, shorter)).not.toBe(state);
  expect(moved(state, shorter).chain).toBeNull();
  expect(moved(state, shorter).turn).toBe(1);
});

it('a man that reaches the far rank by a step is crowned and the turn passes', () => {
  const state = position([
    [0, 1, 2],
    [1, 0, 3],
  ]);
  const step = legalMoves(state)[0];
  expect(step).toEqual({ pieceId: 0, to: { row: 0, col: 1 }, captures: [] });

  const after = moved(state, step);

  expect(pieceAt(after, 0, 1).dame).toBe(true);
  expect(after.chain).toBeNull();
  expect(after.turn).toBe(1);
});

it('a man crowned by a jump does not jump again in the same move', () => {
  // The new Dame at 0,3 could fly down to 2,5 and take a second man. It does
  // not: crowning ends the move.
  const state = position([
    [0, 2, 1],
    [1, 1, 2],
    [1, 2, 5],
  ]);
  const jump = legalMoves(state)[0];
  expect(landings([jump])).toEqual(['0,3']);

  const after = moved(state, jump);

  expect(pieceAt(after, 0, 3).dame).toBe(true);
  expect(after.chain).toBeNull();
  expect(after.turn).toBe(1);
  expect(pieceAt(after, 1, 2)).toBeUndefined();
});

it('a dame slides any distance along a free diagonal', () => {
  const state = position([[0, 4, 3, true]]);
  const moves = legalMoves(state);

  expect(moves).toHaveLength(13);
  expect(moves.every((move) => move.captures.length === 0)).toBe(true);
  expect(landings(moves)).toContain('0,7');
  expect(landings(moves)).toContain('7,0');
  expect(landings(moves)).toContain('1,0');
  expect(landings(moves)).toContain('7,6');
});

it('a dame that can capture has no quiet moves', () => {
  const state = position([
    [0, 4, 3, true],
    [1, 2, 1],
  ]);

  expect(legalMoves(state)).toEqual([
    { pieceId: 0, to: { row: 1, col: 0 }, captures: [{ row: 2, col: 1 }] },
  ]);
});

it('a capturing dame lands on the square immediately behind the victim', () => {
  const state = position([
    [0, 6, 1, true],
    [1, 4, 3],
  ]);

  expect(legalMoves(state)).toEqual([
    { pieceId: 0, to: { row: 3, col: 4 }, captures: [{ row: 4, col: 3 }] },
  ]);
});

it('a dame keeps capturing and may change direction between jumps', () => {
  const state = position([
    [0, 6, 1, true],
    [1, 4, 3],
    [1, 1, 2],
  ]);

  const after = moved(state, legalMoves(state)[0]);
  expect(after.turn).toBe(0);
  expect(legalMoves(after)).toEqual([
    { pieceId: 0, to: { row: 0, col: 1 }, captures: [{ row: 1, col: 2 }] },
  ]);

  const ended = moved(after, legalMoves(after)[0]);
  expect(ended.chain).toBeNull();
  expect(ended.turn).toBe(1);
  expect(pieceAt(ended, 4, 3)).toBeUndefined();
  expect(pieceAt(ended, 1, 2)).toBeUndefined();
  expect(pieceAt(ended, 0, 1).owner).toBe(0);
});

it('a man may capture a dame like any man', () => {
  const state = position([
    [0, 4, 3],
    [1, 3, 2, true],
  ]);

  expect(legalMoves(state)).toEqual([
    { pieceId: 0, to: { row: 2, col: 1 }, captures: [{ row: 3, col: 2 }] },
  ]);
  const after = moved(state, legalMoves(state)[0]);
  expect(pieceAt(after, 3, 2)).toBeUndefined();
  expect(pieceAt(after, 2, 1).owner).toBe(0);
});

it('a dame blocked by an own piece takes nothing on that diagonal', () => {
  const blocked = position([
    [0, 4, 3, true],
    [0, 3, 2],
    [1, 2, 1],
  ]);
  // With the own piece in the way the flying Dame has nothing, so the only
  // capture on the board is the man at 3,2 taking the man at 2,1.
  expect(
    legalMoves(blocked).filter((move) => move.captures.length > 0),
  ).toEqual([
    { pieceId: 1, to: { row: 1, col: 0 }, captures: [{ row: 2, col: 1 }] },
  ]);

  // The same diagonal with nothing in the way: the Dame does take that man.
  const clear = position([
    [0, 4, 3, true],
    [1, 2, 1],
  ]);
  expect(legalMoves(clear)).toEqual([
    { pieceId: 0, to: { row: 1, col: 0 }, captures: [{ row: 2, col: 1 }] },
  ]);
});

it('the side to move with no legal move loses', () => {
  const state = position([[0, 4, 3]], { turn: 1 });

  expect(legalMoves(state)).toEqual([]);
  expect(winnerOf(state)).toBe(0);
  expect(isFinished(state)).toBe(true);
});

it('a side with men left but no legal move loses too, and there is no draw', () => {
  // The black man at 0,1 is walled in: both steps are held by white men and
  // neither landing beyond them is on the board or free.
  const state = position(
    [
      [1, 0, 1],
      [0, 1, 0],
      [0, 1, 2],
      [0, 2, 3],
    ],
    { turn: 1 },
  );

  expect(legalMoves(state)).toEqual([]);
  expect(winnerOf(state)).toBe(0);
  expect(Object.keys(state).sort()).toEqual([
    'chain',
    'pieces',
    'turn',
    'winner',
  ]);
});

it('moved refuses a move that is not legal by returning the state it was given', () => {
  const state = position([[0, 4, 3]]);

  expect(
    moved(state, { pieceId: 0, to: { row: 5, col: 2 }, captures: [] }),
  ).toBe(state);
  expect(
    moved(state, { pieceId: 0, to: { row: 2, col: 1 }, captures: [] }),
  ).toBe(state);
  expect(
    moved(state, { pieceId: 9, to: { row: 3, col: 2 }, captures: [] }),
  ).toBe(state);
});

it('movablePieceIds names exactly the pieces legalMoves can move', () => {
  const capturing = position([
    [0, 4, 3],
    [0, 6, 1],
    [1, 3, 2],
  ]);
  expect(movablePieceIds(capturing)).toEqual([0]);

  const stepping = position([
    [0, 4, 3],
    [0, 6, 1],
  ]);
  expect(movablePieceIds(stepping)).toEqual([0, 1]);
});

it('moved never writes the state it was given, so the undo snapshot still equals the position before the move', () => {
  const state = position([
    [0, 5, 4],
    [1, 4, 3],
    [1, 4, 1],
  ]);
  const snapshot = JSON.parse(JSON.stringify(state));

  const after = moved(state, legalMoves(state)[0]);
  expect(state).toEqual(snapshot);
  expect(after).not.toBe(state);
  expect(after.pieces).not.toBe(state.pieces);
  expect(after.pieces[0]).not.toBe(state.pieces[0]);

  const midSnapshot = JSON.parse(JSON.stringify(after));
  const ended = moved(after, legalMoves(after)[0]);
  expect(after).toEqual(midSnapshot);
  expect(ended).not.toBe(after);
});

it('botChoice takes a capture when one exists', () => {
  const state = position([
    [0, 4, 3],
    [0, 6, 3],
    [1, 3, 2],
  ]);

  expect(botChoice(state)).toEqual({
    pieceId: 0,
    to: { row: 2, col: 1 },
    captures: [{ row: 3, col: 2 }],
  });
});

it('botChoice crowns a man when it can', () => {
  // Both captures are legal. The first takes a man in the middle of the board,
  // the second crowns, and the bot takes the crown although it comes second.
  const state = position([
    [0, 6, 1],
    [1, 5, 2],
    [0, 2, 1],
    [1, 1, 2],
  ]);
  expect(landings(legalMoves(state))).toEqual(['4,3', '0,3']);

  expect(botChoice(state)).toEqual({
    pieceId: 2,
    to: { row: 0, col: 3 },
    captures: [{ row: 1, col: 2 }],
  });
});

it('botChoice prefers a crowning step over an ordinary step', () => {
  // Quiet moves only, since capture is compulsory, so a crowning step can only
  // lose this tie on rank order. Piece 0 comes first and merely advances;
  // piece 1 steps onto row 0 and crowns.
  const state = position([
    [0, 3, 2],
    [0, 1, 2],
  ]);
  expect(landings(legalMoves(state))).toEqual(['2,1', '2,3', '0,1', '0,3']);

  expect(botChoice(state)).toEqual({
    pieceId: 1,
    to: { row: 0, col: 1 },
    captures: [],
  });
});

it('botChoice is the same move for the same position, twice', () => {
  const state = position([
    [0, 4, 3],
    [1, 3, 2],
    [0, 4, 7],
    [1, 3, 6],
  ]);
  expect(legalMoves(state)).toHaveLength(2);

  const choices = Array.from({ length: 20 }, () => botChoice(state));
  const first = choices[0];
  expect(first).not.toBeNull();
  expect(
    choices.every(
      (choice) =>
        choice.pieceId === first.pieceId &&
        choice.to.row === first.to.row &&
        choice.to.col === first.to.col,
    ),
  ).toBe(true);
});

it('botChoice returns null exactly when the side to move has no legal move', () => {
  const walledIn = position(
    [
      [1, 0, 1],
      [0, 1, 0],
      [0, 1, 2],
      [0, 2, 3],
    ],
    { turn: 1 },
  );
  expect(legalMoves(walledIn)).toEqual([]);
  expect(botChoice(walledIn)).toBeNull();

  const open = position([[0, 4, 3]]);
  expect(botChoice(open)).not.toBeNull();
});
