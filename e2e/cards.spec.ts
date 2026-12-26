import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';

import { randomFromSeed } from '../services/random';
import {
  applyMove as dokoApplyMove,
  botMove as dokoBotMove,
  dealDoppelkopf,
  legalCards as dokoLegalCards,
} from '../services/games/doppelkopfRules';
import { dealRomme } from '../services/games/rommeRules';
import {
  applyMove as skatApplyMove,
  botMove as skatBotMove,
  dealSkat,
  legalCards as skatLegalCards,
} from '../services/games/skatRules';
import type { SkatSeat } from '../services/games/skatRules';

/**
 * The card tables in a real browser: the seeded deal, a card face and an
 * opponent's back drawn as non-zero boxes (D18), a play through the bot turn,
 * and a round driven to its result panel.
 *
 * Everything the spec selects is a `testID`, which react-native-web forwards
 * as `data-testid`. No card id is typed in: the deals and the human move lists
 * are derived from the rule modules with the same seed the page reads.
 */
const SEED = 7;
/** A bound on a full round so a stuck screen fails instead of looping. */
const SKAT_STEP_CAP = 20;
const ROMME_STEP_CAP = 70;
const DOPPELKOPF_STEP_CAP = 20;

const HUB_CARDS = [
  { id: 'skat', path: '/games/skat', table: 'skat-table' },
  { id: 'romme', path: '/games/romme', table: 'romme-table' },
  { id: 'doppelkopf', path: '/games/doppelkopf', table: 'doppelkopf-table' },
] as const;

/** The four hands whose rendered card boxes the readability test measures. */
const HAND_CASES = [
  { id: 'skat', path: '/games/skat', table: 'skat-table', prefix: 'skat-hand' },
  { id: 'romme', path: '/games/romme', table: 'romme-table', prefix: 'romme' },
  {
    id: 'doppelkopf',
    path: '/games/doppelkopf',
    table: 'doppelkopf-table',
    prefix: 'doppelkopf',
  },
  {
    id: 'maumau',
    path: '/games/maumau',
    table: 'maumau-table',
    prefix: 'maumau-hand',
  },
] as const;

/** The two phone shapes the rendered hand is held to. */
const HAND_VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
] as const;

/** The guide's four entries, each reachable from the hub and its game screen. */
const GUIDE_CASES = [
  { id: 'skat', path: '/games/skat', table: 'skat-table' },
  { id: 'romme', path: '/games/romme', table: 'romme-table' },
  { id: 'doppelkopf', path: '/games/doppelkopf', table: 'doppelkopf-table' },
  { id: 'maumau', path: '/games/maumau', table: 'maumau-table' },
] as const;

/**
 * An onboarded English child at the layout the card screens are designed for,
 * with the app's random source pinned before the first draw. Copied from
 * `seedContext` in `e2e/games.spec.ts`: the `speechSynthesis` stub is what
 * stops the voice loader's once-a-second re-render in headless Chromium, and
 * the seed key is read by `services/random.ts` on the page's first draw.
 */
async function seedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript((seed: string) => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'CardsUser');
    window.localStorage.setItem('language', 'en');
    window.localStorage.setItem('quizzy_random_seed', seed);
    window.speechSynthesis = {
      cancel() {},
      speak() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
      getVoices: () => [],
    } as unknown as SpeechSynthesis;
  }, String(SEED));
  return context;
}

async function handIds(page: Page, prefix: string): Promise<string[]> {
  const ids = await page
    .locator(`[data-testid^="${prefix}-card-"]`)
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-testid') ?? ''),
    );
  return ids.map((id) => id.slice(`${prefix}-card-`.length)).sort();
}

async function isVisible(page: Page, testId: string): Promise<boolean> {
  return page
    .getByTestId(testId)
    .isVisible()
    .catch(() => false);
}

/**
 * CardTable draws a turn pill per opponent seat, never for the human seat.
 * With every opponent pill unlit it is the human's turn; a lit pill is a bot
 * acting. This reads the pill's background through its testID rather than a
 * translated turn line.
 */
