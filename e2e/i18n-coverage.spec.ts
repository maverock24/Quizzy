import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';

import { GRAMMAR_ITEMS } from '../services/games/grammarItems';
import { GAP, explanationRuns } from '../services/games/grammarRules';

// The locale files are the source of truth, so the sweep stays in step with them.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const en = require('../components/locales/en.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const de = require('../components/locales/de.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const fi = require('../components/locales/fi.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const quizzesDe = require('../assets/quizzes_de.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const quizzesFi = require('../assets/quizzes_fi.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const essaysEn = require('../assets/essays_en.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const glossary = require('../assets/glossary.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const parsonsBank = require('../assets/parsons_data.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const codeTracingBank = require('../assets/code_tracing.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const debuggingBank = require('../assets/debugging_exercises.json');

type Locale = Record<string, string>;
const LOCALES: Record<string, Locale> = { en, de, fi };
const QUIZ_DATA: Record<string, unknown[]> = {
  de: quizzesDe,
  fi: quizzesFi,
};

/** Brand and bare units that read the same in every language. */
const ALWAYS_ALLOWED = ['Quizzy'];

/**
 * The English words the word games print as content. Copied here rather than
 * imported, because this file is a browser spec and the module uses
 * `require()` of an mp3, which the Metro asset graph resolves and Playwright's
 * Node loader does not. `gamesEnglishWords.test.js` reads this array out of
 * the file and fails if it drifts from `services/games/englishWords.ts`.
 *
 * Stripping them is scoped to the game screens and removes whole words only:
 * seven of the 36 are substrings of an English interface value, so the
 * plain-substring path the quiz data uses would blind the sweep.
 */
const GAME_WORDS = [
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

/** Route names the router can leak as a default header title. */
const ROUTE_NAMES = [
  'multiplayer',
  'modal',
  'learn',
  'settings',
  'games',
  'profile',
  'index',
  '(tabs)',
  'words',
  'spelling',
  'listening',
  'grammar',
  'guide',
];

/** A raw `lower_snake` token on screen means a missing key, not a translation. */
const RAW_KEY = /\b[a-z][a-z0-9]+(?:_[a-z0-9]+){1,}\b/g;
/** Identifiers that are meant to be shown verbatim. */
const INTENTIONAL_IDENTIFIERS = [
  /quizzes_user(\.json)?/g,
  /buggy_code(\.js)?/g,
  /script\.js/g,
  /app\/modal\.tsx/g,
];

/**
 * The three learn-mode exercise banks. Their `title`, `description`,
 * `question`, `explanation` and code strings are content, the same way quiz and
 * essay data is: `AGENTS.md` puts quiz, essay and glossary data out of scope for
 * translation because it is written once and shown in every language, and a
 * Parsons, code-tracing or debugging exercise is that same kind of data. It is
 * English in the German and Finnish builds the way quiz questions are.
 *
 * Only the values are collected, never the property names: the banks' keys
 * (`code`, `title`, `question`) are English interface words in their own right,
 * and stripping those as bare strings would blind the sweep everywhere.
 *
 * Nor is a bare identifier collected. `null`, `undefined`, `Alice`, `greet` and
 * the item ids (`pp_fetch_1`) are all bank values, and stripping them also
 * deletes the same word from the interface chrome: a screen that drew
 * `undefined` where a translation was missing would read as clean. A value with
 * whitespace or a character outside an identifier reads as a sentence, a title
 * or a code line and is content; a token shaped like an identifier is not, so
 * that is where the cut sits.
 */
function bankStrings(): string[] {
  const parts: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'string') {
      if (/\s/.test(value) || /[^\w$]/.test(value)) parts.push(value);
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      Object.values(value as Record<string, unknown>).forEach(walk);
    }
  };
  walk(parsonsBank);
  walk(codeTracingBank);
  walk(debuggingBank);
  return parts;
}

