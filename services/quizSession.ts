/**
 * One quiz round as a value: the type, the transitions and the deal.
 *
 * The screen used to hold this in its own `useState` and decide there what the
 * next question was and what an answer did to the round. That made the rule
 * untestable without a renderer (this repo has none) and it let a finished round
 * be written to by an answer that arrived after the finish. Everything here is a
 * pure function of `(session, event)`: `now`, the deal and the append callback
 * are inputs, so a test runs a whole round with no React, no storage, no timers.
 *
 * The `batchedWithAnswer` field on `advance` is a copy of a defect, not a rule.
 * With the explanation panel off, `app/(tabs)/index.tsx` advanced the round in
 * the same handler that recorded the answer, so the finished round reported the
 * score from before that answer; with the panel on, the advance came a render
 * later and the round reported one more than it scored. A pure reducer cannot
 * see a render, so the lag arrives as an input. Slice 2 deletes it.
 */
import type { Answer, Quiz, QuizQuestion } from '../components/types';
import { judgeAnswer } from './answerMode';
import { answeredCount, remainingSeconds } from './timedRound';
import type { RoundMode } from './timedRound';

/** Where a question came from. Stable across sessions, so one session can hold
 *  questions from more than one quiz later without a type change. */
export type QuestionRef = {
  quizName: string;
  index: number; // position in the list the question was dealt from
  text: string; // the question as the bank wrote it
};

/** One dealt question: the reference plus the bank's own record. */
export type SessionQuestion = {
  ref: QuestionRef;
  source: QuizQuestion;
};

/** `reviewing` means an answer is recorded and the advance has not happened. */
export type SessionPhase = 'answering' | 'reviewing' | 'finished';

/** A missed answer, in the shape the score screen and the retry round read. */
export type WrongAnswerRecord = {
  question: string;
  correctAnswer: string;
  userAnswer: string;
  explanation?: string;
};

/** The session-scoped fields of a round and nothing else. */
export type QuizSession = {
  quiz: Quiz; // 1  identity, name, inputMode, authored length
  questions: SessionQuestion[]; // 2  the dealt question order
  answers: Answer[]; // 3  the dealt answer order for questions[index]
  index: number; // 4  position in questions
  score: number; // 5  correct answers recorded
  wrong: WrongAnswerRecord[]; // 6  missed answers, in the order they were missed
  roundMode: RoundMode; // 7  count or timed
  roundMinutes: number; // 8  timed length
  roundDeadline: number | null; // 9  when the timed clock runs out
  timerActive: boolean; // 10 the count-mode clock running
  timeExpired: boolean; // 11 a clock has fired
  phase: SessionPhase; // 12 answering, reviewing or finished
};

/** Deals the option order for one question. Injected, so the reducer is pure. */
export type SessionDeal = (question: SessionQuestion) => Answer[];

export type FinishReason =
  | 'completed' // the last question was advanced past
  | 'count-timer' // the count-mode clock fired
  | 'timed-round-end' // a timed round reached its deadline
  | 'flashcards'; // the carousel reached its end

export type FinishedEffect = {
  kind: 'finished';
  reason: FinishReason;
  score: number; // correct answers the finish reports
  attempts: number; // score + wrong.length, the "did anybody play" count
  total: number; // what the score screen shows as the denominator
  won: boolean; // the result the counters record
  timeExpired: boolean;
};

export type SessionEffect =
  | { kind: 'ignored' }
  | {
      kind: 'answered';
      ref: QuestionRef;
      source: QuizQuestion;
      correct: boolean;
    }
  | FinishedEffect;

export type SessionEvent =
  | {
      type: 'start';
      quiz: Quiz;
      questions: SessionQuestion[];
      deal: SessionDeal;
      roundMode: RoundMode;
      roundMinutes: number;
      roundDeadline: number | null;
      timerEnabled: boolean;
    }
  | { type: 'answer'; answer: string }
  | {
      type: 'advance';
      deal: SessionDeal;
      append?: () => SessionQuestion[];
      lastAnswerCorrect: boolean;
      /** Slice 1 only: pins the stale read at `index.tsx:403-415`. Slice 2 deletes it. */
      batchedWithAnswer: boolean;
    }
  | { type: 'tick'; now: number }
  | { type: 'timeUp' }
  | { type: 'finish' }
  | {
      type: 'retry';
      quiz: Quiz;
      questions: SessionQuestion[];
      deal: SessionDeal;
    };