async function opponentTurn(
  page: Page,
  tableTestId: string,
  seats: readonly number[],
): Promise<boolean> {
  return page.evaluate(
    ({ table, list }) =>
      list.some((seat) => {
        const pill = document.querySelector(
          `[data-testid="${table}-turn-${seat}"]`,
        );
        if (pill === null) {
          return false;
        }
        const colour = window.getComputedStyle(pill).backgroundColor;
        return (
          colour !== '' &&
          colour !== 'transparent' &&
          colour !== 'rgba(0, 0, 0, 0)'
        );
      }),
    { table: tableTestId, list: seats },
  );
}

async function waitForHumanTurnOrResult(
  page: Page,
  tableTestId: string,
  opponentSeats: readonly number[],
  resultTestId: string,
): Promise<void> {
  await expect
    .poll(
      async () =>
        (await isVisible(page, resultTestId)) ||
        !(await opponentTurn(page, tableTestId, opponentSeats)),
      { timeout: 30000 },
    )
    .toBe(true);
}

/** D18: one face and one opponent back, each a non-zero box, distinct prefixes. */
async function expectFaceAndBack(
  page: Page,
  tablePrefix: string,
  handPrefix: string,
): Promise<void> {
  const facePrefix = `${handPrefix}-card-`;
  const backPrefix = `${tablePrefix}-back-`;
  const face = page.locator(`[data-testid^="${facePrefix}"]`).first();
  const back = page.locator(`[data-testid^="${backPrefix}"]`).first();
  await expect(face).toBeVisible();
  await expect(back).toBeVisible();
  const faceId = await face.getAttribute('data-testid');
  const backId = await back.getAttribute('data-testid');
  expect(faceId?.startsWith(facePrefix)).toBe(true);
  expect(backId?.startsWith(backPrefix)).toBe(true);
  expect(faceId).not.toBe(backId);
  expect(faceId?.startsWith(backPrefix)).toBe(false);
  expect(backId?.startsWith(facePrefix)).toBe(false);
  const faceBox = await face.boundingBox();
  const backBox = await back.boundingBox();
  expect(faceBox, `${handPrefix}: face has no bounding box`).not.toBeNull();
  expect(backBox, `${tablePrefix}: back has no bounding box`).not.toBeNull();
  expect(faceBox?.width ?? 0).toBeGreaterThan(0);
  expect(faceBox?.height ?? 0).toBeGreaterThan(0);
  expect(backBox?.width ?? 0).toBeGreaterThan(0);
  expect(backBox?.height ?? 0).toBeGreaterThan(0);
}

/**
 * The human cards Skat will play under the seed when the human passes every
 * auction, derived by the rule module rather than typed in. The page passes
 * once too, so the bot turns and the play state match move for move.
 */
function skatHumanPlays(seed: number): string[] {
  let state = dealSkat(2, randomFromSeed(seed));
  let guard = 0;
  while (state.phase !== 'play' && state.phase !== 'scored') {
    guard += 1;
    if (guard > 100) {
      throw new Error('skat simulation did not reach play');
    }
    if (state.phase === 'bidding') {
      const seat = state.bid.turn;
      const move =
        seat === 0 ? ({ kind: 'pass' } as const) : skatBotMove(state, seat);
      if (move === null) {
        throw new Error('skat simulation: a bot had no bid');
      }
      state = skatApplyMove(state, seat, move);
      continue;
    }
    const declarer = state.declarer;
    const move = declarer === null ? null : skatBotMove(state, declarer);
    if (declarer === null || move === null) {
      throw new Error('skat simulation: the declarer had no move');
    }
    state = skatApplyMove(state, declarer, move);
  }
  const plays: string[] = [];
  while (state.phase === 'play') {
    guard += 1;
    if (guard > 200) {
      throw new Error('skat simulation stuck in play');
    }
    const turn = ((state.leader + state.trick.length) % 3) as SkatSeat;
    if (turn === 0) {
      const first = skatLegalCards(state, 0)[0];
      if (first === undefined) {
        throw new Error('skat simulation: the human had no legal card');
      }
      plays.push(first.id);
      state = skatApplyMove(state, 0, { kind: 'play', card: first });
      continue;
    }
    const move = skatBotMove(state, turn);
    if (move === null) {
      throw new Error('skat simulation: a bot had no play');
    }
    state = skatApplyMove(state, turn, move);
  }
  return plays;
}