/** Every string in the quiz, essay and glossary data, longest first. */
function contentStrings(language: 'de' | 'fi'): string[] {
  const parts: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'string') parts.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      for (const [key, nested] of Object.entries(
        value as Record<string, unknown>,
      )) {
        // Glossary term names are the object keys, not values.
        parts.push(key);
        walk(nested);
      }
    }
  };
  walk(QUIZ_DATA[language]);
  walk(essaysEn);
  walk(glossary);
  parts.push(...bankStrings());
  // Longest first, so a title is removed before a word inside it.
  return [...new Set(parts)]
    .filter((p) => p.length > 2)
    .sort((a, b) => b.length - a.length);
}

/**
 * Removes content (quiz titles, questions, essay and glossary text, and the
 * learn-mode exercise banks' own words and code) from the page text, so only
 * interface chrome is left to inspect. Doing it by removal rather than by
 * suppressing words matters: the English essay data contains common words like
 * "save", which would otherwise blind the sweep.
 */
function stripContent(text: string, language: 'de' | 'fi'): string {
  let out = text;
  for (const content of contentStrings(language)) {
    if (out.includes(content)) out = out.split(content).join(' ');
  }
  return out;
}

/**
 * English text that must never appear on a screen in another language. Skipped
 * when the word also occurs inside a translated value or inside quiz content,
 * which is how loanwords ("Streak-Haustier", "Quiz") and content titles arrive.
 */
function englishOnlyValues(language: 'de' | 'fi') {
  const translated = LOCALES[language];
  const translatedBlob = Object.values(translated).join('\n').toLowerCase();

  return Object.keys(en)
    .filter((key) => translated[key] && translated[key] !== en[key])
    .map((key) => ({ key, english: (en[key] as string).trim() }))
    .filter(({ english }) => english.length > 3)
    .filter(({ english }) => !/^[\d\s.,:%×–-]+$/.test(english))
    .filter(({ english }) => !translatedBlob.includes(english.toLowerCase()))
    .filter(({ english }) =>
      ALWAYS_ALLOWED.every((allowed) => !english.includes(allowed)),
    );
}

/**
 * Clicks an element by `testID`, which react-native-web renders as
 * `data-testid`. Used where a translated label would tie the sweep to copy.
 */
async function clickTestId(page: Page, testId: string) {
  const target = page.getByTestId(testId).first();
  // Scroll first: a tile can sit below the fold, where a click is refused.
  await target.scrollIntoViewIfNeeded({ timeout: 10000 }).catch(() => {});
  await target.click({ force: true, timeout: 20000 });
  // The flip resolves on a spring, so the settled screen is read after it.
  await page.waitForTimeout(1000);
}

/**
 * Clicks a label. Exact first, because Playwright's default is a
 * case-insensitive substring match: "Bearbeiten" would otherwise hit the row
 * label "Eigene Quizze bearbeiten" instead of the button beside it.
 */
async function clickLabel(page: Page, text: string) {
  const exact = page.getByText(text, { exact: true });
  const target =
    (await exact.count()) > 0
      ? exact.first()
      : page.getByText(text, { exact: false }).first();
  // Scroll first: rows inside the quiz selector are off-screen and Playwright
  // refuses to click an invisible element even with force.
  await target.scrollIntoViewIfNeeded({ timeout: 10000 }).catch(() => {});
  // force: several of these sit in scroll views that never settle here.
  await target.click({ force: true, timeout: 20000 });
  // Modals mount late; too short a wait reads the screen before they exist.
  await page.waitForTimeout(2600);
}

function wordPattern(value: string) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, 'u');
}

/**
 * Removes the English game words, whole words only, on the game screens. The
 * word games print their words as content, the way the quiz screens print quiz
 * content; a whole-word strip hides nothing else, and case 8 of
 * `gamesEnglishWords.test.js` proves it: no English interface value equals one
 * of these words.
 */
function stripGameWords(text: string): string {
  let out = text;
  for (const word of GAME_WORDS) {
    out = out.replace(wordPattern(word), ' ');
  }
  return out;
}

