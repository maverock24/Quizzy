/**
 * Two questions one answer raises, answered from one place.
 *
 * `asksConfidence` is offered only after a miss: a correct answer already says
 * the recall worked, and asking anyway would be a tap with nothing to learn
 * from it. `opensExplanation` is where the confidence pays off, and only in the
 * hypercorrection case: a confident miss is the answer worth explaining, so the
 * panel opens even with the setting off. A guessed miss is not: the user knows
 * they guessed, and the panel is still the setting's business.
 *
 * They are one rule because the panel opening decides whether the tap advances.
 * The screen advances when no panel opens, so the two readings cannot disagree
 * and leave a Sure miss on a screen with no way forward.
 */
import type { SRSConfidence } from '../components/types';

export function asksConfidence(correct: boolean): boolean {
  return !correct;
}

export function opensExplanation(
  showExplanation: boolean,
  correct: boolean,
  confidence: SRSConfidence | undefined,
): boolean {
  return showExplanation || (!correct && confidence === 3);
}
