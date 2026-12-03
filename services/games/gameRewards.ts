/**
 * What a finished game pays out.
 *
 * Kept pure and out of the provider so the payout decision is testable without
 * mounting React. A finished game is worth a fixed 10 XP and a new personal
 * best is worth 15. `MAX_GAME_XP` caps what the provider will accept, so a
 * caller that copies a number from the quiz reward table gets refused instead
 * of paid.
 */

export const GAME_FINISH_XP = 10;
export const GAME_BEST_XP = 15;
export const MAX_GAME_XP = 15;

/** The payout for one finished game: a best is worth more than a plain win. */
export function rewardFor(improved: boolean): number {
  return improved ? GAME_BEST_XP : GAME_FINISH_XP;
}

/** A whole number of points within the game cap, and never nothing. */
export function isRewardable(points: number): boolean {
  return Number.isInteger(points) && points > 0 && points <= MAX_GAME_XP;
}
