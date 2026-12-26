import {
  EMPTY_LEVELS,
  EMPTY_PROGRESS,
  EMPTY_RESULT,
  formatBestTime,
  formatProgress,
  mergeLevel,
  mergeResult,
  parseProgress,
} from '../games/gameProgress';

const GAME_IDS = [
  'memory',
  'puzzle',
  'dame',
  'words',
  'spelling',
  'listening',
  'grammar',
  'skat',
  'romme',
  'doppelkopf',
  'maumau',
  'kniffel',
  'mensch',
  'stadtlandfluss',
  'galgenmaennchen',
];
const SORTED_GAME_IDS = [...GAME_IDS].sort();

/** A blob with no results and no levels: what a child who never played has. */
const EMPTY_STATE = { results: EMPTY_PROGRESS, levels: EMPTY_LEVELS };

/** A stored level, read back the way the hook reads it. */
function storedLevels(blob) {
  return parseProgress(JSON.stringify(blob)).levels;
}

describe('EMPTY_PROGRESS', () => {
  it('has an empty result for each game and no key beyond them', () => {
    expect(Object.keys(EMPTY_PROGRESS).sort()).toEqual(SORTED_GAME_IDS);
    for (const id of GAME_IDS) {
      expect(EMPTY_PROGRESS[id]).toEqual(EMPTY_RESULT);
    }
  });
});

describe('EMPTY_LEVELS', () => {
  it('has one easy level for each game and no key beyond them', () => {
    expect(Object.keys(EMPTY_LEVELS).sort()).toEqual(SORTED_GAME_IDS);
    for (const id of GAME_IDS) {
      expect(EMPTY_LEVELS[id]).toBe('easy');
    }
  });
});

