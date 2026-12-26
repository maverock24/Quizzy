import fs from 'fs';
import path from 'path';

import {
  GUIDE_CONTENT,
  GUIDE_GAMES,
  guideGameFromParam,
} from '../games/cardGuide';

const en = require('../../components/locales/en.json');
const de = require('../../components/locales/de.json');
const fi = require('../../components/locales/fi.json');
const LOCALES = { en, de, fi };

const SOURCE = fs.readFileSync(
  path.join(__dirname, '..', 'games', 'cardGuide.ts'),
  'utf8',
);

/** Every key the guide screen can resolve, in table order. */
function guideKeys() {
  const keys = [];
  for (const game of GUIDE_GAMES) {
    const content = GUIDE_CONTENT[game];
    keys.push(content.titleKey);
    for (const step of content.steps) {
      keys.push(step.key);
    }
    for (const section of content.sections) {
      keys.push(section.titleKey);
      keys.push(section.bodyKey);
      if (section.exampleKey) {
        keys.push(section.exampleKey);
      }
    }
  }
  return keys;
}

describe('cardGuide', () => {
  it('guideGameFromParam accepts the four card games, arrays and nothing else', () => {
    expect(GUIDE_GAMES).toEqual(['skat', 'romme', 'doppelkopf', 'maumau']);

    for (const game of GUIDE_GAMES) {
      expect(guideGameFromParam(game)).toBe(game);
      expect(guideGameFromParam([game])).toBe(game);
      expect(guideGameFromParam([game, 'maumau'])).toBe(game);
    }

    expect(guideGameFromParam(undefined)).toBeNull();
    expect(guideGameFromParam('')).toBeNull();
    expect(guideGameFromParam('Skat')).toBeNull();
    expect(guideGameFromParam(' skat')).toBeNull();
    expect(guideGameFromParam('skat ')).toBeNull();
    expect(guideGameFromParam('poker')).toBeNull();
    expect(guideGameFromParam([])).toBeNull();
    expect(guideGameFromParam(['poker', 'skat'])).toBeNull();
  });

  it('every guide game has 5 or 6 steps and a body section with a worked example', () => {
    for (const game of GUIDE_GAMES) {
      const content = GUIDE_CONTENT[game];
      const steps = content.steps.length;
      expect({ game, ok: steps >= 5 && steps <= 6 }).toEqual({
        game,
        ok: true,
      });
      expect(content.titleKey).toBe(`kids_game_${game}_title`);

      const examples = content.sections.filter(
        (section) => typeof section.exampleKey === 'string',
      );
      expect({ game, examples: examples.length }).toEqual({
        game,
        examples: 1,
      });

      for (const section of content.sections) {
        expect(typeof section.titleKey).toBe('string');
        expect(typeof section.bodyKey).toBe('string');
        expect(section.titleKey.length).toBeGreaterThan(0);
        expect(section.bodyKey.length).toBeGreaterThan(0);
      }
    }
  });

  it('every guide key in the data table exists in en, de and fi', () => {
    const keys = guideKeys();
    expect(keys.length).toBeGreaterThan(0);

    for (const language of Object.keys(LOCALES)) {
      const missing = keys.filter(
        (key) => !Object.prototype.hasOwnProperty.call(LOCALES[language], key),
      );
      expect({ language, missing }).toEqual({ language, missing: [] });
    }
  });

  it('the guide data uses key properties for every indirect locale key', () => {
    const keys = guideKeys();
    expect(keys.length).toBeGreaterThan(0);

    for (const key of keys) {
      expect({ key, shape: /^kids_game_[a-z0-9_]+$/.test(key) }).toEqual({
        key,
        shape: true,
      });
      const property = new RegExp(
        `(?:\\b[A-Za-z]*Key|\\bkey)\\s*:\\s*'${key}'`,
      );
      expect({ key, inSource: property.test(SOURCE) }).toEqual({
        key,
        inSource: true,
      });
    }
  });
});