export type SessionTransition = {
  session: QuizSession | null;
  effect: SessionEffect;
};

const ignored = (session: QuizSession | null): SessionTransition => ({
  session,
  effect: { kind: 'ignored' },
});

/** Deals the options for the question at `index`, keeping the old ones when the
 *  list has no such question: a round whose next question is missing must not
 *  render an empty answer list. */
const dealAt = (
  deal: SessionDeal,
  questions: SessionQuestion[],
  index: number,
  fallback: Answer[],
): Answer[] => (questions[index] ? deal(questions[index]) : fallback);

export function reduce(
  session: QuizSession | null,
  event: SessionEvent,
): SessionTransition {
  if (event.type === 'start') {
    const { questions } = event;
    return {
      session: {
        quiz: event.quiz,
        questions,
        answers: dealAt(event.deal, questions, 0, []),
        index: 0,
        score: 0,
        wrong: [],
        roundMode: event.roundMode,
        roundMinutes: event.roundMinutes,
        roundDeadline: event.roundDeadline,
        // A timed round owns its deadline and must not start the global
        // countdown, even when the timer setting is on.
        timerActive: event.roundMode === 'count' && event.timerEnabled,
        timeExpired: false,
        phase: 'answering',
      },
      effect: { kind: 'ignored' },
    };
  }

  if (session === null) return ignored(null);

  if (event.type === 'retry') {
    return {
      session: {
        quiz: event.quiz,
        questions: event.questions,
        answers: dealAt(event.deal, event.questions, 0, []),
        index: 0,
        score: 0,
        wrong: [],
        roundMode: 'count',
        // A retry is a fixed list of missed questions, but the round length and
        // the count-mode clock flag are not what it resets, so they carry over.
        roundMinutes: session.roundMinutes,
        roundDeadline: null,
        timerActive: session.timerActive,
        timeExpired: false,
        phase: 'answering',
      },
      effect: { kind: 'ignored' },
    };
  }

  switch (event.type) {
    case 'answer': {
      // The answer card already refuses a second tap per question; this is the
      // same rule where the round lives, so a second submission cannot score.
      if (session.phase === 'reviewing') return ignored(session);
      const current = session.questions[session.index];
      if (!current) return ignored(session);
      const correct = judgeAnswer(current.source.answer, event.answer);
      return {
        session: {
          ...session,
          score: correct ? session.score + 1 : session.score,
          wrong: correct
            ? session.wrong
            : [
                ...session.wrong,
                {
                  question: current.ref.text,
                  correctAnswer: current.source.answer,
                  userAnswer: event.answer,
                  explanation: current.source.explanation,
                },
              ],
          phase: 'reviewing',
        },
        effect: {
          kind: 'answered',
          ref: current.ref,
          source: current.source,
          correct,
        },
      };
    }

    case 'advance': {
      const { questions, index } = session;
      if (session.roundMode === 'timed') {
        // A timed round has no end-of-list branch: it deals another batch and
        // moves on, so it ends only when its clock does.
        const extended =
          index >= questions.length - 1
            ? questions.concat(event.append ? event.append() : [])
            : questions;
        const next = index + 1;
        return {
          session: {
            ...session,
            questions: extended,
            index: next,
            answers: dealAt(event.deal, extended, next, session.answers),
            phase: 'answering',
          },
          effect: { kind: 'ignored' },
        };
      }
      if (index < questions.length - 1) {
        const next = index + 1;
        return {
          session: {
            ...session,
            index: next,
            answers: dealAt(event.deal, questions, next, session.answers),
            phase: 'answering',
          },
          effect: { kind: 'ignored' },
        };
      }
      // The defect this slice pins: the batched path reports one short of the
      // score and calls a perfect run a loss; the panel path reports one over.
      const reported = event.batchedWithAnswer
        ? session.score - (event.lastAnswerCorrect ? 1 : 0)
        : session.score + (event.lastAnswerCorrect ? 1 : 0);
      const won = event.batchedWithAnswer
        ? reported === questions.length
        : session.score === questions.length;
      return {
        session: { ...session, phase: 'finished', timerActive: false },
        effect: {
          kind: 'finished',
          reason: 'completed',
          score: reported,
          attempts: session.score + session.wrong.length,
          total: questions.length,
          won,
          timeExpired: false,
        },
      };
    }

    case 'tick': {
      if (session.roundDeadline === null || session.phase === 'finished') {
        return ignored(session);
      }
      if (remainingSeconds(session.roundDeadline, event.now) !== 0) {
        return ignored(session);
      }
      const attempts = session.score + session.wrong.length;
      return {
        session: {
          ...session,
          phase: 'finished',
          timeExpired: true,
          timerActive: false,
        },
        effect: {
          kind: 'finished',
          reason: 'timed-round-end',
          score: session.score,
          attempts,
          total: answeredCount(session.score, session.wrong.length),
          // An empty round is not a finished round: nobody played, so nothing
          // is won and no XP moves.
          won: attempts > 0,
          timeExpired: true,
        },
      };
    }

    case 'timeUp': {
      return {
        session: {
          ...session,
          phase: 'finished',
          timeExpired: true,
          timerActive: false,
        },
        effect: {
          kind: 'finished',
          reason: 'count-timer',
          score: session.score,
          attempts: session.score + session.wrong.length,
          total: session.questions.length,
          won: false,
          timeExpired: true,
        },
      };
    }

    case 'finish': {
      return {
        session: { ...session, phase: 'finished' },
        effect: {
          kind: 'finished',
          reason: 'flashcards',
          score: session.score,
          attempts: session.score + session.wrong.length,
          total: session.questions.length,
          won: session.score === session.questions.length,
          timeExpired: false,
        },
      };
    }

    default:
      return ignored(session);
  }
}

