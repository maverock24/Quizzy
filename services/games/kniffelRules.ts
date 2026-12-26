/**
 * Kniffel, the German Yahtzee: one solo score sheet of five dice, thirteen
 * categories and three rolls per turn. Pure like the rest of
 * `services/games/`: no React, no components, no SVG imports, no I/O, nothing
 * throws, and nothing writes its input. A move that is not legal is refused
 * by returning the state reference it was given, so a caller can compare and
 * skip the re-render. The only randomness is the seeded roll in `rollKniffel`,
 * which defaults to the app source in `services/random.ts`.
 *
 * Rules (D8 and plan reading 7):
 * - Five dice, thirteen categories: ones, twos, threes, fours, fives, sixes,
 *   three of a kind, four of a kind, full house, small straight, large
 *   straight, Kniffel and chance. Three rolls per turn; held dice stay and the
 *   rest reroll.
 * - The upper six score face value times matching pips. A sum of 63 or more
 *   in the upper section earns the 35 point bonus. The six upper categories
 *   maximum at 105, so the bonus brings 140, and with the 235 maximum of the
 *   lower section the highest possible sheet is 375.
 * - Lower section: three of a kind and four of a kind sum all five dice when a
 *   face appears at least three or four times; full house is 25 only for a
 *   three plus a two; small straight is 30 for four consecutive distinct
 *   faces; large straight is 40 for five; Kniffel is 50 for five equal; chance
 *   is always the sum of the five dice.
 * - Reading 7 exclusions: no joker rule and no second-Kniffel bonus; a
 *   five-of-a-kind is not a full house; a category may be scored only after
 *   at least one roll in the turn. Scoring a category with zero crosses it
 *   out. The thirteenth score finishes the sheet.
 */

import { random as appRandom } from '../random';
import { rollDice } from './dice';
import type { DieValue } from './dice';

export const KNIFFEL_CATEGORIES = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'threeOfAKind',
  'fourOfAKind',
  'fullHouse',
  'smallStraight',
  'largeStraight',
  'kniffel',
  'chance',
] as const;

export type KniffelCategory = (typeof KNIFFEL_CATEGORIES)[number];

export const KNIFFEL_DICE = 5;
export const KNIFFEL_ROUNDS = 13;
export const MAX_ROLLS = 3;
export const UPPER_BONUS_THRESHOLD = 63;
export const UPPER_BONUS = 35;

export interface KniffelState {
  /** Five faces, `[1, 1, 1, 1, 1]` before the first roll. */
  dice: DieValue[];
  /** Five flags, one per die. */
  held: boolean[];
  /** Rolls left in the current turn; 3 at the start of a turn. */
  rollsLeft: number;
  /** Scored categories; a category scored at 0 is present with value 0. */
  scores: Partial<Record<KniffelCategory, number>>;
  /** Rolls made this turn, 0..3, reset when a category is scored. */
  rollsThisTurn: number;
  finished: boolean;
}

const UPPER_CATEGORIES: readonly KniffelCategory[] = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
];

const UPPER_FACE: Partial<Record<KniffelCategory, DieValue>> = {
  ones: 1,
  twos: 2,
  threes: 3,
  fours: 4,
  fives: 5,
  sixes: 6,
};

const FACE_VALUES: readonly DieValue[] = [1, 2, 3, 4, 5, 6];

/** A fresh sheet: no scores, three rolls and an opening face-up row. */
export function newKniffel(): KniffelState {
  return {
    dice: Array.from({ length: KNIFFEL_DICE }, (): DieValue => 1),
    held: Array.from({ length: KNIFFEL_DICE }, () => false),
    rollsLeft: MAX_ROLLS,
    scores: {},
    rollsThisTurn: 0,
    finished: false,
  };
}

/**
 * Reroll every die whose hold flag is false, one source draw per rerolled die.
 * A finished sheet, an exhausted turn or a malformed dice array is refused by
 * returning the state reference it was given.
 */
export function rollKniffel(
  state: KniffelState,
  source: () => number = appRandom,
): KniffelState {
  if (
    state.finished ||
    state.rollsLeft <= 0 ||
    state.dice.length !== KNIFFEL_DICE
  ) {
    return state;
  }
  const rerolled = state.dice
    .map((_, index) => index)
    .filter((index) => !state.held[index]);
  const fresh = rollDice(rerolled.length, source);
  const dice = state.dice.map((die, index) => {
    const at = rerolled.indexOf(index);
    if (at === -1) {
      return die;
    }
    const rolled = fresh[at];
    return rolled === undefined ? die : rolled;
  });
  return {
    ...state,
    dice,
    held: [...state.held],
    rollsLeft: state.rollsLeft - 1,
    rollsThisTurn: state.rollsThisTurn + 1,
  };
}

