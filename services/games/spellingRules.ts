/**
 * The spelling game's rules: the rack a word is dealt, the rows that rack wraps
 * into, the box a tapped letter belongs in, the refusal that never places, and
 * the pulse that is the only hint the game gives.
 *
 * Pure and total like the rest of `services/games/`. No React, no `t()`, no
 * storage, no clock, nothing throws. A word with no letters is a word with an
 * empty rack, a wrong letter is a refusal rather than an error, and every draw
 * is clamped so a source that answers exactly `1` cannot read past the end.
 */

import type { EnglishWord } from './englishWords';
import { PHOTO_WORDS, pickRound } from './englishWords';
import { random as appRandom } from '../random';

/** One letter of the rack, in the order the tiles were dealt. */
export type RackTile = string;

/**
 * The word being spelled and everything the screen needs to draw it.
 *
 * `placed` is always a prefix of `word`: a letter that is not next is refused
 * before it can get in, so the boxes can never print a misspelling beside the
 * photograph.
 */
export interface WordState {
  /** The word itself, lowercase. */
  word: string;
  /** The word's own letters, shuffled, one tile each, duplicates included. */
  rack: readonly RackTile[];
  /** The letters placed so far, left to right. */
  placed: readonly string[];
  /** The rack indices already used, so a spent tile dims where it sits. */
  used: readonly number[];
  /** Refusals in the box that is next to fill. A placed letter clears them. */
  refusals: number;
  /** Pulses shown for this word. The round's count is these, added up. */
  hints: number;
  /** True once every letter is placed, and frozen from then on. */
  solved: boolean;
}

/** What one tap did, so the screen knows which sound and which motion to run. */
export type TapOutcome = 'placed' | 'solved' | 'refused';

export interface TapResult {
  /** The word after the tap. A refusal returns the same object it was given. */
  state: WordState;
  outcome: TapOutcome;
  /** True on the refusal that is the whole hint: the second of the same box. */
  pulse: boolean;
}

/** One round: the six words, how many are done, and the pulses they cost. */
export interface SpellingRound {
  /** The round's words, shortest first. */
  words: readonly EnglishWord[];
  /** Words finished so far, which is also the index of the one being spelled. */
  done: number;
  /** The pulses across the finished words: the smaller-is-better try count. */
  hints: number;
  /** True once the sixth word is finished. */
  finished: boolean;
}

