/**
 * The quiz flow's feed into the review schedule.
 *
 * async-storage is mocked with its own jest mock, so these cases read and write
 * an in-memory map and never touch a device. Every case goes through
 * `recordQuizAnswer`, which is the only function the screens call: testing
 * `recordAnswer` here would leave the seam the quiz screen actually uses
 * unexercised.
 *
 * The last block still reads the answer card as text: `components/Question.tsx`
 * cannot be rendered in this repo (no `@testing-library/react-native`, and it
 * mounts timers, TTS and the quiz context), so the one thing worth pinning about
 * it is the thing that broke before, a written-out comparison that did not know
 * about `007`. The quiz screen is no longer read as text. It renders
 * `services/quizSession.ts`, so what it hands the review is checked on that
 * value instead, where moving a line cannot break the test and reading the
 * source is not mistaken for checking the behaviour.
 */
import fs from 'fs';
import path from 'path';

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SRS from '../../components/learning/SRSManager';
import { judgeAnswer } from '../answerMode';
import {
  gradeForQuizAnswer,
  recordQuizAnswer,
  recordQuizConfidence,
  warmupGradeStep,
} from '../quizFlowAnswer';
import { reduce, sessionQuestions } from '../quizSession';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const ROOT = path.join(__dirname, '..', '..');
const STORAGE_KEY = '@quizzy_srs_data';
const QUIZ = 'Capitals';
const QUESTION = 'The capital of France is?';
const ANSWER = 'Paris';

const question = (answer = ANSWER) => ({
  question: QUESTION,
  answer,
  answers: [{ answer }, { answer: 'Lyon' }],
  explanation: 'Paris is the capital of France.',
});

const stored = async () => JSON.parse(await AsyncStorage.getItem(STORAGE_KEY));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe('recordQuizAnswer', () => {
  it('records a correct answer as grade 5', async () => {
    await recordQuizAnswer(QUIZ, question(), SRS.GRADE_GOOD);

    const cards = await stored();
    const rows = Object.values(cards);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      quizName: QUIZ,
      v: 2,
      grade: SRS.GRADE_GOOD,
      repetitions: 1,
      interval: 1,
    });
  });

  it('a correct quiz answer is scheduled as Good', async () => {
    await recordQuizAnswer(QUIZ, question(), gradeForQuizAnswer(true));

    const rows = Object.values(await stored());
    expect(rows).toHaveLength(1);
    expect(rows[0].grade).toBe(5);
    expect(rows[0].easeFactor).toBeCloseTo(2.6);
  });

  it('a wrong quiz answer is scheduled as Again', async () => {
    await recordQuizAnswer(QUIZ, question(), gradeForQuizAnswer(false));

    const rows = Object.values(await stored());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      grade: SRS.GRADE_AGAIN,
      repetitions: 0,
      interval: 0,
    });
    expect(rows[0].easeFactor).toBeCloseTo(2.18);
    // A lapse comes back in ten minutes rather than tomorrow.
    expect(rows[0].nextReviewDate).toBeLessThanOrEqual(
      Date.now() + 10 * 60 * 1000,
    );
  });

  it('a retry round updates the same card', async () => {
    await recordQuizAnswer(QUIZ, question(), SRS.GRADE_GOOD);

    await recordQuizAnswer(`${QUIZ} (Retry)`, question(), SRS.GRADE_GOOD);

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    expect(Object.values(cards)[0]).toMatchObject({
      quizName: QUIZ,
      repetitions: 2,
    });
  });

  it('a retry of a retry still updates the same card', async () => {
    await recordQuizAnswer(QUIZ, question(), SRS.GRADE_GOOD);

    await recordQuizAnswer(
      `${QUIZ} (Retry) (Retry)`,
      question(),
      SRS.GRADE_AGAIN,
    );

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    // The suffix comes off the name, not off the card's history: the lapse
    // lands on the card the first round created and resets its schedule.
    expect(Object.values(cards)[0]).toMatchObject({
      quizName: QUIZ,
      grade: SRS.GRADE_AGAIN,
      repetitions: 0,
    });
  });

  it('a storage write failure does not reject', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('disk full'));

    await expect(
      recordQuizAnswer(QUIZ, question(), SRS.GRADE_GOOD),
    ).resolves.toBe(undefined);
  });

  it('a failure raised by the recorder itself does not reject', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest
      .spyOn(SRS, 'recordAnswer')
      .mockRejectedValueOnce(new Error('scheduler unavailable'));

    await expect(
      recordQuizAnswer(QUIZ, question(), SRS.GRADE_GOOD),
    ).resolves.toBe(undefined);
    // Proves the spy really was the call the seam made, so this case cannot
    // pass just because the real recorder happens to resolve.
    expect(SRS.recordAnswer).toHaveBeenCalledTimes(1);
  });

  it('a corrupt stored blob does not throw', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, 'null');

    await expect(
      recordQuizAnswer(QUIZ, question(), SRS.GRADE_GOOD),
    ).resolves.toBeUndefined();

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    expect(Object.values(cards)[0]).toMatchObject({ grade: SRS.GRADE_GOOD });
  });
});

