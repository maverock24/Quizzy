/**
 * Deutsche Dame on 8x8: twelve men a side on the dark squares of the three
 * nearest ranks, a man stepping one square diagonally forward, capture
 * compulsory (Schlagzwang), a started capture sequence run to its end, a man
 * crowned on reaching the far rank, and a Dame that flies any distance and must
 * land immediately behind the man she takes.
 *
 * Four points the German sources dispute, settled here and named so a reader
 * meets the choice instead of inferring it:
 *
 * 1. A man steps forward only, but **captures in all four diagonal
 *    directions**. The source-backed reading is forward-only capture; the
 *    owner's call is both ways.
 * 2. **The player chooses freely** among capture sequences. No longest-capture
 *    obligation: that rule belongs to Internationale Dame.
 * 3. **A man is not taken twice in one sequence.** The only explicit German
 *    rule is the 10x10 one; the 8x8 sources are silent, so this follows it.
 * 4. **A capturing Dame lands on the square immediately behind her victim**,
 *    not anywhere further along the same diagonal.
 *
 * **No draw rule ships.** No 8x8 German source defines a no-progress or
 * repetition draw, so none is claimed: the side to move with no legal move
 * loses, and the state carries no draw field.
 *
 * `0` is the child, white, on the bottom three ranks and moving towards row 0.
 * `1` is the bot, black, at the top and moving towards row 7. Row 0 is the far
 * rank and column 0 the left file; dark squares are the playable ones, so a
 * dark square sits bottom left.
 *
 * A capture sequence is applied **one jump at a time**, and the victims stay on
 * the board, marked by `state.chain.taken`, until the sequence ends. A square
 * in `taken` is vacated for the purpose of finding continuations: it neither
 * blocks a flying Dame nor can be taken again.
 *
 * Pure like the rest of `services/games/`: no randomness (there is no die in
 * this game), no I/O, nothing throws, and nothing writes its input, so an undo
 * snapshot taken before `moved` still equals the position afterwards. A move
 * that is not legal is refused by returning the state reference it was given,
 * so a caller can compare and skip the re-render.
 */

/** The two sides of the board. `0` moves first and is the child's. */
export type PlayerId = 0 | 1;

/** Files and ranks. */
export const BOARD_SIZE = 8;

/** Men each side starts with, on three ranks of four dark squares. */
export const MEN_PER_SIDE = 12;

/** A point on the board. Row 0 is the far rank, column 0 the left file. */
export interface Square {
  row: number;
  col: number;
}

/** A man, or a Dame once `dame` is true. `id` is stable across moves. */
export interface Piece {
  id: number;
  owner: PlayerId;
  row: number;
  col: number;
  dame: boolean;
}

/** One legal move: which piece, where it lands, and the men it takes. */
export interface Move {
  pieceId: number;
  to: Square;
  /** Empty on a quiet move. */
  captures: Square[];
}

/** A capture sequence that is still running, and its victims so far. */
export interface Chain {
  pieceId: number;
  /** Squares of men already taken in this sequence. Vacated, not yet off the
   * board: they are removed when the sequence ends. */
  taken: Square[];
}

export interface DameState {
  pieces: Piece[];
  turn: PlayerId;
  /** The open sequence, or `null` when the side to move starts a fresh move. */
  chain: Chain | null;
  winner: PlayerId | null;
}

/** Both players, in turn order. */
const PLAYERS: readonly PlayerId[] = [0, 1];

/** The four diagonals, in a fixed order so every move list is repeatable. */
const DIAGONALS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

/** The three ranks each side's men stand on at the start. */
const HOME_RANKS: Record<PlayerId, readonly number[]> = {
  0: [5, 6, 7],
  1: [0, 1, 2],
};

/** The other side. */
function otherPlayer(player: PlayerId): PlayerId {
  return player === 0 ? 1 : 0;
}

/** The rank a man of this side is crowned on. */
function crownRow(owner: PlayerId): number {
  return owner === 0 ? 0 : BOARD_SIZE - 1;
}

/** The row delta a man of this side steps in when it does not capture. */
function forwardStep(owner: PlayerId): number {
  return owner === 0 ? -1 : 1;
}

