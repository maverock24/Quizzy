import {
  GAME_BEST_XP,
  GAME_FINISH_XP,
  isRewardable,
  MAX_GAME_XP,
  rewardFor,
} from '../games/gameRewards';

describe('rewardFor', () => {
  it('pays 15 for a personal best and 10 for any other finish', () => {
    expect(rewardFor(true)).toBe(15);
    expect(rewardFor(false)).toBe(10);
  });
});

describe('isRewardable', () => {
  it('accepts both payouts the games can produce', () => {
    expect(isRewardable(10)).toBe(true);
    expect(isRewardable(15)).toBe(true);
  });

  it('isRewardable(0) is false, because a game cannot pay out nothing', () => {
    expect(isRewardable(0)).toBe(false);
  });

  it('isRewardable(40) is false, because the cap refuses a quiz-sized reward', () => {
    expect(isRewardable(40)).toBe(false);
  });

  it('isRewardable(7.5) is false, because the points must be whole', () => {
    expect(isRewardable(7.5)).toBe(false);
  });
});

describe('the constant pair', () => {
  it('keeps the best payout equal to the cap so the two cannot drift', () => {
    expect(GAME_BEST_XP).toBe(MAX_GAME_XP);
    expect(GAME_FINISH_XP).toBeLessThan(GAME_BEST_XP);
  });
});
