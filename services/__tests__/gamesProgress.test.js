import {
  EMPTY_PROGRESS,
  EMPTY_RESULT,
  formatBestTime,
  mergeResult,
  parseProgress,
} from '../games/gameProgress';

const GAME_IDS = ['memory', 'puzzle', 'board'];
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
    expect(parsed.board).toEqual(EMPTY_RESULT);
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
    const previous = { bestMoves: 10, bestTimeMs: 60000, stars: 2, plays: 4 };
    const copy = { ...previous };
    mergeResult(previous, { moves: 8, timeMs: 30000, stars: 3 });
    expect(previous).toEqual(copy);
  });
});

describe('formatBestTime', () => {
  it("formatBestTime(52000) is '0:52' when the seconds are a single digit", () => {
    expect(formatBestTime(52000)).toBe('0:52');
    expect(formatBestTime(60000)).toBe('1:00');
    expect(formatBestTime(undefined)).toBe('');
  });
});
