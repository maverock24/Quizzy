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
  GRADE_CORRECT,
  GRADE_INCORRECT,
  findSRSRecord,
  generateLegacyQuestionId,
  generateQuestionId,
  getDueQuestions,
  getQuestionSRSData,
  getSRSStats,
  loadSRSData,
  migrateSRSMap,
  migrateSRSRecord,
  recordAnswer,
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
  it('a correct answer stores grade 4 and v 2', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_CORRECT);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(4);
    expect(row.v).toBe(2);
    expect(row.interval).toBe(1);
    expect(row.repetitions).toBe(1);
    expect('gradeSource' in row).toBe(false);
  });

  it('a wrong answer stores grade 1', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_INCORRECT);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(1);
    expect(row.v).toBe(2);
    expect(row.repetitions).toBe(0);
    expect(row.nextReviewDate).toBeGreaterThan(Date.now());
  });

  it('a graded write clears gradeSource', async () => {
    const legacyKey = generateLegacyQuestionId(QUIZ, QUESTION);
    await seed({ [legacyKey]: legacyRow({ questionId: legacyKey }) });

    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_CORRECT);

    const rows = Object.values(await stored());

    expect(rows).toHaveLength(1);
    expect(rows[0].v).toBe(2);
    expect(rows[0].grade).toBe(4);
    expect('gradeSource' in rows[0]).toBe(false);
  });

  it('grades through the value it is given, not a boolean', async () => {
    await recordAnswer(QUIZ, QUESTION, ANSWER, 5);

    const [row] = Object.values(await stored());

    expect(row.grade).toBe(5);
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

    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_CORRECT);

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
    await recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_CORRECT);
    await recordAnswer(`${QUIZ} (Retry)`, QUESTION, ANSWER, GRADE_CORRECT);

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
      recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_CORRECT),
      recordAnswer(QUIZ, QUESTION, ANSWER, GRADE_CORRECT),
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
