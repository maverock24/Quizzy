/**
 * The listening game's rules: the four options one word is asked against, the
 * item a child works through, and the failure count the round is scored on.
 *
 * Pure and total like the rest of `services/games/`. No React, no `t()`, no
 * storage, no clock, nothing throws. Randomness is injected and every draw is
 * clamped, so a source that answers exactly `1` still deals four options rather
 * than reading past the end of a pool.
 *
 * Two rules decide what an option may be, and they are what keeps a card from
 * standing out. An option **shares the target's carrier**: four photographs on
 * the easy level, four gloss cards on the hard one, never a picture beside a
 * sentence. And an option **shares the target's level**, so the harder-looking
 * card is never the answer. On top of both, the distractor rule is the
 * mechanism behind "no two cards a child could read with one meaning": no two
 * options of one item share a `group`. On a photographed word that is the
 * thumbnail-confusable set, drawn from the target's own theme first because the
 * themes are where a child's vocabulary is; on a glossed word it is the set of
 * clauses that paraphrase each other. A theme tops up from another theme under
 * the same exclusions when it is too short to give three, which keeps a short
 * theme a thinner question rather than a crash and a repeated card rather than
 * a fourth.
 */

import type { EnglishLevel, WordTheme } from './englishWords';
import { PHOTO_WORDS, ROUND_WORDS } from './englishWords';
import { random as appRandom } from '../random';

/** How many option cards one question shows, the answer included. */
export const LISTENING_OPTIONS = 4;

/** Wrong picks an option costs before the right one is revealed. */
export const MAX_WRONG_PICKS = 3;

/**
 * What the rules need from a word. Narrower than `EnglishWord`, so a test can
 * build a pool with no content file, and the bundled records satisfy it as they
 * are. Only `word` is always there: a photographed word carries a `theme`, a
 * `group` and an `image`, and a glossed word above A1 carries no `theme` and no
 * `image` but a `gloss` instead, which is the option card the hard level draws.
 * Either kind may carry a `group`.
 */
export interface ListeningWord {
  /** The word itself, lowercase: what the child hears. */
  word: string;
  /**
   * The level the word is tagged with. An option never leaves the target's own
   * level, so an item is never answered by the card that looks harder.
   */
  level?: EnglishLevel;
  /** The theme a distractor is drawn from first, on a photographed word. */
  theme?: WordTheme;
  /**
   * The confusable set: never offered beside another word of the same group,
   * which on a photographed word is the thumbnail-confusable set and on a
   * glossed one is the set of clauses that paraphrase each other.
   */
  group?: string;
  /**
   * The `require` handle of the bundled photograph. Its presence is the
   * carrier: a photographed option draws a picture, a photograph-less one draws
   * its `gloss`.
   */
  image?: number;
  /** The one clause that carries the word's meaning when no photo does. */
  gloss?: string;
}

