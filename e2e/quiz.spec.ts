import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import { decode } from 'html-entities';

// The child here is an English one, seeded `language: 'en'`, so the score
// screen's wording is read from the locale file it draws through `t()` instead
// of being copied into this spec, where a translation edit could not reach it.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const en = require('../components/locales/en.json') as Record<string, string>;

type BankQuestion = {
  question: string;
  answers: { answer: string }[];
  answer: string;
};

type BankQuiz = {
  name: string;
  category: string;
  questions: BankQuestion[];
  noShuffle?: boolean;
  generator?: string;
  inputMode?: string;
};

// eslint-disable-next-line @typescript-eslint/no-var-requires
const BANK = require('../assets/quizzes_en.json') as BankQuiz[];

/** Whitespace is the only thing the rendered text adds to the bank string. */
const normalise = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** An option button prints its `A:`/`B:` label above the answer. */
const withoutLabel = (text: string): string => text.replace(/^[A-D]:\s*/, '');

/**
 * Which quiz to play is computed from the bank, never named here: a bank edit
 * that reshapes the questions would otherwise leave this spec answering
 * something other than what it describes. The filter keeps a quiz whose dealt
 * order can be read back off the screen:
 *
 * - no `noShuffle`, `generator` or `inputMode`, because their questions do not
 *   come straight from the file this spec reads.
 * - two or more questions, so the round has an advance to make.
 * - two or more distinct options per question, because a repeated option would
 *   make "the button holding the correct answer" ambiguous.
 * - no option carrying `$`, because `renderRichText` rewrites `$...$` into
 *   unicode and drops the delimiters, so that button would no longer read as
 *   the bank string.
 * - distinct question texts, so the text on screen names exactly one bank
 *   question.
 *
 * Shortest first, then by name. Today that selects "Genetic Testing Developer"
 * (3 questions, "🧬 Genetics & Biology"); the name is here to be read, not to
 * be relied on.
 */
function pickQuiz(): BankQuiz {
  const usable = BANK.filter(
    (quiz) =>
      !quiz.noShuffle &&
      !quiz.generator &&
      !quiz.inputMode &&
      Array.isArray(quiz.questions) &&
      quiz.questions.length >= 2,
  )
    .filter((quiz) =>
      quiz.questions.every(
        (question) =>
          Array.isArray(question.answers) &&
          question.answers.length >= 2 &&
          new Set(question.answers.map((option) => option.answer)).size ===
            question.answers.length &&
          question.answers.every(
            (option) => !String(option.answer).includes('$'),
          ),
      ),
    )
    .filter(
      (quiz) =>
        new Set(quiz.questions.map((question) => question.question)).size ===
        quiz.questions.length,
    )
    .sort(
      (a, b) =>
        a.questions.length - b.questions.length ||
        String(a.name).localeCompare(String(b.name)),
    );

  const chosen = usable[0];
  if (!chosen) {
    throw new Error('no quiz in the bank can be answered from the screen');
  }
  return chosen;
}

const QUIZ = pickQuiz();

/**
 * An onboarded English child with every optional screen switched off, so the
 * round is the plain card and nothing else claims the tap. The flags are
 * written rather than left absent because `readSettings` reads an absent key as
 * the shipped default, which is not false for every one of them.
 *
 * The `speechSynthesis` stub is not optional: left alone, the voice loader
 * re-renders the tree about once a second in headless Chromium and hides
 * screens behind the churn. It is stubbed and not deleted because
 * `useReadAloud` guards on `'speechSynthesis' in window` and its else branch
 * calls expo-speech's `Speech.stop()`, which throws on web.
 */
async function seedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'QuizUser');
    window.localStorage.setItem('language', 'en');
    for (const key of [
      'timerEnabled',
      'flashcardsEnabled',
      'showExplanation',
      'readerModeEnabled',
      'textInputAnswerMode',
      'kidsMode',
      'audioEnabled',
      'musicEnabled',
    ]) {
      window.localStorage.setItem(key, 'false');
    }
    window.speechSynthesis = {
      cancel() {},
      speak() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
      getVoices: () => [],
    } as unknown as SpeechSynthesis;
  });
  return context;
}

