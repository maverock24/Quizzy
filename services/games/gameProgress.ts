/**
 * Best results for each solo game, and the pure merge that keeps them.
 *
 * Nothing here throws. A corrupt blob, a missing key or a nonsensical outcome
 * is refused by falling back to the empty shape, because the caller is a screen
 * on a child's device and losing a stored best result is cheaper than a crash.
 */

/**
 * The games a result can be stored under. `board` is the id Dame's
 * predecessor wrote; a stored one is still read by `parseProgress` and it is
 * never written again.
 */
export type GameId =
  | 'memory'
  | 'puzzle'
  | 'dame'
  | 'words'
  | 'spelling'
  | 'listening';

export interface GameResult {
  /** Fewest moves that finished a game, for the games that count moves. */
  bestMoves?: number;
  /**
   * Fastest finish in milliseconds, for the games that time themselves. Smaller
   * is better, and a stored zero is nonsense: a game takes some time to play.
   */
  bestTimeMs?: number;
  /**
   * Fewest tries that finished a game, for the games that count tries rather
   * than moves: spelling counts hints, listening counts wrong picks. Smaller is
   * better, and `0` is a flawless round, so it is a real best.
   */
  bestTries?: number;
  /** Best star rating reached, 0 before the first win. */
  stars: number;
  /** How many times the game has been finished. */
  plays: number;
}

/** What a finished game reports. Every field is optional. */
export interface GameOutcome {
  moves?: number;
  /** How long this round took, for the games that time themselves. */
  timeMs?: number;
  /** The round's smaller-is-better count, for the games that keep one. */
  tries?: number;
  stars?: number;
}

export type GamesProgress = Record<GameId, GameResult>;

export const GAME_IDS: readonly GameId[] = [
  'memory',
  'puzzle',
  'dame',
  'words',
  'spelling',
  'listening',
];

export const EMPTY_RESULT: GameResult = { stars: 0, plays: 0 };

export const EMPTY_PROGRESS: GamesProgress = {
  memory: emptyResult(),
  puzzle: emptyResult(),
  dame: emptyResult(),
  words: emptyResult(),
  spelling: emptyResult(),
  listening: emptyResult(),
};

function emptyResult(): GameResult {
  return { stars: 0, plays: 0 };
}

/**
 * A stored best is only usable when it is a real, positive number. Anything
 * else (a string, `NaN`, `0`, a negative count) is treated as "no best yet".
 */
function positive(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

/**
 * A stored smaller-is-better count. Unlike `positive`, `0` is a value here: it
 * is a round with no hint and no miss, which is the best a game can be played.
 * A negative, a non-finite number and a missing field are still "no best yet".
 */
function wholeNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : undefined;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

/** One stored result, with unknown fields dropped and bad values zeroed. */
function readResult(raw: unknown): GameResult {
  if (typeof raw !== 'object' || raw === null) {
    return emptyResult();
  }
  const stored = raw as Record<string, unknown>;
  const result: GameResult = {
    stars: count(stored.stars),
    plays: count(stored.plays),
  };
  const bestMoves = positive(stored.bestMoves);
  if (bestMoves !== undefined) {
    result.bestMoves = bestMoves;
  }
  const bestTimeMs = positive(stored.bestTimeMs);
  if (bestTimeMs !== undefined) {
    result.bestTimeMs = bestTimeMs;
  }
  const bestTries = wholeNumber(stored.bestTries);
  if (bestTries !== undefined) {
    result.bestTries = bestTries;
  }
  return result;
}

function readBlob(raw: string | null): Record<string, unknown> | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Reads a stored blob. Unknown keys are dropped, missing keys come back empty,
 * so a blob written by an older build stays readable.
 */
export function parseProgress(raw: string | null): GamesProgress {
  const stored = readBlob(raw);
  return {
    memory: readResult(stored?.memory),
    puzzle: readResult(stored?.puzzle),
    // A stored board result is Dame's: the game was renamed, not dropped, so a
    // child keeps the best they set under the old id.
    dame: readResult(stored?.dame ?? stored?.board),
    words: readResult(stored?.words),
    spelling: readResult(stored?.spelling),
    listening: readResult(stored?.listening),
  };
}

/**
 * Folds one finished game into a stored result. A value that is not a finite
 * number greater than zero is ignored, so a broken outcome cannot poison a
 * personal best, but the play still counts. A try count may be zero, which is
 * the best a round can be. The previous result is never written to: the
 * returned result is a new object.
 *
 * `improved` is true when any personal best was newly set or beaten, which is
 * what the reward layer pays out on.
 */
export function mergeResult(
  previous: GameResult | undefined,
  outcome: GameOutcome = {},
): { result: GameResult; improved: boolean } {
  const base = previous ?? emptyResult();
  let improved = false;

  const result: GameResult = { stars: base.stars, plays: base.plays + 1 };
  if (base.bestMoves !== undefined) {
    result.bestMoves = base.bestMoves;
  }
  if (base.bestTimeMs !== undefined) {
    result.bestTimeMs = base.bestTimeMs;
  }
  if (base.bestTries !== undefined) {
    result.bestTries = base.bestTries;
  }

  const moves = positive(outcome.moves);
  if (
    moves !== undefined &&
    (result.bestMoves === undefined || moves < result.bestMoves)
  ) {
    result.bestMoves = moves;
    improved = true;
  }

  const timeMs = positive(outcome.timeMs);
  if (
    timeMs !== undefined &&
    (result.bestTimeMs === undefined || timeMs < result.bestTimeMs)
  ) {
    result.bestTimeMs = timeMs;
    improved = true;
  }

  const tries = wholeNumber(outcome.tries);
  if (
    tries !== undefined &&
    (result.bestTries === undefined || tries < result.bestTries)
  ) {
    result.bestTries = tries;
    improved = true;
  }

  const stars = positive(outcome.stars);
  if (stars !== undefined && stars > result.stars) {
    result.stars = stars;
    improved = true;
  }

  return { result, improved };
}

/**
 * `m:ss`, with the seconds zero-padded so the label does not jump about as the
 * number changes. Absent and non-positive durations render as nothing at all.
 */
export function formatBestTime(ms: number | undefined): string {
  const value = positive(ms);
  if (value === undefined) {
    return '';
  }
  const totalSeconds = Math.floor(value / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