describe('recordQuizConfidence', () => {
  it('a confidence write that fails does not reject', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest
      .spyOn(SRS, 'recordConfidence')
      .mockRejectedValueOnce(new Error('storage unavailable'));

    // The screen must not have to handle a rejection: the round keeps going.
    await expect(
      recordQuizConfidence(QUIZ, question(), 1),
    ).resolves.toBeUndefined();
    expect(SRS.recordConfidence).toHaveBeenCalledTimes(1);
  });

  it('the confidence reaches the card the review wrote', async () => {
    await recordQuizAnswer(QUIZ, question(), SRS.GRADE_GOOD);

    await recordQuizConfidence(QUIZ, question(), 3);

    const [row] = Object.values(await stored());
    expect(row.confidence).toBe(3);
  });
});

describe('gradeForQuizAnswer', () => {
  it('gradeForQuizAnswer maps a correct answer to 5 and a wrong one to 2', () => {
    expect(gradeForQuizAnswer(true)).toBe(5);
    expect(gradeForQuizAnswer(false)).toBe(2);
  });
});

describe('warmupGradeStep', () => {
  it('a correct warmup answer asks for Hard or Good', () => {
    expect(warmupGradeStep(true)).toEqual({ kind: 'ask', grades: [3, 5] });
  });

  it('a wrong warmup answer records Again without asking', () => {
    expect(warmupGradeStep(false)).toEqual({
      kind: 'record-now',
      grade: SRS.GRADE_AGAIN,
    });
  });

  it('Again is never offered as a choice', () => {
    const step = warmupGradeStep(true);
    const offered = step.kind === 'ask' ? step.grades : [];

    // Neither Again nor a grade outside the vocabulary reaches a button.
    expect(offered).not.toContain(SRS.GRADE_AGAIN);
    expect(offered).not.toContain(4);
    expect(offered).toEqual([SRS.GRADE_HARD, SRS.GRADE_GOOD]);
  });

  it('the warmup takes one grade per answer', () => {
    const screen = fs.readFileSync(
      path.join(ROOT, 'components', 'learning', 'SRSDailyWarmup.tsx'),
      'utf8',
    );

    // A ref, not state: two taps inside one frame must not write two reviews.
    expect(screen).toContain('gradeRecorded');
    expect(screen).toContain('GRADE_AGAIN');
    expect(screen).toContain('if (gradeRecorded.current) return;');
    // The Next button reads the state the handler set, not the ref, so a
    // re-render is what decides whether the button is live.
    expect(screen).toContain(
      'disabled={answerWasCorrect && recordedGrade === null}',
    );
    expect(screen).not.toContain('!gradeRecorded.current}');
  });

  // Answer buttons carry their own guard: they were disabled on `showResult`
  // alone, which is state, so two taps in one frame both reached
  // `recordAnswer`. A scan, because the warmup cannot be rendered here.
  it('the warmup answer buttons are guarded by a ref, not only by state', () => {
    const screen = fs.readFileSync(
      path.join(ROOT, 'components', 'learning', 'SRSDailyWarmup.tsx'),
      'utf8',
    );

    expect(screen).toContain('if (showResult || answeredRef.current) return;');
    expect(screen).toContain('answeredRef.current = true;');
    expect(screen).toContain('answeredRef.current = false;');
  });

  // The offered grades come from the step, so `[GRADE_HARD, GRADE_GOOD]`
  // exists once. The labels are all the screen adds.
  it('the warmup renders its grade buttons from the ask step', () => {
    const screen = fs.readFileSync(
      path.join(ROOT, 'components', 'learning', 'SRSDailyWarmup.tsx'),
      'utf8',
    );

    expect(screen).toContain('gradeStep.grades.map(');
    expect(screen).not.toContain(
      'onPress={() => handleGradeSelect(GRADE_HARD)}',
    );
    expect(screen).not.toContain(
      'onPress={() => handleGradeSelect(GRADE_GOOD)}',
    );
  });
});