/**
 * Removes the grammar screen's content on the grammar screen: the sentence
 * either side of the gap, the three options, and the two parts of the
 * explanation.
 *
 * The sentence and the options are English in every language, because the bank's
 * copy is never translated, and three of their words collide with interface
 * values: `word`, `back` and `English`. Phrases are removed as they are; an
 * option is removed as a whole word only, because `a`, `an` and `the` are
 * options too.
 *
 * The explanation is not the bank's any more: the screen draws it from the
 * locale through `t()`, so it is stripped as that language's own values. Every
 * one whose key starts `grammar_explanation_` or `grammar_rule_`, longest
 * first, because the sweep has no way to know which item is on the screen. Each
 * value is removed as the screen draws it, with its quoted runs as plain words
 * and no backtick, because that is the string on the page.
 *
 * It also reports how many of those values it actually found and removed, which
 * is the only witness that the page carried the chosen language at all: the
 * English-candidate filter drops every value that occurs in the target locale's
 * own values, and the explanation is those values, so a page drawing the English
 * explanation is invisible to a sweep that only looks for English. The sentence
 * and the options are not counted, because they are the bank's English content
 * and present in every language.
 *
 * The explanation is counted apart from the rule because the two are drawn from
 * two separately keyed values. The rule alone keeps a combined count above zero
 * while the explanation resolves to something that is not the locale's, which is
 * the failure the guard is for.
 */
function stripGrammarContent(
  text: string,
  language: 'de' | 'fi',
): { text: string; removed: number; explanations: number } {
  let out = text;
  const translated = LOCALES[language];
  const drawn = Object.keys(translated)
    .filter(
      (key) =>
        key.startsWith('grammar_explanation_') ||
        key.startsWith('grammar_rule_'),
    )
    .map((key) => ({
      explanation: key.startsWith('grammar_explanation_'),
      value: explanationRuns(translated[key])
        .map((run) => run.text)
        .join(''),
    }))
    .sort((a, b) => b.value.length - a.value.length);
  let removed = 0;
  let explanations = 0;
  for (const { explanation, value } of drawn) {
    if (out.includes(value)) {
      out = out.split(value).join(' ');
      removed += 1;
      if (explanation) explanations += 1;
    }
  }
  for (const item of GRAMMAR_ITEMS) {
    const at = item.prompt.indexOf(GAP);
    const parts = [
      item.prompt.slice(0, at),
      item.prompt.slice(at + GAP.length),
    ];
    for (const part of parts) {
      const phrase = part.trim();
      if (phrase.length > 2) out = out.split(phrase).join(' ');
    }
    for (const option of item.options) {
      out = out.replace(wordPattern(option), ' ');
    }
  }
  return { text: out, removed, explanations };
}

/** The text around a hit, so a failure says where it came from. */
function contextAround(text: string, needle: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const at = flat.indexOf(needle);
  if (at < 0) return '';
  return flat.slice(Math.max(0, at - 60), at + needle.length + 60);
}

type Screen = {
  name: string;
  path: string;
  /** Left unset for the onboarding sweep, which needs empty storage. */
  onboarded?: boolean;
  /** Extra AsyncStorage keys to seed before the screen mounts. */
  seed?: Record<string, string>;
  enter?: (page: Page) => Promise<void>;
};

