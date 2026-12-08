/**
 * The two questions one rule answers: does this answer ask for a confidence,
 * and does the explanation panel open anyway.
 *
 * They are one rule on purpose. The panel opening is what decides whether the
 * tap advances, so a Sure miss that opened nothing would be a dead end, and a
 * miss that opened the panel while the screen advanced would skip the panel the
 * user was promised.
 */
import { opensExplanation, asksConfidence } from '../reviewConfidence';

describe('review confidence gate', () => {
  it('a wrong answer is asked for a confidence, a correct one is not', () => {
    expect(asksConfidence(false)).toBe(true);
    expect(asksConfidence(true)).toBe(false);
  });

  it('the setting decides the panel when nothing else does', () => {
    expect(opensExplanation(true, false, undefined)).toBe(true);
    expect(opensExplanation(false, false, undefined)).toBe(false);
  });

  it('a confident miss opens the panel with the setting off', () => {
    expect(opensExplanation(false, false, 3)).toBe(true);
  });

  it('a guessed or unsure miss leaves the panel as the setting has it', () => {
    expect(opensExplanation(false, false, 1)).toBe(false);
    expect(opensExplanation(false, false, 2)).toBe(false);
  });
});
