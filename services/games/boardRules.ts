/**
 * Mensch ärgere dich nicht, the family variant the screen states in one line: a
 * six to leave the yard, a six rolls again, landing on an opponent sends that
 * token back to its yard, own tokens never block, the home column takes the
 * exact number, and four tokens home wins.
 *
 * Two players share one device: `0` is the human, `1` is the bot. A board is a
 * query (`legalMoves`) and an apply (`applyMove`), the pair
 * `services/multiplayerRules.ts:60-91` already uses, so the bot and the tests
 * share one definition of a legal move.
 *
 * Pure like the rest of `services/games/`: nothing throws and nothing writes its
 * input. A move that is not legal is refused by returning the state reference
 * it was given, so a caller can compare and skip the re-render.
 */

/** The two sides of the board. `0` moves first and is the human's. */
export type PlayerId = 0 | 1;

/** Tokens each player races home. */
export const TOKENS_PER_PLAYER = 4;

/** Cells around the ring: one lap for every token. */
export const RING_CELLS = 40;

/** Cells in one home column, the four before the goal. */
export const HOME_COLUMN_CELLS = 4;

/** The step a token sits on once it is home: past the ring and its column. */
export const HOME_STEP = 44;

/** Cells along one edge of the drawn board, ring plus interior. */
export const GRID_CELLS = 11;

/** A token's place in the race, counted from its own player's start cell. */
export interface Token {
  owner: PlayerId;
  /** `-1` in the yard, `0..RING_CELLS-1` on the ring, `RING_CELLS..HOME_STEP-1`
   * in the home column, `HOME_STEP` home. */
  step: number;
}

/** One legal move: which token, and nothing else. The die is in the state. */
export interface Move {
  tokenId: number;
}

export interface BoardState {
  /** Eight tokens: the first four are player 0's, so ids 0 to 3 and 4 to 7. */
  tokens: Token[];
  turn: PlayerId;
  /** The die showing, or `null` when the player still has to roll. */
  roll: number | null;
  /** True when the last roll was a six, so the same player moves again. */
  extraTurn: boolean;
  /** Set once one player has all four tokens home. */
  winner: PlayerId | null;
}

/** A point on the drawn board, normalized into `0..1` on both axes. */
export interface Point {
  x: number;
  y: number;
}

/** Both players, in turn order. */
const PLAYERS: readonly PlayerId[] = [0, 1];

/** A token waiting in its yard. */
const YARD_STEP = -1;

/** Faces on the die. */
const DIE_FACES = 6;

/** The roll that leaves the yard and grants another turn. */
const SIX = 6;

/** The ring cell each player starts on, half a ring apart: the middle of the
 * left edge for player 0 and of the right edge for player 1, one cell past
 * their own home column. A lap therefore ends on the ring cell that touches
 * the arm, so a token never jumps back across the board to reach home. */
const START_CELLS: Record<PlayerId, number> = { 0: 36, 1: 16 };

/** Which of the four drawn home arms each player's column is. */
export const HOME_ARM_OF: Record<PlayerId, number> = { 0: 0, 1: 1 };

/** Which of the four drawn yard blocks each player's tokens start in. */
export const YARD_BLOCK_OF: Record<PlayerId, number> = { 0: 0, 1: 2 };

/** The other side, for a roll that hands the turn over. */
function otherPlayer(player: PlayerId): PlayerId {
  return player === 0 ? 1 : 0;
}

/** The ring cell a token stands on, or `null` when it is not on the ring. */
function ringCellOf(token: Token): number | null {
  if (token.step < 0 || token.step >= RING_CELLS) {
    return null;
  }
  return (START_CELLS[token.owner] + token.step) % RING_CELLS;
}

/** The owner with all four tokens home, or `null` while nobody has finished. */
function finishedOwner(tokens: Token[]): PlayerId | null {
  for (const owner of PLAYERS) {
    const home = tokens.filter(
      (token) => token.owner === owner && token.step === HOME_STEP,
    ).length;
    if (home === TOKENS_PER_PLAYER) {
      return owner;
    }
  }
  return null;
}

/** A fresh board: both yards full, the human to roll, no die showing. */
export function createBoard(): BoardState {
  const tokens: Token[] = [];
  for (const owner of PLAYERS) {
    for (let token = 0; token < TOKENS_PER_PLAYER; token++) {
      tokens.push({ owner, step: YARD_STEP });
    }
  }
  return { tokens, turn: 0, roll: null, extraTurn: false, winner: null };
}

