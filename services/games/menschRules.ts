/**
 * Mensch ärgere dich nicht for one child and three bots: four seats, four
 * pieces each, a 40-cell ring on an 11 x 11 grid, four home arms of four cells
 * and a die from `./dice`. Pure like the rest of `services/games/`: no React,
 * no components, no SVG imports, no I/O, nothing throws, and nothing writes
 * its input. A move that is not legal is refused by returning the state
 * reference it was given, so a caller can compare and skip the re-render.
 * `botMove` is deterministic and consumes no random source; the only
 * randomness is the seeded die roll in `rollMensch`, which defaults to the
 * app source in `services/random.ts`.
 *
 * House rules (D8 plus plan reading 5):
 * - Board: 40 ring cells clockwise from (0,0) on an 11 x 11 grid, start cells
 *   at the four corners `START_INDEX = [0, 10, 20, 30]`. A piece's `pos` is
 *   relative to its own start: `-1` in the yard, `0..39` on the ring
 *   (`ringIndexFor(seat, pos)` maps it onto `RING_CELLS`), `40..43` in the
 *   seat's home arm (`HOME_CELLS[seat]`, the fourth cell is the goal).
 * - Roll: 6 brings a piece out of the yard onto its start cell and grants
 *   another roll; a non-six passes the turn after the move; three sixes in a
 *   row lose the turn with no move. The die belongs to the seat to move:
 *   `turn` advances only when a move is applied (non-six) or on the third
 *   six, never at a plain roll, because `legalMoves` and `botMove` both read
 *   the pieces of `state.turn`. A non-six roll clears the six streak so a
 *   fresh run of sixes needs three new rolls.
 * - Landing: a target beyond the goal is illegal (exact landing required), a
 *   move may not land on an own piece and may not pass over an own piece in
 *   the home arm; landing on an opponent on the ring sends that opponent back
 *   to its yard. Own pieces stack on the goal cell, which is how four pieces
 *   come home.
 * - Win: the first seat with all four pieces on the goal wins and the game
 *   ends; `rolls` counts every die roll, the moves metric.
 */

import { rollDie } from './dice';
import type { DieValue } from './dice';
import { random as appRandom } from '../random';

export type MenschSeat = 0 | 1 | 2 | 3;

/** Ring cells around the board; the lap length. */
export const TRACK_SIZE = 40;

/** Pieces each seat brings home. */
export const PIECES_PER_SEAT = 4;

/** First home cell, relative to the seat's start. */
export const HOME_ENTRY = 40;

/** Last home cell, the goal. */
export const HOME_GOAL = 43;

/** Ring index of each seat's start cell. */
export const START_INDEX: readonly number[] = [0, 10, 20, 30];

/** The child's seat; seats 1 to 3 are the bots. */
export const HUMAN: MenschSeat = 0;

/** Side of the logical board grid. */
export const MENSCH_GRID = 11;

/** One cell on the logical board grid. */
export interface MenschCell {
  row: number;
  col: number;
}

/**
 * The 40 perimeter cells of the grid, clockwise from (0,0): across the top
 * row, down the right column, back along the bottom row and up the left
 * column. Consecutive entries, including the wrap, are edge-adjacent.
 */
function buildRing(): MenschCell[] {
  const cells: MenschCell[] = [];
  for (let col = 0; col < MENSCH_GRID; col += 1) {
    cells.push({ row: 0, col });
  }
  for (let row = 1; row < MENSCH_GRID; row += 1) {
    cells.push({ row, col: MENSCH_GRID - 1 });
  }
  for (let col = MENSCH_GRID - 2; col >= 0; col -= 1) {
    cells.push({ row: MENSCH_GRID - 1, col });
  }
  for (let row = MENSCH_GRID - 2; row >= 1; row -= 1) {
    cells.push({ row, col: 0 });
  }
  return cells;
}

export const RING_CELLS: readonly MenschCell[] = buildRing();

/**
 * Four straight home arms of four cells, one per seat, all interior and
 * disjoint from the ring. `HOME_CELLS[seat][0]` sits beside the ring cell
 * before that seat's start, and `HOME_CELLS[seat][3]` is the goal cell.
 */
export const HOME_CELLS: readonly (readonly MenschCell[])[] = [
  [
    { row: 1, col: 1 },
    { row: 1, col: 2 },
    { row: 1, col: 3 },
    { row: 1, col: 4 },
  ],
  [
    { row: 1, col: 9 },
    { row: 2, col: 9 },
    { row: 3, col: 9 },
    { row: 4, col: 9 },
  ],
  [
    { row: 9, col: 9 },
    { row: 9, col: 8 },
    { row: 9, col: 7 },
    { row: 9, col: 6 },
  ],
  [
    { row: 9, col: 1 },
    { row: 8, col: 1 },
    { row: 7, col: 1 },
    { row: 6, col: 1 },
  ],
];

