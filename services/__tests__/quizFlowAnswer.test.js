/**
 * The quiz flow's feed into the review schedule.
 *
 * async-storage is mocked with its own jest mock, so these cases read and write
 * an in-memory map and never touch a device. Every case goes through
 * `recordQuizAnswer`, which is the only function the screens call: testing
 * `recordAnswer` here would leave the seam the quiz screen actually uses
 * unexercised.
 *
 * The last block reads the two screens as text. Neither can be rendered in this
 * repo (no `@testing-library/react-native`, and both mount timers, TTS and the
 * quiz context), so the one thing worth pinning about them is the thing that
 * broke before: the animation decision and the host's score came from two
 * written-out comparisons, and only one of them knew about `007`.
 */
import fs from 'fs';
import path from 'path';

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SRS from '../../components/learning/SRSManager';
import { judgeAnswer } from '../answerMode';
import { recordQuizAnswer } from '../quizFlowAnswer';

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
  it('records a correct answer as grade 4', async () => {
    await recordQuizAnswer(QUIZ, question(), true);

    const cards = await stored();
    const rows = Object.values(cards);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      quizName: QUIZ,
      v: 2,
      grade: SRS.GRADE_CORRECT,
      repetitions: 1,
      interval: 1,
    });
  });

  it('records a wrong answer as grade 1', async () => {
    await recordQuizAnswer(QUIZ, question(), false);

    const rows = Object.values(await stored());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      grade: SRS.GRADE_INCORRECT,
      repetitions: 0,
      interval: 0,
    });
    // A lapse comes back in ten minutes rather than tomorrow.
    expect(rows[0].nextReviewDate).toBeLessThanOrEqual(
      Date.now() + 10 * 60 * 1000,
    );
  });

  it('a retry round updates the same card', async () => {
    await recordQuizAnswer(QUIZ, question(), true);

    await recordQuizAnswer(`${QUIZ} (Retry)`, question(), true);

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    expect(Object.values(cards)[0]).toMatchObject({
      quizName: QUIZ,
      repetitions: 2,
    });
  });

  it('a retry of a retry still updates the same card', async () => {
    await recordQuizAnswer(QUIZ, question(), true);

    await recordQuizAnswer(`${QUIZ} (Retry) (Retry)`, question(), false);

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    // The suffix comes off the name, not off the card's history: the lapse
    // lands on the card the first round created and resets its schedule.
    expect(Object.values(cards)[0]).toMatchObject({
      quizName: QUIZ,
      grade: SRS.GRADE_INCORRECT,
      repetitions: 0,
    });
  });

  it('a storage write failure does not reject', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('disk full'));

    await expect(recordQuizAnswer(QUIZ, question(), true)).resolves.toBe(
      undefined,
    );
  });

  it('a failure raised by the recorder itself does not reject', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest
      .spyOn(SRS, 'recordAnswer')
      .mockRejectedValueOnce(new Error('scheduler unavailable'));

    await expect(recordQuizAnswer(QUIZ, question(), true)).resolves.toBe(
      undefined,
    );
    // Proves the spy really was the call the seam made, so this case cannot
    // pass just because the real recorder happens to resolve.
    expect(SRS.recordAnswer).toHaveBeenCalledTimes(1);
  });

  it('a corrupt stored blob does not throw', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, 'null');

    await expect(
      recordQuizAnswer(QUIZ, question(), true),
    ).resolves.toBeUndefined();

    const cards = await stored();
    expect(Object.keys(cards)).toHaveLength(1);
    expect(Object.values(cards)[0]).toMatchObject({ grade: SRS.GRADE_CORRECT });
  });
});

describe('the quiz screen and the host judge the same way', () => {
  const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

  it('both screens decide with judgeAnswer and hold no comparison of their own', () => {
    const screen = read('app/(tabs)/index.tsx');
    const card = read('components/Question.tsx');

    expect(screen).toContain('judgeAnswer(question.answer, answer)');
    expect(screen).toContain(
      'recordQuizAnswer(selectedQuiz.name, question, isCorrect)',
    );
    expect(card).toContain('judgeAnswer(correctAnswer, answer)');
    expect(card).toContain('judgeAnswer(correctAnswer, textInputValue)');

    // The three hand-written comparisons that disagreed on `007`. The option
    // index lookup at `components/Question.tsx:331` stays an equality check: it
    // finds which button to highlight, it does not judge a submission.
    expect(screen).not.toContain('question.answer === answer');
    expect(card).not.toContain('const isCorrect = answer === correctAnswer');
    expect(card).not.toContain('normalizedInput === normalizedCorrect');
  });

  it('a typed 007 is judged correct and scheduled as correct', async () => {
    // The host's verdict for the same typed answer, from S1's rule.
    const isCorrect = judgeAnswer('7', '007');
    expect(isCorrect).toBe(true);

    await recordQuizAnswer(QUIZ, question('7'), isCorrect);

    const rows = Object.values(await stored());
    expect(rows[0]).toMatchObject({ grade: SRS.GRADE_CORRECT });
  });

  it('the parent is handed the answer the child judged, so the two cannot disagree', () => {
    // The card substitutes the stored answer when its own verdict is correct,
    // which is why the parent re-judging it with the same rule cannot flip it.
    expect(read('components/Question.tsx')).toContain(
      'handleAnswerSelection(isCorrect ? correctAnswer : textInputValue)',
    );
  });
});