/**
 * Flip one hold flag. Only after a roll this turn, before the last roll is
 * spent, on an unfinished sheet and for a die index 0..4; anything else
 * returns the state reference it was given.
 */
export function toggleHold(state: KniffelState, index: number): KniffelState {
  if (
    state.finished ||
    state.rollsThisTurn <= 0 ||
    state.rollsLeft <= 0 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= KNIFFEL_DICE
  ) {
    return state;
  }
  return {
    ...state,
    held: state.held.map((flag, at) => (at === index ? !flag : flag)),
  };
}

function countsOf(dice: readonly DieValue[]): Record<DieValue, number> {
  const counts: Record<DieValue, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  };
  for (const die of dice) {
    if (die >= 1 && die <= 6) {
      counts[die] += 1;
    }
  }
  return counts;
}

function sumOf(dice: readonly DieValue[]): number {
  return dice.reduce((total, die) => total + die, 0);
}

/** True when the ascending distinct faces contain `length` consecutive values. */
function hasRun(present: readonly DieValue[], length: number): boolean {
  let run = 0;
  let previous = 0;
  for (const face of present) {
    run = face === previous + 1 ? run + 1 : 1;
    previous = face;
    if (run >= length) {
      return true;
    }
  }
  return false;
}

/**
 * The score of one category for five dice. Upper categories count matching
 * pips; three/four of a kind sum all five dice only at three/four matching;
 * full house is 25 only for a three plus a two (five equal is zero); small
 * straight is 30 and large straight 40 on the right runs; Kniffel is 50 only
 * for five equal; chance always sums. No joker or second-Kniffel bonus.
 */
export function scoreFor(
  category: KniffelCategory,
  dice: readonly DieValue[],
): number {
  const counts = countsOf(dice);
  const total = sumOf(dice);
  const present = FACE_VALUES.filter((face) => counts[face] > 0);
  const pattern = present.map((face) => counts[face]).sort((a, b) => a - b);
  const maxCount = present.reduce(
    (best, face) => Math.max(best, counts[face]),
    0,
  );

  const upperFace = UPPER_FACE[category];
  if (upperFace !== undefined) {
    return upperFace * counts[upperFace];
  }

  switch (category) {
    case 'threeOfAKind':
      return maxCount >= 3 ? total : 0;
    case 'fourOfAKind':
      return maxCount >= 4 ? total : 0;
    case 'fullHouse':
      return pattern.length === 2 && pattern[0] === 2 && pattern[1] === 3
        ? 25
        : 0;
    case 'smallStraight':
      return hasRun(present, 4) ? 30 : 0;
    case 'largeStraight':
      return hasRun(present, 5) ? 40 : 0;
    case 'kniffel':
      return dice.length === KNIFFEL_DICE && present.length === 1 ? 50 : 0;
    case 'chance':
      return total;
    default:
      return 0;
  }
}

/** The categories this sheet has not scored yet, in table order. */
export function openCategories(state: KniffelState): KniffelCategory[] {
  return KNIFFEL_CATEGORIES.filter(
    (category) => state.scores[category] === undefined,
  );
}

/**
 * Store one category's score, including 0 to cross it out, and start the next
 * turn: the rolled faces stay on the table, holds clear, three rolls return.
 * Refused before a roll, on a finished sheet or for a filled category.
 */
export function applyScore(
  state: KniffelState,
  category: KniffelCategory,
): KniffelState {
  if (
    state.finished ||
    state.rollsThisTurn <= 0 ||
    !KNIFFEL_CATEGORIES.includes(category) ||
    state.scores[category] !== undefined
  ) {
    return state;
  }
  const scores: Partial<Record<KniffelCategory, number>> = {
    ...state.scores,
    [category]: scoreFor(category, state.dice),
  };
  const finished = KNIFFEL_CATEGORIES.every(
    (entry) => scores[entry] !== undefined,
  );
  return {
    ...state,
    dice: [...state.dice],
    held: state.held.map(() => false),
    rollsLeft: MAX_ROLLS,
    scores,
    rollsThisTurn: 0,
    finished,
  };
}

/** 35 when the six upper scores sum to at least 63, else 0. */
export function upperBonus(scores: KniffelState['scores']): number {
  const upper = UPPER_CATEGORIES.reduce(
    (sum, category) => sum + (scores[category] ?? 0),
    0,
  );
  return upper >= UPPER_BONUS_THRESHOLD ? UPPER_BONUS : 0;
}

/** Every scored category plus the upper bonus; a fresh sheet is 0, max 375. */
export function totalScore(scores: KniffelState['scores']): number {
  const scored = KNIFFEL_CATEGORIES.reduce(
    (sum, category) => sum + (scores[category] ?? 0),
    0,
  );
  return scored + upperBonus(scores);
}