describe('parseProgress', () => {
  it('returns the empty shape for a missing blob', () => {
    expect(parseProgress(null)).toEqual(EMPTY_STATE);
  });

  it('keeps a partial legacy blob readable', () => {
    const parsed = parseProgress(
      JSON.stringify({ memory: { bestMoves: 14, stars: 2, plays: 3 } }),
    );
    expect(parsed.results.memory).toEqual({
      bestMoves: 14,
      stars: 2,
      plays: 3,
    });
    expect(parsed.results.puzzle).toEqual(EMPTY_RESULT);
    expect(parsed.results.dame).toEqual(EMPTY_RESULT);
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
    expect(parsed.results.words).toEqual({ bestTries: 0, stars: 1, plays: 2 });
    expect(parsed.results.spelling).toEqual({ stars: 1, plays: 2 });
    expect(parsed.results.listening).toEqual({
      bestTries: 3,
      stars: 0,
      plays: 1,
    });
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
    expect(parsed.results.puzzle).toEqual({
      bestTimeMs: 31000,
      stars: 1,
      plays: 2,
    });
    expect(parsed.results.memory).toEqual({ stars: 1, plays: 2 });
  });

  it('parseProgress reads a blob without a best time', () => {
    const parsed = parseProgress(
      JSON.stringify({ puzzle: { bestMoves: 12, stars: 1, plays: 1 } }),
    );
    expect(parsed.results.puzzle).toEqual({
      bestMoves: 12,
      stars: 1,
      plays: 1,
    });
    expect(parsed.results.puzzle.bestTimeMs).toBeUndefined();
  });

  it('parseProgress migrates a stored board result into dame', () => {
    const parsed = parseProgress(
      JSON.stringify({ board: { bestMoves: 21, stars: 1, plays: 4 } }),
    );
    expect(parsed.results.dame).toEqual({ bestMoves: 21, stars: 1, plays: 4 });
  });

  it('parseProgress keeps a stored dame result and does not let board overwrite it', () => {
    const parsed = parseProgress(
      JSON.stringify({
        board: { bestMoves: 40, stars: 0, plays: 9 },
        dame: { bestMoves: 18, stars: 1, plays: 2 },
      }),
    );
    expect(parsed.results.dame).toEqual({ bestMoves: 18, stars: 1, plays: 2 });
  });

  it('keeps an empty result and an easy level for skat, romme and doppelkopf', () => {
    for (const raw of [null, '{}']) {
      const parsed = parseProgress(raw);
      for (const id of ['skat', 'romme', 'doppelkopf']) {
        expect(parsed.results[id]).toEqual(EMPTY_RESULT);
        expect(parsed.levels[id]).toBe('easy');
      }
    }
  });

  it('reads a stored bestPoints and drops a zero or negative one', () => {
    const parsed = parseProgress(
      JSON.stringify({
        skat: { bestPoints: 96, stars: 1, plays: 2 },
        romme: { bestPoints: 0, stars: 1, plays: 2 },
        doppelkopf: { bestPoints: -40, stars: 0, plays: 1 },
      }),
    );
    expect(parsed.results.skat).toEqual({
      bestPoints: 96,
      stars: 1,
      plays: 2,
    });
    expect(parsed.results.romme).toEqual({ stars: 1, plays: 2 });
    expect(parsed.results.doppelkopf).toEqual({ stars: 0, plays: 1 });
  });

  it('parseProgress keeps a stored bestPoints for a new id', () => {
    const parsed = parseProgress(
      JSON.stringify({ kniffel: { bestPoints: 210, stars: 1, plays: 2 } }),
    );
    expect(parsed.results.kniffel).toEqual({
      bestPoints: 210,
      stars: 1,
      plays: 2,
    });
    // The other four new ids have no stored key, so they read as empty.
    for (const id of [
      'maumau',
      'mensch',
      'stadtlandfluss',
      'galgenmaennchen',
    ]) {
      expect(parsed.results[id]).toEqual(EMPTY_RESULT);
    }
  });

  it('parseProgress reads a stored hard level for a new id and leaves the other new ids easy', () => {
    const levels = storedLevels({ levels: { kniffel: 'hard' } });
    expect(levels.kniffel).toBe('hard');
    for (const id of [
      'maumau',
      'mensch',
      'stadtlandfluss',
      'galgenmaennchen',
    ]) {
      expect(levels[id]).toBe('easy');
    }
  });

  it('mergeResult records a first no-best round for a new id as a play and no improved flag', () => {
    const { result, improved } = mergeResult(EMPTY_PROGRESS.kniffel, {
      points: 0,
    });
    expect(result).toEqual({ stars: 0, plays: 1 });
    expect(improved).toBe(false);
  });

  it("parseProgress('not json at all') returns the empty shape and does not throw", () => {
    expect(() => parseProgress('not json at all')).not.toThrow();
    expect(parseProgress('not json at all')).toEqual(EMPTY_STATE);
  });
});