test.describe('Quiz round trip', () => {
  // The card holds each answer for 1400 ms before it advances, and the dev
  // server's first bundle is outside the test's control.
  test.setTimeout(90_000);

  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await seedContext(browser);
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await context.close();
  });

  /** The question text on the card, which is the bank's own string. */
  const shownQuestion = async (): Promise<string> =>
    normalise(await page.getByTestId('quiz-question').first().innerText());

  /**
   * The bank question behind the text on screen. An unmatched text fails the
   * spec rather than skipping it: it means the card is showing something the
   * bank does not contain.
   */
  const questionFor = (shown: string): BankQuestion => {
    const match = QUIZ.questions.find(
      (question) => normalise(question.question) === shown,
    );
    if (!match) {
      throw new Error(`${QUIZ.name} has no question reading "${shown}"`);
    }
    return match;
  };

  /** Waits until the card advances or the score screen takes its place. */
  const waitForCardToChange = async (before: string): Promise<void> => {
    await expect
      .poll(
        async () => {
          if (await page.getByTestId('quiz-score').count()) return 'score';
          if (!(await page.getByTestId('quiz-question').count())) return 'gone';
          const now = await shownQuestion();
          return now === before ? 'still' : 'moved';
        },
        { timeout: 20_000 },
      )
      .not.toBe('still');
  };

  /**
   * The win and loss counters as the app persists them. On web
   * `@react-native-async-storage/async-storage` is `window.localStorage` under
   * the plain key names, and `recordFinished` (`app/(tabs)/index.tsx:141`)
   * writes one of these two when a round ends. An absent key reads as 0, which
   * is also what `loadCounters` gives a fresh install.
   */
  const readCounters = async (): Promise<{ won: number; lost: number }> => {
    const stored = await page.evaluate(() => ({
      won: window.localStorage.getItem('totalWonGames'),
      lost: window.localStorage.getItem('totalLostGames'),
    }));
    const toNumber = (raw: string | null): number => Number(raw ?? 0);
    return { won: toNumber(stored.won), lost: toNumber(stored.lost) };
  };

  /**
   * Taps the option whose text is the bank's correct answer. The deal shuffles
   * the options, so the position is read off the screen and never assumed.
   */
  const answerCorrectly = async (question: BankQuestion): Promise<void> => {
    const correct = normalise(decode(question.answer));
    for (let index = 0; index < question.answers.length; index++) {
      const option = page.getByTestId(`quiz-answer-${index}`);
      const text = withoutLabel(normalise(await option.innerText()));
      if (text === correct) {
        await option.click();
        return;
      }
    }
    throw new Error(`the correct option is not on screen: ${question.answer}`);
  };

  test('answers every question correctly and records a win', async () => {
    await page.goto('/');

    // Read before the round starts: the finish path adds to the stored value,
    // so the pair is the only evidence of which outcome the app recorded.
    const before = await readCounters();

    // The list is a virtualised SectionList, so a category is not in the DOM
    // until the list has scrolled to it. Scroll until the header exists rather
    // than trusting the first render.
    const category = page.getByText(QUIZ.category, { exact: true }).first();
    for (let scrolls = 0; scrolls < 20; scrolls++) {
      if (await category.count()) break;
      await page.mouse.move(640, 300);
      await page.mouse.wheel(0, 240);
      await page.waitForTimeout(200);
    }
    await category.click();
    // The quiz name is bank content, so it reads the same in every locale.
    await page.getByText(QUIZ.name, { exact: true }).first().click();

    for (let answered = 0; answered < QUIZ.questions.length; answered++) {
      const before = await shownQuestion();
      await answerCorrectly(questionFor(before));
      await waitForCardToChange(before);
    }

    const total = QUIZ.questions.length;

    // The card is gone, so the round ended at the score screen.
    await expect(page.getByTestId('quiz-question')).toHaveCount(0);

    // The recorded outcome. This is the assertion that fails on the old
    // behaviour, where a perfect run still incremented `totalLostGames`; the
    // screen looked right either way. Polled because the write goes through
    // AsyncStorage's promise, which settles after the finish dispatch.
    await expect
      .poll(() => readCounters().then((counters) => counters.won), {
        timeout: 10_000,
      })
      .toBe(before.won + 1);
    expect((await readCounters()).lost).toBe(before.lost);

    // Everything below reads the screen, and the screen cannot see the fix:
    // `components/Score.tsx:180` derives `isWinner` from the two numbers it is
    // given, which were always right. These assertions catch a wrong score or
    // a broken win branch, not a wrong recorded outcome.

    // The counter animates up from zero, so this waits for the number to land.
    await expect(page.getByTestId('quiz-score')).toHaveText(
      `${total} / ${total}`,
      { timeout: 20_000 },
    );

    // The win wording, from the locale the child is in.
    await expect(page.getByTestId('quiz-score-heading')).toContainText(
      en.score_well_done,
    );
    // The loss wording is absent from a screen told the score is perfect, which
    // is all this line can prove.
    await expect(page.getByText(en.score_try_again)).toHaveCount(0);

    // The percent line only renders on the winner branch, so its presence
    // proves that branch drew and not merely that the numbers added up.
    await expect(page.getByTestId('quiz-score-percent')).toContainText('100%');
  });
});
