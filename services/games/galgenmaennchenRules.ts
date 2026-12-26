/**
 * Galgenmännchen, the solo word puzzle: one curated German word per round,
 * 29 letter tiles and six lives (D8, D2). Pure like the rest of
 * `services/games/`: no React, no components, no SVG imports, no I/O, and
 * nothing writes its input.
 *
 * Rules (D8 and the plan's S12 shapes):
 * - One word per round, drawn from the curated uppercase list below through
 *   the app random source in `services/random.ts`, so a seeded page draws the
 *   same word. The list holds plain German words of four to ten letters, all
 *   characters from the tile set, no duplicates, no sharp s and no spaces.
 * - 29 letter tiles: A to Z plus the three umlauts Ä, Ö, Ü. A guess is
 *   normalised German-aware (trimmed, uppercased, so lowercase umlauts reach
 *   their own tile) and refused unless it is one of the 29 tiles that has not
 *   been guessed yet in a round still playing. A refused guess returns the
 *   same state object.
 * - Six lives: a wrong letter adds one miss, and the sixth miss loses the
 *   round. `misses` is the metric stored for the game (D6).
 * - A hit reveals every occurrence of the letter; the round is won once every
 *   character of the word is in `guessed`. Umlauts count as one character.
 */

import { random as appRandom } from '../random';

/** The 29 letter tiles a round offers: A to Z plus Ä, Ö, Ü. */
export const HANGMAN_LETTERS: readonly string[] =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'.split('');

/** Six wrong letters lose the round. */
export const HANGMAN_LIVES = 6;

/**
 * Curated uppercase German words, four to ten letters, only characters from
 * `HANGMAN_LETTERS`, no duplicates, no sharp s, no spaces.
 */
export const HANGMAN_WORDS: readonly string[] = [
  'APFEL',
  'BÄCKER',
  'BLUME',
  'BRÜCKE',
  'BÜHNE',
  'FENSTER',
  'FÜCHSE',
  'GARTEN',
  'GEMÜSE',
  'HÜGEL',
  'KÜCHE',
  'LÖFFEL',
  'MORGEN',
  'MÜHLE',
  'REGEN',
  'SCHLÜSSEL',
  'SCHNEE',
  'SCHULE',
  'SONNE',
  'STERNE',
  'STRASSE',
  'TANZEN',
  'TISCH',
  'VÖGEL',
  'WASSER',
  'WOLKE',
  'WÜRFEL',
  'ZEBRA',
];

export interface HangmanState {
  word: string;
  guessed: readonly string[];
  misses: number;
  phase: 'playing' | 'won' | 'lost';
}

/**
 * Trim and uppercase a raw guess, so a lowercase umlaut reaches its uppercase
 * tile. Anything that does not end up as exactly one tile is not a guess.
 */
function normaliseLetter(raw: string): string {
  return typeof raw === 'string' ? raw.trim().toUpperCase() : '';
}

/**
 * A fresh round: one word drawn from `HANGMAN_WORDS` by `source`, clamped into
 * range because a source answering exactly 1 would index past the list.
 */
export function newHangman(source: () => number = appRandom): HangmanState {
  const index = Math.floor(source() * HANGMAN_WORDS.length);
  const clamped = Math.min(Math.max(index, 0), HANGMAN_WORDS.length - 1);
  return {
    word: HANGMAN_WORDS[clamped],
    guessed: [],
    misses: 0,
    phase: 'playing',
  };
}

/**
 * Apply one guess. A finished round, a non-letter, a letter outside the 29
 * tiles or an already guessed letter returns `state` unchanged. A hit adds
 * the letter and wins once every character of the word is guessed; a miss
 * adds one to `misses` and loses at `HANGMAN_LIVES`.
 */
export function guessLetter(state: HangmanState, letter: string): HangmanState {
  if (state.phase !== 'playing') {
    return state;
  }
  const guess = normaliseLetter(letter);
  if (guess.length !== 1 || !HANGMAN_LETTERS.includes(guess)) {
    return state;
  }
  if (state.guessed.includes(guess)) {
    return state;
  }
  const guessed = [...state.guessed, guess];
  if (state.word.split('').includes(guess)) {
    const won = state.word.split('').every((char) => guessed.includes(char));
    return {
      ...state,
      guessed,
      phase: won ? 'won' : 'playing',
    };
  }
  const misses = state.misses + 1;
  return {
    ...state,
    guessed,
    misses,
    phase: misses >= HANGMAN_LIVES ? 'lost' : 'playing',
  };
}

/** One entry per character of the word: the character when guessed, else '_'. */
export function maskedWord(state: HangmanState): string[] {
  return state.word
    .split('')
    .map((char) => (state.guessed.includes(char) ? char : '_'));
}

/** Lives left, from six down to zero and never below. */
export function remainingLives(state: HangmanState): number {
  return Math.max(0, HANGMAN_LIVES - state.misses);
}
