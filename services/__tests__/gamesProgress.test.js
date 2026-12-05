import {
  EMPTY_PROGRESS,
  EMPTY_RESULT,
  formatBestTime,
  mergeResult,
  parseProgress,
} from '../games/gameProgress';

const GAME_IDS = ['memory', 'puzzle', 'dame', 'words', 'spelling', 'listening'];
const SORTED_GAME_IDS = [...GAME_IDS].sort();

describe('EMPTY_PROGRESS', () => {
  it('has an empty result for each game and no key beyond them', () => {
    expect(Object.keys(EMPTY_PROGRESS).sort()).toEqual(SORTED_GAME_IDS);
    for (const id of GAME_IDS) {
      expect(EMPTY_PROGRESS[id]).toEqual(EMPTY_RESULT);
    }
  });
});

describe('parseProgress', () => {
  it('returns the empty shape for a missing blob', () => {
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS);
  });

  it('keeps a partial legacy blob readable', () => {
    const parsed = parseProgress(
      JSON.stringify({ memory: { bestMoves: 14, stars: 2, plays: 3 } }),
    );
    expect(parsed.memory).toEqual({ bestMoves: 14, stars: 2, plays: 3 });
    expect(parsed.puzzle).toEqual(EMPTY_RESULT);
    expect(parsed.dame).toEqual(EMPTY_RESULT);
  });

  it('parseProgress reads a stored bestTries and drops a negative one', () => {
    const parsed = parseProgress(
      JSON.stringify({
        words: { bestTries: 0, stars: 1, plays: 2 },
        spelling: { bestTries: -4, stars: 1, plays: 2 },
        listening: { bestTries: 3, stars: 0, plays: 1 },
      }),
    );
    // Zero hints is the best possible round, so it is a stored best, not a
    // missing one. A negative count is refused rather than clamped.
    expect(parsed.words).toEqual({ bestTries: 0, stars: 1, plays: 2 });
    expect(parsed.spelling).toEqual({ stars: 1, plays: 2 });
    expect(parsed.listening).toEqual({ bestTries: 3, stars: 0, plays: 1 });
  });

  it('parseProgress keeps a stored bestTimeMs and drops a non-positive one', () => {
    const parsed = parseProgress(
      JSON.stringify({
        puzzle: { bestTimeMs: 31000, stars: 1, plays: 2 },
        memory: { bestTimeMs: 0, stars: 1, plays: 2 },
      }),
    );
    // A time of zero is not a game played: it is a broken number, so it is
    // refused rather than stored as the unbeatable best.
    expect(parsed.puzzle).toEqual({ bestTimeMs: 31000, stars: 1, plays: 2 });
    expect(parsed.memory).toEqual({ stars: 1, plays: 2 });
  });

  it('parseProgress reads a blob without a best time', () => {
    const parsed = parseProgress(
      JSON.stringify({ puzzle: { bestMoves: 12, stars: 1, plays: 1 } }),
    );
    expect(parsed.puzzle).toEqual({ bestMoves: 12, stars: 1, plays: 1 });
    expect(parsed.puzzle.bestTimeMs).toBeUndefined();
  });

  it('parseProgress migrates a stored board result into dame', () => {
    const parsed = parseProgress(
      JSON.stringify({ board: { bestMoves: 21, stars: 1, plays: 4 } }),
    );
    expect(parsed.dame).toEqual({ bestMoves: 21, stars: 1, plays: 4 });
  });

  it('parseProgress keeps a stored dame result and does not let board overwrite it', () => {
    const parsed = parseProgress(
      JSON.stringify({
        board: { bestMoves: 40, stars: 0, plays: 9 },
        dame: { bestMoves: 18, stars: 1, plays: 2 },
      }),
    );
    expect(parsed.dame).toEqual({ bestMoves: 18, stars: 1, plays: 2 });
  });

  it("parseProgress('not json at all') returns the empty shape and does not throw", () => {
    expect(() => parseProgress('not json at all')).not.toThrow();
    expect(parseProgress('not json at all')).toEqual(EMPTY_PROGRESS);
  });
});

