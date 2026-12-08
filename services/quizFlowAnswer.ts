/**
 * The seam between judging an answer and the review schedule.
 *
 * Screens call this instead of `recordAnswer` so the failure handling lives in
 * one place: a quiz round must finish even when storage is full or corrupt, so
 * this promise never rejects and the caller has nothing to wait for. It is also
 * the one file that changes when the review UI starts producing three grades
 * instead of two, and the one seam a test can drive.
 *
 * The `"<name> (Retry)"` suffix is not stripped here. The scheduler normalises
 * it while it resolves the card, so a retry updates the card the base round
 * created rather than forking a second one, and that rule stays in the module
 * that owns card identity.
 *
 * There is no deduplication here on purpose: only the caller knows what counts
 * as one answer, and a retry round answers the same question again on purpose,
 * so a guard keyed on the question would silently drop a real review. The
 * guard sits where the tap arrives, in `components/Question.tsx`.
 */
import { QuizQuestion, SRSConfidence } from '../components/types';
import {
  GRADE_AGAIN,
  GRADE_GOOD,
  GRADE_HARD,
  recordAnswer,
  recordConfidence,
} from '../components/learning/SRSManager';
import type { ReviewGrade } from '../components/learning/SRSManager';

/** What one quiz answer is worth as a review: right is Good, wrong is Again. */
export function gradeForQuizAnswer(correct: boolean): ReviewGrade {
  return correct ? GRADE_GOOD : GRADE_AGAIN;
}

/**
 * What the warmup still has to ask before one answer becomes one review.
 *
 * `record-now` means the grade is settled by the verdict alone and the caller
 * writes it straight away; `ask` means the user is the one who knows how hard
 * the recall felt, so the caller offers those grades and waits for the pick.
 * Again is in the vocabulary but never offered: a wrong answer is not a
 * judgement call.
 */
export type WarmupGradeStep =
  | { kind: 'record-now'; grade: ReviewGrade }
  | { kind: 'ask'; grades: ReviewGrade[] };

export function warmupGradeStep(correct: boolean): WarmupGradeStep {
  return correct
    ? { kind: 'ask', grades: [GRADE_HARD, GRADE_GOOD] }
    : { kind: 'record-now', grade: GRADE_AGAIN };
}

export async function recordQuizAnswer(
  quizName: string,
  question: QuizQuestion,
  grade: ReviewGrade,
): Promise<void> {
  try {
    await recordAnswer(quizName, question.question, question.answer, grade);
  } catch (error) {
    // A lost review is cheaper than a round that stops mid-question, and there
    // is nothing above this line that could usefully retry.
    console.error('Failed to record an answer for review:', error);
  }
}

/**
 * Attach the confidence the user tapped to the review that answer wrote.
 *
 * Same contract as `recordQuizAnswer`: a lost rating is cheaper than a round
 * that stops, and the caller has nothing useful to do with a rejection.
 */
export async function recordQuizConfidence(
  quizName: string,
  question: QuizQuestion,
  confidence: SRSConfidence,
): Promise<void> {
  try {
    await recordConfidence(
      quizName,
      question.question,
      question.answer,
      confidence,
    );
  } catch (error) {
    console.error('Failed to record a confidence rating for review:', error);
  }
}
