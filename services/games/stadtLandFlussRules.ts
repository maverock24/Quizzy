/**
 * Stadt Land Fluss, the timed word game: one solo 90-second round over six
 * fixed categories with a drawn letter, then a self-review before scoring.
 * Pure like the rest of `services/games/`: no React, no components, no SVG
 * imports, no I/O, no dictionary or word list, and nothing writes its input.
 *
 * Rules (D8, D3 and plan reading 8):
 * - Six categories in order: Stadt, Land, Fluss, Tier, Pflanze, Beruf.
 * - One letter drawn from A to Z through the app random source in
 *   `services/random.ts`, so a seeded page draws the same letter.
 * - A 90-second round measured as a deadline from `../timedRound`.
 * - The app does not check spellings (D3): the player marks each answer valid
 *   or invalid at review, and every valid non-empty answer scores 10 points,
 *   a maximum of 60. An empty field marked valid scores 0.
 * - The normaliser trims, collapses inner whitespace, lowercases and maps
 *   sharp s to `ss`; umlauts stay, so München and Munchen stay distinct.
 */

import { random as appRandom } from '../random';
import { roundDeadline } from '../timedRound';

export const SLF_CATEGORIES = [
  'city',
  'country',
  'river',
  'animal',
  'plant',
  'job',
] as const;

export type SlfCategory = (typeof SLF_CATEGORIES)[number];

/** The 26 uppercase letters a round may draw. */
export const SLF_LETTERS: readonly string[] =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** A round runs 90 seconds. */
export const SLF_ROUND_MS = 90 * 1000;

/** Points one self-marked valid answer earns. */
export const SLF_VALID_POINTS = 10;

export type SlfAnswers = Record<SlfCategory, string>;
export type SlfReview = Record<SlfCategory, boolean>;

/** A fresh blank answer sheet with one empty string per category. */
export function emptyAnswers(): SlfAnswers {
  const answers = {} as SlfAnswers;
  for (const category of SLF_CATEGORIES) {
    answers[category] = '';
  }
  return answers;
}

/**
 * One letter from `source`, clamped into A..Z. Like `rollDie`, a source
 * answering exactly 1 would index past the table, so the index is clamped.
 */
export function drawLetter(source: () => number = appRandom): string {
  const index = Math.floor(source() * SLF_LETTERS.length);
  const clamped = Math.min(Math.max(index, 0), SLF_LETTERS.length - 1);
  return SLF_LETTERS[clamped];
}

/** The round deadline 90 seconds after `now`. */
export function slfDeadline(now: number): number {
  return roundDeadline(SLF_ROUND_MS / 60000, now);
}

/**
 * Trim, collapse inner whitespace to one space, lowercase and map sharp s to
 * `ss`. Umlauts stay as they are (plan reading 8).
 */
export function normaliseAnswer(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase().replace(/ß/g, 'ss');
}

/** Whether a non-empty answer begins with `letter`, both normalised. */
export function startsWithLetter(answer: string, letter: string): boolean {
  const normalisedAnswer = normaliseAnswer(answer);
  const normalisedLetter = normaliseAnswer(letter);
  return (
    normalisedAnswer.length > 0 &&
    normalisedLetter.length > 0 &&
    normalisedAnswer.startsWith(normalisedLetter)
  );
}

/**
 * A starting review: true where the answer is non-empty and starts with the
 * drawn letter, false otherwise. The player can flip any row.
 */
export function prefillReview(answers: SlfAnswers, letter: string): SlfReview {
  const review = {} as SlfReview;
  for (const category of SLF_CATEGORIES) {
    review[category] = startsWithLetter(answers[category], letter);
  }
  return review;
}

/**
 * Ten points per category marked valid with a non-empty answer; maximum 60.
 * An empty field marked valid scores 0.
 */
export function scoreSlf(answers: SlfAnswers, review: SlfReview): number {
  let total = 0;
  for (const category of SLF_CATEGORIES) {
    if (review[category] && normaliseAnswer(answers[category]).length > 0) {
      total += SLF_VALID_POINTS;
    }
  }
  return total;
}
