import { randomFromSeed } from '../random';
import {
  KNIFFEL_CATEGORIES,
  KNIFFEL_DICE,
  KNIFFEL_ROUNDS,
  MAX_ROLLS,
  UPPER_BONUS,
  UPPER_BONUS_THRESHOLD,
  applyScore,
  newKniffel,
  openCategories,
  rollKniffel,
  scoreFor,
  toggleHold,
  totalScore,
  upperBonus,
} from '../games/kniffelRules';

/**
 * The Kniffel rules, one case per clause of the design's D8 and reading 7, in
 * the plan's order. Dice rows are laid out by hand: a rule is a claim about
 * one roll, and a hand-built row states that claim in a line.
 */

describe('kniffelRules', () => {
  it('newKniffel opens with thirteen rounds, three rolls and no scores', () => {
    const state = newKniffel();
    expect(KNIFFEL_CATEGORIES).toHaveLength(13);
    expect(new Set(KNIFFEL_CATEGORIES).size).toBe(13);
    expect(KNIFFEL_ROUNDS).toBe(13);
    expect(KNIFFEL_DICE).toBe(5);
    expect(MAX_ROLLS).toBe(3);
    expect(UPPER_BONUS_THRESHOLD).toBe(63);
    expect(UPPER_BONUS).toBe(35);
    expect(state.dice).toEqual([1, 1, 1, 1, 1]);
    expect(state.held).toEqual([false, false, false, false, false]);
    expect(state.rollsLeft).toBe(3);
    expect(state.rollsThisTurn).toBe(0);
    expect(state.scores).toEqual({});
    expect(state.finished).toBe(false);
    expect(openCategories(state)).toEqual([...KNIFFEL_CATEGORIES]);
  });

  it('rollKniffel rolls five dice from the source and spends one roll', () => {
    let draws = 0;
    const source = () => {
      draws += 1;
      return 0;
    };
    const rolled = rollKniffel(newKniffel(), source);
    expect(rolled.dice).toEqual([1, 1, 1, 1, 1]);
    expect(draws).toBe(5);
    expect(rolled.rollsLeft).toBe(2);
    expect(rolled.rollsThisTurn).toBe(1);
  });

  it('rollKniffel with the same seed rolls the same faces', () => {
    const first = rollKniffel(newKniffel(), randomFromSeed(7));
    const second = rollKniffel(newKniffel(), randomFromSeed(7));
    expect(first.dice).toEqual(second.dice);
    expect(first.dice).toHaveLength(5);
    expect(first.dice.every((die) => die >= 1 && die <= 6)).toBe(true);
  });

  it('rollKniffel keeps held dice and rerolls the others', () => {
    const first = rollKniffel(newKniffel(), () => 0);
    expect(first.dice).toEqual([1, 1, 1, 1, 1]);
    const held = toggleHold(first, 2);
    let draws = 0;
    const source = () => {
      draws += 1;
      return 0.99;
    };
    const second = rollKniffel(held, source);
    expect(second.dice).toEqual([6, 6, 1, 6, 6]);
    expect(draws).toBe(4);
    expect(second.rollsLeft).toBe(1);
    expect(second.rollsThisTurn).toBe(2);
  });

  it('rollKniffel refuses a fourth roll', () => {
    const source = () => 0.5;
    let state = newKniffel();
    state = rollKniffel(state, source);
    state = rollKniffel(state, source);
    state = rollKniffel(state, source);
    expect(state.rollsLeft).toBe(0);
    expect(state.rollsThisTurn).toBe(3);
    const refused = rollKniffel(state, source);
    expect(refused).toBe(state);
    expect(refused.dice).toEqual(state.dice);
  });

  it('toggleHold works only after a roll and before the last roll is spent', () => {
    const fresh = newKniffel();
    expect(toggleHold(fresh, 0)).toBe(fresh);

    const rolled = rollKniffel(fresh, () => 0.5);
    const held = toggleHold(rolled, 1);
    expect(held.held).toEqual([false, true, false, false, false]);
    expect(rolled.held).toEqual([false, false, false, false, false]);
    expect(toggleHold(rolled, -1)).toBe(rolled);
    expect(toggleHold(rolled, 5)).toBe(rolled);
    expect(toggleHold(held, 1).held).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);

    let spent = rollKniffel(rolled, () => 0.5);
    spent = rollKniffel(spent, () => 0.5);
    expect(spent.rollsLeft).toBe(0);
    expect(toggleHold(spent, 0)).toBe(spent);
  });

  it('scoreFor upper categories counts matching pips', () => {
    expect(scoreFor('ones', [1, 1, 1, 2, 2])).toBe(3);
    expect(scoreFor('threes', [3, 3, 3, 1, 2])).toBe(9);
    expect(scoreFor('sixes', [1, 2, 3, 4, 5])).toBe(0);
  });

  it('scoreFor three and four of a kind sum all five dice only at three or four matching', () => {
    expect(scoreFor('threeOfAKind', [2, 2, 2, 5, 6])).toBe(17);
    expect(scoreFor('fourOfAKind', [2, 2, 2, 5, 6])).toBe(0);
    expect(scoreFor('threeOfAKind', [4, 4, 4, 4, 1])).toBe(17);
    expect(scoreFor('fourOfAKind', [4, 4, 4, 4, 1])).toBe(17);
    expect(scoreFor('threeOfAKind', [1, 2, 3, 4, 5])).toBe(0);
  });

  it('scoreFor full house is 25 only for three plus two', () => {
    expect(scoreFor('fullHouse', [2, 2, 3, 3, 3])).toBe(25);
    expect(scoreFor('fullHouse', [5, 5, 5, 5, 5])).toBe(0);
    expect(scoreFor('fullHouse', [1, 2, 3, 4, 5])).toBe(0);
  });

  it('scoreFor small straight is 30 and large straight is 40 on the right runs', () => {
    expect(scoreFor('smallStraight', [1, 2, 3, 4, 4])).toBe(30);
    expect(scoreFor('smallStraight', [2, 3, 4, 5, 6])).toBe(30);
    expect(scoreFor('smallStraight', [3, 4, 5, 6, 6])).toBe(30);
    expect(scoreFor('smallStraight', [1, 2, 3, 5, 6])).toBe(0);
    expect(scoreFor('largeStraight', [1, 2, 3, 4, 5])).toBe(40);
    expect(scoreFor('largeStraight', [2, 3, 4, 5, 6])).toBe(40);
    expect(scoreFor('largeStraight', [1, 2, 3, 4, 6])).toBe(0);
  });

  it('scoreFor kniffel is 50 only for five equal and chance always sums', () => {
    expect(scoreFor('kniffel', [6, 6, 6, 6, 6])).toBe(50);
    expect(scoreFor('kniffel', [6, 6, 6, 6, 5])).toBe(0);
    expect(scoreFor('chance', [1, 2, 3, 4, 5])).toBe(15);
    expect(scoreFor('chance', [6, 6, 6, 6, 6])).toBe(30);
  });

  it('applyScore crosses a category out at zero and advances the turn', () => {
    const rolled = rollKniffel(newKniffel(), () => 0.5);
    expect(rolled.dice).toEqual([4, 4, 4, 4, 4]);
    expect(scoreFor('ones', rolled.dice)).toBe(0);
    const held = toggleHold(rolled, 0);
    const scored = applyScore(held, 'ones');
    expect(scored.scores).toEqual({ ones: 0 });
    expect(openCategories(scored)).not.toContain('ones');
    expect(openCategories(scored)).toHaveLength(12);
    expect(scored.dice).toEqual([4, 4, 4, 4, 4]);
    expect(scored.held).toEqual([false, false, false, false, false]);
    expect(scored.rollsLeft).toBe(3);
    expect(scored.rollsThisTurn).toBe(0);
    expect(scored.finished).toBe(false);
  });

  it('applyScore refuses a category before a roll and refuses a filled one', () => {
    const fresh = newKniffel();
    expect(applyScore(fresh, 'ones')).toBe(fresh);

    let state = rollKniffel(fresh, () => 0.5);
    state = applyScore(state, 'ones');
    expect(state.scores.ones).toBe(0);

    state = rollKniffel(state, () => 0.5);
    const refused = applyScore(state, 'ones');
    expect(refused).toBe(state);
    expect(refused.scores).toEqual({ ones: 0 });
  });

  it('upperBonus is 35 at 63 and 0 at 62', () => {
    const at63 = {
      ones: 5,
      twos: 10,
      threes: 15,
      fours: 16,
      fives: 15,
      sixes: 2,
    };
    expect(upperBonus(at63)).toBe(35);
    expect(upperBonus({ ...at63, sixes: 1 })).toBe(0);
    expect(upperBonus({})).toBe(0);
    expect(upperBonus({ sixes: 30 })).toBe(0);
  });

  it('totalScore sums the sheet and a maximum sheet reaches 375', () => {
    const maxed = {
      ones: 5,
      twos: 10,
      threes: 15,
      fours: 20,
      fives: 25,
      sixes: 30,
      threeOfAKind: 30,
      fourOfAKind: 30,
      fullHouse: 25,
      smallStraight: 30,
      largeStraight: 40,
      kniffel: 50,
      chance: 30,
    };
    expect(upperBonus(maxed)).toBe(35);
    expect(totalScore(maxed)).toBe(375);
    expect(totalScore({ ones: 3, chance: 21 })).toBe(24);
    expect(totalScore({})).toBe(0);
  });

  it('the thirteenth score finishes the sheet and later rolls do nothing', () => {
    const source = () => 0.5;
    let state = newKniffel();
    for (let index = 0; index < KNIFFEL_ROUNDS - 1; index += 1) {
      state = rollKniffel(state, source);
      state = applyScore(state, KNIFFEL_CATEGORIES[index]);
      expect(state.finished).toBe(false);
    }
    expect(openCategories(state)).toEqual([KNIFFEL_CATEGORIES[12]]);

    state = rollKniffel(state, source);
    state = applyScore(state, KNIFFEL_CATEGORIES[12]);
    expect(state.finished).toBe(true);
    expect(openCategories(state)).toEqual([]);

    expect(rollKniffel(state, source)).toBe(state);
    expect(applyScore(state, 'ones')).toBe(state);
    expect(toggleHold(state, 0)).toBe(state);
  });

  it('rollKniffel and applyScore never mutate the state they were given', () => {
    const state = rollKniffel(newKniffel(), randomFromSeed(7));
    const before = JSON.parse(JSON.stringify(state));

    const rolled = rollKniffel(state, () => 0.5);
    expect(state).toEqual(before);
    expect(rolled).not.toBe(state);
    expect(rolled.dice).not.toBe(state.dice);
    expect(rolled.held).not.toBe(state.held);

    const rolledBefore = JSON.parse(JSON.stringify(rolled));
    const toggled = toggleHold(rolled, 0);
    expect(rolled).toEqual(rolledBefore);
    expect(toggled).not.toBe(rolled);
    expect(toggled.held).not.toBe(rolled.held);
    expect(toggled.held[0]).toBe(true);
    expect(rolled.held[0]).toBe(false);

    const toggleBefore = JSON.parse(JSON.stringify(toggled));
    const scored = applyScore(toggled, 'chance');
    expect(toggled).toEqual(toggleBefore);
    expect(scored).not.toBe(toggled);
    expect(scored.scores).not.toBe(toggled.scores);
    expect(scored.held).toEqual([false, false, false, false, false]);
    expect(scored.held).not.toBe(toggled.held);
    expect(toggled.scores).toEqual({});
  });
});
