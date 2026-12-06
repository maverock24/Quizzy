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

  /**
   * The words an explanation may name although its own item does not carry
   * them. Every sentence is about one item, so a quoted word normally comes from
   * that item's own prompt or options; these are the two exceptions the content
   * needs, and they are enumerated rather than wildcarded so a third one cannot
   * appear in silence:
   *
   * - a closed-class auxiliary, because an explanation says which one the gap
   *   cannot take (`has`, `have`, `was`, `were`);
   * - a base form paired with a form the item does carry, where the sentence
   *   contrasts the two (`good` against `best`, `happy` against `happier`,
   *   `speak` against `spoken`) or names the word a distractor would need in
   *   front of it (`enjoy` for the -ing form, `some` where `any` is the key).
   *
   * A phrase that names something else is drift: the sentence was written
   * against a prompt that has since changed. That is exactly what shipped once
   * on this effort's own branch, when `pastWhQuestion-03`'s prompt moved from
   * `this morning` to `last Monday` and its three translations kept the old
   * anchor with every other test green.
   */
  const CLOSED_CLASS = new Set([
    'a',
    'am',
    'an',
    'are',
    'be',
    'been',
    'being',
    'can',
    'could',
    'did',
    'do',
    'does',
    'had',
    'has',
    'have',
    'ing',
    'is',
    'may',
    'might',
    'must',
    'not',
    'should',
    'than',
    'the',
    'to',
    'was',
    'were',
    'will',
    'would',
  ]);

  const CONTRAST = ['some', 'good', 'happy', 'speak', 'enjoy'];

  function wordsOf(value) {
    // Digits matter: three items anchor themselves on a year (`2019`, `1952`,
    // `2015`), so a pattern over letters alone would leave a changed year
    // invisible, which is the exact shape of the drift this case exists for.
    return value.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  }

  /** Every backticked run in an English sentence, without its marks. */
  function quotedRuns(value) {
    return (value.match(/`[^`]*`/g) ?? []).map((run) => run.slice(1, -1));
  }

  /** The quoted words of one item's sentence that its own text cannot account for. */
  function untraceableIn(locale, item, contrast = CONTRAST) {
    const value = locale[grammarExplanationKey(item)] ?? '';
    const carried = new Set([
      ...wordsOf(item.prompt.replace('__', ' ')),
      ...item.options.flatMap((option) => wordsOf(option)),
    ]);
    const missing = [];
    for (const run of quotedRuns(value)) {
      for (const word of wordsOf(run)) {
        if (
          !carried.has(word) &&
          !CLOSED_CLASS.has(word) &&
          !contrast.includes(word)
        ) {
          missing.push({ id: item.id, run, word });
        }
      }
    }
    return missing;
  }

  it('quotes only words its own sentence and options carry, or a declared word, in every language', () => {
    // A sentence about one item has to be about *that* item. A quoted word from
    // nowhere is a sentence written against a prompt that has since changed,
    // and nothing else in this suite can see it: the budgets, the backtick
    // count and the term ban all pass on a sentence that has drifted.
    //
    // The German and Finnish sentences quote the English forms too, because
    // those are the words being taught, so the same rule holds in all three and
    // a translation that keeps an old anchor is caught with the English one.
    for (const [language, locale] of Object.entries(LOCALES)) {
      const untraceable = GRAMMAR_ITEMS.flatMap((item) =>
        untraceableIn(locale, item),
      ).map((found) => ({ language, ...found }));

      expect(untraceable).toEqual([]);
    }
  });

  it('keeps the declared contrast words necessary, so none is a free pass', () => {
    // An entry is only honest if a real sentence needs it: with the list taken
    // away, exactly those words must surface as untraceable. A word already
    // carried by its own prompt would otherwise sit in the list unearned, and
    // every future sentence could use it for nothing (which is precisely how a
    // first version of this case passed with a dead entry added).
    const withoutContrast = new Set(
      Object.values(LOCALES)
        .flatMap((locale) =>
          GRAMMAR_ITEMS.flatMap((item) => untraceableIn(locale, item, [])),
        )
        .map((found) => found.word)
        .filter((word) => CONTRAST.includes(word)),
    );

    expect([...CONTRAST].filter((word) => !withoutContrast.has(word))).toEqual(
      [],
    );
    expect([...withoutContrast].sort()).toEqual([...CONTRAST].sort());
  });
});