/**
 * The human cards Doppelkopf will play when the human continues past the
 * announcements without announcing. Bot announcements do not change hands,
 * turn or legal cards, so the play state is the same whichever announced.
 */
function doppelkopfHumanPlays(seed: number): string[] {
  let state = dealDoppelkopf(randomFromSeed(seed));
  state = dokoApplyMove(state, 0, { kind: 'continue' });
  const plays: string[] = [];
  let guard = 0;
  while (state.phase === 'play') {
    guard += 1;
    if (guard > 200) {
      throw new Error('doppelkopf simulation stuck in play');
    }
    const turn = state.turn;
    if (turn === 0) {
      const first = dokoLegalCards(state, 0)[0];
      if (first === undefined) {
        throw new Error('doppelkopf simulation: the human had no legal card');
      }
      plays.push(first.id);
      state = dokoApplyMove(state, 0, { kind: 'play', card: first });
      continue;
    }
    const move = dokoBotMove(state, turn);
    if (move === null) {
      throw new Error('doppelkopf simulation: a bot had no play');
    }
    state = dokoApplyMove(state, turn, move);
  }
  return plays;
}

test.describe('cards', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(240000);

  test('the hub shows the cards group and opens the three card tables', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('games-group-cards')).toBeVisible();
      for (const card of HUB_CARDS) {
        const hubCard = page.getByTestId(`game-card-${card.id}`);
        await expect(hubCard).toBeVisible();
        await hubCard.click({ force: true });
        await expect(page.getByTestId(card.table)).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`${card.path}(\\?|$)`));
        await page.goBack();
        await expect(hubCard).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test('skat deals the seeded hand, renders face and back, and plays to a result', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/skat', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('skat-table')).toBeVisible();
      // The Skat hand carries the screen's `skat-hand` prefix.
      const hand = page.locator('[data-testid^="skat-hand-card-"]');
      await expect(hand.first()).toBeVisible();

      // Determinism: the first hand is the one `dealSkat(2, seed)` deals.
      const expectedHand = dealSkat(2, randomFromSeed(SEED))
        .hands[0].map((card) => card.id)
        .sort();
      expect(await handIds(page, 'skat-hand')).toEqual(expectedHand);

      // D18 card render: one face and one opponent back, both non-zero.
      await expectFaceAndBack(page, 'skat-table', 'skat-hand');

      // Pass the auction so a bot declares and the human plays tricks.
      await expect(page.getByTestId('skat-pass')).toBeVisible();
      await page.getByTestId('skat-pass').click({ force: true });
      await expect(page.getByTestId('skat-pass')).toHaveCount(0);

      const plays = skatHumanPlays(SEED);
      const action = page.getByTestId('skat-action');
      const result = page.getByTestId('skat-result');
      const beforeFirstPlay = await hand.count();
      let playIndex = 0;
      let steps = 0;
      while (!(await isVisible(page, 'skat-result'))) {
        steps += 1;
        if (steps > SKAT_STEP_CAP) {
          throw new Error(
            `skat did not reach a result within ${SKAT_STEP_CAP} steps`,
          );
        }
        await waitForHumanTurnOrResult(
          page,
          'skat-table',
          [1, 2],
          'skat-result',
        );
        if (await isVisible(page, 'skat-result')) {
          break;
        }
        const id = plays[playIndex];
        if (id === undefined) {
          throw new Error('skat: no derived play left before the result');
        }
        playIndex += 1;
        const card = page.getByTestId(`skat-hand-card-${id}`);
        await card.click({ force: true });
        await expect(action).toBeVisible();
        await action.click({ force: true });
        await expect(card).toHaveCount(0);

        if (playIndex === 1) {
          // The bots follow, then the turn comes back to the human: the hand
          // has lost the played card and the trick area shows a card.
          await waitForHumanTurnOrResult(
            page,
            'skat-table',
            [1, 2],
            'skat-result',
          );
          await expect(hand).toHaveCount(beforeFirstPlay - 1);
          await expect(
            page.locator(
              '[data-testid^="skat-table-trick-"], [data-testid^="skat-table-last-"]',
            ),
          ).not.toHaveCount(0);
        }
      }
      await expect(result).toBeVisible();
      await expect(page.getByTestId('skat-next')).toBeVisible();
      await page.getByTestId('skat-next').click({ force: true });
      await expect(result).toHaveCount(0);
      await expect(hand).toHaveCount(10);
    } finally {
      await context.close();
    }
  });

  test('romme plays a two-seat round to a result', async ({ browser }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/romme', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('romme-table')).toBeVisible();
      const hand = page.locator('[data-testid^="romme-card-"]');
      await expect(hand.first()).toBeVisible();

      // Determinism: the four-seat opening deal is the seeded one.
      const expectedHand = dealRomme(4, 3, randomFromSeed(SEED))
        .hands[0].map((card) => card.id)
        .sort();
      expect(await handIds(page, 'romme')).toEqual(expectedHand);
      await expectFaceAndBack(page, 'romme-table', 'romme');

      // Two seats is the shortest table: the talon empties in fewer rounds.
      await page.getByTestId('romme-seat-2').click({ force: true });
      await expect(hand).toHaveCount(13);

      const action = page.getByTestId('romme-action');
      const result = page.getByTestId('romme-result');
      let steps = 0;
      while (!(await isVisible(page, 'romme-result'))) {
        steps += 1;
        if (steps > ROMME_STEP_CAP) {
          throw new Error(
            `romme did not reach a result within ${ROMME_STEP_CAP} steps`,
          );
        }
        await expect
          .poll(
            async () =>
              (await isVisible(page, 'romme-result')) ||
              (await isVisible(page, 'romme-action')),
            { timeout: 30000 },
          )
          .toBe(true);
        if (await isVisible(page, 'romme-result')) {
          break;
        }
        // Draw, then pick one card and discard it. The human never melds in
        // this round, so any single card is a legal discard. An empty talon
        // scores on the draw itself, so the result may arrive before a card is
        // picked.
        await action.click({ force: true });
        await expect(action).toHaveCount(0);
        if (await isVisible(page, 'romme-result')) {
          break;
        }
        await expect(hand.first()).toBeVisible();
        await hand.first().click({ force: true });
        await expect(action).toBeVisible();
        await action.click({ force: true });
        await expect(action).toHaveCount(0);
      }
      await expect(result).toBeVisible();
      await expect(page.getByTestId('romme-next')).toBeVisible();
      await page.getByTestId('romme-next').click({ force: true });
      await expect(result).toHaveCount(0);
      await expect(hand.first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('doppelkopf continues past announcements and plays to a result', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/doppelkopf', {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.getByTestId('doppelkopf-table')).toBeVisible();
      const hand = page.locator('[data-testid^="doppelkopf-card-"]');
      await expect(hand.first()).toBeVisible();

      // Determinism: the opening hand is the seeded deal.
      const expectedHand = dealDoppelkopf(randomFromSeed(SEED))
        .hands[0].map((card) => card.id)
        .sort();
      expect(await handIds(page, 'doppelkopf')).toEqual(expectedHand);
      await expectFaceAndBack(page, 'doppelkopf-table', 'doppelkopf');

      // Continue past the announcement phase before any card is played.
      await expect(page.getByTestId('doppelkopf-announcements')).toBeVisible();
      await page.getByTestId('doppelkopf-action').click({ force: true });
      await expect(page.getByTestId('doppelkopf-announcements')).toHaveCount(0);

      const plays = doppelkopfHumanPlays(SEED);
      const action = page.getByTestId('doppelkopf-action');
      const result = page.getByTestId('doppelkopf-result');
      let playIndex = 0;
      let steps = 0;
      while (!(await isVisible(page, 'doppelkopf-result'))) {
        steps += 1;
        if (steps > DOPPELKOPF_STEP_CAP) {
          throw new Error(
            `doppelkopf did not reach a result within ${DOPPELKOPF_STEP_CAP} steps`,
          );
        }
        await waitForHumanTurnOrResult(
          page,
          'doppelkopf-table',
          [1, 2, 3],
          'doppelkopf-result',
        );
        if (await isVisible(page, 'doppelkopf-result')) {
          break;
        }
        const id = plays[playIndex];
        if (id === undefined) {
          throw new Error('doppelkopf: no derived play left before the result');
        }
        playIndex += 1;
        const card = page.getByTestId(`doppelkopf-card-${id}`);
        await card.click({ force: true });
        await expect(action).toBeVisible();
        await action.click({ force: true });
        await expect(card).toHaveCount(0);
      }
      await expect(result).toBeVisible();
      await expect(page.getByTestId('doppelkopf-next')).toBeVisible();
      await page.getByTestId('doppelkopf-next').click({ force: true });
      await expect(result).toHaveCount(0);
      await expect(hand).toHaveCount(12);
    } finally {
      await context.close();
    }
  });

  test('each card game hand is readable at 390x844 and 375x667', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      for (const viewport of HAND_VIEWPORTS) {
        await page.setViewportSize(viewport);
        for (const entry of HAND_CASES) {
          const where = `${entry.id} at ${viewport.width}x${viewport.height}`;
          await page.goto(entry.path, { waitUntil: 'domcontentloaded' });
          await expect(page.getByTestId(entry.table)).toBeVisible();
          const cards = page.locator(`[data-testid^="${entry.prefix}-card-"]`);
          const count = await cards.count();
          expect(count, `${where}: no hand cards were drawn`).toBeGreaterThan(
            0,
          );
          const boxes = await cards.evaluateAll((nodes) =>
            nodes.map((node) => {
              const box = node.getBoundingClientRect();
              return {
                x: box.x,
                y: box.y,
                width: box.width,
                height: box.height,
                // The fan rotates a card by up to 5 degrees, which widens its
                // bounding box. The 64 px floor is on the unrotated layout.
                layoutWidth: parseFloat(window.getComputedStyle(node).width),
              };
            }),
          );
          const viewportWidth = await page.evaluate(() => window.innerWidth);
          for (const box of boxes) {
            expect(
              box.layoutWidth,
              `${where}: a card is ${box.layoutWidth} px wide, under the 64 px floor`,
            ).toBeGreaterThanOrEqual(64);
            expect(
              box.x + box.width,
              `${where}: a card ends at x=${box.x + box.width}, past the ` +
                `${viewportWidth} px viewport`,
            ).toBeLessThanOrEqual(viewportWidth + 1);
          }

          // Cards in one row share a centre y; two rows are the most a hand
          // may use. A quarter card height absorbs the fan rotation.
          const bands: Array<{ refY: number; boxes: typeof boxes }> = [];
          const byCentreY = [...boxes].sort(
            (a, b) => a.y + a.height / 2 - (b.y + b.height / 2),
          );
          for (const box of byCentreY) {
            const centreY = box.y + box.height / 2;
            const rounded = Math.round(centreY);
            const last = bands[bands.length - 1];
            if (
              last !== undefined &&
              Math.abs(last.refY - rounded) <= box.height / 4
            ) {
              last.boxes.push(box);
            } else {
              bands.push({ refY: rounded, boxes: [box] });
            }
          }
          expect(
            bands.length,
            `${where}: the hand wraps into ${bands.length} rows, more than 2`,
          ).toBeLessThanOrEqual(2);

          for (const band of bands) {
            const byX = [...band.boxes].sort((a, b) => a.x - b.x);
            for (let index = 0; index + 1 < byX.length; index += 1) {
              const left = byX[index];
              const right = byX[index + 1];
              const dx = right.x - left.x;
              const cardWidth = Math.min(left.width, right.width);
              expect(
                dx,
                `${where}: two cards are ${dx} px apart, under 0.6 of a ` +
                  `${cardWidth} px card, so the corner strip is unreadable`,
              ).toBeGreaterThanOrEqual(Math.floor(cardWidth * 0.6) - 1);
            }
          }
        }
      }
    } finally {
      await context.close();
    }
  });

  test('status text changes across turns', async ({ browser }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/skat', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('skat-table')).toBeVisible();
      const turn = page.getByTestId('skat-turn');
      await expect(turn).toBeVisible();
      const turnTextPattern =
        /^(Bidding|Discard|Play) · (Your turn|Left bot is thinking|Right bot is thinking)$/;
      const firstTurn = (await turn.innerText()).trim();
      expect(firstTurn).toMatch(
        /^Bidding · (Your turn|Left bot is thinking|Right bot is thinking)$/,
      );

      await expect(page.getByTestId('skat-pass')).toBeVisible();
      await page.getByTestId('skat-pass').click({ force: true });
      await expect
        .poll(
          async () => {
            const text = (await turn.innerText().catch(() => '')).trim();
            return /^(Discard|Play) · /.test(text) ? text : '';
          },
          { timeout: 30000 },
        )
        .toMatch(turnTextPattern);
      await expect
        .poll(
          async () =>
            (
              await page
                .getByTestId('skat-event')
                .innerText()
                .catch(() => '')
            ).trim(),
          { timeout: 30000 },
        )
        .not.toBe('');
    } finally {
      await context.close();
    }
  });

  test('the enlarge peek shows a card without selecting or playing', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/skat', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('skat-table')).toBeVisible();
      await expect(page.getByTestId('skat-pass')).toBeVisible();
      await page.getByTestId('skat-pass').click({ force: true });
      await waitForHumanTurnOrResult(page, 'skat-table', [1, 2], 'skat-result');
      expect(await isVisible(page, 'skat-result')).toBe(false);

      const id = skatHumanPlays(SEED)[0];
      expect(id).toBeTruthy();
      const hand = page.locator('[data-testid^="skat-hand-card-"]');
      const before = await hand.count();
      const card = page.getByTestId(`skat-hand-card-${id}`);
      await card.click({ force: true });
      const peekOpen = page.getByTestId('skat-peek-open');
      await expect(peekOpen).toBeVisible();
      await expect(card).toHaveAttribute('aria-selected', 'true');

      await peekOpen.click({ force: true });
      await expect(page.getByTestId('card-peek')).toBeVisible();
      await expect(page.getByTestId('card-peek-face')).toBeVisible();
      await expect(page.getByTestId('card-peek-close')).toBeVisible();
      await expect(card).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByTestId('skat-action')).toBeVisible();
      await expect(hand).toHaveCount(before);

      await page.getByTestId('card-peek-close').click({ force: true });
      await expect(page.getByTestId('card-peek')).toBeHidden();
      await expect(card).toHaveAttribute('aria-selected', 'true');
    } finally {
      await context.close();
    }
  });

  test('the guide opens from the hub card and the game screen', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      for (const game of GUIDE_CASES) {
        await page.goto('/games', { waitUntil: 'domcontentloaded' });
        const hubGuide = page.getByTestId(`game-guide-${game.id}`);
        await expect(hubGuide).toBeVisible();
        await hubGuide.click({ force: true });
        await expect(page).toHaveURL(
          new RegExp(`/games/guide\\?game=${game.id}`),
        );
        await expect(page.getByTestId('guide-screen')).toBeVisible();
        await expect(page.getByTestId('guide-title')).toBeVisible();

        await page.goto(game.path, { waitUntil: 'domcontentloaded' });
        await expect(page.getByTestId(game.table)).toBeVisible();
        await page.getByTestId(`${game.id}-guide`).click({ force: true });
        await expect(page).toHaveURL(
          new RegExp(`/games/guide\\?game=${game.id}`),
        );
        await expect(page.getByTestId('guide-screen')).toBeVisible();
        await expect(page.getByTestId('guide-title')).toBeVisible();

        // The shell history returns to the game when the stack kept it; a
        // direct URL has no history, so only assert the table if it is there.
        if (game.id === 'skat') {
          await page.goBack({ waitUntil: 'domcontentloaded' });
          await expect
            .poll(async () => page.url().includes('/games/guide'), {
              timeout: 10000,
            })
            .toBe(false);
          if (await isVisible(page, game.table)) {
            await expect(page).toHaveURL(/\/games\/skat(\?|$)/);
          }
        }
      }
    } finally {
      await context.close();
    }
  });
});