/** A seat's roll that reaches this many sixes in a row loses the turn. */
const SIX_LIMIT = 3;

/** Seats on the board, in turn order. */
const SEAT_COUNT = 4;

export interface MenschPiece {
  id: number;
  seat: MenschSeat;
  /** `-1` yard, `0..39` ring relative to the start, `40..43` home arm. */
  pos: number;
}

export interface MenschState {
  pieces: MenschPiece[];
  turn: MenschSeat;
  die: DieValue | null;
  /** Consecutive sixes in the current turn. */
  sixes: number;
  winner: MenschSeat | null;
  /** Total dice rolls, the moves metric. */
  rolls: number;
}

export interface MenschMove {
  pieceId: number;
  steps: number;
}

function nextSeat(seat: MenschSeat): MenschSeat {
  return ((seat + 1) % SEAT_COUNT) as MenschSeat;
}

/** Sixteen pieces, four per seat, all in their yards; seat 0 to roll. */
export function newMensch(): MenschState {
  const pieces: MenschPiece[] = [];
  for (let seat = 0; seat < SEAT_COUNT; seat += 1) {
    for (let i = 0; i < PIECES_PER_SEAT; i += 1) {
      pieces.push({
        id: seat * PIECES_PER_SEAT + i,
        seat: seat as MenschSeat,
        pos: -1,
      });
    }
  }
  return {
    pieces,
    turn: HUMAN,
    die: null,
    sixes: 0,
    winner: null,
    rolls: 0,
  };
}

/** The ring index a seat's relative position `pos` (`0..39`) sits on. */
export function ringIndexFor(seat: MenschSeat, pos: number): number {
  return (START_INDEX[seat] + pos) % TRACK_SIZE;
}

/** True when one of `seat`'s pieces stands on relative position `pos`. */
function ownAt(
  pieces: readonly MenschPiece[],
  seat: MenschSeat,
  pos: number,
): boolean {
  return pieces.some((piece) => piece.seat === seat && piece.pos === pos);
}

/** The opponent piece standing on ring index `index`, if any. */
function opponentOnRing(
  pieces: readonly MenschPiece[],
  seat: MenschSeat,
  index: number,
): MenschPiece | undefined {
  return pieces.find(
    (piece) =>
      piece.seat !== seat &&
      piece.pos >= 0 &&
      piece.pos < HOME_ENTRY &&
      ringIndexFor(piece.seat, piece.pos) === index,
  );
}

/**
 * True when moving a piece from relative position `from` to `target` in the
 * home arm would pass over an own piece: no overtaking in home.
 */
function homePathBlocked(
  pieces: readonly MenschPiece[],
  seat: MenschSeat,
  from: number,
  target: number,
): boolean {
  for (let pos = Math.max(from + 1, HOME_ENTRY); pos < target; pos += 1) {
    if (ownAt(pieces, seat, pos)) {
      return true;
    }
  }
  return false;
}

/**
 * Rolls the die for the seat to move, adding one to `rolls`. A roll with a
 * die already showing, or on a finished game, returns the state unchanged. Three sixes in a row pass the turn with no move; otherwise the
 * die is set for the same seat, keeping the six streak on a 6 and clearing it
 * on any other face. The turn itself passes when the move is applied.
 */
export function rollMensch(
  state: MenschState,
  source: () => number = appRandom,
): MenschState {
  if (state.winner !== null || state.die !== null) {
    return state;
  }
  const die = rollDie(source);
  const rolls = state.rolls + 1;
  if (die === 6) {
    const sixes = state.sixes + 1;
    if (sixes >= SIX_LIMIT) {
      return {
        ...state,
        rolls,
        die: null,
        sixes: 0,
        turn: nextSeat(state.turn),
      };
    }
    return { ...state, rolls, die, sixes };
  }
  return { ...state, rolls, die, sixes: 0 };
}

/**
 * Every legal move for the seat to move with the die showing, in piece id
 * order and each step equal to the die. A yard piece comes out only on a 6,
 * into its start cell. Otherwise the target is `pos + die`: it must not pass
 * the goal, must not hold an own piece unless it is the goal cell where own
 * pieces stack, and may not pass over an own piece in the home arm. A ring
 * target holding an opponent is a capture, legal here and resolved by
 * `applyMove`.
 */