describe('the quiz screen and the host judge the same way', () => {
  const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

  it('the session hands the review the quiz name, the bank record and its verdict', async () => {
    // This used to read `app/(tabs)/index.tsx` as text for two claims: that it
    // judged with `judgeAnswer`, and that it passed `selectedQuiz.name` and the
    // question to `recordQuizAnswer`. Both are properties of the answered
    // effect now, so they are checked on the value the screen renders.
    const board = { name: QUIZ, questions: [question('7')] };
    const started = reduce(null, {
      type: 'start',
      quiz: board,
      questions: sessionQuestions(board.name, board.questions),
      deal: () => [],
      roundMode: 'count',
      roundMinutes: 3,
      roundDeadline: null,
      timerEnabled: false,
    });
    const { effect } = reduce(started.session, {
      type: 'answer',
      answer: '007',
    });

    expect(effect).toMatchObject({ kind: 'answered', correct: true });

    await recordQuizAnswer(
      effect.ref.quizName,
      effect.source,
      gradeForQuizAnswer(effect.correct),
    );

    const rows = Object.values(await stored());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ quizName: QUIZ, grade: SRS.GRADE_GOOD });
  });

  it('the answer card decides with judgeAnswer and holds no comparison of its own', () => {
    const card = read('components/Question.tsx');

    expect(card).toContain('judgeAnswer(correctAnswer, answer)');
    expect(card).toContain('judgeAnswer(correctAnswer, textInputValue)');

    // The hand-written comparison that disagreed on `007`. The option index
    // lookup at `components/Question.tsx:331` stays an equality check: it finds
    // which button to highlight, it does not judge a submission.
    expect(card).not.toContain('const isCorrect = answer === correctAnswer');
    expect(card).not.toContain('normalizedInput === normalizedCorrect');
  });

  it('a typed 007 is judged correct and scheduled as correct', async () => {
    // The host's verdict for the same typed answer, from S1's rule.
    const isCorrect = judgeAnswer('7', '007');
    expect(isCorrect).toBe(true);

    await recordQuizAnswer(QUIZ, question('7'), gradeForQuizAnswer(isCorrect));

    const rows = Object.values(await stored());
    expect(rows[0]).toMatchObject({ grade: SRS.GRADE_GOOD });
  });

  it('the parent is handed the answer the child judged, so the two cannot disagree', () => {
    // The card substitutes the stored answer when its own verdict is correct,
    // which is why the parent re-judging it with the same rule cannot flip it.
    expect(read('components/Question.tsx')).toContain(
      'handleAnswerSelection(isCorrect ? correctAnswer : textInputValue)',
    );
  });
});

describe('the grade vocabulary', () => {
  it('no production source still names the boolean grades', () => {
    const offenders = [];
    for (const dir of ['app', 'components', 'services']) {
      const files = fs.readdirSync(path.join(ROOT, dir), { recursive: true });
      for (const file of files) {
        const full = path.join(ROOT, dir, String(file));
        if (!/\.(ts|tsx|js|jsx)$/.test(full)) continue;
        if (path.relative(ROOT, full).split(path.sep).includes('__tests__')) {
          continue;
        }
        const source = fs.readFileSync(full, 'utf8');
        if (
          source.includes('GRADE_CORRECT') ||
          source.includes('GRADE_INCORRECT')
        ) {
          offenders.push(path.relative(ROOT, full));
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('recordQuizAnswer takes a grade, not a boolean', () => {
    const seam = fs.readFileSync(
      path.join(ROOT, 'services', 'quizFlowAnswer.ts'),
      'utf8',
    );

    expect(seam).toContain('grade: ReviewGrade');
    expect(seam).not.toContain('wasCorrect');
  });
});