describe('mergeResult', () => {
  it('records a first result as a new best', () => {
    const { result, improved } = mergeResult(undefined, { moves: 12 });
    expect(result).toEqual({ bestMoves: 12, stars: 0, plays: 1 });
    expect(improved).toBe(true);
  });

  it('keeps the old best when the new result is worse', () => {
    const { result, improved } = mergeResult(
      { bestMoves: 10, stars: 2, plays: 4 },
      { moves: 15 },
    );
    expect(result.bestMoves).toBe(10);
    expect(result.plays).toBe(5);
    expect(improved).toBe(false);
  });

  it('replaces the best when the new result is better', () => {
    const { result, improved } = mergeResult(
      { bestMoves: 10, stars: 2, plays: 4 },
      { moves: 8 },
    );
    expect(result.bestMoves).toBe(8);
    expect(improved).toBe(true);
  });

  it('mergeResult(prev, { moves: -3 }) leaves bestMoves untouched', () => {
    const { result } = mergeResult(
      { bestMoves: 10, stars: 2, plays: 1 },
      { moves: -3 },
    );
    expect(result.bestMoves).toBe(10);
    expect(result.plays).toBe(2);
  });

  it('does not mutate the previous result', () => {
    const previous = { bestMoves: 10, stars: 2, plays: 4 };
    const copy = { ...previous };
    mergeResult(previous, { moves: 8, stars: 3 });
    expect(previous).toEqual(copy);
  });

  it('mergeResult keeps the smaller try count and calls only a smaller one an improvement', () => {
    const better = mergeResult(
      { bestTries: 3, stars: 1, plays: 2 },
      { tries: 1 },
    );
    expect(better.result).toEqual({ bestTries: 1, stars: 1, plays: 3 });
    expect(better.improved).toBe(true);

    const same = mergeResult(
      { bestTries: 1, stars: 1, plays: 2 },
      { tries: 1 },
    );
    expect(same.result.bestTries).toBe(1);
    expect(same.improved).toBe(false);
  });

  it('mergeResult stores a try count of zero, which is the best a round can be', () => {
    const { result, improved } = mergeResult(undefined, { tries: 0 });
    expect(result).toEqual({ bestTries: 0, stars: 0, plays: 1 });
    expect(improved).toBe(true);
  });

  it('mergeResult keeps a bigger try count out of the best and still counts the play', () => {
    const { result, improved } = mergeResult(
      { bestTries: 2, stars: 1, plays: 4 },
      { tries: 5 },
    );
    expect(result.bestTries).toBe(2);
    expect(result.plays).toBe(5);
    expect(improved).toBe(false);
  });

  it('mergeResult records a first time as a new best', () => {
    const { result, improved } = mergeResult(undefined, {
      moves: 10,
      timeMs: 31000,
    });
    expect(result).toEqual({
      bestMoves: 10,
      bestTimeMs: 31000,
      stars: 0,
      plays: 1,
    });
    expect(improved).toBe(true);
  });

  it('mergeResult keeps a slower time out of the best and calls only a faster one an improvement', () => {
    const slower = mergeResult(
      { bestTimeMs: 31000, stars: 1, plays: 2 },
      { timeMs: 45000 },
    );
    expect(slower.result.bestTimeMs).toBe(31000);
    expect(slower.result.plays).toBe(3);
    expect(slower.improved).toBe(false);

    const same = mergeResult(
      { bestTimeMs: 31000, stars: 1, plays: 2 },
      { timeMs: 31000 },
    );
    expect(same.result.bestTimeMs).toBe(31000);
    expect(same.improved).toBe(false);

    const faster = mergeResult(
      { bestTimeMs: 31000, stars: 1, plays: 2 },
      { timeMs: 29000 },
    );
    expect(faster.result.bestTimeMs).toBe(29000);
    expect(faster.improved).toBe(true);
  });

  it('mergeResult drops a zero or negative time but still counts the play', () => {
    for (const timeMs of [0, -1200, Number.NaN, Number.POSITIVE_INFINITY]) {
      const { result, improved } = mergeResult(undefined, { timeMs });
      expect(result).toEqual({ stars: 0, plays: 1 });
      expect(improved).toBe(false);
    }
  });

  it('mergeResult leaves bestTimeMs alone when the outcome has no time', () => {
    const { result, improved } = mergeResult(
      { bestTimeMs: 31000, bestMoves: 12, stars: 1, plays: 2 },
      { moves: 9 },
    );
    expect(result.bestTimeMs).toBe(31000);
    expect(result.bestMoves).toBe(9);
    expect(improved).toBe(true);
  });
});

describe('formatBestTime', () => {
  it('renders minutes and zero-padded seconds', () => {
    expect(formatBestTime(31000)).toBe('0:31');
    expect(formatBestTime(60000)).toBe('1:00');
    expect(formatBestTime(125000)).toBe('2:05');
  });

  it('renders nothing for an absent or non-positive time', () => {
    expect(formatBestTime(undefined)).toBe('');
    expect(formatBestTime(0)).toBe('');
    expect(formatBestTime(-5000)).toBe('');
    expect(formatBestTime(Number.NaN)).toBe('');
  });
});
