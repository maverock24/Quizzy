import fs from 'fs';
import path from 'path';

import {
  A1_WORDS,
  ENGLISH_WORDS,
  HARD_WORDS,
  LEVELS,
  PHOTO_WORDS,
  ROUND_WORDS,
  isPhotoWord,
  pickRound,
  pickWords,
} from '../games/englishWords';
import { WORD_PHOTOS, wordPhotoFor } from '../../scripts/gamePhotos';

const ROOT = path.join(__dirname, '..', '..');
const SOUNDS = path.join(ROOT, 'assets', 'sounds', 'words');

const THEMES = ['animals', 'food', 'home', 'clothes', 'toys', 'school'];

/**
 * The thirty-six words a bundled photograph carries, in list order. Written out
 * rather than derived, because the rule this case enforces is that the words
 * the app already photographed kept their picture: a derived list would follow
 * a deleted photo instead of failing.
 */
const PHOTO_WORD_NAMES = [
  'cat',
  'dog',
  'duck',
  'rabbit',
  'horse',
  'frog',
  'apple',
  'banana',
  'egg',
  'cake',
  'bread',
  'carrot',
  'bed',
  'chair',
  'door',
  'table',
  'window',
  'house',
  'lamp',
  'hat',
  'shoe',
  'sock',
  'dress',
  'shirt',
  'bag',
  'ball',
  'car',
  'train',
  'balloon',
  'kite',
  'robot',
  'book',
  'pencil',
  'crayon',
  'ruler',
  'eraser',
];

/**
 * The twenty-six words with a doubled letter, from the research table. The
 * rack keeps duplicate tiles apart, so a word with `gg` is spellable; this is
 * the set that proves the rack has to.
 */
const DOUBLE_LETTER_WORDS = [
  'rabbit',
  'apple',
  'egg',
  'carrot',
  'door',
  'dress',
  'ball',
  'balloon',
  'book',
  'tree',
  'strawberry',
  'butterfly',
  'umbrella',
  'scissors',
  'arrive',
  'borrow',
  'disappear',
  'excellent',
  'suddenly',
  'immediately',
  'pollution',
  'attention',
  'suggest',
  'allow',
  'successful',
  'necessary',
];

/**
 * The endings a gloss must not be checked against twice: a stem shorter than
 * four letters would match inside an unrelated word by accident.
 */
const ENDINGS = [
  'ing',
  'edly',
  'ed',
  'ies',
  'es',
  's',
  'ly',
  'ness',
  'ment',
  'ation',
  'ion',
  'ence',
  'ance',
  'ity',
  'ive',
  'ous',
  'al',
  'est',
  'er',
  'y',
  'e',
];

/** The word and every stem of it a gloss has to avoid, shortest guard at four. */
function stemsOf(word) {
  const stems = new Set([word]);
  for (const ending of ENDINGS) {
    const stem = word.slice(0, word.length - ending.length);
    if (word.endsWith(ending) && stem.length >= 4) {
      stems.add(stem);
    }
  }
  return [...stems];
}

function wordsOfTheme(theme) {
  return PHOTO_WORDS.filter((entry) => entry.theme === theme).map(
    (entry) => entry.word,
  );
}

function wordsOfLevel(level) {
  return ENGLISH_WORDS.filter((entry) => entry.level === level).map(
    (entry) => entry.word,
  );
}

/** A fabricated entry, so a pick test needs no bundled asset behind it. */
function fabricated(word, theme = 'animals') {
  return { word, level: 'a1', theme, group: word, image: 1, audio: 2 };
}

