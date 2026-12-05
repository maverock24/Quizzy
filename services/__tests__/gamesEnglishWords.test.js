import fs from 'fs';
import path from 'path';

import {
  ENGLISH_WORDS,
  ROUND_WORDS,
  pickRound,
  pickWords,
} from '../games/englishWords';
import { WORD_PHOTOS, wordPhotoFor } from '../../scripts/gamePhotos';

const ROOT = path.join(__dirname, '..', '..');
const SOUNDS = path.join(ROOT, 'assets', 'sounds', 'words');

const THEMES = ['animals', 'food', 'home', 'clothes', 'toys', 'school'];

function wordsOfTheme(theme) {
  return ENGLISH_WORDS.filter((entry) => entry.theme === theme).map(
    (entry) => entry.word,
  );
}

/** A fabricated entry, so a pick test needs no bundled asset behind it. */
function fabricated(word, theme = 'animals') {
  return { word, theme, group: word, image: 1, audio: 2 };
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
  test('the list holds 36 words, every word is unique, and every word is lowercase letters only', () => {
    expect(ENGLISH_WORDS).toHaveLength(36);

    const words = ENGLISH_WORDS.map((entry) => entry.word);
    expect(new Set(words).size).toBe(words.length);
    for (const word of words) {
      expect(word).toMatch(/^[a-z]+$/);
    }
  });

  test('no word is longer than seven letters, and every theme carries at least five words', () => {
    for (const entry of ENGLISH_WORDS) {
      expect(entry.word.length).toBeLessThanOrEqual(7);
    }
    for (const theme of THEMES) {
      expect(wordsOfTheme(theme).length).toBeGreaterThanOrEqual(5);
    }
  });

  test('every word carries a bundled photo handle and a bundled audio handle', () => {
    for (const entry of ENGLISH_WORDS) {
      // `require` of a bundled asset resolves to an asset module (a number in
      // the app, a name under jest), so the assertion is that both are there.
      expect(entry.image).toBeTruthy();
      expect(entry.audio).toBeTruthy();
    }
  });

  test('the words split six animals, six food, seven home, six clothes, six toys and five school', () => {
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
    expect(listed).toBe(ENGLISH_WORDS.length);
  });

  test('a group never holds two words from two themes', () => {
    for (const entry of ENGLISH_WORDS) {
      const sharing = ENGLISH_WORDS.filter(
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
    for (const entry of ENGLISH_WORDS) {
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

  test('every word but rabbit has a photo manifest entry, and rabbit reuses the memory photo', () => {
    expect(WORD_PHOTOS).toHaveLength(35);

    for (const entry of ENGLISH_WORDS) {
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

    // The manifest names no word the list does not carry.
    const listed = new Set(ENGLISH_WORDS.map((entry) => entry.word));
    for (const photo of WORD_PHOTOS) {
      expect(listed.has(photo.word)).toBe(true);
    }
  });

  test('every word has its mp3 on disk, between 2,000 bytes and 20,000 bytes', () => {
    for (const entry of ENGLISH_WORDS) {
      const file = path.join(SOUNDS, `${entry.word}.mp3`);
      expect(fs.existsSync(file)).toBe(true);
      const { size } = fs.statSync(file);
      expect(size).toBeGreaterThanOrEqual(2000);
      expect(size).toBeLessThanOrEqual(20000);
    }
  });

  test('no English interface value is one of the 36 words on its own, which is what makes the scoped strip safe', () => {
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

  test("the sweep's game word list is the list this module ships", () => {
    const spec = fs.readFileSync(
      path.join(ROOT, 'e2e', 'i18n-coverage.spec.ts'),
      'utf8',
    );
    const block = /const GAME_WORDS = \[([\s\S]*?)\];/.exec(spec);
    expect(block).not.toBeNull();

    const swept = [...block[1].matchAll(/'([a-z]+)'/g)].map(
      (match) => match[1],
    );
    expect(swept).toEqual(ENGLISH_WORDS.map((entry) => entry.word));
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

  test('a round is six words, each of them once, and the shortest word comes first', () => {
    const round = pickRound({ random: seeded(11) });
    // The literal six, not `ROUND_WORDS`: a case that asserts the deal against
    // the constant a mutation changes cannot redden when the constant moves.
    expect(round).toHaveLength(6);
    expect(new Set(round.map((entry) => entry.word)).size).toBe(6);
    expect(ROUND_WORDS).toBe(6);

    const lengths = round.map((entry) => entry.word.length);
    expect([...lengths].sort((a, b) => a - b)).toEqual(lengths);
  });
});
