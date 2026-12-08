/**
 * Characterisation suite for `services/quizSession.ts`.
 *
 * Written before `app/(tabs)/index.tsx` was rewired, and transcribed from that
 * screen: every case cites the line it pins, so "the extraction changed
 * nothing" is a claim the suite can check rather than a claim about intent.
 * No React, no storage and no timers: `now`, the deal and the append are inputs.
 *
 * Three cases were marked PINS A DEFECT by slice 1 and flipped by slice 2: 13,
 * 20 and 21 assert the fixed behaviour, and each says which commit pinned the
 * old expectation and why it changed. The remaining cases are still the
 * extraction's claim that the rewire changed nothing.
 */
import {
  dealAnswers,
  dealQuestions,
  reduce,
  retryQuiz,
  sessionQuestions,
} from '../quizSession';

const bank = (text, answer, explanation = '') => ({
  question: text,
  answer,
  answers: [{ answer }, { answer: `${answer} but wrong` }],
  explanation,
});

// `noShuffle` keeps the deal deterministic here; the shuffle itself is cases
// 29 and 31.
const QUIZ = {
  name: 'Capitals',
  noShuffle: true,
  questions: [
    bank('The capital of France is?', 'Paris', 'Paris is the capital.'),
    bank('The capital of Spain is?', 'Madrid'),
    bank('The capital of Italy is?', 'Rome'),
  ],
};

const OPTIONS = [{ answer: 'A' }, { answer: 'B' }];
const deal = () => OPTIONS;

const missed = (overrides = {}) => ({
  question: 'The capital of France is?',
  correctAnswer: 'Paris',
  userAnswer: 'Lyon',
  explanation: 'Paris is the capital.',
  ...overrides,
});

const startOf = (overrides = {}) =>
  reduce(null, {
    type: 'start',
    quiz: QUIZ,
    questions: dealQuestions(QUIZ),
    deal,
    roundMode: 'count',
    roundMinutes: 3,
    roundDeadline: null,
    timerEnabled: false,
    ...overrides,
  });

describe('starting a round', () => {
  it('starts on the first dealt question with the answers the deal returns', () => {
    // app/(tabs)/index.tsx:192-243 and the two deal effects at :162-190.
    const { session, effect } = startOf();

    expect(session.quiz).toBe(QUIZ);
    expect(session.questions.map((q) => q.ref.text)).toEqual([
      'The capital of France is?',
      'The capital of Spain is?',
      'The capital of Italy is?',
    ]);
    expect(session.index).toBe(0);
    expect(session.answers).toBe(OPTIONS);
    expect(session.score).toBe(0);
    expect(session.wrong).toEqual([]);
    expect(session.phase).toBe('answering');
    expect(effect).toEqual({ kind: 'ignored' });
  });

  it('runs the count-mode clock only when the round is a count round and the setting is on', () => {
    // app/(tabs)/index.tsx:231-233.
    expect(startOf({ timerEnabled: true }).session.timerActive).toBe(true);
    expect(startOf({ timerEnabled: false }).session.timerActive).toBe(false);
    expect(
      startOf({ roundMode: 'timed', timerEnabled: true }).session.timerActive,
    ).toBe(false);
  });

  it('keeps the deadline it was handed and starts a timed round without the count-mode clock', () => {
    // app/(tabs)/index.tsx:226-229.
    const { session } = startOf({
      roundMode: 'timed',
      roundMinutes: 5,
      roundDeadline: 9000,
      timerEnabled: true,
    });

    expect(session.roundDeadline).toBe(9000);
    expect(session.roundMinutes).toBe(5);
    expect(session.roundMode).toBe('timed');
    expect(session.timerActive).toBe(false);
  });

  it('an event with no session is ignored', () => {
    // app/(tabs)/index.tsx:255: every handler sits behind `if (selectedQuiz)`.
    expect(reduce(null, { type: 'answer', answer: 'Paris' })).toEqual({
      session: null,
      effect: { kind: 'ignored' },
    });
    expect(reduce(null, { type: 'tick', now: 0 }).session).toBeNull();
    expect(
      reduce(null, {
        type: 'advance',
        deal,
      }).session,
    ).toBeNull();
    expect(reduce(null, { type: 'timeUp' }).session).toBeNull();
    expect(reduce(null, { type: 'finish' }).session).toBeNull();
  });
});