/**
 * One die, 1 to 6 inclusive. The random source is injected so a test can seed
 * it; a source that answers outside `[0, 1)` still gets a real face, because
 * the game cannot show a seven.
 */
export function rollDie(random: () => number = Math.random): number {
  const face = Math.floor(random() * DIE_FACES) + 1;
  if (!Number.isFinite(face)) {
    return 1;
  }
  return Math.min(Math.max(face, 1), DIE_FACES);
}

/**
 * Every move the player whose turn it is can make with the die showing. Empty
 * when nothing has been rolled yet or the game is over. A token in the yard
 * needs a six; a token on the ring or in its home column needs the target to
 * land on or before the goal, which is what makes the home column exact.
 */
export function legalMoves(state: BoardState): Move[] {
  const roll = state.roll;
  if (roll === null || state.winner !== null) {
    return [];
  }

  const moves: Move[] = [];
  state.tokens.forEach((token, tokenId) => {
    if (token.owner !== state.turn) {
      return;
    }
    if (token.step < 0) {
      if (roll === SIX) {
        moves.push({ tokenId });
      }
      return;
    }
    if (token.step >= HOME_STEP) {
      return;
    }
    if (token.step + roll <= HOME_STEP) {
      moves.push({ tokenId });
    }
  });
  return moves;
}

/**
 * The board after one move. A move that is not in `legalMoves` is refused by
 * returning the state itself: an opponent's token, a token with nowhere to go,
 * or a tap that arrives after the turn changed. A legal move advances the
 * token, sends any opponent standing on the same ring cell back to its yard,
 * and either keeps the turn on a six or hands it over.
 */
export function applyMove(state: BoardState, move: Move): BoardState {
  const roll = state.roll;
  const isLegal = legalMoves(state).some(
    (candidate) => candidate.tokenId === move.tokenId,
  );
  if (roll === null || !isLegal) {
    return state;
  }

  const advanced = state.tokens.map((token, tokenId) => {
    if (tokenId !== move.tokenId) {
      return token;
    }
    return {
      owner: token.owner,
      step: token.step < 0 ? 0 : token.step + roll,
    };
  });
  const mover = advanced[move.tokenId];
  const landing = ringCellOf(mover);

  // Landing on an opponent sends it back to its yard. Own tokens share a cell.
  const tokens = advanced.map((token) => {
    if (token.owner === mover.owner || landing === null) {
      return token;
    }
    return ringCellOf(token) === landing
      ? { owner: token.owner, step: YARD_STEP }
      : token;
  });

  return {
    tokens,
    turn: roll === SIX ? state.turn : otherPlayer(state.turn),
    roll: null,
    extraTurn: roll === SIX,
    winner: finishedOwner(tokens),
  };
}

/** True once one player has all four tokens home. */
export function isFinished(state: BoardState): boolean {
  return winnerOf(state) !== null;
}

/** The player who finished, read from the tokens rather than the stored field. */
export function winnerOf(state: BoardState): PlayerId | null {
  return finishedOwner(state.tokens);
}

/** How badly a legal move is wanted: low is good. */
function moveRank(state: BoardState, move: Move): number {
  const roll = state.roll ?? 0;
  const token = state.tokens[move.tokenId];
  const target = token.step < 0 ? 0 : token.step + roll;
  if (target === HOME_STEP) {
    return 0;
  }
  const landing = ringCellOf({ owner: token.owner, step: target });
  const captures =
    landing !== null &&
    state.tokens.some(
      (other) => other.owner !== token.owner && ringCellOf(other) === landing,
    );
  if (captures) {
    return 1;
  }
  return token.step < 0 ? 2 : 3;
}

/**
 * The bot's move, or `null` when it has none. It finishes a token when it can,
 * then captures, then leaves the yard, and otherwise takes the lowest token id,
 * so a bot turn is the same rules a person plays with, only decided.
 */
export function botChoice(state: BoardState): Move | null {
  const moves = legalMoves(state);
  if (moves.length === 0) {
    return null;
  }

  return moves.reduce((best, move) => {
    const rank = moveRank(state, move);
    const bestRank = moveRank(state, best);
    if (rank !== bestRank) {
      return rank < bestRank ? move : best;
    }
    return move.tokenId < best.tokenId ? move : best;
  });
}

