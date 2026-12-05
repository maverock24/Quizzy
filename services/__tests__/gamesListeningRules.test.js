import {
  ENGLISH_WORDS,
  HARD_WORDS,
  PHOTO_WORDS,
  ROUND_WORDS,
  pickRound,
} from '../games/englishWords';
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

/**
 * Six words in one theme, each in a group of its own. No two options of one
 * item may share a group, so a fixture that wants four options gives them four
 * groups; a test about the rule builds its own shared pair.
 */
function themePool(theme = 'animals') {
  return [
    word('a', theme, 'ga'),
    word('b', theme, 'gb'),
    word('c', theme, 'gc'),
    word('d', theme, 'gd'),
    word('e', theme, 'ge'),
    word('f', theme, 'gf'),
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
      word('d', 'food', 'z'),
      word('e', 'food', 'w'),
      word('f', 'food', 'v'),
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

  it("a hard-level item is four gloss cards at the target's level, drawn from the bundled glossed words", () => {
    expect(HARD_WORDS).toHaveLength(80);

    for (const target of HARD_WORDS) {
      const item = startItem(target, {
        words: HARD_WORDS,
        random: seeded(19),
      });

      expect(item.options).toHaveLength(LISTENING_OPTIONS);
      expect(new Set(item.options.map((entry) => entry.word)).size).toBe(
        LISTENING_OPTIONS,
      );
      for (const option of item.options) {
        // The carrier is the gloss: no option in a hard item has a picture.
        expect(option.gloss).toBeTruthy();
        expect(option.image).toBeUndefined();
        expect(option.level).toBe(target.level);
      }
      expect(item.options[item.answer].word).toBe(target.word);
    }
  });

  it('an easy-level item is four photographs and no gloss card, for every one of the 36 words', () => {
    for (const target of PHOTO_WORDS) {
      const item = startItem(target, {
        words: PHOTO_WORDS,
        random: seeded(23),
      });

      expect(item.options).toHaveLength(LISTENING_OPTIONS);
      for (const option of item.options) {
        expect(option.image).toBeTruthy();
        expect(option.level).toBe('a1');
        expect(option.level).toBe(target.level);
      }
    }
  });

  it('no item mixes a photograph with a gloss, whichever pool the target came from', () => {
    for (const target of ENGLISH_WORDS) {
      const item = startItem(target, {
        words: ENGLISH_WORDS,
        random: seeded(29),
      });
      const photographed = target.image !== undefined;

      expect(item.options).toHaveLength(LISTENING_OPTIONS);
      for (const option of item.options) {
        expect(option.image !== undefined).toBe(photographed);
        expect(option.level).toBe(target.level);
      }
    }
  });

  it('a gloss is never dealt beside a photograph at the same level and theme', () => {
    // The bundled list cannot catch this on its own: no photograph carries an
    // a2 word and a glossed a1 word is the only one of its theme, so the level
    // rule alone keeps the carriers apart. A pool where they do collide is the
    // case that proves the carrier rule is a rule and not a side effect.
    const photo = (name) => ({
      word: name,
      level: 'a2',
      theme: 'animals',
      group: name,
      image: 1,
    });
    const glossed = (name) => ({
      word: name,
      level: 'a2',
      theme: 'animals',
      gloss: `what ${name} is`,
    });
    const target = photo('cat');
    const pool = [
      target,
      glossed('aaa'),
      glossed('bbb'),
      glossed('ccc'),
      glossed('ddd'),
      photo('dog'),
      photo('duck'),
      photo('frog'),
    ];

    const dealt = optionsFor(target, { words: pool, random: noShuffle });
    expect(dealt).toHaveLength(LISTENING_OPTIONS);
    for (const option of dealt) {
      expect(option.image).toBe(1);
      expect(option.gloss).toBeUndefined();
    }

    // The other way round, from the glossed side of the same pool.
    const glossedTarget = pool[1];
    const glossDealt = optionsFor(glossedTarget, {
      words: pool,
      random: noShuffle,
    });
    expect(glossDealt).toHaveLength(LISTENING_OPTIONS);
    for (const option of glossDealt) {
      expect(option.image).toBeUndefined();
      expect(option.gloss).toBeTruthy();
    }
  });

  it('the group exclusion still bites inside a gloss pool that carries groups', () => {
    // A glossed word may carry a group, and this is the case that proves the
    // rule is kept rather than dropped when the carrier changes: `tent` never
    // offers `campfire`, a gloss a child would confuse it with.
    const glossed = (name, group) => ({
      word: name,
      level: 'a2',
      group,
      gloss: `what ${name} means`,
    });
    const pool = [
      glossed('tent', 'camping'),
      glossed('campfire', 'camping'),
      glossed('purpose', 'asking'),
      glossed('journey', 'travel'),
      glossed('weather', 'outdoors'),
      glossed('advice', 'helping'),
    ];
    const target = pool[0];

    // `noShuffle` so the pool order decides: `campfire` sits second, so a rule
    // that stopped excluding it would deal it and redden the case.
    const dealt = optionsFor(target, { words: pool, random: noShuffle });
    expect(dealt).toHaveLength(LISTENING_OPTIONS);
    expect(dealt.map((entry) => entry.word)).not.toContain('campfire');
    for (const option of dealt) {
      expect(option.gloss).toBeTruthy();
      expect(option.level).toBe('a2');
    }
  });

  it('never offers two options of one group, over the whole hard pool and ten seeds', () => {
    // The research named one pair (`suddenly` / `immediately`) and a scan of the
    // 84 glosses found five more that read for each other, so the six pairs
    // carry a group. Eight hundred items is eighty targets over ten sources:
    // the whole hard pool, dealt ten different ways.
    const seeds = [3, 7, 11, 19, 23, 29, 31, 37, 41, 43];
    const collisions = [];
    const together = [];
    let items = 0;

    for (const seed of seeds) {
      const random = seeded(seed);
      for (const target of HARD_WORDS) {
        const item = startItem(target, { words: HARD_WORDS, random });
        items += 1;
        const groups = item.options
          .map((option) => option.group)
          .filter((group) => group !== undefined);
        if (new Set(groups).size !== groups.length) {
          collisions.push(
            `${target.word}/seed ${seed}: ${item.options
              .map((option) => option.word)
              .join(', ')}`,
          );
        }
        const names = item.options.map((option) => option.word);
        if (names.includes('suddenly') && names.includes('immediately')) {
          together.push(target.word);
        }
      }
    }

    expect(items).toBe(800);
    expect(collisions).toEqual([]);
    // The named pair above all: `quickly, when you did not expect it` against
    // `right away, with no waiting` is a coin flip, and it was live in six of
    // these 800 before the pair shared a group.
    expect(together).toEqual([]);
  });

  it('keeps two grouped distractors out of one item, not only the target’s own pair', () => {
    // The weaker rule (a distractor never shares the target's group) still lets
    // two glosses that mean each other sit beside each other, because neither
    // is the target. This pool is that case: `good` is the target, and `great`
    // and `fine` are one group of their own.
    const glossed = (name, group) => ({
      word: name,
      level: 'b1',
      group,
      gloss: `what ${name} means`,
    });
    const pool = [
      glossed('good', 'goodness'),
      glossed('great', 'praise'),
      glossed('fine', 'praise'),
      glossed('odd', 'oddity'),
      glossed('plain', 'plainness'),
      glossed('slow', 'slowness'),
    ];

    const dealt = optionsFor(pool[0], { words: pool, random: noShuffle });
    const names = dealt.map((entry) => entry.word);

    expect(dealt).toHaveLength(LISTENING_OPTIONS);
    // The first of the pair is dealt and the second is not, whichever order the
    // pool is in: what must not happen is both of them on the board at once.
    expect(names.filter((name) => ['great', 'fine'].includes(name))).toEqual([
      'great',
    ]);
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