export interface StartRoundOptions {
  /** The pool to deal from. Omitted deals six of the bundled thirty-six. */
  words?: readonly EnglishWord[];
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/**
 * Fisher-Yates over a copy, the same step `englishWords.ts` and
 * `memoryDeck.ts` take: the index is drawn forwards and clamped into the
 * array, so a source that answers exactly `1` cannot read past the end and a
 * source that never moves anything still deals every letter.
 */
function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = 0; i < copy.length - 1; i += 1) {
    const drawn = i + Math.floor(random() * (copy.length - i));
    const j = Math.min(Math.max(drawn, i), copy.length - 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * The word's own letters, lowercase and shuffled, with a doubled letter kept as
 * two separate tiles. A word with no letters has an empty rack rather than an
 * error: six of the words carry a double letter and none of them is special.
 */
export function rackFor(
  word: string,
  random: () => number = appRandom,
): string[] {
  return shuffle([...word.toLowerCase()], random);
}

/**
 * The most tiles of at least `minSide` that fit across `content`, the gaps
 * between them included. At 390 px the content is 350 px, so with an 8 px gap
 * and Apple's 44 pt floor it is six: `(350 + 8) / (44 + 8) = 6.88`, and a
 * seventh tile would be 43 px, which clears neither floor. This is the count
 * that caps a row, and two of them are exactly the longest word's twelve.
 */
export function tilesPerRow(
  content: number,
  gap: number,
  minSide: number,
): number {
  const width = Number.isFinite(content) ? content : 0;
  const spacing = Number.isFinite(gap) ? Math.max(gap, 0) : 0;
  const floor = Number.isFinite(minSide) && minSide > 0 ? minSide : 1;
  const fits = Math.floor((width + spacing) / (floor + spacing));
  return Math.max(fits, 1);
}

/**
 * The rack split into rows, left to right, losing nothing: the rows flattened
 * are the tiles they were given, duplicates and order included, which is why a
 * tile's index is its index here too. A row holds at most `perRow` tiles and
 * the rows are balanced rather than filled to the last one: seven letters at
 * six per row are four and three, not six and one, measured from the wider row
 * so both rows are one size. No tiles are no rows, and a `perRow` below one is
 * a single row, because a count that cannot wrap must not divide by zero.
 */
export function rackRows<T>(tiles: readonly T[], perRow: number): T[][] {
  const total = tiles.length;
  if (total === 0) {
    return [];
  }
  const widest =
    Number.isFinite(perRow) && perRow >= 1 ? Math.floor(perRow) : total;
  const rows = Math.ceil(total / Math.max(widest, 1));
  const per = Math.ceil(total / rows);
  const split: T[][] = [];
  for (let start = 0; start < total; start += per) {
    split.push(tiles.slice(start, start + per));
  }
  return split;
}

/** A word ready to be spelled: its rack dealt, nothing placed, no refusal yet. */
export function startWord(
  word: string,
  random: () => number = appRandom,
): WordState {
  const normalised = word.toLowerCase();
  return {
    word: normalised,
    rack: rackFor(normalised, random),
    placed: [],
    used: [],
    refusals: 0,
    hints: 0,
    solved: normalised.length === 0,
  };
}

/** The first unused tile holding `letter`, or `-1` when the rack has none. */
function firstUnused(state: WordState, letter: string): number {
  return state.rack.findIndex(
    (tile, index) => tile === letter && !state.used.includes(index),
  );
}

/**
 * One tapped letter. A letter that is next is placed, and clears the box's
 * refusals; anything else is refused, advances nothing, and pulses on the
 * second refusal of the same box, which also counts one hint. A solved word
 * refuses every tap after it, so it can be solved once and cost nothing more.
 */
export function tapLetter(state: WordState, letter: string): TapResult {
  if (state.solved) {
    return { state, outcome: 'refused', pulse: false };
  }

  const wanted = state.word[state.placed.length];
  const tapped = letter.toLowerCase();
  // An empty tap is not a letter, even when a one-letter box is next.
  if (wanted !== undefined && tapped !== '' && tapped === wanted) {
    const tile = firstUnused(state, tapped);
    const placed = [...state.placed, tapped];
    const placedAll = placed.length >= state.word.length;
    return {
      state: {
        ...state,
        placed,
        used: tile >= 0 ? [...state.used, tile] : state.used,
        refusals: 0,
        solved: placedAll,
      },
      outcome: placedAll ? 'solved' : 'placed',
      pulse: false,
    };
  }

  const refusals = state.refusals + 1;
  const pulse = refusals === 2;
  return {
    state: {
      ...state,
      refusals,
      hints: pulse ? state.hints + 1 : state.hints,
    },
    outcome: 'refused',
    pulse,
  };
}

/**
 * The tile that holds the letter the next box needs, or `-1` once the word is
 * solved and there is nothing left to point at.
 */
export function pulseTile(state: WordState): number {
  if (state.solved) {
    return -1;
  }
  const wanted = state.word[state.placed.length];
  if (wanted === undefined) {
    return -1;
  }
  return firstUnused(state, wanted);
}

/** Deal one round: six distinct words, shortest first. */
export function startRound({
  words,
  random,
}: StartRoundOptions = {}): SpellingRound {
  const dealt = pickRound({ words: words ?? PHOTO_WORDS, random });
  return {
    words: dealt,
    done: 0,
    hints: 0,
    finished: dealt.length === 0,
  };
}

/** A count that cannot be added is no hints, not a broken total. */
function hintCount(hints: number): number {
  return Number.isFinite(hints) ? Math.max(Math.floor(hints), 0) : 0;
}

/**
 * Move the round on by one word, adding what that word cost. The sixth word
 * finishes it, and a finished round stays where it is rather than wrapping.
 */
export function nextWord(
  round: SpellingRound,
  wordHints: number,
): SpellingRound {
  if (round.finished) {
    return round;
  }
  const done = round.done + 1;
  return {
    words: round.words,
    done,
    hints: round.hints + hintCount(wordHints),
    finished: done >= round.words.length,
  };
}