describe('the answer rule', () => {
  it('a correct answer scores one and waits for the advance', () => {
    // app/(tabs)/index.tsx:254-283.
    const answered = reduce(startOf().session, {
      type: 'answer',
      answer: 'Paris',
    });

    expect(answered.session.score).toBe(1);
    expect(answered.session.phase).toBe('reviewing');
    expect(answered.session.index).toBe(0);
    expect(answered.effect).toMatchObject({ kind: 'answered', correct: true });
  });

  it('a wrong answer is remembered with the question, the correct answer and what was typed', () => {
    // app/(tabs)/index.tsx:275-290, the record the score screen counts.
    const answered = reduce(startOf().session, {
      type: 'answer',
      answer: 'Lyon',
    });

    expect(answered.session.wrong).toEqual([missed()]);
    expect(answered.session.score).toBe(0);
    expect(answered.effect).toMatchObject({ kind: 'answered', correct: false });
  });

  it('judges with judgeAnswer, so a typed 007 answers a stored 7 right', () => {
    // app/(tabs)/index.tsx:262 deliberately called the shared rule; a comparison
    // of its own would mark `007` wrong against a stored `7`.
    const sums = { name: 'Sums', questions: [bank('Seven?', '7')] };
    const answered = reduce(
      startOf({
        quiz: sums,
        questions: sessionQuestions(sums.name, sums.questions),
      }).session,
      { type: 'answer', answer: '007' },
    );

    expect(answered.effect).toMatchObject({ correct: true });
    expect(answered.session.score).toBe(1);
  });

  it('the answered effect carries the reference and the bank record the review is written for', () => {
    // app/(tabs)/index.tsx:292-294: the review is keyed on the quiz name and
    // written with the question the bank holds.
    const answered = reduce(startOf().session, {
      type: 'answer',
      answer: 'Paris',
    });

    expect(answered.effect.ref).toEqual({
      quizName: 'Capitals',
      index: 0,
      text: 'The capital of France is?',
    });
    expect(answered.effect.source).toBe(QUIZ.questions[0]);
  });

  it('an answer for a question already answered does not score again', () => {
    // The answer card refuses the second tap (components/Question.tsx:649-650);
    // the phase is the same rule where the round lives.
    const once = reduce(startOf().session, { type: 'answer', answer: 'Paris' });
    const twice = reduce(once.session, { type: 'answer', answer: 'Paris' });

    expect(twice.session).toBe(once.session);
    expect(twice.effect).toEqual({ kind: 'ignored' });
    expect(twice.session.score).toBe(1);
  });
});

