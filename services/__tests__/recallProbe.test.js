/**
 * The probe schedule: due at 7 days, not before; the 30-day one from the first
 * probe's answer; a miss recorded and retried without touching the review
 * schedule.
 *
 * Every function takes `now`, so there are no fake timers here. The clock is an
 * argument the way `services/timedRound.ts` takes it, which is why a boundary
 * case can sit exactly one millisecond either side of the due instant instead of
 * racing a real clock by a millisecond.
 */
import {
  PROBE_MONTH_MS,
  PROBE_WEEK_MS,
  answerProbe,
  isProbeDue,
  probeFields,
  scheduleFirstProbe,
} from '../recallProbe';

const T = 1_700_000_000_000;
const DAY = 864e5;

// A card the graded scheduler wrote, with no probe fields: what every stored
// row looks like before this feature reaches it.
const card = (overrides = {}) => ({
  questionId: 'q_a',
  quizName: 'Capitals',
  nextReviewDate: T + 6 * DAY,
  interval: 6,
  easeFactor: 2.5,
  repetitions: 2,
  v: 2,
  grade: 4,
  ...overrides,
});

const anchored = (now = T) => scheduleFirstProbe(card(), now);

describe('scheduling the first probe', () => {
  it('anchors at the answer and comes due a week later', () => {
    const scheduled = scheduleFirstProbe(card(), T);

    expect(scheduled.firstCorrectAt).toBe(T);
    expect(scheduled.probeDueAt).toBe(T + 7 * DAY);
    expect(scheduled.probeStage).toBe(1);
    expect(PROBE_WEEK_MS).toBe(7 * DAY);
  });

  it('a second correct answer does not move the anchor or the date', () => {
    const once = anchored();
    const twice = scheduleFirstProbe(once, T + 3 * DAY);

    expect(twice).toBe(once);
    expect(twice.firstCorrectAt).toBe(T);
    expect(twice.probeDueAt).toBe(T + 7 * DAY);
    expect(twice.probeStage).toBe(1);
  });
});

describe('when a probe is due', () => {
  it('is not due one millisecond early and is due on the instant', () => {
    const record = anchored();

    expect(isProbeDue(record, T + 7 * DAY - 1)).toBe(false);
    expect(isProbeDue(record, T + 7 * DAY)).toBe(true);
  });

  it('a card with no probe fields is never due', () => {
    expect(isProbeDue(card(), T + 1000 * DAY)).toBe(false);
  });
});

describe('answering a probe', () => {
  it('a correct first probe schedules the 30-day one', () => {
    const answered = answerProbe(anchored(), true, T + 7 * DAY);

    expect(answered.probeStage).toBe(2);
    expect(answered.probeDueAt).toBe(T + 7 * DAY + PROBE_MONTH_MS);
    expect(answered.probeResults).toEqual([
      { stage: 1, correct: true, answeredAt: T + 7 * DAY },
    ]);
    expect(PROBE_MONTH_MS).toBe(30 * DAY);
  });

  it('the second probe is not due one millisecond early and is due on the instant', () => {
    const second = answerProbe(anchored(), true, T + 7 * DAY);
    const dueAt = second.probeDueAt;

    expect(isProbeDue(second, dueAt - 1)).toBe(false);
    expect(isProbeDue(second, dueAt)).toBe(true);
  });

  it('a correct second probe finishes the check for good', () => {
    const second = answerProbe(anchored(), true, T + 7 * DAY);
    const dueAt = second.probeDueAt;
    const done = answerProbe(second, true, dueAt);

    expect(done.probeDueAt).toBeNull();
    expect('probeStage' in done).toBe(false);
    expect(done.probeResults).toHaveLength(2);
    expect(isProbeDue(done, dueAt)).toBe(false);

    for (let day = 1; day <= 100; day += 1) {
      expect(isProbeDue(done, dueAt + day * DAY)).toBe(false);
    }
  });

  it('a miss at stage 1 stays at stage 1 and comes back in a week', () => {
    const answered = answerProbe(anchored(), false, T + 7 * DAY);

    expect(answered.probeStage).toBe(1);
    expect(answered.probeDueAt).toBe(T + 14 * DAY);
    expect(answered.probeResults).toEqual([
      { stage: 1, correct: false, answeredAt: T + 7 * DAY },
    ]);
  });

  it('a miss at stage 2 stays at stage 2 and comes back in a week', () => {
    const second = answerProbe(anchored(), true, T + 7 * DAY);
    const missed = answerProbe(second, false, T + 37 * DAY);

    expect(missed.probeStage).toBe(2);
    expect(missed.probeDueAt).toBe(T + 44 * DAY);
    expect(missed.firstCorrectAt).toBe(T);
    expect(missed.probeResults.at(-1)).toEqual({
      stage: 2,
      correct: false,
      answeredAt: T + 37 * DAY,
    });
  });

  it('keeps only the last ten results', () => {
    let record = anchored();
    for (let week = 0; week < 15; week += 1) {
      record = answerProbe(record, false, T + 7 * DAY + week * 7 * DAY);
    }

    expect(record.probeResults).toHaveLength(10);
    expect(record.probeResults.at(-1).answeredAt).toBe(
      T + 7 * DAY + 14 * 7 * DAY,
    );
  });

  it('leaves the review schedule byte-identical, right or wrong', () => {
    const schedule = [
      'nextReviewDate',
      'interval',
      'easeFactor',
      'repetitions',
    ];
    const before = anchored();
    const picked = (record) =>
      Object.fromEntries(schedule.map((key) => [key, record[key]]));

    const right = answerProbe(before, true, T + 7 * DAY);
    const wrong = answerProbe(before, false, T + 7 * DAY);

    expect(picked(right)).toStrictEqual(picked(before));
    expect(picked(wrong)).toStrictEqual(picked(before));
    expect(right.grade).toBe(before.grade);
    expect(wrong.grade).toBe(before.grade);
  });

  it('never writes a field it was not given', () => {
    const bare = card();
    const answered = answerProbe(anchored(bare), false, T + 7 * DAY);

    expect(answered).toEqual({ ...bare, ...probeFields(answered) });
  });
});

describe('the fields a record carries', () => {
  it('returns nothing for a bare card', () => {
    expect(probeFields(card())).toEqual({});
  });

  it('returns exactly the keys that are defined, never an undefined one', () => {
    const anchoredFields = probeFields(anchored());

    expect(Object.keys(anchoredFields).sort()).toEqual([
      'firstCorrectAt',
      'probeDueAt',
      'probeStage',
    ]);
    for (const value of Object.values(anchoredFields)) {
      expect(value).not.toBeUndefined();
    }

    // `null` is the finished state and has to survive as a value, which is the
    // reason `probeDueAt` is nullable rather than absent.
    const second = answerProbe(anchored(), true, T + 7 * DAY);
    const done = answerProbe(second, true, second.probeDueAt);

    expect(Object.keys(probeFields(done)).sort()).toEqual([
      'firstCorrectAt',
      'probeDueAt',
      'probeResults',
    ]);
    expect(probeFields(done).probeDueAt).toBeNull();
  });
});
