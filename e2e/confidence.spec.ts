import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import { decode } from 'html-entities';

// The child here is an English one, seeded `language: 'en'`, so the labels this
// spec taps without a `testID` are read from the locale the screen draws them
// through rather than copied here, where a translation edit could not reach
// them. Everything that carries a `testID` is selected by that.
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
  generator?: string;
  inputMode?: string;
};

// eslint-disable-next-line @typescript-eslint/no-var-requires
const BANK = require('../assets/quizzes_en.json') as BankQuiz[];

/** Whitespace is the only thing the rendered text adds to the bank string. */
const normalise = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** An option button prints its `A:`/`B:` label above the answer. */
const withoutLabel = (text: string): string => text.replace(/^[A-D]:\s*/, '');

/** The bank's answer as the option button prints it. */
const answerText = (question: BankQuestion): string =>
  normalise(decode(question.answer));

/**
 * Which quiz to play is computed from the bank, never named here: a bank edit
 * that reshapes the questions would otherwise leave this spec answering
 * something other than what it describes. The filter keeps a quiz whose every
 * question can be both answered and missed from the screen:
 *
 * - no `generator` or `inputMode`, because those questions do not come straight
 *   from the file this spec reads.
 * - two or more distinct options per question, so "an option that is not the
 *   correct answer" always exists.
 * - no `$` in a question or an option, because `renderRichText` rewrites
 *   `$...$` into unicode and drops the delimiters, so that button would no
 *   longer read as the bank string.
 * - distinct question texts, so the text on screen names one bank question.
 *
 * File order, so today that selects "Secure Service Design & Microservice
 * Patterns" in "🛠 Backend & Microservices". The name is here to be read, not to
 * be relied on.
 */
function pickQuiz(): BankQuiz {
  const plain = (text: unknown): boolean => !String(text).includes('$');
  const chosen = BANK.filter(
    (quiz) =>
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
          plain(question.question) &&
          question.answers.every((option) => plain(option.answer)),
      ),
    )
    .filter(
      (quiz) =>
        new Set(quiz.questions.map((question) => question.question)).size ===
        quiz.questions.length,
    )[0];

  if (!chosen) {
    throw new Error('no quiz in the bank can be answered from the screen');
  }
  return chosen;
}

const QUIZ = pickQuiz();

/**
 * Whether the confidence row was on the page, however briefly. A correct
 * answer's way to the next card is a render or two, so reading the page after
 * it settles cannot prove the row was never there; the init script's observer
 * is what records it.
 */