function screensFor(language: 'de' | 'fi'): Screen[] {
  const translated = LOCALES[language];
  // One click helper, shared with the module-level flow.
  const clickText = (page: Page, text: string) => clickLabel(page, text);
  const clickKey = (page: Page, key: string) =>
    clickText(page, translated[key]);

  const modes = [
    'learn_mode_warmup_title',
    'learn_mode_compiler_title',
    'learn_mode_parsons_title',
    'learn_mode_faded_title',
    'learn_mode_bughunter_title',
  ];

  // The home screen lists categories; picking one reveals its quizzes, and
  // picking a quiz opens the question screen.
  const firstCategoryAndQuiz = () => {
    const data = QUIZ_DATA[language] as Array<Record<string, string>>;
    const first = data[0];
    const category = first.category || '';
    const inCategory = data.filter((quiz) => quiz.category === category);
    const quiz = inCategory[0] || first;
    return { category, quizName: quiz.name || quiz.nimi || '' };
  };

  return [
    { name: 'onboarding', path: '/', onboarded: false },
    { name: 'home', path: '/' },
    { name: 'learn-hub', path: '/learn' },
    { name: 'games-hub', path: '/games' },
    { name: 'games-memory', path: '/games/memory' },
    {
      name: 'games:memory-playing',
      path: '/games/memory',
      enter: (page: Page) => clickTestId(page, 'memory-tile-0'),
    },
    { name: 'games-puzzle', path: '/games/puzzle' },
    { name: 'games-dame', path: '/games/dame' },
    { name: 'games-skat', path: '/games/skat' },
    { name: 'games-romme', path: '/games/romme' },
    { name: 'games-doppelkopf', path: '/games/doppelkopf' },
    { name: 'games-maumau', path: '/games/maumau' },
    { name: 'games-guide-skat', path: '/games/guide?game=skat' },
    { name: 'games-guide-romme', path: '/games/guide?game=romme' },
    { name: 'games-guide-doppelkopf', path: '/games/guide?game=doppelkopf' },
    { name: 'games-guide-maumau', path: '/games/guide?game=maumau' },
    { name: 'games-kniffel', path: '/games/kniffel' },
    { name: 'games-mensch', path: '/games/mensch' },
    { name: 'games-stadtlandfluss', path: '/games/stadtlandfluss' },
    { name: 'games-galgenmaennchen', path: '/games/galgenmaennchen' },
    {
      name: 'games:stadtlandfluss-review',
      path: '/games/stadtlandfluss',
      enter: async (page: Page) => {
        await clickTestId(page, 'slf-finish');
        await expect(page.getByTestId('slf-review')).toBeVisible();
      },
    },
    { name: 'games-words', path: '/games/words' },
    {
      name: 'games:words-playing',
      path: '/games/words',
      enter: (page: Page) => clickTestId(page, 'memory-tile-0'),
    },
    { name: 'games-spelling', path: '/games/spelling' },
    { name: 'games-listening', path: '/games/listening' },
    {
      name: 'games-grammar',
      path: '/games/grammar',
      // Answering one item is what puts the explanation on the page. Without
      // it the language-aware strip would never have a drawn value to strip,
      // and the German and Finnish pages would be swept without the text the
      // child is actually meant to read.
      enter: async (page: Page) => {
        await clickTestId(page, 'grammar-choice-0');
        await expect(page.getByTestId('grammar-rule')).toBeVisible();
        await expect(page.getByTestId('grammar-explanation')).toBeVisible();
      },
    },
    ...modes.map((key) => ({
      name: `learn:${key}`,
      path: '/learn',
      enter: (page: Page) => clickKey(page, key),
    })),
    { name: 'profile', path: '/profile' },
    { name: 'settings', path: '/settings' },
    {
      name: 'settings:user-quiz-editor',
      path: '/settings',
      enter: (page: Page) => clickKey(page, 'settings_edit'),
    },
    {
      name: 'settings:save-quiz-json',
      path: '/settings',
      enter: async (page: Page) => {
        await clickKey(page, 'settings_edit');
        // Saving may be refused while the editor is empty; that is fine, the
        // point is whatever the dialog and the resulting alert say.
        try {
          await clickKey(page, 'save');
        } catch {
          // no-op: the screen was still read
        }
      },
    },
    {
      name: 'settings:reset',
      path: '/settings',
      enter: (page: Page) => clickKey(page, 'reset'),
    },
    {
      name: 'glossary',
      path: '/',
      enter: (page: Page) => clickKey(page, 'quiz_glossary'),
    },
    {
      name: 'quiz:answered',
      path: '/',
      enter: async (page: Page) => {
        const { category, quizName } = firstCategoryAndQuiz();
        await clickText(page, category.replace(/^\S+\s/, ''));
        await clickText(page, quizName);
        // Answer, so the feedback, explanation and next button all render.
        const data = QUIZ_DATA[language] as Array<Record<string, unknown>>;
        const questions = data[0].questions as Array<Record<string, unknown>>;
        const answers = questions[0].answers as Array<Record<string, string>>;
        // Any answer will do; try each until one lands, since some spellings
        // (curly quotes, ellipses) do not match the DOM text exactly.
        for (const option of answers) {
          try {
            await page
              .getByText(option.answer, { exact: false })
              .first()
              .click({ force: true, timeout: 6000 });
            break;
          } catch {
            // try the next option
          }
        }
        await page.waitForTimeout(2000);
      },
    },
    {
      name: 'kids:home',
      path: '/',
      seed: { kidsMode: 'true' },
    },
    {
      name: 'flashcards',
      path: '/',
      seed: { flashcardsEnabled: 'true' },
      enter: async (page: Page) => {
        const { category, quizName } = firstCategoryAndQuiz();
        await clickText(page, category.replace(/^\S+\s/, ''));
        await clickText(page, quizName);
      },
    },
    {
      name: 'reader',
      path: '/',
      seed: { readerModeEnabled: 'true' },
      enter: async (page: Page) => {
        const { category, quizName } = firstCategoryAndQuiz();
        await clickText(page, category.replace(/^\S+\s/, ''));
        await clickText(page, quizName);
      },
    },
    { name: 'modal', path: '/modal' },
    {
      name: 'quiz:question',
      path: '/',
      enter: async (page: Page) => {
        const { category, quizName } = firstCategoryAndQuiz();
        await clickText(page, category.replace(/^\S+\s/, ''));
        await clickText(page, quizName);
      },
    },
    {
      name: 'multiplayer:room',
      path: '/multiplayer',
      enter: (page: Page) => clickKey(page, 'multiplayer_create_game'),
    },
  ];
}

