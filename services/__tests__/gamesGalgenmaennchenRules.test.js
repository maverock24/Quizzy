import {
  HANGMAN_LETTERS,
  HANGMAN_LIVES,
  HANGMAN_WORDS,
  guessLetter,
  maskedWord,
  newHangman,
  remainingLives,
} from '../games/galgenmaennchenRules';
import { randomFromSeed } from '../random';

/** A fresh round holding `word`, drawn through the same index mapping the module uses. */
function newFor(word) {
  const index = HANGMAN_WORDS.indexOf(word);
  expect(index).toBeGreaterThanOrEqual(0);
  return newHangman(() => (index + 0.5) / HANGMAN_WORDS.length);
}

describe('galgenmaennchenRules', () => {
  it('HANGMAN_WORDS has at least twenty unique uppercase words', () => {
    expect(HANGMAN_WORDS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(HANGMAN_WORDS).size).toBe(HANGMAN_WORDS.length);
    for (const word of HANGMAN_WORDS) {
      expect(word).toBe(word.toUpperCase());
    }
  });

  it('every word uses only letters from the 29-tile set and is four to ten characters long', () => {
    for (const word of HANGMAN_WORDS) {
      expect(word.length).toBeGreaterThanOrEqual(4);
      expect(word.length).toBeLessThanOrEqual(10);
      expect(word).not.toContain('ß');
      for (const char of word.split('')) {
        expect(HANGMAN_LETTERS).toContain(char);
      }
    }
    expect(HANGMAN_WORDS).toContain('BÄCKER');
    expect(HANGMAN_WORDS).toContain('BÜHNE');
    expect(HANGMAN_WORDS).toContain('FÜCHSE');
    expect(HANGMAN_WORDS).toContain('HÜGEL');
    expect(HANGMAN_WORDS).toContain('LÖFFEL');
    expect(HANGMAN_WORDS).toContain('MÜHLE');
  });

  it('HANGMAN_LETTERS holds twenty-nine unique tiles: A to Z plus three umlauts', () => {
    expect(HANGMAN_LETTERS).toHaveLength(29);
    expect(new Set(HANGMAN_LETTERS).size).toBe(29);
    expect(HANGMAN_LETTERS.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ');
    expect(HANGMAN_LIVES).toBe(6);
  });

  it('newHangman draws a word from the list and clamps a bad source', () => {
    expect(HANGMAN_WORDS).toContain(newHangman(() => 0).word);
    expect(HANGMAN_WORDS).toContain(newHangman(() => 0.999).word);
    expect(newHangman(() => 0).word).toBe(HANGMAN_WORDS[0]);
    expect(newHangman(() => 1).word).toBe(
      HANGMAN_WORDS[HANGMAN_WORDS.length - 1],
    );
    expect(newHangman(() => -0.5).word).toBe(HANGMAN_WORDS[0]);
    const fresh = newHangman(() => 0);
    expect(fresh.guessed).toEqual([]);
    expect(fresh.misses).toBe(0);
    expect(fresh.phase).toBe('playing');
  });

  it('newHangman with the same seed draws the same word', () => {
    const first = newHangman(randomFromSeed(7));
    const second = newHangman(randomFromSeed(7));
    expect(first.word).toBe(second.word);
    expect(first).not.toBe(second);
    expect(first.guessed).not.toBe(second.guessed);
  });

  it('a correct guess reveals the letter and keeps misses at zero', () => {
    const state = newFor('BÄCKER');
    const next = guessLetter(state, 'B');
    expect(next.guessed).toEqual(['B']);
    expect(next.misses).toBe(0);
    expect(next.phase).toBe('playing');
    expect(maskedWord(next)).toEqual(['B', '_', '_', '_', '_', '_']);
    expect(next).not.toBe(state);
    expect(state.guessed).toEqual([]);
  });

  it('a wrong guess adds one miss', () => {
    const state = newFor('BÄCKER');
    const next = guessLetter(state, 'T');
    expect(next.guessed).toEqual(['T']);
    expect(next.misses).toBe(1);
    expect(next.phase).toBe('playing');
    expect(remainingLives(next)).toBe(5);
  });

  it('a repeated, unknown or non-letter guess is refused', () => {
    const state = newFor('BÄCKER');
    const hit = guessLetter(state, 'B');
    expect(guessLetter(hit, 'B')).toBe(hit);
    expect(guessLetter(hit, 'b')).toBe(hit);
    expect(guessLetter(hit, 'ß')).toBe(hit);
    expect(guessLetter(hit, 'X')).not.toBe(hit);
    expect(guessLetter(hit, 'É')).toBe(hit);
    expect(guessLetter(hit, 'BB')).toBe(hit);
    expect(guessLetter(hit, '')).toBe(hit);
    expect(guessLetter(hit, ' ')).toBe(hit);
    expect(guessLetter(hit, '1')).toBe(hit);
  });

  it('guessing after the word is won or lost is refused', () => {
    const won = guessLetter(
      ['B', 'Ä', 'C', 'K', 'E', 'R'].reduce(guessLetter, newFor('BÄCKER')),
      'B',
    );
    expect(won.phase).toBe('won');
    expect(guessLetter(won, 'T')).toBe(won);

    const lost = ['T', 'Z', 'P', 'W', 'D', 'J'].reduce(
      guessLetter,
      newFor('BÄCKER'),
    );
    expect(lost.phase).toBe('lost');
    expect(lost.misses).toBe(6);
    expect(guessLetter(lost, 'B')).toBe(lost);
  });

  it('guessing every character sets the round won and keeps the misses', () => {
    let state = newFor('BÜHNE');
    state = guessLetter(state, 'T');
    expect(state.misses).toBe(1);
    for (const letter of ['B', 'Ü', 'H', 'N', 'E']) {
      expect(state.phase).toBe('playing');
      state = guessLetter(state, letter);
    }
    expect(state.phase).toBe('won');
    expect(state.misses).toBe(1);
    expect(maskedWord(state)).toEqual(['B', 'Ü', 'H', 'N', 'E']);
  });

  it('the sixth wrong letter sets the round lost', () => {
    let state = newFor('MÜHLE');
    const wrong = ['A', 'B', 'C', 'D', 'F', 'G'];
    for (const letter of wrong.slice(0, 5)) {
      state = guessLetter(state, letter);
      expect(state.phase).toBe('playing');
      expect(state.misses).toBeLessThan(6);
    }
    state = guessLetter(state, wrong[5]);
    expect(state.misses).toBe(6);
    expect(state.phase).toBe('lost');
    expect(remainingLives(state)).toBe(0);
    expect(guessLetter(state, 'M')).toBe(state);
  });

  it('maskedWord hides unguessed letters and shows guessed umlauts', () => {
    const state = newFor('BÄCKER');
    expect(maskedWord(state)).toEqual(['_', '_', '_', '_', '_', '_']);
    const withUmlaut = guessLetter(state, 'ä');
    expect(withUmlaut.guessed).toEqual(['Ä']);
    expect(maskedWord(withUmlaut)).toEqual(['_', 'Ä', '_', '_', '_', '_']);
    const withTwo = guessLetter(withUmlaut, 'r');
    expect(maskedWord(withTwo)).toEqual(['_', 'Ä', '_', '_', '_', 'R']);
  });

  it('remainingLives falls from six to zero and never goes negative', () => {
    const state = newFor('FÜCHSE');
    expect(remainingLives(state)).toBe(6);
    expect(remainingLives({ ...state, misses: 1 })).toBe(5);
    expect(remainingLives({ ...state, misses: 3 })).toBe(3);
    expect(remainingLives({ ...state, misses: 6 })).toBe(0);
    expect(remainingLives({ ...state, misses: 9 })).toBe(0);
  });
});
