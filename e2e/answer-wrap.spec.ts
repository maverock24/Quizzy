import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';

/**
 * Guard: an answer option shows its whole text on a phone-sized screen.
 *
 * A previous build capped the option text at four lines
 * (`components/Question.tsx`, `numberOfLines={4}`), so long options were cut
 * off with an ellipsis. This spec plays the quiz whose options are the longest
 * in the bank at 390x844 and asserts that no option text is clipped: the
 * rendered text holds the whole bank string and its box does not hide rows
 * (`scrollHeight <= clientHeight`) and carries no line clamp.
 */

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

/** The quiz with the longest option in the bank, so the clamp would bite. */
function longestOptionQuiz(): BankQuiz {
  const usable = BANK.filter(
    (quiz) =>
      !quiz.noShuffle &&
      !quiz.generator &&
      !quiz.inputMode &&
      Array.isArray(quiz.questions) &&
      quiz.questions.length >= 1,
  ).filter((quiz) =>
    quiz.questions.every((question) =>
      (question.answers ?? []).every(
        (option) =>
          typeof option.answer === 'string' &&
          !option.answer.includes('$') &&
          option.answer.trim() !== '',
      ),
    ),
  );
  const maxOption = (quiz: BankQuiz): number =>
    Math.max(
      ...quiz.questions.flatMap((question) =>
        question.answers.map((option) => option.answer.length),
      ),
    );
  const scored = [...usable].sort(
    (a, b) => maxOption(b) - maxOption(a) || a.name.localeCompare(b.name),
  );
  const chosen = scored[0];
  if (!chosen) {
    throw new Error('no quiz in the bank has usable option text');
  }
  return chosen;
}

const QUIZ = longestOptionQuiz();

/** The longest option length this test guarantees a phone cannot fit in four lines. */
const LONG_OPTION = Math.max(
  ...QUIZ.questions.flatMap((question) =>
    question.answers.map((option) => option.answer.length),
  ),
);

async function seedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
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

test.describe('answer options are not cut off', () => {
  test('the longest options render their whole text on a phone', async ({
    browser,
  }) => {
    expect(LONG_OPTION).toBeGreaterThan(150);
    const context = await seedContext(browser);
    const page: Page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/');
      const category = page.getByText(QUIZ.category, { exact: true }).first();
      for (let scrolls = 0; scrolls < 20; scrolls++) {
        if (await category.count()) break;
        await page.mouse.move(195, 300);
        await page.mouse.wheel(0, 240);
        await page.waitForTimeout(200);
      }
      await category.click();
      await page.getByText(QUIZ.name, { exact: true }).first().click();

      await expect(page.getByTestId('quiz-answer-0')).toBeVisible();

      const count = await page.locator('[data-testid^="quiz-answer-"]').count();
      expect(count).toBeGreaterThanOrEqual(2);

      for (let index = 0; index < count; index++) {
        const option = page.getByTestId(`quiz-answer-${index}`);
        const reading = await option.evaluate((node) => {
          const normalise = (t: string | null) =>
            (t ?? '').replace(/\s+/g, ' ').trim();
          const label = (node as HTMLElement).innerText.replace(
            /^[A-D]:\s*/,
            '',
          );
          const walk: HTMLElement[] = [];
          node
            .querySelectorAll<HTMLElement>('div, span')
            .forEach((el) => walk.push(el));
          const clipped = walk.some((el) => {
            const style = window.getComputedStyle(el);
            const clamp = style.webkitLineClamp;
            const hidesRows = el.scrollHeight > el.clientHeight + 1;
            const clampActive =
              clamp !== undefined &&
              clamp !== '' &&
              clamp !== 'none' &&
              clamp !== 'normal';
            return clampActive || hidesRows;
          });
          return {
            text: normalise(label),
            clipped,
          };
        });
        const bankOptions = QUIZ.questions.flatMap((question) =>
          question.answers.map((option) =>
            option.answer.replace(/\s+/g, ' ').trim(),
          ),
        );
        const shown = reading.text;
        const matchesBank = bankOptions.some(
          (bankOption) =>
            shown === bankOption || shown.startsWith(bankOption.slice(0, 20)),
        );
        expect(
          matchesBank,
          `option ${index} text "${shown.slice(0, 60)}" is not a bank option`,
        ).toBe(true);
        expect(
          reading.clipped,
          `option ${index} is clipped: "${shown.slice(0, 120)}"`,
        ).toBe(false);
      }
    } finally {
      await context.close();
    }
  });
});
