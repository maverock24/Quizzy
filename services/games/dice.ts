/**
 * The one die model shared by Kniffel and Mensch ärgere dich nicht: a clamped
 * 1..6 roll from the app random source, and the pip layout of each face in
 * normalised `0..1` coordinates. No React, no components, no SVG imports.
 */

import { random as appRandom } from '../random';

export const DIE_FACES = [1, 2, 3, 4, 5, 6] as const;

export type DieValue = (typeof DIE_FACES)[number];

/** The most dice one roll may ask for; Mensch rolls one and Kniffel five. */
export const MAX_DICE = 5;

/**
 * One die from `source`, clamped into the six faces. A source answering
 * exactly 1 would index past the table, so the index is clamped rather than
 * only floored.
 */
export function rollDie(source: () => number = appRandom): DieValue {
  const index = Math.floor(source() * DIE_FACES.length);
  const clamped = Math.min(Math.max(index, 0), DIE_FACES.length - 1);
  return DIE_FACES[clamped];
}

/**
 * `count` dice from `source`, with the count floored and clamped into
 * `0..MAX_DICE`. A non-finite count rolls nothing. One source draw per die.
 */
export function rollDice(
  count: number,
  source: () => number = appRandom,
): DieValue[] {
  const safe = Number.isFinite(count) ? Math.floor(count) : 0;
  const clamped = Math.min(Math.max(safe, 0), MAX_DICE);
  const dice: DieValue[] = [];
  for (let i = 0; i < clamped; i += 1) {
    dice.push(rollDie(source));
  }
  return dice;
}

/** One pip position in normalised face coordinates. */
export type PipCentre = readonly [number, number];

/** The pip layout of every face, symmetric about the centre `(0.5, 0.5)`. */
const PIPS: Record<DieValue, readonly PipCentre[]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.3, 0.3],
    [0.7, 0.7],
  ],
  3: [
    [0.3, 0.3],
    [0.5, 0.5],
    [0.7, 0.7],
  ],
  4: [
    [0.3, 0.3],
    [0.7, 0.3],
    [0.3, 0.7],
    [0.7, 0.7],
  ],
  5: [
    [0.3, 0.3],
    [0.7, 0.3],
    [0.5, 0.5],
    [0.3, 0.7],
    [0.7, 0.7],
  ],
  6: [
    [0.3, 0.25],
    [0.7, 0.25],
    [0.3, 0.5],
    [0.7, 0.5],
    [0.3, 0.75],
    [0.7, 0.75],
  ],
};

/** The pip centres of one face, in normalised `0..1` coordinates. */
export function pipCentres(value: DieValue): readonly PipCentre[] {
  return PIPS[value];
}