/** True inside the board. */
function insideBoard(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

/**
 * True on the dark squares, the only playable ones, and false outside the
 * board. `(row + col) % 2 === 1` puts a dark square at the bottom left corner,
 * row 7 column 0, and a light one at the bottom right.
 */
export function isPlayable(row: number, col: number): boolean {
  return insideBoard(row, col) && (row + col) % 2 === 1;
}

/** True when two squares are the same square. */
function sameSquare(left: Square, right: Square): boolean {
  return left.row === right.row && left.col === right.col;
}

/** True when the square holds a man already taken in this sequence. */
function isTaken(taken: Square[], row: number, col: number): boolean {
  return taken.some((square) => square.row === row && square.col === col);
}

/**
 * The piece standing on a square, or `undefined`. During a capture sequence a
 * victim is still in `state.pieces` but its square is in `state.chain.taken`;
 * this reads the board as drawn, which is what the tests assert removal timing
 * against.
 */
export function pieceAt(
  state: DameState,
  row: number,
  col: number,
): Piece | undefined {
  return state.pieces.find((piece) => piece.row === row && piece.col === col);
}

/** The piece with this id, or `undefined`. */
function pieceById(pieces: Piece[], id: number): Piece | undefined {
  return pieces.find((piece) => piece.id === id);
}

/**
 * The piece standing on a square for the purpose of finding captures, which is
 * `pieceAt` with every taken square treated as vacated: a victim already taken
 * neither blocks a flying Dame nor can be taken a second time.
 */
function occupant(
  pieces: Piece[],
  taken: Square[],
  row: number,
  col: number,
): Piece | undefined {
  if (isTaken(taken, row, col)) {
    return undefined;
  }
  return pieces.find((piece) => piece.row === row && piece.col === col);
}

/** True when a piece could stand on the square: inside the board and empty. */
function isClear(
  pieces: Piece[],
  taken: Square[],
  row: number,
  col: number,
): boolean {
  return (
    insideBoard(row, col) && occupant(pieces, taken, row, col) === undefined
  );
}

/**
 * A fresh board: twelve men on the dark squares of rows 5, 6 and 7 for `0` and
 * rows 0, 1 and 2 for `1`, ids 0 to 11 then 12 to 23, the child to move, no
 * sequence open and nobody crowned.
 */
export function createBoard(): DameState {
  const pieces: Piece[] = [];
  for (const owner of PLAYERS) {
    for (const row of HOME_RANKS[owner]) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        if (!isPlayable(row, col)) {
          continue;
        }
        pieces.push({ id: pieces.length, owner, row, col, dame: false });
      }
    }
  }
  return { pieces, turn: 0, chain: null, winner: null };
}

/**
 * Every capture `piece` can make right now, with the squares in `taken` treated
 * as vacated. A man jumps one adjacent enemy, own pieces and two adjacent
 * enemies never being jumpable. A Dame walks to the first piece on the
 * diagonal and lands on the square immediately behind it.
 */
function capturesOf(piece: Piece, pieces: Piece[], taken: Square[]): Move[] {
  const moves: Move[] = [];

  for (const [rowStep, colStep] of DIAGONALS) {
    if (!piece.dame) {
      const victimRow = piece.row + rowStep;
      const victimCol = piece.col + colStep;
      const victim = occupant(pieces, taken, victimRow, victimCol);
      const landRow = piece.row + rowStep * 2;
      const landCol = piece.col + colStep * 2;
      if (victim === undefined || victim.owner === piece.owner) {
        continue;
      }
      if (!isClear(pieces, taken, landRow, landCol)) {
        continue;
      }
      moves.push({
        pieceId: piece.id,
        to: { row: landRow, col: landCol },
        captures: [{ row: victimRow, col: victimCol }],
      });
      continue;
    }

    // The flying Dame: slide to the first piece on the diagonal. What is
    // behind it decides whether there is a capture, and the landing square is
    // the square immediately behind it and no further.
    let row = piece.row + rowStep;
    let col = piece.col + colStep;
    while (insideBoard(row, col)) {
      const victim = occupant(pieces, taken, row, col);
      if (victim === undefined) {
        row += rowStep;
        col += colStep;
        continue;
      }
      if (victim.owner !== piece.owner) {
        const landRow = row + rowStep;
        const landCol = col + colStep;
        if (isClear(pieces, taken, landRow, landCol)) {
          moves.push({
            pieceId: piece.id,
            to: { row: landRow, col: landCol },
            captures: [{ row, col }],
          });
        }
      }
      break;
    }
  }

  return moves;
}

/** Every quiet move `piece` can make: a man one square forward, a Dame any
 * distance along an empty diagonal. */
function quietMovesOf(piece: Piece, pieces: Piece[]): Move[] {
  const moves: Move[] = [];
  const empty: Square[] = [];

  if (!piece.dame) {
    const row = piece.row + forwardStep(piece.owner);
    for (const colStep of [-1, 1]) {
      const col = piece.col + colStep;
      if (!isClear(pieces, empty, row, col)) {
        continue;
      }
      moves.push({ pieceId: piece.id, to: { row, col }, captures: [] });
    }
    return moves;
  }

  for (const [rowStep, colStep] of DIAGONALS) {
    let row = piece.row + rowStep;
    let col = piece.col + colStep;
    while (isClear(pieces, empty, row, col)) {
      moves.push({ pieceId: piece.id, to: { row, col }, captures: [] });
      row += rowStep;
      col += colStep;
    }
  }
  return moves;
}

/**
 * Every move the side to move can make. With a sequence open, that piece's
 * continuations and nothing else. Otherwise every capture if the side has one,
 * and every quiet move only when it has none: the two are never offered
 * together, which is Schlagzwang.
 */
