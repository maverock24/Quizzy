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
  recallCardState,
  recallHorizonKey,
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
