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
  { id: 'dame', path: '/games/dame', boardTestId: 'dame-board' },
];

/**
 * An onboarded English child, copied from `seedContext` in
 * `e2e/i18n-coverage.spec.ts`. The `speechSynthesis` stub is the part that
 * matters: left alone, the voice loader re-renders the tree about once a second
 * in headless Chromium and hides screens behind the churn. It is stubbed rather
 * than deleted because `useReadAloud` guards on `'speechSynthesis' in window`
 * and its `else` branch calls expo-speech's `Speech.stop()`, which throws on the
 * web; deleting the property would break answering a question.
 */
async function seedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'GamesUser');
    window.localStorage.setItem('language', 'en');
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

/**
 * How far, in pixels, the photo on a card misses filling that card: the larger
 * of the two edges. React Native Web sizes an `Image` from the asset unless the
 * caller's style carries a width (`react-native-web/dist/exports/Image/
 * index.js:273-276`), so a card whose photo is only `absoluteFillObject` draws
 * its 512 px source inside an 82 px face and shows a corner of the animal. A
 * card with no photo in it counts as infinite. The face draws a 1 px border, so
 * the photo is expected to fill the card inset by that border.
 */
async function photoShortfall(page: Page, testId: string): Promise<number> {
  return page.getByTestId(testId).evaluate((card) => {
    const photo = card.querySelector<HTMLElement>('img');
    if (!photo) {
      return Number.POSITIVE_INFINITY;
    }
    let face: HTMLElement = photo;
    while (face.parentElement && face.parentElement !== card) {
      face = face.parentElement;
    }
    const border = getComputedStyle(face);
    const width = (side: string) => parseFloat(border.getPropertyValue(side));
    const cardBox = card.getBoundingClientRect();
    const photoBox = photo.getBoundingClientRect();
    return Math.max(
      Math.abs(
        photoBox.width -
          (cardBox.width -
            width('border-left-width') -
            width('border-right-width')),
      ),
      Math.abs(
        photoBox.height -
          (cardBox.height -
            width('border-top-width') -
            width('border-bottom-width')),
      ),
    );
  });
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
  // One Expo dev server and one page per test: the hub test walks three routes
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

    // The photo on a turned card has to fill the card, not sit at its 512 px
    // source size clipped by the face: a corner of the animal is not the
    // animal. One pixel of rounding allowance on top of the face's border.
    await expect
      .poll(() => photoShortfall(page, 'memory-tile-0'))
      .toBeLessThanOrEqual(1);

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

  test('a Dame piece moves, counts one move, and undo takes the turn back', async () => {
    await page.getByTestId('game-card-dame').click({ force: true });
    await expect(page.getByTestId('dame-board')).toBeVisible();
    expect(await counterOf(page, 'dame-moves')).toBe(0);

    // The front-left man at row 5 column 0 is white. The men on row 7 are walled
    // in by the row in front of them, so the quiet moves on a fresh board are
    // the front rank's, and this man's left-forward one is row 4 column 1.
    await page.getByTestId('dame-cell-5-0').click({ force: true });
    const destination = page.getByTestId('dame-cell-4-1');
    await expect(destination).toBeVisible();
    await destination.click({ force: true });

    await expect.poll(() => counterOf(page, 'dame-moves')).toBe(1);

    // Undo clears the pending bot reply, so the man is back where it started
    // only if the turn was taken back whole.
    await page.getByTestId('dame-undo').click({ force: true });
    await expect.poll(() => counterOf(page, 'dame-moves')).toBe(0);
    await expect(page.getByTestId('dame-cell-5-0')).toBeVisible();
  });
});