describe('advance', () => {
  it('moves to the next dealt question and deals its answers', () => {
    // app/(tabs)/index.tsx:380-392: the index moves and the option order is
    // dealt again for the question that lands.
    const answered = reduce(startOf().session, {
      type: 'answer',
      answer: 'Paris',
    }).session;
    const advanced = reduce(answered, {
      type: 'advance',
      deal,
    });

    expect(advanced.session.index).toBe(1);
    expect(advanced.session.phase).toBe('answering');
    expect(advanced.session.answers).toBe(OPTIONS);
    expect(advanced.effect).toEqual({ kind: 'ignored' });
  });

  it('a timed round appends a batch at the end of the list instead of finishing', () => {
    // app/(tabs)/index.tsx:381-392: the batched append has no end-of-list branch.
    const atLast = {
      ...startOf({ roundMode: 'timed', roundDeadline: 9000 }).session,
      index: 2,
    };
    const advanced = reduce(atLast, {
      type: 'advance',
      deal,
      append: () =>
        sessionQuestions('Sums', [bank('One?', '1'), bank('Two?', '2')], 3),
    });

    expect(advanced.session.questions).toHaveLength(5);
    expect(advanced.session.index).toBe(3);
    expect(advanced.session.questions[3].ref).toEqual({
      quizName: 'Sums',
      index: 3,
      text: 'One?',
    });
    expect(advanced.effect).toEqual({ kind: 'ignored' });
  });

  it('the last question in a count round finishes with the dealt length as the total', () => {
    // app/(tabs)/index.tsx:396-408: `totalQuestions` is the quiz length, not the
    // number of questions the player answered.
    const atLast = { ...startOf().session, index: 2, score: 2 };
    const finished = reduce(atLast, {
      type: 'advance',
      deal,
    });

    expect(finished.effect).toMatchObject({
      kind: 'finished',
      reason: 'completed',
      total: 3,
      attempts: 2,
    });
    expect(finished.session.phase).toBe('finished');
    expect(finished.session.timerActive).toBe(false);
  });

  it('a perfect count round is reported as a win with its full score', () => {
    // Behaviour change, slice 2 of phase3-session-value: the old expectation
    // pinned commit 0ddf7fb, whose reducer copied app/(tabs)/index.tsx:403-415
    // and so reported the score from before the last answer (a loss, one short)
    // with the explanation panel off, and counted that answer twice with it on.
    // The round now reports the score its own answer recorded, so the two
    // dispatch timings the old case had to tell apart send the same event.
    const perfect = { ...startOf().session, index: 2, score: 3 };

    const finished = reduce(perfect, { type: 'advance', deal });

    expect(finished.effect).toMatchObject({
      score: 3,
      attempts: 3,
      total: 3,
      won: true,
    });
  });

  it('a count round whose last answer was wrong reports the attempts, the score and a loss', () => {
    // The win is the score against the dealt length. `attempts` counts the
    // wrong answer too, so this round has a full house of attempts and still
    // did not win; a rule that reads the played count instead of the score
    // reports a win here while a perfect round still passes it.
    const atLast = {
      ...startOf().session,
      index: 2,
      score: 2,
      wrong: [
        missed({ question: 'The capital of Italy is?', correctAnswer: 'Rome' }),
      ],
    };

    const finished = reduce(atLast, { type: 'advance', deal });

    expect(finished.effect).toMatchObject({
      kind: 'finished',
      reason: 'completed',
      score: 2,
      attempts: 3,
      total: 3,
      won: false,
    });
  });

  it('the flashcard carousel finishing shows the score without recording a result', () => {
    // app/(tabs)/index.tsx:608: the carousel only raises the score screen, and
    // the screen records no win, loss or XP for it.
    const finished = reduce(
      { ...startOf().session, score: 2 },
      {
        type: 'finish',
      },
    );

    expect(finished.effect).toMatchObject({
      kind: 'finished',
      reason: 'flashcards',
      score: 2,
      total: 3,
      attempts: 2,
      timeExpired: false,
    });
    expect(finished.session.phase).toBe('finished');
    expect(finished.session.score).toBe(2);
  });

  it('a finish after a finish is ignored', () => {
    // The screen pays the result out per `finished` effect it is handed, so a
    // carousel that raises its end twice must not record the round twice.
    const first = reduce(
      { ...startOf().session, score: 2 },
      {
        type: 'finish',
      },
    );
    const again = reduce(first.session, { type: 'finish' });

    expect(first.effect).toMatchObject({
      kind: 'finished',
      reason: 'flashcards',
      score: 2,
    });
    expect(again.session).toBe(first.session);
    expect(again.effect).toEqual({ kind: 'ignored' });
  });
});