/** Where one cell of the `GRID_CELLS` grid sits, at the centre of the cell. */
function pointAt(row: number, col: number): Point {
  return {
    x: (col + 0.5) / GRID_CELLS,
    y: (row + 0.5) / GRID_CELLS,
  };
}

/** The middle row and column of the grid, and the last index on it. */
const CENTRE = (GRID_CELLS - 1) / 2;
const LAST = GRID_CELLS - 1;

/** The 40 ring cells, walked clockwise from the top left corner. */
function ringPoints(): Point[] {
  const points: Point[] = [];
  for (let col = 0; col <= LAST; col++) {
    points.push(pointAt(0, col));
  }
  for (let row = 1; row <= LAST; row++) {
    points.push(pointAt(row, LAST));
  }
  for (let col = LAST - 1; col >= 0; col--) {
    points.push(pointAt(LAST, col));
  }
  for (let row = LAST - 1; row >= 1; row--) {
    points.push(pointAt(row, 0));
  }
  return points;
}

/**
 * The four home arms, each running from beside the ring to one cell short of
 * the middle, so every cell is closer to the centre than the one before. Arms
 * 0 and 1 belong to players 0 and 1; arms 2 and 3 are the empty quarters a
 * four-player board draws, kept so the board looks like the game it is.
 */
function homePoints(): Point[] {
  const points: Point[] = [];
  for (let offset = 1; offset <= HOME_COLUMN_CELLS; offset++) {
    points.push(pointAt(CENTRE, offset));
  }
  for (let offset = 1; offset <= HOME_COLUMN_CELLS; offset++) {
    points.push(pointAt(CENTRE, LAST - offset));
  }
  for (let offset = 1; offset <= HOME_COLUMN_CELLS; offset++) {
    points.push(pointAt(offset, CENTRE));
  }
  for (let offset = 1; offset <= HOME_COLUMN_CELLS; offset++) {
    points.push(pointAt(LAST - offset, CENTRE));
  }
  return points;
}

/** Which cells of the grid each corner's 2x2 yard block covers. */
const YARD_BLOCKS: { rows: number[]; cols: number[] }[] = [
  { rows: [1, 2], cols: [1, 2] },
  { rows: [1, 2], cols: [LAST - 2, LAST - 1] },
  { rows: [LAST - 2, LAST - 1], cols: [LAST - 2, LAST - 1] },
  { rows: [LAST - 2, LAST - 1], cols: [1, 2] },
];

/**
 * The four yard blocks, four cells each: player 0's in the top left corner and
 * player 1's in the bottom right, with the two empty quarters between them.
 */
function yardPoints(): Point[] {
  const points: Point[] = [];
  for (const block of YARD_BLOCKS) {
    for (const row of block.rows) {
      for (const col of block.cols) {
        points.push(pointAt(row, col));
      }
    }
  }
  return points;
}

/** Where a token sits: up its own home arm, or the middle once it is home. */
function homePoint(owner: PlayerId, step: number): Point {
  if (step >= HOME_STEP) {
    return pointAt(CENTRE, CENTRE);
  }
  const arm = HOME_ARM_OF[owner];
  const offset = arm * HOME_COLUMN_CELLS + (step - RING_CELLS);
  return homePoints()[offset] ?? pointAt(CENTRE, CENTRE);
}

/**
 * The board's cells as normalized points, so the screen multiplies each one by
 * its measured side: 40 ring, 16 home-column and 16 yard cells, 72 in all.
 */
export function boardGeometry(): {
  ring: Point[];
  home: Point[];
  yard: Point[];
} {
  return { ring: ringPoints(), home: homePoints(), yard: yardPoints() };
}

/**
 * The normalized point one token is drawn at. It maps a token onto the lists
 * `boardGeometry()` returns, so no cell arithmetic lives in a component: the
 * yard slot is the token's place in its own block, the ring cell is its step
 * counted from its player's start, the home cell is its arm, and a token that
 * is home sits in the middle.
 */
export function tokenPoint(token: Token, tokenId: number): Point {
  const geometry = boardGeometry();
  if (token.step < 0) {
    const block = YARD_BLOCK_OF[token.owner] * TOKENS_PER_PLAYER;
    const slot = tokenId % TOKENS_PER_PLAYER;
    return geometry.yard[block + slot] ?? pointAt(CENTRE, CENTRE);
  }
  if (token.step >= RING_CELLS) {
    return homePoint(token.owner, token.step);
  }
  return geometry.ring[ringCellOf(token) ?? 0] ?? pointAt(CENTRE, CENTRE);
}