export function legalMoves(state: MenschState): MenschMove[] {
  if (state.die === null || state.winner !== null) {
    return [];
  }
  const seat = state.turn;
  const die = state.die;
  const moves: MenschMove[] = [];
  for (const piece of state.pieces) {
    if (piece.seat !== seat) {
      continue;
    }
    if (piece.pos === -1) {
      if (die !== 6 || ownAt(state.pieces, seat, 0)) {
        continue;
      }
      moves.push({ pieceId: piece.id, steps: die });
      continue;
    }
    const target = piece.pos + die;
    if (target > HOME_GOAL) {
      continue;
    }
    if (target !== HOME_GOAL && ownAt(state.pieces, seat, target)) {
      continue;
    }
    if (
      target >= HOME_ENTRY &&
      homePathBlocked(state.pieces, seat, piece.pos, target)
    ) {
      continue;
    }
    moves.push({ pieceId: piece.id, steps: die });
  }
  return moves;
}

/**
 * Applies a move from `legalMoves` and returns a new state; an illegal move
 * returns the state reference it was given. A capture sends the opponent on
 * the target ring cell back to its yard. All four pieces on the goal set
 * `winner`. Otherwise a 6 keeps the turn, with the die cleared for a reroll
 * and the six streak kept; any other face passes the turn and clears the
 * streak.
 */
export function applyMove(state: MenschState, move: MenschMove): MenschState {
  const accepted = legalMoves(state).some(
    (entry) => entry.pieceId === move.pieceId && entry.steps === move.steps,
  );
  if (!accepted || state.die === null) {
    return state;
  }
  const seat = state.turn;
  const die = state.die;
  const moving = state.pieces.find((piece) => piece.id === move.pieceId);
  if (!moving) {
    return state;
  }
  const target = moving.pos === -1 ? 0 : moving.pos + die;
  let pieces = state.pieces.map((piece) =>
    piece.id === move.pieceId ? { ...piece, pos: target } : { ...piece },
  );
  if (target < HOME_ENTRY) {
    const index = ringIndexFor(seat, target);
    pieces = pieces.map((piece) => {
      if (piece.seat === seat || piece.pos < 0 || piece.pos >= HOME_ENTRY) {
        return piece;
      }
      return ringIndexFor(piece.seat, piece.pos) === index
        ? { ...piece, pos: -1 }
        : piece;
    });
  }
  const home = pieces.filter(
    (piece) => piece.seat === seat && piece.pos === HOME_GOAL,
  ).length;
  if (home === PIECES_PER_SEAT) {
    return { ...state, pieces, die: null, sixes: 0, winner: seat };
  }
  if (die === 6) {
    return { ...state, pieces, die: null };
  }
  return { ...state, pieces, die: null, sixes: 0, turn: nextSeat(seat) };
}

/**
 * Ends a turn that has no legal move: only when a die is showing, the game
 * is unfinished and `legalMoves` is empty. Clears the die and the six streak
 * and passes the turn; any other state is returned unchanged.
 */
export function skipTurn(state: MenschState): MenschState {
  if (state.die === null || state.winner !== null) {
    return state;
  }
  if (legalMoves(state).length > 0) {
    return state;
  }
  return { ...state, die: null, sixes: 0, turn: nextSeat(state.turn) };
}

/** True when landing on relative `target` would capture an opponent. */
function isCapture(
  state: MenschState,
  seat: MenschSeat,
  target: number,
): boolean {
  if (target >= HOME_ENTRY) {
    return false;
  }
  return (
    opponentOnRing(state.pieces, seat, ringIndexFor(seat, target)) !== undefined
  );
}

/** Lexicographic comparison of two rank tuples; positive means `a` wins. */
function compareRanks(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return a[i] - b[i];
    }
  }
  return 0;
}

/**
 * The bot's move for `seat`, or `null` when it is not that seat's turn, no
 * die is showing, the game is finished or `legalMoves` is empty. It ranks the
 * same `legalMoves` a child sees: bring a piece out, then capture, then enter
 * home, then the piece with the highest `pos`, ties by `pieceId` ascending.
 * Deterministic: no die and no random source.
 */
export function botMove(
  state: MenschState,
  seat: MenschSeat,
): MenschMove | null {
  if (state.winner !== null || state.turn !== seat || state.die === null) {
    return null;
  }
  const die = state.die;
  const moves = legalMoves(state);
  let best: MenschMove | null = null;
  let bestRank: readonly number[] | null = null;
  for (const move of moves) {
    const piece = state.pieces.find((entry) => entry.id === move.pieceId);
    if (!piece) {
      continue;
    }
    const target = piece.pos === -1 ? 0 : piece.pos + die;
    const rank = [
      piece.pos === -1 ? 1 : 0,
      isCapture(state, seat, target) ? 1 : 0,
      target >= HOME_ENTRY ? 1 : 0,
      piece.pos,
      -piece.id,
    ];
    if (bestRank === null || compareRanks(rank, bestRank) > 0) {
      best = move;
      bestRank = rank;
    }
  }
  return best;
}
