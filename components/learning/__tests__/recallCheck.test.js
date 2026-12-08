/**
 * The recall check's decidable parts, kept out of the render tree.
 *
 * Two things here can be wrong without any screen looking wrong: the hub card
 * can claim a run is available when there is nothing to ask, and the end screen
 * can report the count it meant to report rather than the one it collected.
 * Both are pinned below.
 */
// The component module reaches the SRS store through its imports, so the store
// is doubled here exactly as the settings tests do.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import {
  ALL_PROBES,
  PROBES_PER_RUN,
  canAcceptAnswer,
  recallCardState,
  recallHorizonKey,
  recallPhase,
  recallScheduleRows,
  summariseRecallRun,
} from '../RecallCheck';

describe('recallCardState', () => {
  it('does not claim a state before the store has answered', () => {
    expect(recallCardState(null)).toBe('loading');
  });

  it('reads as none on a fresh install, so the card cannot open an empty run', () => {
    expect(recallCardState(0)).toBe('none');
  });

  it('reads as due from the first waiting probe up', () => {
    expect(recallCardState(1)).toBe('due');
    expect(recallCardState(12)).toBe('due');
  });
});

describe('recallHorizonKey', () => {
  it('names the 7-day check for the first stage and the 30-day one for the second', () => {
    expect(recallHorizonKey(1)).toBe('recall_horizon_7');
    expect(recallHorizonKey(2)).toBe('recall_horizon_30');
  });

  it('does not label both horizons the same', () => {
    expect(recallHorizonKey(1)).not.toBe(recallHorizonKey(2));
  });
});

describe('summariseRecallRun', () => {
  it('counts nothing for a run with no answers', () => {
    expect(summariseRecallRun([])).toEqual({ stuck: 0, total: 0 });
  });

  it('counts a recalled item as stuck', () => {
    expect(summariseRecallRun([true, true])).toEqual({ stuck: 2, total: 2 });
  });

  it('counts a miss in the total without counting it as stuck', () => {
    expect(summariseRecallRun([true, false, false])).toEqual({
      stuck: 1,
      total: 3,
    });
  });

  it('counts by verdict, not by position', () => {
    expect(summariseRecallRun([false, true])).toEqual({ stuck: 1, total: 2 });
    expect(summariseRecallRun([true, false])).toEqual({ stuck: 1, total: 2 });
  });

  it('leaves the misses to be derived, so a stuck count cannot drift from the total', () => {
    const summary = summariseRecallRun([false, false, true, false]);
    expect(summary.total - summary.stuck).toBe(3);
  });
});

describe('recallScheduleRows', () => {
  it('shows a zero miss row rather than hiding it, so the pair reads as a schedule', () => {
    expect(recallScheduleRows([true, true])).toEqual([
      { verdictKey: 'warmup_wrong', horizonKey: 'recall_horizon_7', count: 0 },
      {
        verdictKey: 'warmup_correct',
        horizonKey: 'recall_horizon_30',
        count: 2,
      },
    ]);
  });

  it('sends a miss to the 7-day check and a recall to the 30-day one', () => {
    const [miss, recall] = recallScheduleRows([false, true, false]);

    expect(miss).toEqual({
      verdictKey: 'warmup_wrong',
      horizonKey: recallHorizonKey(1),
      count: 2,
    });
    expect(recall).toEqual({
      verdictKey: 'warmup_correct',
      horizonKey: recallHorizonKey(2),
      count: 1,
    });
  });

  it('counts each row from the same summary the headline uses', () => {
    const answers = [true, false, false, true];
    const summary = summariseRecallRun(answers);
    const rows = recallScheduleRows(answers);

    expect(rows[0].count).toBe(summary.total - summary.stuck);
    expect(rows[1].count).toBe(summary.stuck);
  });

  it('prints zeros for a run with no answers instead of dropping a row', () => {
    expect(recallScheduleRows([]).map((row) => row.count)).toEqual([0, 0]);
  });
});

describe('recallPhase', () => {
  it('waits for the store rather than claiming an empty run', () => {
    expect(recallPhase(true, 0, false)).toBe('loading');
    expect(recallPhase(true, 5, false)).toBe('loading');
  });

  it('reads an empty backlog as the empty screen, not as a question', () => {
    expect(recallPhase(false, 0, false)).toBe('empty');
  });

  it('asks while the run is unfinished and summarises once it is', () => {
    expect(recallPhase(false, 3, false)).toBe('asking');
    expect(recallPhase(false, 3, true)).toBe('summary');
  });

  it('lets the empty backlog outrank a finished run, which is the order the render checks', () => {
    expect(recallPhase(false, 0, true)).toBe('empty');
  });
});

describe('canAcceptAnswer', () => {
  const probe = { question: 'What is 2 + 2?', stage: 2 };

  it('accepts the first tap on a loaded probe', () => {
    expect(canAcceptAnswer(false, probe)).toBe(true);
  });

  it('refuses a second tap once the verdict is showing', () => {
    expect(canAcceptAnswer(true, probe)).toBe(false);
  });

  it('refuses a tap with no probe behind it', () => {
    expect(canAcceptAnswer(false, undefined)).toBe(false);
    expect(canAcceptAnswer(false, null)).toBe(false);
    expect(canAcceptAnswer(true, undefined)).toBe(false);
  });
});

describe('the card count', () => {
  it('counts with the run cap, so the card cannot promise more than the run asks', () => {
    expect(ALL_PROBES).toBe(PROBES_PER_RUN);
  });
});