async function seedContext(
  browser: Browser,
  language: string,
  onboarded: boolean,
  seed: Record<string, string> = {},
): Promise<BrowserContext> {
  const context = await browser.newContext();
  await context.addInitScript(
    ([lang, isOnboarded, extra]) => {
      window.localStorage.clear();
      if (isOnboarded as boolean) {
        window.localStorage.setItem('onboardingCompleted', 'true');
        window.localStorage.setItem('userName', 'SweepUser');
      }
      window.localStorage.setItem('language', lang as string);
      for (const [key, value] of Object.entries(
        extra as Record<string, string>,
      )) {
        window.localStorage.setItem(key, value);
      }
      // The voice loader re-renders the tree about once a second in headless
      // Chromium, which hides screens behind constant churn.
      delete (window as unknown as { speechSynthesis?: unknown })
        .speechSynthesis;
    },
    [language, onboarded, seed],
  );
  return context;
}

/** One thing on a screen that should not be there. */
type Finding = { kind: string; text: string; key?: string };

/**
 * Reads one screen and reports anything still in English or a raw key, plus how
 * many of the grammar screen's own values the language-aware strip removed.
 */
async function inspect(
  page: Page,
  language: 'de' | 'fi',
  screen: Screen,
): Promise<{
  found: Finding[];
  grammarValuesStripped: number;
  grammarExplanationsStripped: number;
}> {
  const candidates = englishOnlyValues(language);
  const found: Finding[] = [];
  let grammarValuesStripped = 0;
  let grammarExplanationsStripped = 0;

  // Bound every wait, so an unreachable screen fails fast and is reported.
  page.setDefaultTimeout(15000);

  // Native and browser dialogs never appear in innerText, so collect them.
  const dialogs: string[] = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(`${dialog.message()} ${dialog.defaultValue()}`.trim());
    await dialog.dismiss();
  });

  await page.goto(screen.path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  if (screen.enter) await screen.enter(page);

  let text = await page.locator('body').innerText();
  if (dialogs.length) text += `\n${dialogs.join('\n')}`;
  for (const identifier of INTENTIONAL_IDENTIFIERS) {
    text = text.replace(identifier, ' ');
  }
  // The grammar screen prints a whole sentence, its options and the two parts
  // of the explanation; the first two are the bank's English content, and the
  // explanation is that language's own. It reads the page as drawn, before the
  // shared strips: those remove quiz, essay and glossary strings, and the
  // glossary's German keys (`Land`, `der`, `das`) occur inside the German
  // explanation, so a later pass would shred it and count nothing.
  if (screen.path === '/games/grammar') {
    const stripped = stripGrammarContent(text, language);
    text = stripped.text;
    grammarValuesStripped = stripped.removed;
    grammarExplanationsStripped = stripped.explanations;
  }
  text = stripContent(text, language);
  // The word games print their vocabulary; only their screens strip it, and
  // only as whole words.
  if (screen.path.startsWith('/games')) {
    text = stripGameWords(text);
  }

  for (const { key, english } of candidates) {
    if (wordPattern(english).test(text)) {
      found.push({
        kind: 'english',
        text: `${english}  <- ...${contextAround(text, english)}...`,
        key,
      });
    }
  }

  // A route name shown as its own line is the router's default header title,
  // which is what leaked a bare "multiplayer" above the lobby.
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (ROUTE_NAMES.includes(trimmed)) {
      found.push({ kind: 'raw-route-name', text: trimmed });
    }
  }
  for (const match of text.matchAll(RAW_KEY)) {
    found.push({ kind: 'raw-key', text: match[0] });
  }

  return { found, grammarValuesStripped, grammarExplanationsStripped };
}

