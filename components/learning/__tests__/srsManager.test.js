/**
 * SRS storage: identity, migration, grades, adoption and write ordering.
 *
 * async-storage is mocked with its own jest mock, so these cases read and write
 * an in-memory map and never touch a device.
 *
 * The plan named an identity case "a wording edit does not change the card id".
 * A whole-text hash cannot do that: any edit to the text changes the id. The
 * 50-character truncation did not fork a card on an edit either, it merged
 * every question with the same opening. What the new id actually buys is that
 * the card is the whole item, plus a stable id for an unchanged one, so the
 * cases below pin that instead.
 *
 * Migration ids are asserted through `generateLegacyQuestionId` rather than a
 * copied hash, except in `the legacy id still hashes the old way`, where the
 * copy is the point: that is the one check that would catch the old formula
 * being "tidied up" into the new one.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import fs from 'fs';
import path from 'path';
import {
  GRADE_AGAIN,
  GRADE_GOOD,
  GRADE_HARD,
  calculateNextReview,
  findSRSRecord,
  generateLegacyQuestionId,
  generateQuestionId,
  getDueProbes,
  getDueQuestions,
  getQuestionSRSData,
  getSRSStats,
  loadSRSData,
  migrateSRSMap,
  migrateSRSRecord,
  recordAnswer,
  recordConfidence,
  recordProbeAnswer,
  stripRetrySuffix,
} from '../SRSManager';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const STORAGE_KEY = '@quizzy_srs_data';
const QUIZ = 'Capitals';
const QUESTION = 'The capital of France is?';
const ANSWER = 'Paris';

const legacyRow = (overrides = {}) => ({
  questionId: 'q_legacy',
  quizName: QUIZ,
  nextReviewDate: Date.now() + 6 * 864e5,
  interval: 6,
  easeFactor: 2.5,
  repetitions: 2,
  ...overrides,
});

// A stored card that already carries the probe fields. The anchor is a fixed
// instant so a case would fail if the code ever recomputed it.
const PROBE_T = 1_700_000_000_000;
const DAY = 864e5;

const probeRow = (overrides = {}) => ({
  questionId: generateQuestionId(QUIZ, QUESTION, ANSWER),
  quizName: QUIZ,
  nextReviewDate: PROBE_T + 6 * DAY,
  interval: 6,
  easeFactor: 2.5,
  repetitions: 2,
  v: 2,
  grade: 4,
  firstCorrectAt: PROBE_T,
  probeDueAt: PROBE_T + 7 * DAY,
  probeStage: 1,
  probeResults: [],
  ...overrides,
});

const liveQuiz = (questions) => [{ name: QUIZ, questions }];

const liveQuestion = (question, answer) => ({
  question,
  answers: [{ answer }],
  answer,
  explanation: '',
});

const seed = (value) =>
  AsyncStorage.setItem(
    STORAGE_KEY,
    typeof value === 'string' ? value : JSON.stringify(value),
  );

const stored = async () => JSON.parse(await AsyncStorage.getItem(STORAGE_KEY));

// The migration reports its own counts through console.warn and the loader logs
// a parse failure through console.error; both are expected here and would
// otherwise bury a failing assertion in log noise.
beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('card identity', () => {
  // 60 identical characters, then a difference the old 50-character cut could
  // not see.
  const opening =
    'Which of these is the longest river in the whole of Europe? ';
  const first = `${opening}The Volga.`;
  const second = `${opening}The Danube.`;

  it('hashes the whole question text, not its first 50 characters', () => {
    expect(generateQuestionId(QUIZ, first, ANSWER)).not.toBe(
      generateQuestionId(QUIZ, second, ANSWER),
    );
    // And the old formula collapsed them, which is what the change is for.
    expect(generateLegacyQuestionId(QUIZ, first)).toBe(
      generateLegacyQuestionId(QUIZ, second),
    );
  });

  it('hashes the correct answer as well as the text', () => {
    expect(generateQuestionId(QUIZ, QUESTION, 'Paris')).not.toBe(
      generateQuestionId(QUIZ, QUESTION, 'Lyon'),
    );
  });

  it('the id ignores a retry suffix', () => {
    expect(generateQuestionId(`${QUIZ} (Retry)`, QUESTION, ANSWER)).toBe(
      generateQuestionId(QUIZ, QUESTION, ANSWER),
    );
  });

  it('the id ignores a retry of a retry', () => {
    expect(
      generateQuestionId(`${QUIZ} (Retry) (Retry)`, QUESTION, ANSWER),
    ).toBe(generateQuestionId(QUIZ, QUESTION, ANSWER));
    expect(stripRetrySuffix(`${QUIZ} (Retry) (Retry)`)).toBe(QUIZ);
  });

  it('the legacy id still hashes the old way', () => {
    // Copied from the pre-D2 formula on purpose: a shared helper here would
    // move with the implementation and prove nothing.
    const normalized = `${QUIZ}::${QUESTION.substring(0, 50)}`;
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    expect(generateLegacyQuestionId(QUIZ, QUESTION)).toBe(
      `q_${Math.abs(hash).toString(36)}`,
    );
  });

  it('an unedited question gets the same id twice', () => {
    expect(generateQuestionId(QUIZ, QUESTION, ANSWER)).toBe(
      generateQuestionId(QUIZ, QUESTION, ANSWER),
    );
  });

  it('surrounding whitespace does not fork a card', () => {
    expect(
      generateQuestionId(` ${QUIZ} `, ` ${QUESTION} `, ` ${ANSWER} `),
    ).toBe(generateQuestionId(QUIZ, QUESTION, ANSWER));
  });
});

describe('migrating a legacy row', () => {
  it('keeps a row whose last answer was right', () => {
    const row = legacyRow();
    const migrated = migrateSRSRecord('q_legacy', row);

    expect(migrated.grade).toBe(4);
    expect(migrated.v).toBe(1);
    expect(migrated.gradeSource).toBe('legacy-binary');
    expect(migrated.interval).toBe(row.interval);
    expect(migrated.nextReviewDate).toBe(row.nextReviewDate);
    expect(migrated.easeFactor).toBe(row.easeFactor);
    expect(migrated.repetitions).toBe(row.repetitions);
  });

  it('keeps a row whose last answer was wrong', () => {
    const migrated = migrateSRSRecord(
      'q_legacy',
      legacyRow({ interval: 0, repetitions: 0, easeFactor: 1.9 }),
    );

    expect(migrated.grade).toBe(2);
    expect(migrated.v).toBe(1);
    expect(migrated.interval).toBe(0);
    expect(migrated.easeFactor).toBe(1.9);
  });

  it('keeps an interval of 0 as due now, not as mastered', () => {
    const migrated = migrateSRSRecord(
      'q_legacy',
      legacyRow({ interval: 0, repetitions: 1, nextReviewDate: 1 }),
    );

    expect(migrated.interval).toBe(0);
    expect(migrated.grade).toBe(2);
    expect(migrated.nextReviewDate).toBe(1);
  });

  it('keeps a mastered row and its interval', () => {
    const migrated = migrateSRSRecord(
      'q_legacy',
      legacyRow({ interval: 38, repetitions: 3 }),
    );

    expect(migrated.interval).toBe(38);
    expect(migrated.grade).toBe(4);
    expect(migrated.v).toBe(1);
  });

  it('leaves a v2 row untouched', () => {
    const v2 = {
      questionId: 'q_a',
      quizName: QUIZ,
      nextReviewDate: 1234,
      interval: 15,
      easeFactor: 2.5,
      repetitions: 3,
      v: 2,
      grade: 5,
    };

    expect(migrateSRSRecord('q_a', v2)).toEqual(v2);
  });

  it('is idempotent', () => {
    const row = legacyRow();
    const once = migrateSRSRecord('q_legacy', row);

    expect(migrateSRSRecord('q_legacy', once)).toEqual(once);

    const blob = {
      a: legacyRow({ interval: 15, repetitions: 3 }),
      b: legacyRow({ interval: 0, repetitions: 0 }),
    };
    const firstPass = migrateSRSMap(blob);

    expect(migrateSRSMap(firstPass.data).data).toEqual(firstPass.data);
    expect(migrateSRSMap(firstPass.data).migrated).toBe(0);
  });

  it('drops only a row with no usable nextReviewDate', () => {
    const { data, dropped } = migrateSRSMap({
      good: legacyRow(),
      missing: legacyRow({ nextReviewDate: undefined }),
      notANumber: legacyRow({ nextReviewDate: '1749999999999' }),
      zero: legacyRow({ nextReviewDate: 0 }),
      notFinite: legacyRow({ nextReviewDate: Number.POSITIVE_INFINITY }),
    });

    expect(Object.keys(data)).toEqual(['good']);
    expect(dropped).toBe(4);
  });

  it('repairs a missing easeFactor to 2.5', () => {
    const migrated = migrateSRSRecord(
      'q_legacy',
      legacyRow({ easeFactor: undefined }),
    );

    expect(migrated.easeFactor).toBe(2.5);
  });

  it('clamps an easeFactor outside 1.3 to 5', () => {
    expect(
      migrateSRSRecord('q_legacy', legacyRow({ easeFactor: 0.4 })).easeFactor,
    ).toBe(1.3);
    expect(
      migrateSRSRecord('q_legacy', legacyRow({ easeFactor: 9 })).easeFactor,
    ).toBe(5);
  });

  it('repairs a non-numeric interval or repetitions without grading up', () => {
    const migrated = migrateSRSRecord(
      'q_legacy',
      legacyRow({ interval: '6', repetitions: -2, easeFactor: 2.5 }),
    );

    expect(migrated.interval).toBe(0);
    expect(migrated.repetitions).toBe(0);
    expect(migrated.grade).toBe(2);
  });

  it('falls back to the map key and an empty quiz name', () => {
    const migrated = migrateSRSRecord(
      'q_key',
      legacyRow({ questionId: '', quizName: 42 }),
    );

    expect(migrated.questionId).toBe('q_key');
    expect(migrated.quizName).toBe('');
  });

  it('does not carry an unknown extra field forward', () => {
    // The migrated record is built field by field on purpose: a copied row
    // would let a typo in a stored blob outlive the schema that reads it.
    const migrated = migrateSRSRecord(
      'q_legacy',
      legacyRow({ tags: ['rivers'], writtenBy: 'a script' }),
    );

    expect(Object.keys(migrated).sort()).toEqual([
      'easeFactor',
      'grade',
      'gradeSource',
      'interval',
      'nextReviewDate',
      'questionId',
      'quizName',
      'repetitions',
      'v',
    ]);
  });

  it('drops a value that is not a row', () => {
    expect(migrateSRSRecord('a', 5)).toBeNull();
    expect(migrateSRSRecord('a', 'x')).toBeNull();
    expect(migrateSRSRecord('a', null)).toBeNull();
    expect(migrateSRSRecord('a', [1, 2])).toBeNull();
  });

  it('counts what it migrated and what it dropped', () => {
    const { migrated, dropped } = migrateSRSMap({
      a: legacyRow(),
      b: legacyRow({ interval: 0, repetitions: 0 }),
      c: 5,
      d: legacyRow({ v: 2, grade: 3 }),
    });

    expect(migrated).toBe(2);
    expect(dropped).toBe(1);
  });

  it('never throws on a blob that is not an object', async () => {
    for (const blob of ['null', '[]', '"x"', '{"a":5}', '{not json']) {
      await AsyncStorage.setItem(STORAGE_KEY, blob);
      await expect(loadSRSData()).resolves.toEqual({});
    }

    expect(migrateSRSMap(null)).toEqual({ data: {}, migrated: 0, dropped: 0 });
    expect(migrateSRSMap([])).toEqual({ data: {}, migrated: 0, dropped: 0 });
    expect(migrateSRSMap('x')).toEqual({ data: {}, migrated: 0, dropped: 0 });
  });

  it('stores the migrated map under the key it came from', async () => {
    await seed({ q_legacy: legacyRow() });

    const data = await loadSRSData();

    expect(Object.keys(data)).toEqual(['q_legacy']);
    expect(data.q_legacy.grade).toBe(4);
  });
});

describe('grading a real answer', () => {
  it('a correct answer stores grade 5 and v 2', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(5);
    expect(row.v).toBe(2);
    expect(row.interval).toBe(1);
    expect(row.repetitions).toBe(1);
    expect('gradeSource' in row).toBe(false);
  });

  it('a wrong answer stores grade 2', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_AGAIN);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(2);
    expect(row.v).toBe(2);
    expect(row.repetitions).toBe(0);
    expect(row.nextReviewDate).toBeGreaterThan(Date.now());
  });

  it('a graded write clears gradeSource', async () => {
    const legacyKey = generateLegacyQuestionId(QUIZ, QUESTION);
    await seed({ [legacyKey]: legacyRow({ questionId: legacyKey }) });

    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);

    const rows = Object.values(await stored());

    expect(rows).toHaveLength(1);
    expect(rows[0].v).toBe(2);
    expect(rows[0].grade).toBe(5);
    expect('gradeSource' in rows[0]).toBe(false);
  });

  it('grades through the value it is given, not a boolean', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, 5);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(5);
  });

  it('a grade 2 stores a lapse: interval 0, repetitions 0, ease 2.18, back in ten minutes', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_AGAIN);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(2);
    expect(row.interval).toBe(0);
    expect(row.repetitions).toBe(0);
    expect(row.easeFactor).toBeCloseTo(2.18);
    // A lapse comes back in ten minutes rather than tomorrow.
    expect(
      Math.abs(row.nextReviewDate - (Date.now() + 10 * 60 * 1000)),
    ).toBeLessThan(1000);
  });

  it('a grade 3 stores a success: interval 1, repetitions 1, ease 2.36', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_HARD);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(3);
    expect(row.interval).toBe(1);
    expect(row.repetitions).toBe(1);
    expect(row.easeFactor).toBeCloseTo(2.36);
  });

  it('a grade 5 stores a success: interval 1, repetitions 1, ease 2.60', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(5);
    expect(row.interval).toBe(1);
    expect(row.repetitions).toBe(1);
    expect(row.easeFactor).toBeCloseTo(2.6);
  });

  it('from an earned interval, 3 and 5 differ only in ease', async () => {
    // The same card on either side of the Hard/Good split: the interval is the
    // one the card already earned, so only the ease can move.
    const earned = () =>
      legacyRow({
        v: 2,
        grade: 3,
        questionId: generateQuestionId(QUIZ, QUESTION, ANSWER),
        interval: 6,
        easeFactor: 2.5,
        repetitions: 2,
      });

    await seed({ [earned().questionId]: earned() });
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_HARD);
    const [hard] = Object.values(await stored());

    await AsyncStorage.clear();
    await seed({ [earned().questionId]: earned() });
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);
    const [good] = Object.values(await stored());

    expect(hard.grade).toBe(3);
    expect(good.grade).toBe(5);
    expect(hard.interval).toBe(15);
    expect(good.interval).toBe(15);
    expect(hard.easeFactor).toBeCloseTo(2.36);
    expect(good.easeFactor).toBeCloseTo(2.6);
  });
});

describe('adopting a card written under the old id', () => {
  it('re-keys a legacy row instead of duplicating it', async () => {
    const legacyKey = generateLegacyQuestionId(QUIZ, QUESTION);
    await seed({
      [legacyKey]: legacyRow({
        questionId: legacyKey,
        interval: 6,
        repetitions: 2,
      }),
    });

    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);

    const rows = await stored();
    const keys = Object.keys(rows);

    expect(keys).toHaveLength(1);
    expect(keys[0]).toBe(generateQuestionId(QUIZ, QUESTION, ANSWER));
    // 6 * 2.5 is the third-success interval from the legacy interval, so a
    // fresh card (which would give 1) is what this rules out.
    expect(rows[keys[0]].interval).toBe(15);
    expect(await getSRSStats()).toMatchObject({ totalTracked: 1 });
  });

  it('the warmup sees a legacy row as due', async () => {
    const legacyKey = generateLegacyQuestionId(QUIZ, QUESTION);
    await seed({
      [legacyKey]: legacyRow({
        questionId: legacyKey,
        nextReviewDate: Date.now() - 60e3,
      }),
    });

    const due = await getDueQuestions(
      [
        {
          name: QUIZ,
          questions: [
            {
              question: QUESTION,
              answers: [{ answer: 'Paris' }, { answer: 'Lyon' }],
              answer: 'Paris',
              explanation: '',
            },
          ],
        },
      ],
      10,
    );

    expect(due).toHaveLength(1);
    expect(due[0].questionId).toBe(generateQuestionId(QUIZ, QUESTION, 'Paris'));
    expect(due[0].srsData.interval).toBe(6);
  });

  it('a retry-named answer adopts the base card', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);
    await recordAnswer(`${QUIZ} (Retry)`, QUESTION, ANSWER, GRADE_GOOD);

    const rows = await stored();

    expect(Object.keys(rows)).toHaveLength(1);
    expect(Object.values(rows)[0].repetitions).toBe(2);
  });

  it('findSRSRecord reports the legacy key it hit', async () => {
    const legacyKey = generateLegacyQuestionId(QUIZ, QUESTION);
    const row = legacyRow({ questionId: legacyKey });
    const found = findSRSRecord({ [legacyKey]: row }, QUIZ, QUESTION, ANSWER);

    expect(found.legacyKey).toBe(legacyKey);
    expect(found.record.questionId).toBe(
      generateQuestionId(QUIZ, QUESTION, ANSWER),
    );
    expect(findSRSRecord({}, QUIZ, QUESTION, ANSWER)).toBeNull();
  });

  it('getQuestionSRSData returns a fresh v2 card when nothing is stored', () => {
    const card = getQuestionSRSData({}, QUIZ, QUESTION, ANSWER);

    expect(card.v).toBe(2);
    expect(card.grade).toBe(0);
    expect(card.interval).toBe(0);
    expect(card.easeFactor).toBe(2.5);
  });
});

describe('write ordering', () => {
  it('two overlapping recordAnswer calls both land', async () => {
    await Promise.all([
      recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD),
      recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD),
    ]);

    const rows = await stored();

    expect(Object.keys(rows)).toHaveLength(1);
    expect(Object.values(rows)[0].repetitions).toBe(2);
  });
});

describe('a stamped row is repaired on every load', () => {
  // `JSON.stringify` writes a NaN as `null`, so the load after a save sees
  // `interval: null`. A row that already carried `v: 2` skipped the repair
  // entirely, so that number stayed unusable for good and the card could never
  // leave the one-day step.
  const stamped = (overrides = {}) => ({
    questionId: 'q_a',
    quizName: QUIZ,
    nextReviewDate: Date.now() + 864e5,
    interval: 15,
    easeFactor: 2.5,
    repetitions: 3,
    v: 2,
    grade: 4,
    ...overrides,
  });

  it('normalises a NaN interval, repetitions and ease factor', () => {
    const repaired = migrateSRSRecord(
      'q_a',
      stamped({ interval: NaN, repetitions: NaN, easeFactor: NaN }),
    );

    expect(repaired).toMatchObject({
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
      v: 2,
      grade: 4,
    });
  });

  it('repairs a stamped row that a save already turned into null', () => {
    const onDisk = JSON.parse(
      JSON.stringify(
        stamped({ interval: NaN, repetitions: NaN, easeFactor: NaN }),
      ),
    );

    expect(onDisk.interval).toBeNull();
    expect(onDisk.repetitions).toBeNull();
    expect(onDisk.easeFactor).toBeNull();

    const once = migrateSRSRecord('q_a', onDisk);

    expect(once).toMatchObject({
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
    });
    expect(migrateSRSRecord('q_a', once)).toEqual(once);
  });

  it('loads a v2 row twice with identical output, date usable or not', () => {
    const rows = [
      stamped({ interval: NaN }),
      stamped({ interval: NaN, easeFactor: NaN }),
      stamped({ nextReviewDate: NaN, interval: NaN }),
      stamped({ nextReviewDate: null, interval: NaN }),
    ];

    for (const row of rows) {
      const once = migrateSRSRecord('q_a', row);
      // A drop is an output too, so it has to be the same drop on both loads.
      expect(migrateSRSRecord('q_a', once)).toEqual(once);
      if (typeof row.nextReviewDate === 'number' && row.nextReviewDate > 0) {
        expect(once.interval).toBe(0);
      } else {
        expect(once).toBeNull();
      }
    }
  });
});

describe('the warmup title', () => {
  // The screen cannot be rendered here (no `@testing-library/react-native`, and
  // it mounts timers and the quiz context), so it is read as text, the way
  // `services/__tests__/quizFlowAnswer.test.js` pins the quiz screen. The title
  // compared the two strings as written while the score went through
  // `judgeAnswer`, so `007` for `7` scored right under a "wrong" heading.
  it('is decided by judgeAnswer, not by comparing the answer to the stored one', () => {
    const screen = fs.readFileSync(
      path.join(__dirname, '..', 'SRSDailyWarmup.tsx'),
      'utf8',
    );

    expect(screen).toContain(
      "judgeAnswer(currentQuestion.correctAnswer, selectedAnswer ?? '')",
    );
    expect(screen).not.toContain(
      'selectedAnswer === currentQuestion.correctAnswer',
    );
  });
});

describe('the delayed recall probe', () => {
  // `now` is an argument everywhere in the scheduler, so these cases sit one
  // millisecond either side of a boundary rather than racing a real clock.
  it('calculateNextReview carries the probe fields through unchanged', () => {
    const row = probeRow();
    const reviewed = calculateNextReview(row, GRADE_GOOD, PROBE_T + 6 * DAY);

    expect(reviewed.firstCorrectAt).toBe(row.firstCorrectAt);
    expect(reviewed.probeDueAt).toBe(row.probeDueAt);
    expect(reviewed.probeStage).toBe(row.probeStage);
    expect(reviewed.probeResults).toBe(row.probeResults);
  });

  it('calculateNextReview gives a bare card no probe key at all', () => {
    const reviewed = calculateNextReview(
      legacyRow({ v: 2, grade: 4 }),
      GRADE_GOOD,
      PROBE_T,
    );

    // A four-field spread would put `probeDueAt: undefined` on every card, and
    // then "has a probe" could not be read from the record.
    for (const key of [
      'firstCorrectAt',
      'probeDueAt',
      'probeStage',
      'probeResults',
    ]) {
      expect(Object.keys(reviewed)).not.toContain(key);
    }
  });

  it('a correct review anchors a probe a week out', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);

    const [row] = Object.values(await stored());

    // Relative rather than exact: `doRecordAnswer` reads the clock itself, so a
    // one-second window is the tolerance the fixtures here already allow.
    expect(Math.abs(row.probeDueAt - (Date.now() + 7 * DAY))).toBeLessThan(
      1000,
    );
    expect(row.probeStage).toBe(1);
    expect(typeof row.firstCorrectAt).toBe('number');
  });

  it('a wrong review anchors nothing', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_AGAIN);

    const [row] = Object.values(await stored());

    expect('probeDueAt' in row).toBe(false);
    expect('firstCorrectAt' in row).toBe(false);
  });

  it('a Hard first answer anchors a probe a week out, like any success', async () => {
    // 3 is the gate itself (`grade >= 3`), not just a value above it: the cases
    // around this one use 5 and 2, so only this one sits on the boundary.
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_HARD);

    const [row] = Object.values(await stored());

    expect(typeof row.firstCorrectAt).toBe('number');
    expect(Math.abs(row.probeDueAt - (Date.now() + 7 * DAY))).toBeLessThan(
      1000,
    );
    expect(row.probeStage).toBe(1);
    // A 3 is a success to the scheduler too, so a red here means a lapse or a
    // missing anchor rather than a different grade.
    expect(row.interval).toBe(1);
    expect(row.repetitions).toBe(1);
  });

  it('a second review moves the probe a week past that review, not past the anchor', async () => {
    // The anchor is a stored instant so the case cannot pass on two clock reads
    // landing in the same millisecond, which is how the old version of this
    // case survived the bug it was meant to catch.
    const row = probeRow({ probeDueAt: PROBE_T });
    await seed({ [row.questionId]: row });

    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);
    const [after] = Object.values(await stored());

    expect(Math.abs(after.probeDueAt - (Date.now() + 7 * DAY))).toBeLessThan(
      1000,
    );
    expect(after.firstCorrectAt).toBe(PROBE_T);
    expect(after.repetitions).toBe(3);
  });

  it('a Hard review moves a pending probe a week past that review', async () => {
    const row = probeRow({ probeDueAt: PROBE_T });
    await seed({ [row.questionId]: row });

    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_HARD);
    const [after] = Object.values(await stored());

    expect(after.probeDueAt).toBeGreaterThan(row.probeDueAt);
    expect(Math.abs(after.probeDueAt - (Date.now() + 7 * DAY))).toBeLessThan(
      1000,
    );
    expect(after.firstCorrectAt).toBe(PROBE_T);
  });

  it('a lapse pushes the probe a week past the lapse too', async () => {
    const row = probeRow({ probeDueAt: PROBE_T, nextReviewDate: PROBE_T });
    await seed({ [row.questionId]: row });

    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_AGAIN);
    const [after] = Object.values(await stored());

    // The scheduler re-asks in ten minutes; the probe, which measures what is
    // left a week later, starts again from that re-exposure.
    expect(
      Math.abs(after.nextReviewDate - (Date.now() + 10 * 60 * 1000)),
    ).toBeLessThan(1000);
    expect(Math.abs(after.probeDueAt - (Date.now() + 7 * DAY))).toBeLessThan(
      1000,
    );
    expect(after.firstCorrectAt).toBe(PROBE_T);
  });

  it('is not due an hour after the review that re-exposed it', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);
    const now = Date.now();

    const [row] = Object.values(await stored());
    const probes = await getDueProbes(
      liveQuiz([liveQuestion(QUESTION, ANSWER)]),
      now + 60 * 60 * 1000,
    );

    expect(row.probeDueAt).toBeGreaterThan(now + 60 * 60 * 1000);
    expect(probes).toHaveLength(0);
  });

  it('a probe answer never touches the review schedule', async () => {
    const row = probeRow();
    await seed({ [row.questionId]: row });

    await recordProbeAnswer(QUIZ, QUESTION, ANSWER, true);
    const [afterRight] = Object.values(await stored());

    for (const key of [
      'nextReviewDate',
      'interval',
      'repetitions',
      'easeFactor',
      'grade',
    ]) {
      expect(afterRight[key]).toBe(row[key]);
    }
    // And the observation itself landed: the 7-day probe passed, so the 30-day
    // one is next.
    expect(afterRight.probeStage).toBe(2);
    expect(
      Math.abs(afterRight.probeDueAt - (Date.now() + 30 * DAY)),
    ).toBeLessThan(1000);
  });

  it('a missed probe never touches the review schedule either', async () => {
    const row = probeRow();
    await seed({ [row.questionId]: row });

    await recordProbeAnswer(QUIZ, QUESTION, ANSWER, false);
    const [afterWrong] = Object.values(await stored());

    // The miss is the measurement, not a reason to reschedule the card (D4).
    for (const key of [
      'nextReviewDate',
      'interval',
      'repetitions',
      'easeFactor',
      'grade',
    ]) {
      expect(afterWrong[key]).toBe(row[key]);
    }
    expect(afterWrong.probeStage).toBe(1);
    expect(afterWrong.probeResults).toEqual([
      { stage: 1, correct: false, answeredAt: expect.any(Number) },
    ]);
  });

  it('a probe answer on a missing record writes nothing', async () => {
    await recordProbeAnswer(QUIZ, QUESTION, ANSWER, true);

    expect(await AsyncStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('getDueProbes returns only due probes from live questions', async () => {
    const due = liveQuestion('The capital of France is?', 'Paris');
    const future = liveQuestion('The capital of Spain is?', 'Madrid');
    const gone = liveQuestion('The capital of Italy is?', 'Rome');

    await seed({
      [generateQuestionId(QUIZ, due.question, due.answer)]: probeRow({
        questionId: generateQuestionId(QUIZ, due.question, due.answer),
        probeDueAt: PROBE_T,
        probeStage: 2,
      }),
      [generateQuestionId(QUIZ, future.question, future.answer)]: probeRow({
        questionId: generateQuestionId(QUIZ, future.question, future.answer),
        probeDueAt: PROBE_T + 30 * DAY,
      }),
      [generateQuestionId(QUIZ, gone.question, gone.answer)]: probeRow({
        questionId: generateQuestionId(QUIZ, gone.question, gone.answer),
        probeDueAt: PROBE_T,
      }),
    });

    const probes = await getDueProbes(liveQuiz([due, future]), PROBE_T);

    expect(probes).toHaveLength(1);
    expect(probes[0].question).toBe(due.question);
    expect(probes[0].stage).toBe(2);
    // The count is the run's own length, so a probe with no live item cannot
    // inflate it.
    expect(
      (await getDueProbes(liveQuiz([due, future]), PROBE_T, 10)).length,
    ).toBe(1);
  });

  it('getDueProbes asks a duplicated live question once', async () => {
    const duplicate = liveQuestion('The capital of France is?', 'Paris');
    await seed({
      [generateQuestionId(QUIZ, duplicate.question, duplicate.answer)]:
        probeRow({
          questionId: generateQuestionId(
            QUIZ,
            duplicate.question,
            duplicate.answer,
          ),
          probeDueAt: PROBE_T,
        }),
    });

    const probes = await getDueProbes(
      liveQuiz([duplicate, duplicate]),
      PROBE_T,
    );

    // Both entries resolve to one card, so asking twice would spend stage 1 and
    // stage 2 on a single question.
    expect(probes).toHaveLength(1);
    expect(probes[0].questionId).toBe(
      generateQuestionId(QUIZ, duplicate.question, duplicate.answer),
    );
  });

  it('a hand-edited probeResults cannot swallow the answer', async () => {
    for (const bad of [{ 0: 'nope' }, 'abc']) {
      const row = probeRow({ probeResults: bad });
      await seed({ [row.questionId]: row });

      await recordProbeAnswer(QUIZ, QUESTION, ANSWER, false);
      const [after] = Object.values(await stored());

      expect(after.probeResults).toEqual([
        { stage: 1, correct: false, answeredAt: expect.any(Number) },
      ]);
      expect(after.probeStage).toBe(1);
    }
  });

  it('a probe record survives a save and load round trip', async () => {
    const row = probeRow();
    await seed({ [row.questionId]: row });

    const loaded = await loadSRSData();

    expect(loaded[row.questionId].firstCorrectAt).toBe(row.firstCorrectAt);
    expect(loaded[row.questionId].probeDueAt).toBe(row.probeDueAt);
    expect(loaded[row.questionId].probeStage).toBe(row.probeStage);
    expect(loaded[row.questionId].probeResults).toEqual(row.probeResults);
  });

  it('a v2 record with no probe fields migrates to the same eight keys', () => {
    const bare = {
      questionId: 'q_bare',
      quizName: QUIZ,
      nextReviewDate: PROBE_T,
      interval: 15,
      easeFactor: 2.5,
      repetitions: 3,
      v: 2,
      grade: 5,
    };

    const migrated = migrateSRSRecord('q_bare', bare);

    // Such a row is a card whose first correct answer predates the probe, not a
    // stale row: nothing is back-filled, and its next correct review anchors it.
    expect(Object.keys(migrated).sort()).toEqual(Object.keys(bare).sort());
    expect(migrated).toEqual(bare);
  });

  it('calculateNextReview is defined once and called once', () => {
    const source = fs.readFileSync(
      path.join(__dirname, '..', 'SRSManager.ts'),
      'utf8',
    );

    // Two writers over one schedule is the failure this pins: a probe routed
    // through the scheduler would reschedule the card it was meant to observe.
    expect(source.match(/calculateNextReview\s*=\s*\(/g)).toHaveLength(1);
    expect(source.match(/calculateNextReview\(/g)).toHaveLength(1);
    expect(source).toContain(
      'export const calculateNextReview = (\n  srsData: SRSQuestionData,',
    );
  });
});

describe('storing a confidence rating', () => {
  // The review is written the moment the answer lands, so a confidence tap is a
  // patch over a row that exists rather than a second schedule write.
  const reviewed = async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD);
    const [row] = Object.values(await stored());
    return row;
  };

  const scheduleOf = (row) => ({
    nextReviewDate: row.nextReviewDate,
    interval: row.interval,
    easeFactor: row.easeFactor,
    repetitions: row.repetitions,
    grade: row.grade,
    v: row.v,
  });

  it('a confidence tap leaves the schedule exactly as the review wrote it', async () => {
    const before = await reviewed();

    await recordConfidence(QUIZ, QUESTION, ANSWER, 1);

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    const [after] = Object.values(cards);
    // Field by field, because a rebuild through the scheduler would land here.
    expect(scheduleOf(after)).toEqual(scheduleOf(before));
    expect(after.confidence).toBe(1);
  });

  it('a confidence tap stamps v 2 over a row written before the graded scheduler', async () => {
    // Stands in for the review write having been lost: a pre-migration row for
    // the same card is still stored, so the patch spreads a `v: 1` row. Seeded
    // the old way, which is what makes the loader stamp `v: 1` on it.
    const legacyKey = generateLegacyQuestionId(QUIZ, QUESTION);
    const legacy = legacyRow({ questionId: legacyKey });
    await seed({ [legacyKey]: legacy });

    await recordConfidence(QUIZ, QUESTION, ANSWER, 3);

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    const [row] = Object.values(cards);
    // Without `v: 2` in the patch the loader preserves `v: 1` with a rating on
    // it on every later load.
    expect(row.v).toBe(2);
    expect(row.confidence).toBe(3);
    // The rating is the only change: the schedule the old writer left is what
    // comes back, not one rebuilt through the scheduler.
    expect(row.nextReviewDate).toBe(legacy.nextReviewDate);
    expect(row.interval).toBe(legacy.interval);
    expect(row.easeFactor).toBe(legacy.easeFactor);
    expect(row.repetitions).toBe(legacy.repetitions);
  });

  it('confidence survives a reload', async () => {
    await reviewed();

    await recordConfidence(QUIZ, QUESTION, ANSWER, 3);

    const loaded = await loadSRSData();
    expect(loaded[generateQuestionId(QUIZ, QUESTION, ANSWER)].confidence).toBe(
      3,
    );
  });

  it('a confidence tap on a card a reset removed writes nothing', async () => {
    await recordConfidence(QUIZ, QUESTION, ANSWER, 2);

    // No card to patch means no card to invent from a question nobody is being
    // reviewed on.
    expect(await AsyncStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('two confidence taps for one answer keep the last one', async () => {
    const before = await reviewed();

    await recordConfidence(QUIZ, QUESTION, ANSWER, 3);
    await recordConfidence(QUIZ, QUESTION, ANSWER, 1);

    const [after] = Object.values(await stored());
    expect(after.confidence).toBe(1);
    expect(scheduleOf(after)).toEqual(scheduleOf(before));
  });

  it('the confidence write is queued with the review write', async () => {
    // Started in that order and not awaited in between: without the shared
    // queue the confidence write loads an empty map and finds no card.
    await Promise.all([
      recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_GOOD),
      recordConfidence(QUIZ, QUESTION, ANSWER, 2),
    ]);

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    const [row] = Object.values(cards);
    expect(row).toMatchObject({ grade: GRADE_GOOD, confidence: 2 });
  });
});
