import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';

/**
 * Everything the spec selects on is a `testID`, which react-native-web forwards
 * as `data-testid`, so no assertion here depends on a translated string.
 */
type GameCardCase = {
  /** Suffix of the hub card's `testID`. */
  id: string;
  /** Route the card opens. */
  path: string;
  /** A `testID` only that screen renders. */
  boardTestId: string;
};

const GAME_CARDS: GameCardCase[] = [
  { id: 'memory', path: '/games/memory', boardTestId: 'memory-board' },
  { id: 'puzzle', path: '/games/puzzle', boardTestId: 'puzzle-board' },
  { id: 'board', path: '/games/board', boardTestId: 'board-grid' },
];

/**
 * An onboarded English child, copied from `seedContext` in
 * `e2e/i18n-coverage.spec.ts`. Deleting `window.speechSynthesis` is the part
 * that matters: the voice loader re-renders the tree about once a second in
 * headless Chromium and hides screens behind the churn.
 */
async function seedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'GamesUser');
    window.localStorage.setItem('language', 'en');
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
  });
  return context;
}

/**
 * The number in a HUD label. The label itself is translated, so the spec reads
 * the digits and leaves the words alone.
 */
async function counterOf(page: Page, testId: string): Promise<number> {
  const text = await page.getByTestId(testId).innerText();
  const digits = text.match(/\d+/);
  return digits ? Number(digits[0]) : NaN;
}

test.describe('games', () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    context = await seedContext(browser);
    page = await context.newPage();
    // Generous, because the first navigation of a cold `expo start --web` sits
    // behind Metro's first bundle of the route.
    page.setDefaultTimeout(60000);
    await page.goto('/games', { waitUntil: 'domcontentloaded' });
    // Reads before the screen hydrates land on an empty body.
    await page.waitForTimeout(2000);
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('the hub shows three game cards and each opens its own screen', async () => {
    for (const card of GAME_CARDS) {
      await expect(page.getByTestId(`game-card-${card.id}`)).toBeVisible();
    }

    for (const card of GAME_CARDS) {
      // Back to the hub, so every card is pressed from the same screen.
      await page.goto('/games', { waitUntil: 'domcontentloaded' });
      const hubCard = page.getByTestId(`game-card-${card.id}`);
      await expect(hubCard).toBeVisible();
      await hubCard.click({ force: true });

      await expect(page.getByTestId(card.boardTestId)).toBeVisible();
      // Expo Router appends a `?__EXPO_ROUTER_key=` search param to the push.
      await expect(page).toHaveURL(new RegExp(`${card.path}(\\?|$)`));
    }
  });

  test('memory flips two tiles and counts two moves', async () => {
    await page.getByTestId('game-card-memory').click({ force: true });
    await expect(page.getByTestId('memory-board')).toBeVisible();
    expect(await counterOf(page, 'memory-moves')).toBe(0);

    // Two different tiles, matched or not: the count is one per flip either way.
    await page.getByTestId('memory-tile-0').click({ force: true });
    await page.getByTestId('memory-tile-1').click({ force: true });

    await expect.poll(() => counterOf(page, 'memory-moves')).toBe(2);
    await expect(page.getByTestId('memory-result')).toHaveCount(0);
  });

  test('the puzzle swaps two tiles and counts one move', async () => {
    await page.getByTestId('game-card-puzzle').click({ force: true });
    await expect(page.getByTestId('puzzle-board')).toBeVisible();
    expect(await counterOf(page, 'puzzle-moves')).toBe(0);

    // Two different slots: a swap of two equal slots is refused by the rules.
    await page.getByTestId('puzzle-tile-0').click({ force: true });
    await page.getByTestId('puzzle-tile-4').click({ force: true });

    await expect.poll(() => counterOf(page, 'puzzle-moves')).toBe(1);
    await expect(page.getByTestId('puzzle-result')).toHaveCount(0);
  });

  test('the board rolls the die and shows whose turn it is', async () => {
    await page.getByTestId('game-card-board').click({ force: true });
    await expect(page.getByTestId('board-grid')).toBeVisible();

    // Four tokens each, all eight in the yards on a fresh board.
    for (let token = 0; token < 4; token += 1) {
      await expect(page.getByTestId(`board-token-0-${token}`)).toBeVisible();
      await expect(
        page.getByTestId(`board-token-1-${token + 4}`),
      ).toBeVisible();
    }

    const die = page.getByTestId('board-roll');
    await expect(die).toBeVisible();
    await die.click({ force: true });

    // The turn label outlives the roll: it names the child or the bot.
    const turn = page.getByTestId('board-turn');
    await expect(turn).toBeVisible();
    expect((await turn.innerText()).trim().length).toBeGreaterThan(0);
    await expect(page.getByTestId('board-result')).toHaveCount(0);
  });
});
