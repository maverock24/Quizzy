/**
 * Two questions one answer raises, answered from one place.
 *
 * `asksConfidence` is offered only after a miss: a correct answer already says
 * the recall worked, and asking anyway would be a tap with nothing to learn
 * from it. `showsConfidencePrompt` is when the row is actually on screen, which
 * is narrower: a timed round is owned by its clock, so it cannot wait for a
 * tap that may never come, and a miss that has already been rated has nothing
 * left to ask. `opensExplanation` is where the confidence pays off, and only in
 * the hypercorrection case: a confident miss is the answer worth explaining, so
 * the panel opens even with the setting off. A guessed miss is not: the user
 * knows they guessed, and the panel is still the setting's business.
 *
 * They are one rule because the panel opening decides whether the tap advances.
 * The screen advances when no panel and no row is up, so the two readings
 * cannot disagree and leave a Sure miss on a screen with no way forward.
 */
import type { SRSConfidence } from '../components/types';

export function asksConfidence(correct: boolean): boolean {
  return !correct;
}

/**
 * Whether the confidence row is on screen for this answer.
 *
 * One predicate and not a condition in the screen's JSX, because the advance
 * has to read the same thing: anything the row owns must not also be advanced
 * past. `timed` is the round's clock, not the global timer: only the round that
 * ends on its own deadline can take the screen out from under the row.
 */
export function showsConfidencePrompt(
  correct: boolean,
  timed: boolean,
  confidence: SRSConfidence | undefined,
): boolean {
  return asksConfidence(correct) && !timed && confidence === undefined;
}

export function opensExplanation(
  showExplanation: boolean,
  correct: boolean,
  confidence: SRSConfidence | undefined,
): boolean {
  return showExplanation || (!correct && confidence === 3);
}