/** A seeded source, so a deal is reproducible across runs. */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('the word list', () => {
  test('the list holds 120 words, every word is unique, lowercase letters only, and none longer than 12', () => {
    expect(ENGLISH_WORDS).toHaveLength(120);

    const words = ENGLISH_WORDS.map((entry) => entry.word);
    expect(new Set(words).size).toBe(words.length);
    for (const word of words) {
      expect(word).toMatch(/^[a-z]+$/);
      expect(word.length).toBeLessThanOrEqual(12);
    }
  });

  test('the levels split forty a1, fifty a2 and thirty b1, and every level is one of the three', () => {
    expect(LEVELS).toEqual(['a1', 'a2', 'b1']);
    expect(wordsOfLevel('a1')).toHaveLength(40);
    expect(wordsOfLevel('a2')).toHaveLength(50);
    expect(wordsOfLevel('b1')).toHaveLength(30);

    for (const entry of ENGLISH_WORDS) {
      expect(LEVELS).toContain(entry.level);
    }
  });

  test('the thirty-six photo words are the ones that were already there, all a1, each with its photo and its recording', () => {
    expect(PHOTO_WORDS.map((entry) => entry.word)).toEqual(PHOTO_WORD_NAMES);

    for (const entry of PHOTO_WORDS) {
      expect(entry.level).toBe('a1');
      // `require` of a bundled asset resolves to an asset module (a number in
      // the app, a name under jest), so the assertion is that both are there.
      expect(entry.image).toBeTruthy();
      expect(entry.audio).toBeTruthy();
    }
  });

  test('the eighty-four glossed words carry a gloss and a recording and no photo, and every a2 and b1 word is one of them', () => {
    const glossed = ENGLISH_WORDS.filter((entry) => !isPhotoWord(entry));
    expect(glossed).toHaveLength(84);
    expect(PHOTO_WORDS).toHaveLength(36);

    for (const entry of glossed) {
      expect(LEVELS).toContain(entry.level);
      expect(entry.image).toBeUndefined();
      // S4: the 84 were rendered with the same voice as the 36, so every word
      // in the list can be heard and hard-level listening is a listening task.
      expect(entry.audio).toBeTruthy();
      expect(entry.gloss).toBeTruthy();
    }

    // Everything above A1 is glossed: no photograph carries a harder word.
    const aboveA1 = ENGLISH_WORDS.filter((entry) => entry.level !== 'a1');
    expect(aboveA1).toHaveLength(80);
    for (const entry of aboveA1) {
      expect(entry.gloss).toBeTruthy();
      expect(entry.image).toBeUndefined();
      expect(entry.audio).toBeTruthy();
    }

    // The other way round: a word with no photo carries a gloss, whatever its
    // level. The four gloss-only a1 words are what makes this more than a
    // restatement of the case above.
    expect(
      wordsOfLevel('a1').filter((word) => !PHOTO_WORD_NAMES.includes(word)),
    ).toEqual(['tree', 'water', 'breakfast', 'grandmother']);
  });

  test('every gloss is one clause under 90 characters and contains neither the word nor a stem of it', () => {
    for (const entry of ENGLISH_WORDS) {
      if (entry.gloss === undefined) continue;

      expect(entry.gloss.length).toBeLessThan(90);
      // One clause: nothing that ends a sentence and no second comma.
      expect(entry.gloss).not.toMatch(/[.;:!?]/);
      expect((entry.gloss.match(/,/g) ?? []).length).toBeLessThanOrEqual(1);
      expect(entry.gloss).toBe(entry.gloss.trim());
      expect(entry.gloss).toBe(entry.gloss.toLowerCase());

      for (const stem of stemsOf(entry.word)) {
        expect(entry.gloss).not.toContain(stem);
      }
    }
  });

  test('twenty-six words contain a double letter, and they are the researched twenty-six', () => {
    const doubled = ENGLISH_WORDS.map((entry) => entry.word).filter((word) =>
      /(.)\1/.test(word),
    );
    expect(doubled.sort()).toEqual([...DOUBLE_LETTER_WORDS].sort());
  });

  test('every photo word has a photo manifest entry, and no gloss-only word does', () => {
    expect(WORD_PHOTOS).toHaveLength(35);

    for (const entry of PHOTO_WORDS) {
      const photo = wordPhotoFor(entry.word);
      expect(photo).toBeDefined();
      expect(photo.file).toBe(`${entry.word}.jpg`);
      if (entry.word === 'rabbit') {
        // The one reuse: the memory photo, which carries no clause of its own.
        expect(photo.directory).toBe('assets/games/memory');
      } else {
        expect(photo.directory).toBe('assets/games/words');
        // Each word photo record states the clause it has to show.
        expect(photo.clause).toBeTruthy();
        expect(WORD_PHOTOS.map((row) => row.word)).toContain(entry.word);
      }
    }

    for (const entry of ENGLISH_WORDS) {
      if (isPhotoWord(entry)) continue;
      expect(wordPhotoFor(entry.word)).toBeUndefined();
    }

    // The manifest names no word the list does not carry.
    const listed = new Set(ENGLISH_WORDS.map((entry) => entry.word));
    for (const photo of WORD_PHOTOS) {
      expect(listed.has(photo.word)).toBe(true);
    }
  });

  test('every one of the 120 words has its mp3 on disk, between 2,000 bytes and 20,000 bytes, one file each', () => {
    for (const entry of ENGLISH_WORDS) {
      const file = path.join(SOUNDS, `${entry.word}.mp3`);
      expect(fs.existsSync(file)).toBe(true);
      const { size } = fs.statSync(file);
      expect(size).toBeGreaterThanOrEqual(2000);
      expect(size).toBeLessThanOrEqual(20000);
    }

    // One file per word and nothing else: a recording named after a word the
    // list does not carry would be played by nothing and shipped for ever.
    const files = fs
      .readdirSync(SOUNDS)
      .filter((name) => name.endsWith('.mp3'))
      .map((name) => name.slice(0, -'.mp3'.length))
      .sort();
    expect(files).toEqual(ENGLISH_WORDS.map((entry) => entry.word).sort());
  });

  test('the photo words split six animals, six food, seven home, six clothes, six toys and five school', () => {
    const counts = {};
    for (const theme of THEMES) {
      counts[theme] = wordsOfTheme(theme).length;
    }
    expect(counts).toEqual({
      animals: 6,
      food: 6,
      home: 7,
      clothes: 6,
      toys: 6,
      school: 5,
    });

    const listed = Object.values(counts).reduce((sum, n) => sum + n, 0);
    expect(listed).toBe(PHOTO_WORDS.length);
  });

  test('every one of the 120 words is dealt by a pool a screen draws from', () => {
    // The four A1 words no photograph carries were dead content until spelling
    // took the whole level: spelling deals A1_WORDS (40) at easy and HARD_WORDS
    // (80) at hard, so the two pools together are the list.
    expect(A1_WORDS).toHaveLength(40);
    expect(HARD_WORDS).toHaveLength(80);
    expect(A1_WORDS.every((entry) => entry.level === 'a1')).toBe(true);
    expect(HARD_WORDS.every((entry) => entry.level !== 'a1')).toBe(true);

    const dealt = new Set(
      [...A1_WORDS, ...HARD_WORDS].map((entry) => entry.word),
    );
    expect(dealt.size).toBe(ENGLISH_WORDS.length);
    for (const entry of ENGLISH_WORDS) {
      expect(dealt.has(entry.word)).toBe(true);
    }

    // The four are in the easy pool and nowhere in listening's, which draws
    // photographs at easy: a gloss card beside three photos would be the odd
    // one out.
    expect(
      A1_WORDS.filter((entry) => !PHOTO_WORD_NAMES.includes(entry.word)).map(
        (entry) => entry.word,
      ),
    ).toEqual(['tree', 'water', 'breakfast', 'grandmother']);
  });

  test('the six confusable glossed pairs share a group inside their own level', () => {
    const glossed = new Map();
    for (const entry of ENGLISH_WORDS) {
      if (entry.image !== undefined || entry.group === undefined) continue;
      const list = glossed.get(entry.group) ?? [];
      list.push(entry);
      glossed.set(entry.group, list);
    }

    expect([...glossed.keys()].sort()).toEqual([
      'firstRate',
      'gotResult',
      'makingNew',
      'noticing',
      'rightAway',
      'schooling',
    ]);
    for (const [group, list] of glossed) {
      // A pair, not a set: an option never leaves the target's level, so a
      // group spanning two levels would be an exclusion that could never bite.
      expect([group, list.length]).toEqual([group, 2]);
      expect(new Set(list.map((entry) => entry.level)).size).toBe(1);
      expect(list.every((entry) => entry.gloss !== undefined)).toBe(true);
    }

    // The pair the research named: `quickly, when you did not expect it` and
    // `right away, with no waiting` are a coin flip for a ten year old.
    expect(
      glossed
        .get('rightAway')
        .map((entry) => entry.word)
        .sort(),
    ).toEqual(['immediately', 'suddenly']);
  });

  test('a group never holds two words from two themes', () => {
    for (const entry of PHOTO_WORDS) {
      const sharing = PHOTO_WORDS.filter(
        (other) => other.group === entry.group,
      );
      expect(sharing.length).toBeGreaterThan(0);
      const themes = new Set(sharing.map((other) => other.theme));
      expect(themes.size).toBe(1);
      expect(entry.theme).toBe(sharing[0].theme);
    }

    // The six documented confusable groups, with the sizes the plan states
    // (pets holds three: cat, dog and rabbit).
    const shared = new Map();
    for (const entry of PHOTO_WORDS) {
      const list = shared.get(entry.group) ?? [];
      list.push(entry.word);
      shared.set(entry.group, list);
    }
    const multi = [...shared.entries()].filter(([, list]) => list.length > 1);
    expect(multi.map(([group]) => group).sort()).toEqual([
      'bakery',
      'footwear',
      'openings',
      'pets',
      'round',
      'writing',
    ]);
    const sizes = Object.fromEntries(
      multi.map(([group, list]) => [group, list.length]),
    );
    expect(sizes).toEqual({
      pets: 3,
      bakery: 2,
      openings: 2,
      footwear: 2,
      round: 2,
      writing: 2,
    });
  });

  test('no English interface value is one of the 120 words on its own, which is what makes the scoped strip safe', () => {
    const file = path.join(ROOT, 'components', 'locales', 'en.json');
    const en = JSON.parse(fs.readFileSync(file, 'utf8'));
    // Compared the way the sweep strips: the whole value, as written. The
    // virtual pet is called "Egg", which is not the word `egg`, and the strip
    // is case-sensitive, so that value cannot hide a leak.
    const values = new Set(
      Object.values(en).map((value) => String(value).trim()),
    );

    for (const entry of ENGLISH_WORDS) {
      expect(values.has(entry.word)).toBe(false);
    }
  });

  test("the sweep's game word list is the photo words this module ships", () => {
    const spec = fs.readFileSync(
      path.join(ROOT, 'e2e', 'i18n-coverage.spec.ts'),
      'utf8',
    );
    const block = /const GAME_WORDS = \[([\s\S]*?)\];/.exec(spec);
    expect(block).not.toBeNull();

    const swept = [...block[1].matchAll(/'([a-z]+)'/g)].map(
      (match) => match[1],
    );
    // The sweep strips the words a screen can print as content. Every one of
    // the thirty-six is a photo word; the gloss-only words never reach a
    // rendered string, and the case above already proves none of them is a
    // whole locale value.
    expect(swept).toEqual(PHOTO_WORDS.map((entry) => entry.word));
  });
});