describe('levels in the blob', () => {
  it('a blob written before levels existed reads as every game on easy', () => {
    // The shape a build without levels wrote: the six results flat, and no
    // `levels` key at all. Nothing is lost and no child is moved.
    const parsed = parseProgress(
      JSON.stringify({
        memory: { bestMoves: 14, stars: 2, plays: 3 },
        spelling: { bestTries: 2, stars: 1, plays: 5 },
      }),
    );
    expect(parsed.levels).toEqual(EMPTY_LEVELS);
    expect(parsed.results.spelling).toEqual({
      bestTries: 2,
      stars: 1,
      plays: 5,
    });
  });

  it('a stored level survives a read, and every absent one stays easy', () => {
    const levels = storedLevels({ levels: { spelling: 'hard' } });
    expect(levels.spelling).toBe('hard');
    // A levels map for one game is not a licence to guess at another.
    for (const id of GAME_IDS.filter((entry) => entry !== 'spelling')) {
      expect(levels[id]).toBe('easy');
    }
  });

  it('an unknown, corrupt or wrongly typed level falls back to easy', () => {
    const levels = storedLevels({
      levels: {
        memory: 'medium',
        puzzle: 'HARD',
        dame: 3,
        words: null,
        spelling: { level: 'hard' },
        listening: 'hard',
      },
    });
    expect(levels).toEqual({
      ...EMPTY_LEVELS,
      listening: 'hard',
    });
  });

  it('a levels map that is not an object reads as all easy', () => {
    for (const raw of ['hard', 7, null, [], true]) {
      expect(storedLevels({ levels: raw })).toEqual(EMPTY_LEVELS);
    }
  });

  it('mergeLevel writes one game without touching another game or any result', () => {
    const before = {
      results: { spelling: { bestTries: 1, stars: 2, plays: 3 } },
      levels: { ...EMPTY_LEVELS, listening: 'hard' },
    };
    const levels = mergeLevel(before.levels, 'spelling', 'hard');
    expect(levels.spelling).toBe('hard');
    // The other game's level is still there: a write is one key, not a map.
    expect(levels.listening).toBe('hard');
    // The inputs are not written to, and the results never moved.
    expect(before.levels.spelling).toBe('easy');
    expect(before.results.spelling).toEqual({
      bestTries: 1,
      stars: 2,
      plays: 3,
    });
    // Read back through the shape the hook stores: one blob, both halves.
    const blob = JSON.parse(formatProgress(before.results, levels));
    expect(blob.levels).toEqual({
      ...EMPTY_LEVELS,
      spelling: 'hard',
      listening: 'hard',
    });
    expect(blob.spelling).toEqual({ bestTries: 1, stars: 2, plays: 3 });
  });

  it('round-trips a card-game result through formatProgress and parseProgress with its plays', () => {
    const results = {
      ...EMPTY_PROGRESS,
      skat: { bestPoints: 96, stars: 2, plays: 5 },
      doppelkopf: { bestPoints: 121, stars: 1, plays: 3 },
    };
    const raw = formatProgress(results, EMPTY_LEVELS);
    const blob = JSON.parse(raw);
    expect(blob.skat).toEqual({ bestPoints: 96, stars: 2, plays: 5 });
    expect(blob.doppelkopf).toEqual({ bestPoints: 121, stars: 1, plays: 3 });
    expect(parseProgress(raw)).toEqual({ results, levels: EMPTY_LEVELS });
  });

  it('formatProgress keeps the results flat and round-trips through parseProgress', () => {
    const results = {
      ...EMPTY_PROGRESS,
      listening: { bestTries: 0, stars: 3, plays: 4 },
    };
    const levels = mergeLevel(EMPTY_LEVELS, 'listening', 'hard');
    const raw = formatProgress(results, levels);
    const blob = JSON.parse(raw);
    // The results sit where every earlier build wrote them; the levels are
    // the one new key beside them.
    expect(blob.memory).toEqual(EMPTY_RESULT);
    expect(blob.listening).toEqual({ bestTries: 0, stars: 3, plays: 4 });
    expect(blob.levels).toEqual(levels);
    expect(parseProgress(raw)).toEqual({ results, levels });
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

  it('stores a higher bestPoints as an improvement and ignores a lower one', () => {
    const first = mergeResult(undefined, { points: 60 });
    expect(first.result).toEqual({ bestPoints: 60, stars: 0, plays: 1 });
    expect(first.improved).toBe(true);

    const higher = mergeResult(
      { bestPoints: 60, stars: 1, plays: 2 },
      { points: 96 },
    );
    expect(higher.result).toEqual({ bestPoints: 96, stars: 1, plays: 3 });
    expect(higher.improved).toBe(true);

    const lower = mergeResult(
      { bestPoints: 96, stars: 1, plays: 3 },
      { points: 60 },
    );
    expect(lower.result).toEqual({ bestPoints: 96, stars: 1, plays: 4 });
    expect(lower.improved).toBe(false);

    // A zero or negative round still counts as a play and writes no best.
    for (const points of [0, -40]) {
      const refused = mergeResult(undefined, { points });
      expect(refused.result).toEqual({ stars: 0, plays: 1 });
      expect(refused.improved).toBe(false);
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
