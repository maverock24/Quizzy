import { PHOTO_WORDS, ROUND_WORDS, pickRound } from '../games/englishWords';
import {
  LISTENING_OPTIONS,
  MAX_WRONG_PICKS,
  choose,
  optionsFor,
  rightFirstTime,
  startItem,
} from '../games/listeningRules';

/**
 * A small deterministic generator, the shape the other game tests use.
 */
function seeded(seed = 7) {
  let value = seed;
  return () => {
    value = (value * 31 + 11) % 101;
    return value / 101;
  };
}

/** Nothing moves with this source, so a dealt order can be read directly. */
const noShuffle = () => 0;

/**
 * A stand-in word. The rules read `word`, `theme`, `group` and `image` and
 * nothing else, so a fixture is as good as a bundled record here.
 */
function word(name, theme, group) {
  return { word: name, theme, group, image: name.length };
}

/** Six words in one theme: a, b, c in group `x`, d, e, f in group `y`. */
function themePool(theme = 'animals') {
  return [
    word('a', theme, 'x'),
    word('b', theme, 'x'),
    word('c', theme, 'x'),
    word('d', theme, 'y'),
    word('e', theme, 'y'),
    word('f', theme, 'y'),
  ];
}

/** The answer's index inside a dealt item, read the way the screen reads it. */
function crossEveryWrong(item) {
  let state = item;
  const outcomes = [];
  item.options.forEach((_option, index) => {
    if (index === item.answer) return;
    const picked = choose(state, index);
    state = picked.item;
    outcomes.push(picked.outcome);
  });
  return { item: state, outcomes };
}