type ConfidenceWatch = { __confidenceSeen?: boolean };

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
    const watch = window as unknown as ConfidenceWatch;
    watch.__confidenceSeen = false;
    new MutationObserver(() => {
      // Any confidence button, so the row is caught whether it lives for a
      // frame or for the whole review.
      if (document.querySelector('[data-testid^="confidence-"]')) {
        watch.__confidenceSeen = true;
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  return context;
}

/** What the card holds, read off the screen. */
async function readCard(
  page: Page,
): Promise<{ question: string; options: string[] }> {
  const card = page.getByTestId('quiz-question').first();
  await expect(card).toBeVisible({ timeout: 20_000 });
  const question = normalise(await card.innerText());
  const options: string[] = [];
  for (let index = 0; ; index++) {
    const option = page.getByTestId(`quiz-answer-${index}`);
    if (!(await option.count())) break;
    options.push(withoutLabel(normalise(await option.innerText())));
  }
  return { question, options };
}

/**
 * The bank question behind the text on screen. An unmatched text fails the spec
 * rather than skipping it: it means the card is showing something the bank does
 * not contain.
 */
function questionFor(shown: string): BankQuestion {
  const match = QUIZ.questions.find(
    (question) => normalise(question.question) === shown,
  );
  if (!match) {
    throw new Error(`${QUIZ.name} has no question reading "${shown}"`);
  }
  return match;
}

/** A category is not in the DOM until the virtualised list has scrolled to it. */
async function openQuiz(page: Page): Promise<void> {
  await page.goto('/');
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
  await expect(page.getByTestId('quiz-question').first()).toBeVisible({
    timeout: 20_000,
  });
}

/**
 * Taps the option holding the answer when `correct`, and an option holding
 * something else when not. The deal shuffles the options, so the position is
 * read off the screen and never assumed.
 */
async function answer(
  page: Page,
  options: string[],
  expected: string,
  correct: boolean,
): Promise<void> {
  const index = options.findIndex((option) =>
    correct ? option === expected : option !== expected,
  );
  if (index < 0) {
    throw new Error(
      `no ${correct ? 'correct' : 'wrong'} option is on screen: ${expected}`,
    );
  }
  await page.getByTestId(`quiz-answer-${index}`).click();
}

/** Waits until the card advances, which the row and the panel both hold up. */
async function waitForCardToChange(page: Page, before: string): Promise<void> {
  await expect
    .poll(
      async () => {
        if (await page.getByTestId('quiz-score').count()) return 'score';
        const card = page.getByTestId('quiz-question');
        if (!(await card.count())) return 'gone';
        return normalise(await card.first().innerText()) === before
          ? 'still'
          : 'moved';
      },
      { timeout: 20_000 },
    )
    .not.toBe('still');
}

test.describe('Confidence row on a miss', () => {
  // The card holds each answer for 1400 ms before the screen sees it
  // (`components/Question.tsx:742`), and the dev server's first bundle is
  // outside the test's control.
  test.setTimeout(90_000);

  let context: BrowserContext;
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    context = await seedContext(browser);
    page = await context.newPage();
    await openQuiz(page);
  });

  test.afterEach(async () => {
    await context.close();
  });

  /** Answers the opening card wrongly and waits for the row, which asks. */
  const miss = async (): Promise<string> => {
    const { question: shown, options } = await readCard(page);
    await answer(page, options, answerText(questionFor(shown)), false);
    await expect(page.getByTestId('confidence-1')).toBeVisible({
      timeout: 20_000,
    });
    return shown;
  };

  test('a guessed miss asks three ratings and only then advances', async () => {
    const shown = await miss();

    // The three ratings, from the component's own testIDs.
    for (const confidence of [1, 2, 3]) {
      await expect(page.getByTestId(`confidence-${confidence}`)).toBeVisible();
    }
    // The card is unmounted, so the reviewing phase has the screen.
    await expect(page.getByTestId('quiz-question')).toHaveCount(0);

    // Nothing advances on its own. Waiting well past the 1400 ms the card holds
    // an answer for is what makes this the miss's own claim.
    await page.waitForTimeout(3000);
    await expect(page.getByTestId('confidence-1')).toBeVisible();
    await expect(page.getByTestId('quiz-question')).toHaveCount(0);
    await expect(page.getByTestId('quiz-score')).toHaveCount(0);

    // Guessed is not the confident miss, so no panel opens: the tap is the whole
    // interaction and the advance effect moves the round on.
    await page.getByTestId('confidence-1').click();
    await expect(page.getByTestId('confidence-1')).toHaveCount(0);
    await waitForCardToChange(page, shown);
    await expect(page.getByTestId('quiz-question')).toHaveCount(1);
  });

  test('a sure miss opens the explanation instead of advancing', async () => {
    await miss();

    await page.getByTestId('confidence-3').click();

    // The panel is the explanation, identified by the read-aloud control's own
    // label: it is the only thing on this screen that carries one.
    await expect(page.getByLabel(en.explanation_read_aloud_label)).toBeVisible({
      timeout: 20_000,
    });
    // The verdict heading, so the panel that opened is the miss's.
    await expect(page.getByText(en.wrong, { exact: true })).toBeVisible();
    // The row is gone, the card is gone, and the round has not moved on.
    await expect(page.getByTestId('confidence-3')).toHaveCount(0);
    await expect(page.getByTestId('quiz-question')).toHaveCount(0);
    await page.waitForTimeout(3000);
    await expect(
      page.getByLabel(en.explanation_read_aloud_label),
    ).toBeVisible();
    await expect(page.getByTestId('quiz-question')).toHaveCount(0);
    await expect(page.getByTestId('quiz-score')).toHaveCount(0);

    // The panel's own Next is NOT asserted here. It is a `TouchableOpacity`
    // with no `testID`, no `accessibilityLabel`, and its text label commented
    // out (`components/Explanation.tsx:105-124`), so the only handles on it are
    // its position in the panel and an icon glyph. Nothing in app code was
    // changed to give it one.
  });

  test('a correct answer advances with no confidence prompt at all', async () => {
    const { question: shown, options } = await readCard(page);

    await answer(page, options, answerText(questionFor(shown)), true);
    await waitForCardToChange(page, shown);

    // The row is not on the screen at the end of the review, and the init
    // script's observer did not catch it on the way there either.
    await expect(page.getByTestId('confidence-1')).toHaveCount(0);
    const seen = await page.evaluate(
      () => (window as unknown as ConfidenceWatch).__confidenceSeen,
    );
    expect(seen).toBe(false);
  });
});