/**
 * The retry round's quiz, rebuilt from the questions that were missed.
 *
 * `lastPlayedQuizName` is the identity the session has already lost by the time
 * the score screen shows, so the retry is keyed on it rather than on the
 * session. Returns null when the bank the round came from is gone: a retry of
 * questions with no options left would show an empty question.
 */
export function retryQuiz(
  wrong: WrongAnswerRecord[],
  quizzes: Quiz[],
  lastPlayedQuizName: string | null,
): Quiz | null {
  if (wrong.length === 0) return null;
  const originalQuiz = quizzes.find((q) => q.name === lastPlayedQuizName);
  if (!originalQuiz) return null;

  const rebuilt: QuizQuestion[] = wrong.map((missed) => ({
    question: missed.question,
    answer: missed.correctAnswer,
    answers: [], // filled from the original below when it still has one
    explanation: missed.explanation || '',
  }));
  const questions = rebuilt.map(
    (rq) =>
      originalQuiz.questions.find((oq) => oq.question === rq.question) || rq,
  );

  return {
    // The SRS manager normalises this suffix, so a retry updates the card the
    // base round created instead of forking a second schedule.
    name: `${lastPlayedQuizName} (Retry)`,
    questions,
    inputMode: originalQuiz.inputMode,
  };
}

/** A copy of `items` in a new order. `random` is injected so a test can seed it. */
export function shuffleArray<T>(
  items: T[],
  random: () => number = Math.random,
): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/** Wraps questions in references. `offset` continues the index across batches,
 *  so an appended batch cannot collide with a question already in the session. */
export function sessionQuestions(
  quizName: string,
  questions: QuizQuestion[],
  offset = 0,
): SessionQuestion[] {
  return questions.map((source, position) => ({
    ref: { quizName, index: offset + position, text: source.question },
    source,
  }));
}

/** The question order a round starts with. `noShuffle` keeps authored order. */
export function dealQuestions(
  quiz: Quiz,
  random?: () => number,
): SessionQuestion[] {
  const questions = quiz.noShuffle
    ? quiz.questions
    : shuffleArray(quiz.questions, random);
  return sessionQuestions(quiz.name, questions);
}

/** The option order for one question, keeping authored order for `noShuffle`. */
export function dealAnswers(
  quiz: Quiz,
  question: SessionQuestion,
  random?: () => number,
): Answer[] {
  return quiz.noShuffle
    ? question.source.answers
    : shuffleArray(question.source.answers, random);
}