export interface ListeningOptions {
  /** The pool to draw from. Omitted draws from the bundled thirty-six photos. */
  words?: readonly ListeningWord[];
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/**
 * One question: the word to find, the options to find it among, and what the
 * child has done to it. Nothing here is ever written to; every answer returns
 * a new item.
 */
export interface ListeningItem {
  /** The word the child is listening for. */
  target: ListeningWord;
  /** `LISTENING_OPTIONS` options, or as many as a short pool could supply. */
  options: readonly ListeningWord[];
  /** The index in `options` holding the target's own card. */
  answer: number;
  /** The indices already picked wrongly, in the order they were picked. */
  wrong: readonly number[];
  /**
   * True once a wrong option has been picked. This is what the round counts:
   * "right first time" is only honest if any wrong pick costs the item, not
   * just the third one, and it is why the count is a miss and not a hint.
   */
  missed: boolean;
  /** True once the item is over, whether it was found or revealed. */
  done: boolean;
  /** True when the answer was shown rather than found. */
  revealed: boolean;
}

/** What one pick did, so the screen knows which sound and what to draw. */
export type ChooseOutcome = 'ignored' | 'wrong' | 'revealed' | 'solved';

export interface ChooseResult {
  /** The item after the pick. An ignored pick hands back its own item. */
  item: ListeningItem;
  outcome: ChooseOutcome;
}

/**
 * Fisher-Yates over a copy, the same step `englishWords.ts` and
 * `memoryDeck.ts` take: the index is drawn forwards and clamped into the
 * array, so a source that answers exactly `1` cannot read past the end, and a
 * source that never moves anything still deals every candidate.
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
 * True when an option shares the target's carrier: both are drawn by a
 * photograph, or both by a gloss. It reads `image` rather than `gloss` because
 * that is what the screen branches on, and a photographed word is allowed a
 * gloss it never shows.
 */
function sharesCarrier(entry: ListeningWord, target: ListeningWord): boolean {
  return (entry.image !== undefined) === (target.image !== undefined);
}

/**
 * The four options one word is asked against: the target and three distractors,
 * shuffled. A distractor is never the target, never a word already dealt, never
 * a word of another carrier, never a word of another level, and never a member
 * of a `group` the item already holds: the target's own group, or one a
 * distractor already took. So no two options of one item are ever confusable
 * with each other either, which is what stops a hard item offering two glosses
 * that both mean the answer's neighbour. The target's theme is drawn from first;
 * another theme tops it up under the same exclusions when the theme cannot
 * supply three, which keeps a short theme a thinner question rather than a
 * crash and a repeated card rather than a fourth.
 *
 * The level exclusion compares the fields as they are, so a pool that tags no
 * levels at all (a test's fixture) is dealt whole and a pool that tags them
 * deals one level.
 */
export function optionsFor(
  target: ListeningWord,
  { words = PHOTO_WORDS, random = appRandom }: ListeningOptions = {},
): ListeningWord[] {
  const taken = new Set<string>([target.word]);
  /** Every group the item already holds, the target's own included. */
  const held = new Set<string>();
  if (target.group !== undefined) {
    held.add(target.group);
  }

  const deal = (from: readonly ListeningWord[]): ListeningWord[] => {
    const picked: ListeningWord[] = [];
    const candidates = shuffle(
      from.filter(
        (entry) =>
          !taken.has(entry.word) &&
          sharesCarrier(entry, target) &&
          entry.level === target.level,
      ),
      random,
    );
    for (const entry of candidates) {
      if (picked.length >= LISTENING_OPTIONS - 1) break;
      // Re-read `held` per candidate, not only in the filter above: two words
      // of one group both pass a filter taken before either was dealt, and the
      // second is exactly the pair this rule exists to keep apart.
      if (entry.group !== undefined && held.has(entry.group)) continue;
      picked.push(entry);
      taken.add(entry.word);
      if (entry.group !== undefined) {
        held.add(entry.group);
      }
    }
    return picked;
  };

  const own = deal(words.filter((entry) => entry.theme === target.theme));
  const rest =
    own.length < LISTENING_OPTIONS - 1
      ? deal(words.filter((entry) => entry.theme !== target.theme))
      : [];

  return shuffle([target, ...own, ...rest], random);
}

/** A word ready to be asked about: four options dealt, nothing picked yet. */
export function startItem(
  target: ListeningWord,
  options: ListeningOptions = {},
): ListeningItem {
  const dealt = optionsFor(target, options);
  const answer = dealt.findIndex((entry) => entry.word === target.word);
  return {
    target,
    options: dealt,
    // The target is always in `dealt`, so the fallback is unreachable; it is
    // `0` rather than `-1` so nothing downstream can index with a negative.
    answer: Math.max(answer, 0),
    wrong: [],
    missed: false,
    done: false,
    revealed: false,
  };
}

/**
 * One picked option. A repeat of a wrong pick and any pick after the item is
 * over are ignored rather than counted, so a child cannot lose an item to a
 * double tap; the third distinct wrong pick reveals the answer and ends the
 * item as a miss; a right pick ends it as solved. A solved item stays solved.
 */
export function choose(item: ListeningItem, index: number): ChooseResult {
  if (item.done) {
    return { item, outcome: 'ignored' };
  }
  if (!Number.isInteger(index) || index < 0 || index >= item.options.length) {
    return { item, outcome: 'ignored' };
  }
  if (index === item.answer) {
    return { item: { ...item, done: true }, outcome: 'solved' };
  }
  if (item.wrong.includes(index)) {
    return { item, outcome: 'ignored' };
  }

  const wrong = [...item.wrong, index];
  const revealed = wrong.length >= MAX_WRONG_PICKS;
  return {
    item: { ...item, wrong, missed: true, done: revealed, revealed },
    outcome: revealed ? 'revealed' : 'wrong',
  };
}

/**
 * How many of a round's six words were found on the first pick. Derived from
 * the miss count and never stored, so the two can never disagree. A count that
 * cannot be subtracted from answers no right answers rather than a negative.
 */
export function rightFirstTime(misses: number): number {
  if (!Number.isFinite(misses)) {
    return 0;
  }
  const counted = Math.floor(Math.max(misses, 0));
  return Math.max(0, ROUND_WORDS - counted);
}
