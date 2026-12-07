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