for (const language of ['de', 'fi'] as const) {
  test.describe(`i18n coverage sweep: ${language}`, () => {
    for (const screen of screensFor(language)) {
      test(`${screen.name} has no English interface text`, async ({
        browser,
      }) => {
        test.setTimeout(90000);
        const onboarded = screen.onboarded ?? true;
        const context = await seedContext(
          browser,
          language,
          onboarded,
          screen.seed,
        );
        const page = await context.newPage();

        let found: Finding[] = [];
        let grammarValuesStripped = 0;
        let grammarExplanationsStripped = 0;
        try {
          const read = await inspect(page, language, screen);
          found = read.found;
          grammarValuesStripped = read.grammarValuesStripped;
          grammarExplanationsStripped = read.grammarExplanationsStripped;
        } finally {
          await context.close();
        }

        expect(
          found,
          `Untranslated text on ${language} at ${screen.name}:\n` +
            found
              .map(
                (f) =>
                  `  ${f.kind} ${JSON.stringify(f.text)}` +
                  (f.key ? ` (key ${f.key})` : ''),
              )
              .join('\n'),
        ).toEqual([]);

        // The grammar screen draws its explanation from the locale, and the
        // sweep only runs the translated languages, so the page must carry at
        // least one of them. The English-candidate filter cannot see this: the
        // explanation is made of the target locale's own values, so a page
        // drawing the English one would pass the sweep silently.
        if (screen.path === '/games/grammar') {
          expect(
            grammarValuesStripped,
            `The ${language} grammar screen shows no ${language} explanation: ` +
              `0 of the ${language} grammar values are on the page, so either ` +
              `the explanation was not drawn or it was drawn in English.`,
          ).toBeGreaterThan(0);
          // The rule paragraph is a second, separately keyed value, so it keeps
          // the count above zero while the explanation itself resolves to
          // something that is not this language's.
          expect(
            grammarExplanationsStripped,
            `The ${language} grammar screen shows no ${language} explanation: ` +
              `the rule paragraph is in ${language} but 0 of the ` +
              `${language} explanation values are on the page, so either the ` +
              `explanation was not drawn or it was drawn in English.`,
          ).toBeGreaterThan(0);
        }
      });
    }
  });
}