describe('the clock', () => {
  it('a tick before the deadline leaves the round running', () => {
    // app/(tabs)/index.tsx:370-378: the interval only acts on zero remaining.
    const running = startOf({
      roundMode: 'timed',
      roundDeadline: 10000,
    }).session;
    const ticked = reduce(running, { type: 'tick', now: 8000 });

    expect(ticked.session).toBe(running);
    expect(ticked.effect).toEqual({ kind: 'ignored' });
    expect(ticked.session.phase).toBe('answering');
  });

  it('a tick that reaches the deadline finishes once, and a second tick changes nothing', () => {
    // app/(tabs)/index.tsx:122 and :345-347: the one-shot latch that stops two
    // ticks recording the round twice.
    const running = startOf({
      roundMode: 'timed',
      roundDeadline: 10000,
    }).session;
    const finished = reduce(running, { type: 'tick', now: 10000 });

    expect(finished.effect).toMatchObject({
      kind: 'finished',
      reason: 'timed-round-end',
    });

    const again = reduce(finished.session, { type: 'tick', now: 10000 });
    expect(again.session).toBe(finished.session);
    expect(again.effect).toEqual({ kind: 'ignored' });
  });

  it('a timed round with answers records a win and the answered count', () => {
    // app/(tabs)/index.tsx:351-356: `answeredCount`, not the quiz length.
    const played = {
      ...startOf({ roundMode: 'timed', roundDeadline: 10000 }).session,
      score: 1,
      wrong: [missed()],
    };
    const finished = reduce(played, { type: 'tick', now: 10000 });

    expect(finished.effect).toMatchObject({
      score: 1,
      attempts: 2,
      total: 2,
      won: true,
      timeExpired: true,
    });
    expect(finished.session.timeExpired).toBe(true);
  });

  it('a timed round nobody played records no win', () => {
    // app/(tabs)/index.tsx:351: an empty round is not a finished round.
    const finished = reduce(
      startOf({ roundMode: 'timed', roundDeadline: 10000 }).session,
      { type: 'tick', now: 10000 },
    );

    expect(finished.effect).toMatchObject({
      attempts: 0,
      total: 1,
      won: false,
    });
  });

  it('the count-mode clock firing finishes as a loss with the score so far', () => {
    // app/(tabs)/index.tsx:325-341.
    const played = {
      ...startOf({ timerEnabled: true }).session,
      index: 1,
      score: 1,
    };
    const finished = reduce(played, { type: 'timeUp' });

    expect(finished.effect).toMatchObject({
      kind: 'finished',
      reason: 'count-timer',
      score: 1,
      attempts: 1,
      total: 3,
      won: false,
      timeExpired: true,
    });
    expect(finished.session.timerActive).toBe(false);
    expect(finished.session.phase).toBe('finished');
  });

  it('two timeUp events record one finish and one set of effects', () => {
    // Two clock callbacks can reach zero for one round. The screen increments
    // the played counter and pays the XP for each `finished` effect, so the
    // second event has to give it nothing to record.
    const played = {
      ...startOf({ timerEnabled: true }).session,
      index: 1,
      score: 1,
    };
    const first = reduce(played, { type: 'timeUp' });
    const second = reduce(first.session, { type: 'timeUp' });

    expect(first.effect).toMatchObject({
      kind: 'finished',
      reason: 'count-timer',
      score: 1,
      attempts: 1,
      won: false,
    });
    expect(second.session).toBe(first.session);
    expect(second.effect).toEqual({ kind: 'ignored' });
  });

  it('an answer that arrives after the clock fired gives no score and no review', () => {
    // Behaviour change, slice 2 of phase3-session-value: the old expectation
    // pinned commit 0ddf7fb, which copied app/(tabs)/index.tsx:325-341 and let
    // the 1400 ms dispatch in components/Question.tsx:694-714 through: it
    // arrived after `handleTimeUp` had ended the round and still scored, still
    // moved the totals and still wrote the SRS review.
    const ended = reduce(startOf({ timerEnabled: true }).session, {
      type: 'timeUp',
    }).session;
    const late = reduce(ended, { type: 'answer', answer: 'Paris' });

    expect(late.session).toBe(ended);
    expect(late.session.score).toBe(0);
    expect(late.session.wrong).toEqual([]);
    expect(late.session.phase).toBe('finished');
    expect(late.effect).toEqual({ kind: 'ignored' });
  });

  it('the advance that follows that answer does not move the finished round', () => {
    // Behaviour change, slice 2 of phase3-session-value: the old expectation
    // pinned commit 0ddf7fb, where the same stale dispatch advanced a round
    // that had already finished, which is how it started dealing questions again.
    const ended = reduce(startOf({ timerEnabled: true }).session, {
      type: 'timeUp',
    }).session;
    const late = reduce(ended, { type: 'answer', answer: 'Paris' }).session;
    const advanced = reduce(late, {
      type: 'advance',
      deal,
    });

    expect(advanced.session).toBe(ended);
    expect(advanced.session.index).toBe(0);
    expect(advanced.session.phase).toBe('finished');
    expect(advanced.effect).toEqual({ kind: 'ignored' });
  });
});