export function legalMoves(state: DameState): Move[] {
  if (state.chain !== null) {
    const piece = pieceById(state.pieces, state.chain.pieceId);
    if (piece === undefined) {
      return [];
    }
    return capturesOf(piece, state.pieces, state.chain.taken);
  }

  const captures: Move[] = [];
  for (const piece of state.pieces) {
    if (piece.owner !== state.turn) {
      continue;
    }
    captures.push(...capturesOf(piece, state.pieces, []));
  }
  if (captures.length > 0) {
    return captures;
  }

  const quiet: Move[] = [];
  for (const piece of state.pieces) {
    if (piece.owner !== state.turn) {
      continue;
    }
    quiet.push(...quietMovesOf(piece, state.pieces));
  }
  return quiet;
}

/** The distinct piece ids `legalMoves` can move, which is what the screen dims
 * the rest of the side against. */
export function movablePieceIds(state: DameState): number[] {
  const ids: number[] = [];
  for (const move of legalMoves(state)) {
    if (!ids.includes(move.pieceId)) {
      ids.push(move.pieceId);
    }
  }
  return ids;
}

/**
 * The board after one step of a sequence, or after one whole quiet move. A
 * move that is not in `legalMoves` is refused by returning `state` itself.
 *
 * A man landing on its crowning rank becomes a Dame at once and the move ends
 * there, even with a jump left. Otherwise the victims stay on the board while a
 * further jump exists for this piece, and are removed together with the turn
 * handed over once none does.
 */
export function moved(state: DameState, move: Move): DameState {
  const chosen = legalMoves(state).find(
    (candidate) =>
      candidate.pieceId === move.pieceId && sameSquare(candidate.to, move.to),
  );
  if (chosen === undefined) {
    return state;
  }
  const mover = pieceById(state.pieces, chosen.pieceId);
  if (mover === undefined) {
    return state;
  }

  const crowned = !mover.dame && chosen.to.row === crownRow(mover.owner);
  const placed: Piece = {
    id: mover.id,
    owner: mover.owner,
    row: chosen.to.row,
    col: chosen.to.col,
    dame: mover.dame || crowned,
  };
  const pieces = state.pieces.map((piece) =>
    piece.id === placed.id ? placed : piece,
  );
  const taken = [...(state.chain?.taken ?? []), ...chosen.captures];

  // A quiet move never opens a sequence, so a jump is what asks for one.
  const continues =
    chosen.captures.length > 0 && capturesOf(placed, pieces, taken).length > 0;
  if (!crowned && continues) {
    return {
      pieces,
      turn: state.turn,
      chain: { pieceId: placed.id, taken },
      winner: null,
    };
  }

  const settled: DameState = {
    pieces: pieces.filter((piece) => !isTaken(taken, piece.row, piece.col)),
    turn: otherPlayer(state.turn),
    chain: null,
    winner: null,
  };
  return { ...settled, winner: winnerOf(settled) };
}

/**
 * The side that has won, or `null`. The side to move with no legal move has
 * lost, which covers both "no men left" and "blocked", and is `null` while a
 * sequence is open because nobody is stuck mid-move. There is no draw.
 */
export function winnerOf(state: DameState): PlayerId | null {
  if (state.chain !== null) {
    return null;
  }
  return legalMoves(state).length === 0 ? otherPlayer(state.turn) : null;
}

/** True once one side has won. */
export function isFinished(state: DameState): boolean {
  return winnerOf(state) !== null;
}

/** How badly the bot wants a move: low is best. */
const RANK_CROWNING = 0;
const RANK_TAKE_DAME = 1;
const RANK_TAKE_MAN = 2;
const RANK_ADVANCE = 3;

/** What one move is worth to the bot. */
function moveRank(state: DameState, move: Move): number {
  const mover = pieceById(state.pieces, move.pieceId);
  if (mover === undefined) {
    return RANK_ADVANCE;
  }
  // A crowning step outranks every capture-less move, and it is checked before
  // the quiet return below or it would be ranked as an ordinary advance.
  if (!mover.dame && move.to.row === crownRow(mover.owner)) {
    return RANK_CROWNING;
  }
  if (move.captures.length === 0) {
    return RANK_ADVANCE;
  }
  const takesDame = move.captures.some((square) => {
    const victim = pieceAt(state, square.row, square.col);
    return victim !== undefined && victim.dame;
  });
  return takesDame ? RANK_TAKE_DAME : RANK_TAKE_MAN;
}

/**
 * The bot's move, or `null` when it has none. It reads the same `legalMoves` a
 * child does and ranks crowning over taking a Dame over taking a man over
 * advancing, keeping the first of equal rank, so the same position always
 * gives the same move: there is no die and no random source in this game.
 */
export function botChoice(state: DameState): Move | null {
  const moves = legalMoves(state);
  if (moves.length === 0) {
    return null;
  }

  let best = moves[0];
  for (const move of moves) {
    if (moveRank(state, move) < moveRank(state, best)) {
      best = move;
    }
  }
  return best;
}