test.describe('Daily warmup grade gate', () => {
  test.setTimeout(90_000);

  /**
   * The warmup deals from the whole bank in whatever order the quiz provider
   * gives it, so the card on screen is named by the bank instead of being
   * predicted here. The question text is on the page and so is the card's quiz
   * name, drawn in the card's uppercase style, which is why the name is matched
   * case-insensitively. Two bank questions reading the same but answering
   * differently would make the option to tap ambiguous, so that fails loudly.
   */
  const questionOnScreen = (
    bodyText: string,
  ): { question: BankQuestion; quizName: string } => {
    const seen = normalise(bodyText).toLowerCase();
    const matches = BANK.flatMap((quiz) =>
      quiz.questions
        .filter((question) =>
          seen.includes(normalise(question.question).toLowerCase()),
        )
        .filter(() => seen.includes(normalise(quiz.name).toLowerCase()))
        .map((question) => ({ question, quizName: quiz.name })),
    );
    const texts = new Set(
      matches.map((match) => normalise(match.question.question)),
    );
    const answers = new Set(matches.map((match) => answerText(match.question)));
    if (texts.size !== 1 || answers.size !== 1) {
      throw new Error(
        `the warmup card names ${texts.size} texts and ${answers.size} answers`,
      );
    }
    return matches[0];
  };

  const bodyText = (page: Page): Promise<string> =>
    page.evaluate(() => document.body.innerText);

  /** The schedule as the app persists it, by key and row count. */
  const schedule = (page: Page): Promise<Record<string, unknown>> =>
    page.evaluate((key) => {
      const stored = window.localStorage.getItem(key);
      return stored ? JSON.parse(stored) : {};
    }, '@quizzy_srs_data');

  test('a correct answer asks Hard or Good, gates Next, then records and moves on', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    try {
      // The learn hub's warmup card has no `testID`, so it is tapped by the
      // label it draws from the locale.
      await page.goto('/learn');
      await page
        .getByText(en.learn_mode_warmup_title, { exact: true })
        .first()
        .click();

      // The warmup loads the schedule before it deals, so the card is waited
      // for rather than read on arrival.
      await expect
        .poll(
          async () => {
            try {
              return questionOnScreen(await bodyText(page)).question;
            } catch {
              return '';
            }
          },
          { timeout: 30_000 },
        )
        .not.toBe('');
      const opened = questionOnScreen(await bodyText(page));
      const before = await schedule(page);

      // The card's option buttons carry no `testID` either; the answer is the
      // bank's string, and the deal shuffles the options.
      await page
        .getByText(answerText(opened.question), { exact: true })
        .first()
        .click();

      // A correct answer has no settled grade: the user picks Hard or Good, and
      // Again is not in the step's list.
      await expect(page.getByTestId('warmup-grade-3')).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByTestId('warmup-grade-5')).toBeVisible();
      await expect(page.getByTestId('warmup-grade-2')).toHaveCount(0);

      // Next is gated on that pick. The control itself has no `testID`
      // (`components/learning/SRSDailyWarmup.tsx:371-383`), so it is found by
      // its label and its state is read off the pressable it sits in.
      const next = page
        .getByText(en.warmup_next, { exact: true })
        .first()
        .locator('xpath=..');
      await expect(next).toHaveAttribute('aria-disabled', 'true');
      await next.click({ force: true });
      await page.waitForTimeout(1500);
      expect(normalise(await bodyText(page))).toContain(
        normalise(opened.question.question),
      );
      await expect(page.getByTestId('warmup-grade-5')).toBeVisible();

      await page.getByTestId('warmup-grade-5').click();

      // One new row, carrying the Good grade for the card just answered.
      await expect
        .poll(async () => Object.keys(await schedule(page)).length, {
          timeout: 20_000,
        })
        .toBe(Object.keys(before).length + 1);
      const after = await schedule(page);
      const added = Object.entries(after).filter(([key]) => !(key in before));
      expect(added).toHaveLength(1);
      expect(added[0][1]).toMatchObject({
        quizName: opened.quizName,
        grade: 5,
      });

      // The gate opens, and Next is what moves the warmup on.
      await expect(next).not.toHaveAttribute('aria-disabled', 'true');
      await next.click();
      await expect(page.getByTestId('warmup-grade-5')).toHaveCount(0, {
        timeout: 20_000,
      });
      expect(normalise(await bodyText(page))).not.toContain(
        normalise(opened.question.question),
      );
    } finally {
      await context.close();
    }
  });
});
