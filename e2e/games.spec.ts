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

/** Tiles along one edge of the picture puzzle. */
const PUZZLE_EDGE = 3;

/**
 * Which piece of the picture sits in each slot, read off the screen. A tile
 * clips a full-size copy of the picture with a negative offset, so `row` and
 * `col` are the offset over the tile's own side.
 */
async function puzzlePieces(page: Page): Promise<number[]> {
  return page.evaluate((edge) => {
    const slots = Array.from({ length: edge * edge }, (_unused, slot) => slot);
    return slots.map((slot) => {
      const tile = document.querySelector(
        `[data-testid="puzzle-tile-${slot}"]`,
      );
      const picture = tile?.firstElementChild as HTMLElement | null;
      const side = tile ? tile.getBoundingClientRect().width : 1;
      const col = Math.round(-parseFloat(picture?.style.left ?? '0') / side);
      const row = Math.round(-parseFloat(picture?.style.top ?? '0') / side);
      return row * edge + col;
    });
  }, PUZZLE_EDGE);
}

/**
 * Finishes the puzzle the way a child would, by pressing tiles to swap them:
 * selection sort over the slots, two presses per swap. Returns the swaps made,
 * which is the move count the screen records and the hub then shows.
 */
async function solvePuzzle(page: Page): Promise<number> {
  let swaps = 0;
  for (let target = 0; target < PUZZLE_EDGE * PUZZLE_EDGE; target += 1) {
    const order = await puzzlePieces(page);
    const from = order.indexOf(target);
    if (from === target) {
      continue;
    }
    await page.getByTestId(`puzzle-tile-${from}`).click({ force: true });
    await page.getByTestId(`puzzle-tile-${target}`).click({ force: true });
    swaps += 1;
  }
  return swaps;
}

test.describe('games', () => {
  // One Expo dev server and one page per test: the hub test walks four routes
  // and the refresh test plays a game, so the 30 s default is not enough and
  // the file must not fold into the other specs' workers.
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(120000);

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

    for (const [index, card] of GAME_CARDS.entries()) {
      // Every card is pressed from the hub a child would be on, so the return
      // trip is a back press and not a fresh load.
      const hubCard = page.getByTestId(`game-card-${card.id}`);
      await expect(hubCard).toBeVisible();
      await hubCard.click({ force: true });

      await expect(page.getByTestId(card.boardTestId)).toBeVisible();
      // Expo Router appends a `?__EXPO_ROUTER_key=` search param to the push.
      await expect(page).toHaveURL(new RegExp(`${card.path}(\\?|$)`));

      if (index < GAME_CARDS.length - 1) {
        await page.goBack();
      }
    }
  });

  test('the hub re-reads a game result on the way back, without a reload', async () => {
    // The puzzle is the game this spec can finish without knowing the content:
    // its tiles carry their own offsets, so `solvePuzzle` can sort them.
    // A stored best the game cannot beat is seeded before the app reads it, so
    // the only way the hub's line can change is by reading storage again.
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'quizzy_kids_games',
        JSON.stringify({
          memory: { plays: 1, bestMoves: 999, stars: 1 },
          puzzle: { plays: 1, bestMoves: 999, stars: 1 },
        }),
      );
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    const best = page.getByTestId('game-card-best-puzzle');
    await expect(best).toContainText('999');

    // Only a back press keeps this; a page load drops it, so the assertion at
    // the end of the test proves the hub was not reloaded.
    await page.evaluate(() => {
      (window as unknown as { __gamesHub?: string }).__gamesHub = 'kept';
    });

    await page.getByTestId('game-card-puzzle').click({ force: true });
    await expect(page.getByTestId('puzzle-board')).toBeVisible();
    const swaps = await solvePuzzle(page);
    await expect(page.getByTestId('puzzle-result')).toBeVisible();

    await page.goBack();
    await expect(page.getByTestId('game-card-puzzle')).toBeVisible();

    const marker = await page.evaluate(
      () => (window as unknown as { __gamesHub?: string }).__gamesHub,
    );
    expect(marker).toBe('kept');
    await expect(best).not.toContainText('999');
    await expect(best).toContainText(String(swaps));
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

  test('a roll with no legal move shows its face before the turn moves on', async () => {
    await page.getByTestId('game-card-board').click({ force: true });
    await expect(page.getByTestId('board-grid')).toBeVisible();

    const turn = page.getByTestId('board-turn');
    const before = await turn.innerText();
    const die = page.getByTestId('board-roll');

    // A two cannot leave the yard, so this roll has no legal move at all. The
    // die is seeded rather than rolled until a non-six lands, so every run sees
    // the same face; `rollDie` reads `Math.random` at the moment of the roll.
    await page.evaluate(() => {
      Math.random = () => 0.2;
    });
    await die.click({ force: true });

    // The face stays on the die for the beat, rather than being handed over
    // inside the same render and never shown.
    await expect(die).toHaveText('2');
    // ...and the turn still moves on, instead of waiting for a tap that cannot
    // happen. The labels are translated, so only the change is asserted.
    await expect
      .poll(() => turn.innerText(), { timeout: 5000 })
      .not.toBe(before);
  });
});
