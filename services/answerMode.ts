/**
 * Answer judging: one rule every screen shares.
 *
 * A plain integer is the only numeric answer a child can type. A thousands
 * separator, a unit, a clock time and a fraction read better as buttons, and
 * `1000` for `1.000` would be marked wrong by the exact-match check.
 *
 * `judgeAnswer` is the single correctness rule every screen calls, so a screen
 * cannot tell a player an answer is right while the host scores it wrong.
 */
export function isTypedAnswer(answer: string): boolean {
  return /^-?\d+$/.test(answer.trim());
}

/**
 * An answer is compared the same way everywhere: trimmed, without case. The
 * host scores with this and the room screen shows its instant feedback with
 * this, so what the player is told and what the host records never disagree.
 */
export function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * An empty or whitespace-only input is never correct, even against a stored
 * answer that is itself blank: comparing two normalised empty strings used to
 * agree, which marked a blank submission right.
 *
 * A typed answer reaches this as a string, but the multiplayer host scores a
 * message it did not build, so the type check is the boundary and lives here
 * rather than in each caller.
 */
export function judgeAnswer(correctAnswer: string, input: string): boolean {
  if (typeof correctAnswer !== 'string' || typeof input !== 'string') {
    return false;
  }
  const trimmedCorrect = correctAnswer.trim();
  const trimmedInput = input.trim();
  if (!trimmedCorrect || !trimmedInput) {
    return false;
  }
  // `007` and `7` are the same answer typed two ways; nothing else in the
  // shipped banks is numeric, and a fraction stays a string so `3/4` does not
  // silently become `0.75`.
  if (isTypedAnswer(trimmedCorrect) && isTypedAnswer(trimmedInput)) {
    return Number(trimmedCorrect) === Number(trimmedInput);
  }
  return normalizeAnswer(correctAnswer) === normalizeAnswer(input);
}

/**
 * Whether a typed answer is one the judge cannot settle, so the card has to ask.
 *
 * `judgeAnswer` folds case and trims, which leaves a rewording of a prose
 * answer false with no way to tell a miss from a paraphrase. A plain integer is
 * the one answer a child can type and the judge compares numerically, so an
 * integer item is always settled and never asks.
 *
 * The card is not overturning the judge here, it is filling the only blank the
 * judge leaves: the question is asked only where `judgeAnswer` already returned
 * false, so "I was wrong" hands up the same string that was refused and "I was
 * right" hands up the stored answer, which `judgeAnswer` accepts.
 */
export function needsSelfCheck(correctAnswer: string, input: string): boolean {
  return !isTypedAnswer(correctAnswer) && !judgeAnswer(correctAnswer, input);
}