describe('listening rules', () => {
  it('a round is six words, each of them once', () => {
    const round = pickRound({ random: seeded(5) });
    const words = round.map((entry) => entry.word);

    expect(words).toHaveLength(ROUND_WORDS);
    expect(new Set(words).size).toBe(ROUND_WORDS);
  });

  it('optionsFor gives four distinct words and the target is one of them', () => {
    const target = word('a', 'animals', 'x');
    const options = optionsFor(target, {
      words: themePool(),
      random: seeded(3),
    });

    expect(options).toHaveLength(LISTENING_OPTIONS);
    expect(new Set(options.map((entry) => entry.word)).size).toBe(
      LISTENING_OPTIONS,
    );
    expect(options.map((entry) => entry.word)).toContain('a');
  });

  it("no distractor shares the target's group, for every one of the 36 words", () => {
    expect(PHOTO_WORDS).toHaveLength(36);
    for (const target of PHOTO_WORDS) {
      const options = optionsFor(target, { random: seeded(11) });
      const distractors = options.filter((entry) => entry.word !== target.word);

      expect(distractors).toHaveLength(LISTENING_OPTIONS - 1);
      for (const distractor of distractors) {
        expect(distractor.group).not.toBe(target.group);
      }
    }
  });

  it("every distractor comes from the target's own theme, for every one of the 36 words", () => {
    for (const target of PHOTO_WORDS) {
      const options = optionsFor(target, { random: seeded(13) });
      const distractors = options.filter((entry) => entry.word !== target.word);

      for (const distractor of distractors) {
        expect(distractor.theme).toBe(target.theme);
      }
    }
  });

  it('optionsFor tops up from another theme when a theme cannot supply three, and never repeats a word', () => {
    // Two words in `home`, both in the target's own group, so the theme can
    // supply nothing at all; `food` has to give the three distractors.
    const target = word('a', 'home', 'x');
    const pool = [
      target,
      word('b', 'home', 'x'),
      word('c', 'food', 'y'),
      word('d', 'food', 'y'),
      word('e', 'food', 'y'),
      word('f', 'food', 'y'),
    ];

    const options = optionsFor(target, { words: pool, random: seeded(17) });
    const names = options.map((entry) => entry.word);

    expect(options).toHaveLength(LISTENING_OPTIONS);
    expect(new Set(names).size).toBe(LISTENING_OPTIONS);
    expect(names).toContain('a');
    expect(
      options.filter((entry) => entry.word !== 'a').map((entry) => entry.theme),
    ).toEqual(['food', 'food', 'food']);
    // `b` shares the target's group, so it is never a distractor even though
    // it is the only word left in the target's own theme.
    expect(names).not.toContain('b');
  });

  it('optionsFor is seed-stable and a source that answers exactly 1 still deals four', () => {
    const target = word('a', 'animals', 'x');
    const once = optionsFor(target, { words: themePool(), random: seeded(9) });
    const twice = optionsFor(target, {
      words: themePool(),
      random: seeded(9),
    });

    expect(once.map((entry) => entry.word)).toEqual(
      twice.map((entry) => entry.word),
    );

    const clamped = optionsFor(target, {
      words: themePool(),
      random: () => 1,
    });

    expect(clamped).toHaveLength(LISTENING_OPTIONS);
    expect(clamped.every((entry) => entry !== undefined)).toBe(true);
    expect(new Set(clamped.map((entry) => entry.word)).size).toBe(
      LISTENING_OPTIONS,
    );
  });

  it('a wrong pick is marked and stays, and the same option is ignored if it is pressed again', () => {
    const item = startItem(word('a', 'animals', 'x'), {
      words: themePool(),
      random: noShuffle,
    });
    const wrongIndex = item.options.findIndex(
      (entry) => entry.word !== item.target.word,
    );

    const first = choose(item, wrongIndex);
    expect(first.outcome).toBe('wrong');
    expect(first.item.wrong).toEqual([wrongIndex]);
    expect(first.item.missed).toBe(true);
    expect(first.item.done).toBe(false);
    expect(first.item.options).toHaveLength(LISTENING_OPTIONS);

    const again = choose(first.item, wrongIndex);
    expect(again.outcome).toBe('ignored');
    expect(again.item).toBe(first.item);
  });

  it('the third wrong pick reveals the right photo and the item counts as missed', () => {
    const item = startItem(word('a', 'animals', 'x'), {
      words: themePool(),
      random: noShuffle,
    });
    const { item: final, outcomes } = crossEveryWrong(item);

    expect(MAX_WRONG_PICKS).toBe(3);
    expect(outcomes).toEqual(['wrong', 'wrong', 'revealed']);
    expect(final.wrong).toHaveLength(MAX_WRONG_PICKS);
    expect(final.done).toBe(true);
    expect(final.revealed).toBe(true);
    expect(final.missed).toBe(true);
    // The reveal is the answer, and it is still on the board.
    expect(final.options[final.answer].word).toBe('a');
  });

  it('a right pick solves the item once and a further pick is ignored', () => {
    const item = startItem(word('a', 'animals', 'x'), {
      words: themePool(),
      random: noShuffle,
    });

    const solved = choose(item, item.answer);
    expect(solved.outcome).toBe('solved');
    expect(solved.item.done).toBe(true);
    expect(solved.item.revealed).toBe(false);
    expect(solved.item.missed).toBe(false);

    const wrongIndex = item.options.findIndex(
      (entry) => entry.word !== item.target.word,
    );
    expect(choose(solved.item, wrongIndex).outcome).toBe('ignored');
    expect(choose(solved.item, item.answer).outcome).toBe('ignored');
    expect(choose(solved.item, item.answer).item).toBe(solved.item);
  });

  it('rightFirstTime reads five of six from one miss, six of six from none, and never goes below zero', () => {
    expect(rightFirstTime(0)).toBe(6);
    expect(rightFirstTime(1)).toBe(5);
    expect(rightFirstTime(6)).toBe(0);
    expect(rightFirstTime(9)).toBe(0);
    expect(rightFirstTime(-2)).toBe(6);
    expect(rightFirstTime(Number.NaN)).toBe(0);
  });

  it('choose does not mutate the item it was given', () => {
    const item = startItem(word('a', 'animals', 'x'), {
      words: themePool(),
      random: noShuffle,
    });
    const before = JSON.stringify(item);
    const wrongIndex = item.options.findIndex(
      (entry) => entry.word !== item.target.word,
    );

    choose(item, wrongIndex);
    choose(item, item.answer);

    expect(JSON.stringify(item)).toBe(before);
    expect(item.wrong).toEqual([]);
    expect(item.done).toBe(false);
    expect(item.missed).toBe(false);
  });

  it('a glossed pool deals four distinct gloss options, with no photo and no shared-group exclusion', () => {
    // The hard level's pool: every word carries a gloss and none carries a
    // theme, a group or an image. Two glossed words have no group to share, so
    // the group rule must not exclude them all, which is what comparing two
    // undefined groups did.
    const glossed = [
      'tent',
      'purpose',
      'journey',
      'weather',
      'advice',
      'notice',
    ];
    const pool = glossed.map((name) => ({
      word: name,
      gloss: `what ${name} means`,
    }));
    const target = pool[0];

    const dealt = optionsFor(target, { words: pool, random: seeded(3) });
    expect(dealt).toHaveLength(LISTENING_OPTIONS);
    expect(new Set(dealt.map((entry) => entry.word)).size).toBe(
      LISTENING_OPTIONS,
    );
    expect(dealt).toContain(target);
    for (const option of dealt) {
      expect(option.gloss).toBe(`what ${option.word} means`);
      expect(option.image).toBeUndefined();
    }

    const item = startItem(target, { words: pool, random: noShuffle });
    expect(item.options[item.answer]).toBe(target);
  });

  it('an empty pool and a pool smaller than four are refused by returning what is available, not by throwing', () => {
    const target = word('a', 'animals', 'x');

    const empty = optionsFor(target, { words: [], random: seeded(2) });
    expect(empty).toEqual([target]);

    const thin = optionsFor(target, {
      words: [target, word('b', 'animals', 'y')],
      random: seeded(2),
    });
    expect(thin.map((entry) => entry.word).sort()).toEqual(['a', 'b']);

    // An item dealt from a thin pool is still playable: one right pick solves it.
    const item = startItem(target, {
      words: [target, word('b', 'animals', 'y')],
      random: seeded(2),
    });
    expect(item.options).toHaveLength(2);
    expect(choose(item, item.answer).outcome).toBe('solved');
  });
});