describe('pickWords and pickRound', () => {
  test('pickWords returns the count it is asked for without repeats and is seed-stable, and clamps a short pool, an exclude list, and a source that answers exactly 1', () => {
    const pool = Array.from({ length: 12 }, (_, index) =>
      fabricated(`w${String.fromCharCode(97 + index)}`),
    );

    const dealt = pickWords({ count: 6, words: pool, random: seeded(7) });
    expect(dealt).toHaveLength(6);
    expect(new Set(dealt.map((entry) => entry.word)).size).toBe(6);

    // The same seed deals the same six words.
    const again = pickWords({ count: 6, words: pool, random: seeded(7) });
    expect(again.map((entry) => entry.word)).toEqual(
      dealt.map((entry) => entry.word),
    );

    // A pool shorter than the count deals the pool, not a hole.
    expect(pickWords({ count: 9, words: pool.slice(0, 3) })).toHaveLength(3);

    // Excluded words never come back.
    const excluded = pickWords({
      count: 9,
      words: pool,
      exclude: pool.slice(0, 8).map((entry) => entry.word),
    });
    expect(excluded.map((entry) => entry.word).sort()).toEqual([
      'wi',
      'wj',
      'wk',
      'wl',
    ]);

    // A source that answers exactly 1 still deals every word it was asked for.
    const full = pickWords({ count: 12, words: pool, random: () => 1 });
    expect(full).toHaveLength(12);
    expect(new Set(full.map((entry) => entry.word)).size).toBe(12);
    expect(full.every((entry) => entry !== undefined)).toBe(true);
  });

  test('a level-filtered draw returns words of that level only, for all three levels', () => {
    for (const level of LEVELS) {
      const dealt = pickWords({ count: 6, level, random: seeded(23) });
      expect(dealt).toHaveLength(6);
      for (const entry of dealt) {
        expect(entry.level).toBe(level);
      }
    }

    // A level is a filter, not a reordering: nothing above a1 comes back when
    // a1 is asked for, however many words the pool holds.
    const a1 = pickWords({ count: 40, level: 'a1', random: seeded(31) });
    expect(a1).toHaveLength(40);
    expect(a1.map((entry) => entry.word).sort()).toEqual(
      wordsOfLevel('a1').sort(),
    );
  });

  test('a round is six words, each of them once, the shortest word first, and all at one level', () => {
    const round = pickRound({ random: seeded(11) });
    // The literal six, not `ROUND_WORDS`: a case that asserts the deal against
    // the constant a mutation changes cannot redden when the constant moves.
    expect(round).toHaveLength(6);
    expect(new Set(round.map((entry) => entry.word)).size).toBe(6);
    expect(ROUND_WORDS).toBe(6);

    const lengths = round.map((entry) => entry.word.length);
    expect([...lengths].sort((a, b) => a - b)).toEqual(lengths);

    for (const level of LEVELS) {
      const levelled = pickRound({ level, random: seeded(11) });
      expect(levelled).toHaveLength(6);
      expect(new Set(levelled.map((entry) => entry.word)).size).toBe(6);
      for (const entry of levelled) {
        expect(entry.level).toBe(level);
      }
      const levelledLengths = levelled.map((entry) => entry.word.length);
      expect([...levelledLengths].sort((a, b) => a - b)).toEqual(
        levelledLengths,
      );
    }
  });
});