describe('retry', () => {
  it('a retry is named "<quiz> (Retry)" and keeps the quiz input mode', () => {
    // app/(tabs)/index.tsx:466-472. The suffix is what SRSManager normalises, so
    // the retry updates the base round's card.
    const typed = { ...QUIZ, inputMode: 'text' };
    const retry = retryQuiz([missed()], [typed], 'Capitals');

    expect(retry.name).toBe('Capitals (Retry)');
    expect(retry.inputMode).toBe('text');
  });

  it("a retry restores each missed question's full answer list from the original quiz", () => {
    // app/(tabs)/index.tsx:456-462.
    const retry = retryQuiz([missed()], [QUIZ], 'Capitals');

    expect(retry.questions).toHaveLength(1);
    expect(retry.questions[0]).toBe(QUIZ.questions[0]);
  });

  it('a retry question the original no longer has keeps the empty option list', () => {
    // app/(tabs)/index.tsx:459: `originalQ || rq`.
    const retry = retryQuiz(
      [missed({ question: 'Gone?', correctAnswer: 'Nine', explanation: '' })],
      [QUIZ],
      'Capitals',
    );

    expect(retry.questions[0]).toEqual({
      question: 'Gone?',
      answer: 'Nine',
      answers: [],
      explanation: '',
    });
  });

  it('a retry with no original quiz returns no quiz', () => {
    // app/(tabs)/index.tsx:454: without the original the round cannot be rebuilt.
    expect(retryQuiz([missed()], [QUIZ], 'Deleted')).toBeNull();
    expect(retryQuiz([missed()], [QUIZ], null)).toBeNull();
    expect(retryQuiz([], [QUIZ], 'Capitals')).toBeNull();
  });

  it('a retry is a count round from the first question with no score, no deadline and no missed answers', () => {
    // app/(tabs)/index.tsx:440-448.
    const played = {
      ...startOf({ roundMode: 'timed', roundDeadline: 9000 }).session,
      index: 2,
      score: 1,
      wrong: [missed()],
      timeExpired: true,
    };
    const retry = retryQuiz(played.wrong, [QUIZ], 'Capitals');
    const retried = reduce(played, {
      type: 'retry',
      quiz: retry,
      questions: dealQuestions(retry),
      deal,
    });

    expect(retried.session.quiz).toBe(retry);
    expect(retried.session.index).toBe(0);
    expect(retried.session.score).toBe(0);
    expect(retried.session.wrong).toEqual([]);
    expect(retried.session.roundMode).toBe('count');
    expect(retried.session.roundDeadline).toBeNull();
    expect(retried.session.timeExpired).toBe(false);
    expect(retried.session.phase).toBe('answering');
    expect(retried.session.answers).toBe(OPTIONS);
  });

  it('a retry keeps the round length and the clock flag it had', () => {
    // app/(tabs)/index.tsx:440-448 resets neither `roundMinutes` nor
    // `timerActive`, so a retry after a count round with its clock running
    // starts with the clock still running. That is today's behaviour and it is
    // preserved, not tidied. The fixture is a count round for that reason: a
    // timed round in this setting is always `false`, and the carry-over would
    // be indistinguishable from a reset.
    const played = startOf({
      roundMode: 'count',
      roundMinutes: 7,
      timerEnabled: true,
    }).session;
    const retried = reduce(played, {
      type: 'retry',
      quiz: QUIZ,
      questions: dealQuestions(QUIZ),
      deal,
    });

    expect(played.timerActive).toBe(true);
    expect(retried.session.roundMinutes).toBe(7);
    expect(retried.session.timerActive).toBe(true);
  });
});

describe('the deal', () => {
  it('a teaching quiz keeps its authored question and answer order', () => {
    // app/(tabs)/index.tsx:164-171: `noShuffle` banks are read in order.
    const questions = dealQuestions(QUIZ);

    expect(questions.map((q) => q.ref.text)).toEqual(
      QUIZ.questions.map((q) => q.question),
    );
    expect(dealAnswers(QUIZ, questions[0])).toBe(QUIZ.questions[0].answers);
  });

  it('a shuffled deal keeps the same questions in another order', () => {
    // app/(tabs)/index.tsx:173-175.
    const shuffled = { ...QUIZ, noShuffle: false };
    const questions = dealQuestions(shuffled, () => 0);

    expect(questions.map((q) => q.ref.text).sort()).toEqual(
      QUIZ.questions.map((q) => q.question).sort(),
    );
    expect(questions.map((q) => q.ref.text)).not.toEqual(
      QUIZ.questions.map((q) => q.question),
    );
  });

  it('each dealt question gets a reference of quiz name, index and text', () => {
    // The reference is what a session built from several quizzes later needs,
    // and the offset is what keeps an appended batch from colliding with it.
    const questions = dealQuestions(QUIZ);

    expect(questions[1].ref).toEqual({
      quizName: 'Capitals',
      index: 1,
      text: 'The capital of Spain is?',
    });
    expect(sessionQuestions('Capitals', [QUIZ.questions[0]], 3)[0].ref).toEqual(
      {
        quizName: 'Capitals',
        index: 3,
        text: 'The capital of France is?',
      },
    );
  });

  it('a shuffled option order holds the same options as the authored list', () => {
    // app/(tabs)/index.tsx:181-186.
    const shuffled = { ...QUIZ, noShuffle: false };
    const question = dealQuestions(QUIZ)[0];
    const dealt = dealAnswers(shuffled, question, () => 0);

    expect(dealt.map((a) => a.answer).sort()).toEqual(
      question.source.answers.map((a) => a.answer).sort(),
    );
    expect(dealt).not.toBe(question.source.answers);
  });
});
