const en = require('../en.json');
const de = require('../de.json');
const fi = require('../fi.json');
const { GRAMMAR_ITEMS } = require('../../../services/games/grammarItems');
const {
  GRAMMAR_POINTS,
  grammarExplanationKey,
  grammarRuleKey,
} = require('../../../services/games/grammarRules');

const LOCALES = { en, de, fi };

// The three lists of §1.6, verbatim: English word-bounded and case-blind,
// German case-sensitive with no trailing boundary, Finnish case-blind with no
// trailing boundary. All three run over all three languages.
const GRAMMAR_TERMS = {
  english:
    /\b(passive|present perfect|past perfect|past simple|present simple|second conditional|first conditional|reported speech|comparative|superlative|tense|article|preposition|quantifier|connector)\b/i,
  german:
    /\bPassiv|Artikel|Präposition|Perfekt|Plusquamperfekt|Futur|Konditional|Komparativ|Superlativ|Tempus|Zeitform|Quantor|Konjunktion|Partizip/,
  finnish:
    /\bpassiivi|artikkeli|prepositio|perfekti|pluskvamperfekti|futuuri|konditionaali|komparatiivi|superlatiivi|aikamuoto|tempus|kvanttori|konjunktio|partisiipi/i,
};

const WORD_BUDGET = {
  sentence: [12, 30],
  paragraph: [35, 60],
};

// The 140 keys the grammar screen renders: one sentence per bank item and one
// paragraph per point, both built by a helper rather than written as a literal
// `t('...')` call, so no other case in the suite ever reads them.
const ENTRIES = [
  ...GRAMMAR_ITEMS.map((item) => ({
    key: grammarExplanationKey(item),
    kind: 'sentence',
  })),
  ...GRAMMAR_POINTS.map((point) => ({
    key: grammarRuleKey(point),
    kind: 'paragraph',
  })),
];

function wordsIn(value) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function backticksIn(value) {
  return (value.match(/`/g) || []).length;
}

function termIn(value) {
  for (const [language, pattern] of Object.entries(GRAMMAR_TERMS)) {
    const match = value.match(pattern);
    if (match) return `${language}: ${match[0]}`;
  }
  return null;
}

describe('grammar explanations and rule paragraphs', () => {
  it('is present and non-empty in every language', () => {
    const checked = [];
    for (const [language, locale] of Object.entries(LOCALES)) {
      for (const { key } of ENTRIES) {
        const value = Object.prototype.hasOwnProperty.call(locale, key)
          ? locale[key]
          : undefined;
        expect({ language, key, present: typeof value === 'string' }).toEqual({
          language,
          key,
          present: true,
        });
        expect({ language, key, empty: value.trim() === '' }).toEqual({
          language,
          key,
          empty: false,
        });
        checked.push(value);
      }
    }

    // Guard the walk itself: 140 keys x 3 languages is the whole surface this
    // file speaks about, so a shrinking bank must fail here rather than quietly
    // covering less.
    expect(checked.length).toBe(420);
  });

  it('quotes at least one run in backticks in every value', () => {
    for (const [language, locale] of Object.entries(LOCALES)) {
      const unquoted = ENTRIES.filter(({ key }) => {
        const value = locale[key] ?? '';
        return !/`[^`]+`/.test(value);
      }).map(({ key }) => key);
      expect({ language, unquoted }).toEqual({ language, unquoted: [] });
    }
  });

  it('closes every backtick it opens', () => {
    for (const [language, locale] of Object.entries(LOCALES)) {
      // An odd count leaves the tail of the sentence unquoted and the screen
      // silently drops the highlight, so nothing else would notice.
      const odd = ENTRIES.filter(({ key }) => {
        const value = locale[key] ?? '';
        return backticksIn(value) % 2 !== 0;
      }).map(({ key }) => key);
      expect({ language, odd }).toEqual({ language, odd: [] });
    }
  });

  it('stays inside its word budget in every language', () => {
    for (const [language, locale] of Object.entries(LOCALES)) {
      const over = ENTRIES.filter(({ key, kind }) => {
        const value = locale[key] ?? '';
        const [low, high] = WORD_BUDGET[kind];
        const count = wordsIn(value);
        return count < low || count > high;
      }).map(({ key, kind }) => {
        const [low, high] = WORD_BUDGET[kind];
        return {
          key,
          kind,
          expect: `${low}-${high}`,
          got: wordsIn(locale[key]),
        };
      });
      expect({ language, over }).toEqual({ language, over: [] });
    }
  });

  it('names no grammar term in any language', () => {
    for (const [language, locale] of Object.entries(LOCALES)) {
      const named = ENTRIES.filter(({ key }) => termIn(locale[key] ?? '')).map(
        ({ key }) => ({ key, term: termIn(locale[key]) }),
      );
      expect({ language, named }).toEqual({ language, named: [] });
    }
  });
});
