import {
  test,
  expect,
  Browser,
  BrowserContext,
  Locator,
  Page,
} from '@playwright/test';

import { randomFromSeed } from '../services/random';
import {
  applyMove as mauApplyMove,
  botMove as mauBotMove,
  dealMauMau,
  legalPlays as mauLegalPlays,
} from '../services/games/mauMauRules';
import { SUITS, rankOf } from '../services/games/cardDeck';
import type { Suit } from '../services/games/cardDeck';
import {
  applyScore,
  newKniffel,
  openCategories,
  rollKniffel,
  toggleHold,
  totalScore,
} from '../services/games/kniffelRules';
import type { KniffelCategory } from '../services/games/kniffelRules';
import type { DieValue } from '../services/games/dice';
import {
  HUMAN,
  applyMove as menschApplyMove,
  botMove as menschBotMove,
  legalMoves,
  newMensch,
  rollMensch,
  skipTurn,
  TRACK_SIZE,
} from '../services/games/menschRules';
import type { MenschState } from '../services/games/menschRules';
import {
  drawLetter,
  emptyAnswers,
  prefillReview,
  scoreSlf,
} from '../services/games/stadtLandFlussRules';
import type { SlfReview } from '../services/games/stadtLandFlussRules';
import {
  HANGMAN_LETTERS,
  guessLetter,
  maskedWord,
  newHangman,
} from '../services/games/galgenmaennchenRules';

/**
 * The five new games in a seeded browser: every deal, die, letter, word and
 * bot answer is derived here from the rule modules with the same seed the
 * page reads through `services/random.ts`. Every selector is a `testID`.
 */
const SEED = 7;
/** A second seed whose Mau-Mau hand reaches two cards on the human's own turn. */
const MAUMAU_MAU_SEED = 1;
/** Bounds on the bot-driven games so a stuck screen fails instead of looping. */
const MAUMAU_STEP_CAP = 40;
const MENSCH_TURNS = 4;

const en = require('../components/locales/en.json') as Record<string, string>;

const MIX_CARDS = [
  { id: 'maumau', path: '/games/maumau', board: 'maumau-table' },
  { id: 'kniffel', path: '/games/kniffel', board: 'kniffel-sheet' },
  { id: 'mensch', path: '/games/mensch', board: 'mensch-board' },
  { id: 'stadtlandfluss', path: '/games/stadtlandfluss', board: 'slf-form' },
  {
    id: 'galgenmaennchen',
    path: '/games/galgenmaennchen',
    board: 'galgenmaennchen-board',
  },
] as const;

/**
 * An onboarded English child at the layout the screens are designed for, with
 * the app's random source pinned before the first draw. Copied from
 * `seedContext` in `e2e/cards.spec.ts`.
 */
async function seedContext(
  browser: Browser,
  seed: number = SEED,
): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript((seed: string) => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'MixUser');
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
  }, String(seed));
  return context;
}

async function isVisible(page: Page, testId: string): Promise<boolean> {
  return page
    .getByTestId(testId)
    .isVisible()
    .catch(() => false);
}

async function expectNonZeroBox(
  locator: Locator,
  label: string,
): Promise<void> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label}: no bounding box`).not.toBeNull();
  expect(box?.width ?? 0).toBeGreaterThan(0);
  expect(box?.height ?? 0).toBeGreaterThan(0);
}

async function handIds(page: Page, prefix: string): Promise<string[]> {
  const ids = await page
    .locator(`[data-testid^="${prefix}-card-"]`)
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-testid') ?? ''),
    );
  return ids.map((id) => id.slice(`${prefix}-card-`.length)).sort();
}

/** D18: one face and one opponent back, each a non-zero box. */
async function expectFaceAndBack(
  page: Page,
  facePrefix: string,
  backPrefix: string,
): Promise<void> {
  const face = page.locator(`[data-testid^="${facePrefix}"]`).first();
  const back = page.locator(`[data-testid^="${backPrefix}"]`).first();
  await expectNonZeroBox(face, facePrefix);
  await expectNonZeroBox(back, backPrefix);
  const faceId = await face.getAttribute('data-testid');
  const backId = await back.getAttribute('data-testid');
  if (faceId === null || backId === null) {
    throw new Error('card face or back has no testID');
  }
  expect(faceId).not.toBe(backId);
}

/**
 * CardTable draws a turn pill per opponent seat, never for the human seat.
 * With every opponent pill unlit it is the human's turn; a lit pill is a bot
 * acting. Copied from `e2e/cards.spec.ts`.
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

async function waitForBotTurnOrResult(page: Page): Promise<void> {
  await expect
    .poll(
      async () =>
        (await isVisible(page, 'maumau-result')) ||
        (await opponentTurn(page, 'maumau-table', [1, 2])),
      { timeout: 30000 },
    )
    .toBe(true);
}

async function controlDisabled(page: Page, testId: string): Promise<boolean> {
  return page.evaluate((id) => {
    const node = document.querySelector(`[data-testid="${id}"]`);
    if (node === null) {
      return false;
    }
    return (
      node.getAttribute('aria-disabled') === 'true' ||
      node.hasAttribute('disabled')
    );
  }, testId);
}

type MauHumanMove =
  | { kind: 'mau' }
  | { kind: 'draw' }
  | { kind: 'play'; cardId: string; wish?: Suit };

type MauPlan = {
  hand: string[];
  moves: MauHumanMove[];
  freshHand: string[];
};

/**
 * The full human move list for one Mau-Mau hand: the human calls Mau at two
 * cards, plays the first legal card (wishing the first suit for a Bube) or
 * draws when nothing fits; each bot uses `botMove`. The fresh hand is the next
 * seeded deal `maumau-new-game` will make.
 */
function mauPlan(source: () => number): MauPlan {
  let state = dealMauMau(source);
  const hand = state.hands[0].map((card) => card.id).sort();
  const moves: MauHumanMove[] = [];
  let guard = 0;
  while (state.phase === 'play') {
    guard += 1;
    if (guard > 500) {
      throw new Error('maumau simulation did not finish');
    }
    if (state.turn !== 0) {
      const bot = mauBotMove(state, state.turn);
      if (bot === null) {
        throw new Error('maumau simulation: a bot had no move');
      }
      const next = mauApplyMove(state, bot);
      if (next === state) {
        throw new Error('maumau simulation: a bot move was refused');
      }
      state = next;
      continue;
    }
    if (state.hands[0].length === 2 && !state.mauCalled[0]) {
      const next = mauApplyMove(state, { type: 'mau' });
      if (next !== state) {
        moves.push({ kind: 'mau' });
        state = next;
        continue;
      }
    }
    const plays = mauLegalPlays(state);
    if (plays.length === 0) {
      const next = mauApplyMove(state, { type: 'draw' });
      if (next === state) {
        throw new Error('maumau simulation: draw was refused');
      }
      moves.push({ kind: 'draw' });
      state = next;
      continue;
    }
    const card = plays[0];
    const wish = rankOf(card.face) === 'J' ? SUITS[0] : undefined;
    const next = mauApplyMove(state, { type: 'play', cardId: card.id, wish });
    if (next === state) {
      throw new Error(`maumau simulation: ${card.id} was refused`);
    }
    moves.push({ kind: 'play', cardId: card.id, wish });
    state = next;
  }
  const freshHand = dealMauMau(source)
    .hands[0].map((card) => card.id)
    .sort();
  return { hand, moves, freshHand };
}

type KniffelRound = {
  dice: DieValue[];
  category: KniffelCategory;
  total: number;
};

type KniffelPlan = {
  firstRoll: DieValue[];
  secondRoll: DieValue[];
  rounds: KniffelRound[];
};

/**
 * One roll per round, with a hold on the first die and a second roll in round
 * one, scoring the first open category each time. The first two rolls and each
 * round's running total are derived from the seeded source.
 */
function kniffelPlan(source: () => number): KniffelPlan {
  let state = newKniffel();
  state = rollKniffel(state, source);
  const firstRoll = [...state.dice];
  state = toggleHold(state, 0);
  state = rollKniffel(state, source);
  const secondRoll = [...state.dice];
  const rounds: KniffelRound[] = [];
  while (!state.finished) {
    const category = openCategories(state)[0];
    if (category === undefined) {
      throw new Error('kniffel simulation: no open category');
    }
    state = applyScore(state, category);
    rounds.push({
      dice: [...state.dice],
      category,
      total: totalScore(state.scores),
    });
    if (state.finished) {
      break;
    }
    state = rollKniffel(state, source);
  }
  return { firstRoll, secondRoll, rounds };
}

function dieIdText(page: Page): Promise<string> {
  return page
    .locator('[data-testid^="kniffel-die-"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-testid') ?? '').join(','),
    );
}

function kniffelDiceText(dice: readonly DieValue[]): string {
  return dice.map((value, index) => `kniffel-die-${index}-${value}`).join(',');
}

function kniffelTotalText(points: number): string {
  return en.kids_game_kniffel_total.replace('{{points}}', String(points));
}

type MenschTurn = {
  die: DieValue;
  legal: number[];
  chosen: number | null;
  rollsAtStart: number;
  rollsAtNextStart: number;
  outAfterBots: { id: number; pos: number }[];
};

function menschBotStep(state: MenschState, source: () => number): MenschState {
  if (state.die === null) {
    return rollMensch(state, source);
  }
  const move = menschBotMove(state, state.turn);
  return move === null ? skipTurn(state) : menschApplyMove(state, move);
}

/**
 * `turns` human turns from a fresh Mensch game: the human rolls, moves the
 * first legal piece or presses Continue, then the bots answer until the human
 * turn returns. Every roll comes from the seeded source.
 */
function menschPlan(source: () => number, turns: number): MenschTurn[] {
  let state = newMensch();
  const plan: MenschTurn[] = [];
  let guard = 0;
  for (let index = 0; index < turns; index += 1) {
    while (state.turn !== HUMAN && state.winner === null) {
      state = menschBotStep(state, source);
      guard += 1;
      if (guard > 5000) {
        throw new Error('mensch simulation stuck before the human turn');
      }
    }
    if (state.winner !== null) {
      break;
    }
    const rollsAtStart = state.rolls;
    state = rollMensch(state, source);
    const die = state.die;
    if (die === null) {
      throw new Error('mensch simulation: the human turn was lost to sixes');
    }
    const legal = legalMoves(state).map((move) => move.pieceId);
    const chosen = legal.length > 0 ? legal[0] : null;
    if (chosen !== null) {
      const move = legalMoves(state).find((entry) => entry.pieceId === chosen);
      if (move === undefined) {
        throw new Error('mensch simulation: the chosen move disappeared');
      }
      state = menschApplyMove(state, move);
    } else {
      state = skipTurn(state);
    }
    while (state.turn !== HUMAN && state.winner === null) {
      state = menschBotStep(state, source);
      guard += 1;
      if (guard > 5000) {
        throw new Error('mensch simulation stuck during the bot turns');
      }
    }
    plan.push({
      die,
      legal,
      chosen,
      rollsAtStart,
      rollsAtNextStart: state.rolls,
      outAfterBots: state.pieces
        .filter((piece) => piece.pos >= 0)
        .map((piece) => ({ id: piece.id, pos: piece.pos })),
    });
  }
  return plan;
}

async function waitForMenschTurn(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const text = await page.getByTestId('mensch-turn').textContent();
        return (text ?? '').trim();
      },
      { timeout: 60000 },
    )
    .toBe(en.kids_game_mensch_turn_you);
}

function menschRollsText(moves: number): string {
  return en.kids_game_mensch_rolls.replace('{{moves}}', String(moves));
}

/** The seeded letter, the second letter and the self-review score. */
function slfPlan(seed: number): {
  letter: string;
  nextLetter: string;
  score: number;
} {
  const source = randomFromSeed(seed);
  const letter = drawLetter(source);
  const nextLetter = drawLetter(source);
  const answers = emptyAnswers();
  answers.city = 'Berlin';
  answers.river = 'Donau';
  const review: SlfReview = {
    ...prefillReview(answers, letter),
    city: false,
    river: true,
  };
  return { letter, nextLetter, score: scoreSlf(answers, review) };
}

/** Hangman's first word, the next word and the guess sequence. */
function hangmanPlan(seed: number) {
  const source = randomFromSeed(seed);
  const start = newHangman(source);
  const next = newHangman(source);
  const letters = Array.from(new Set(start.word.split('')));
  const hit = letters[0];
  const miss =
    HANGMAN_LETTERS.find((letter) => !start.word.includes(letter)) ?? '';
  let state = guessLetter(start, hit);
  const afterHit = state;
  state = guessLetter(state, miss);
  const afterMiss = state;
  const steps: { letter: string; masked: string; phase: string }[] = [];
  for (const letter of letters.slice(1)) {
    state = guessLetter(state, letter);
    steps.push({
      letter,
      masked: maskedWord(state).join(' '),
      phase: state.phase,
    });
  }
  return {
    start,
    next,
    hit,
    miss,
    afterHit,
    afterMiss,
    steps,
    final: state,
  };
}

/** Shared between the Galgenmännchen test and the hub best-line test. */
let sharedContext: BrowserContext | undefined;
let sharedPage: Page | undefined;
let sharedBestText: string | undefined;

test.describe('game mix', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(240000);

  test.afterAll(async () => {
    if (sharedContext !== undefined) {
      await sharedContext.close();
      sharedContext = undefined;
      sharedPage = undefined;
    }
  });

  test('the hub opens the five new games from their cards', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('games-group-board')).toBeVisible();
      await expect(page.getByTestId('games-group-parlour')).toBeVisible();
      for (const card of MIX_CARDS) {
        const hubCard = page.getByTestId(`game-card-${card.id}`);
        await expect(hubCard).toBeVisible();
        await hubCard.click({ force: true });
        await expect(page.getByTestId(card.board)).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`${card.path}(\\?|$)`));
        await page.goBack();
        await expect(hubCard).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test('Mau-Mau deals the seeded hand, plays a card and reaches a result', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/maumau', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('maumau-table')).toBeVisible();
      const hand = page.locator('[data-testid^="maumau-hand-card-"]');
      await expect(hand.first()).toBeVisible();

      const plan = mauPlan(randomFromSeed(SEED));
      expect(await handIds(page, 'maumau-hand')).toEqual(plan.hand);
      await expectFaceAndBack(page, 'maumau-hand-card-', 'maumau-table-back-');

      const result = page.getByTestId('maumau-result');
      let moveIndex = 0;
      let steps = 0;
      while (!(await isVisible(page, 'maumau-result'))) {
        steps += 1;
        if (steps > MAUMAU_STEP_CAP) {
          throw new Error(
            `maumau did not reach a result within ${MAUMAU_STEP_CAP} steps`,
          );
        }
        await waitForHumanTurnOrResult(
          page,
          'maumau-table',
          [1, 2],
          'maumau-result',
        );
        if (await isVisible(page, 'maumau-result')) {
          break;
        }
        const move = plan.moves[moveIndex];
        if (move === undefined) {
          throw new Error('maumau: no derived move left before the result');
        }
        moveIndex += 1;
        if (move.kind === 'mau') {
          await page.getByTestId('maumau-mau').click({ force: true });
          await expect
            .poll(() => controlDisabled(page, 'maumau-mau'), {
              timeout: 30000,
            })
            .toBe(true);
          continue;
        }
        if (move.kind === 'draw') {
          await page.getByTestId('maumau-draw').click({ force: true });
        } else {
          const card = page.getByTestId(`maumau-hand-card-${move.cardId}`);
          await card.click({ force: true });
          if (move.wish !== undefined) {
            await expect(page.getByTestId('maumau-suits')).toBeVisible();
            await page
              .getByTestId(`maumau-suit-${move.wish.toLowerCase()}`)
              .click({ force: true });
          }
          await expect(card).toHaveCount(0);
        }
        await waitForBotTurnOrResult(page);
      }
      await expect(result).toBeVisible();
      await page.getByTestId('maumau-new-game').click({ force: true });
      await expect(result).toHaveCount(0);
      await expect
        .poll(async () => (await handIds(page, 'maumau-hand')).join(','), {
          timeout: 30000,
        })
        .toBe(plan.freshHand.join(','));
    } finally {
      await context.close();
    }
  });

  test('Mau-Mau disables Mau at five cards, enables it at two and disables it after the call', async ({
    browser,
  }) => {
    const context = await seedContext(browser, MAUMAU_MAU_SEED);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/maumau', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('maumau-table')).toBeVisible();
      const hand = page.locator('[data-testid^="maumau-hand-card-"]');
      await expect(hand.first()).toBeVisible();
      await expect(hand).toHaveCount(5);

      const plan = mauPlan(randomFromSeed(MAUMAU_MAU_SEED));
      expect(plan.moves.some((move) => move.kind === 'mau')).toBe(true);
      expect(await handIds(page, 'maumau-hand')).toEqual(plan.hand);

      await expect(page.getByTestId('maumau-mau')).toBeVisible();
      await expect
        .poll(() => controlDisabled(page, 'maumau-mau'), { timeout: 30000 })
        .toBe(true);

      const result = page.getByTestId('maumau-result');
      let moveIndex = 0;
      let steps = 0;
      let calledAtTwo = false;
      while (!(await isVisible(page, 'maumau-result'))) {
        steps += 1;
        if (steps > MAUMAU_STEP_CAP) {
          throw new Error(
            `maumau did not reach a result within ${MAUMAU_STEP_CAP} steps`,
          );
        }
        await waitForHumanTurnOrResult(
          page,
          'maumau-table',
          [1, 2],
          'maumau-result',
        );
        if (await isVisible(page, 'maumau-result')) {
          break;
        }
        const move = plan.moves[moveIndex];
        if (move === undefined) {
          throw new Error('maumau: no derived move left before the result');
        }
        moveIndex += 1;
        if (move.kind === 'mau') {
          await expect(hand).toHaveCount(2);
          await expect
            .poll(() => controlDisabled(page, 'maumau-mau'), {
              timeout: 30000,
            })
            .toBe(false);
          await page.getByTestId('maumau-mau').click({ force: true });
          await expect
            .poll(() => controlDisabled(page, 'maumau-mau'), {
              timeout: 30000,
            })
            .toBe(true);
          calledAtTwo = true;
          continue;
        }
        if (move.kind === 'draw') {
          await page.getByTestId('maumau-draw').click({ force: true });
        } else {
          const card = page.getByTestId(`maumau-hand-card-${move.cardId}`);
          await card.click({ force: true });
          if (move.wish !== undefined) {
            await expect(page.getByTestId('maumau-suits')).toBeVisible();
            await page
              .getByTestId(`maumau-suit-${move.wish.toLowerCase()}`)
              .click({ force: true });
          }
          await expect(card).toHaveCount(0);
        }
        await waitForBotTurnOrResult(page);
      }
      expect(calledAtTwo).toBe(true);
      await expect(result).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('Kniffel rolls the seeded dice, holds one die and scores thirteen rounds', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/kniffel', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('kniffel-sheet')).toBeVisible();

      const plan = kniffelPlan(randomFromSeed(SEED));
      const roll = page.getByTestId('kniffel-roll');
      await roll.click({ force: true });
      await expect
        .poll(() => dieIdText(page), { timeout: 30000 })
        .toBe(kniffelDiceText(plan.firstRoll));

      const heldDie = page.getByTestId(`kniffel-die-0-${plan.firstRoll[0]}`);
      await heldDie.click({ force: true });
      await expect(heldDie).toHaveAttribute('aria-selected', 'true');

      await roll.click({ force: true });
      await expect
        .poll(() => dieIdText(page), { timeout: 30000 })
        .toBe(kniffelDiceText(plan.secondRoll));

      const first = plan.rounds[0];
      await page.getByTestId(`kniffel-cell-${first.category}`).click({
        force: true,
      });
      await expect(page.getByTestId('kniffel-total')).toHaveText(
        kniffelTotalText(first.total),
      );

      for (const round of plan.rounds.slice(1)) {
        await page.getByTestId('kniffel-roll').click({ force: true });
        await expect
          .poll(() => dieIdText(page), { timeout: 30000 })
          .toBe(kniffelDiceText(round.dice));
        await page.getByTestId(`kniffel-cell-${round.category}`).click({
          force: true,
        });
        await expect(page.getByTestId('kniffel-total')).toHaveText(
          kniffelTotalText(round.total),
        );
      }

      const last = plan.rounds[plan.rounds.length - 1];
      const result = page.getByTestId('kniffel-result');
      await expect(result).toBeVisible();
      await expect(result).toContainText(
        en.kids_game_kniffel_result_points.replace(
          '{{points}}',
          String(last.total),
        ),
      );
    } finally {
      await context.close();
    }
  });

  test('Mensch rolls the seeded die, moves a piece and the bots answer', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/mensch', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('mensch-board')).toBeVisible();

      const ring = page.locator('[data-testid^="mensch-ring-"]');
      await expect(ring).toHaveCount(TRACK_SIZE);
      await expectNonZeroBox(page.getByTestId('mensch-board'), 'mensch-board');
      await expectNonZeroBox(ring.first(), 'mensch-ring-first');
      await expectNonZeroBox(ring.last(), 'mensch-ring-last');

      const pieceIds = newMensch().pieces.map((piece) => piece.id);
      const pieces = page.locator('[data-testid^="mensch-piece-"]');
      await expect(pieces).toHaveCount(pieceIds.length);
      const initialBoxes = new Map<number, { x: number; y: number }>();
      for (const id of pieceIds) {
        const box = await page.getByTestId(`mensch-piece-${id}`).boundingBox();
        expect(box, `mensch-piece-${id}: no bounding box`).not.toBeNull();
        expect(box?.width ?? 0).toBeGreaterThan(0);
        expect(box?.height ?? 0).toBeGreaterThan(0);
        initialBoxes.set(id, { x: box?.x ?? 0, y: box?.y ?? 0 });
      }

      const plan = menschPlan(randomFromSeed(SEED), MENSCH_TURNS);
      const roll = page.getByTestId('mensch-roll');
      for (const turn of plan) {
        await waitForMenschTurn(page);
        await expect(page.getByTestId('mensch-rolls')).toHaveText(
          menschRollsText(turn.rollsAtStart),
        );
        await roll.click({ force: true });
        await expect(page.getByTestId(`mensch-die-${turn.die}`)).toBeVisible();
        if (turn.chosen !== null) {
          await expect(
            page.getByTestId(`mensch-destination-${turn.chosen}`),
          ).toBeVisible();
          await page.getByTestId(`mensch-piece-${turn.chosen}`).click({
            force: true,
          });
        } else {
          await expect(roll).toHaveText(en.kids_game_mensch_continue);
          await roll.click({ force: true });
        }
        await expect(page.getByTestId('mensch-die-0')).toBeVisible();
        await waitForMenschTurn(page);
        await expect(page.getByTestId('mensch-rolls')).toHaveText(
          menschRollsText(turn.rollsAtNextStart),
        );
        expect(turn.rollsAtNextStart).toBeGreaterThan(turn.rollsAtStart);
      }

      const last = plan[plan.length - 1];
      let leftYard = false;
      for (const piece of last.outAfterBots) {
        const box = await page
          .getByTestId(`mensch-piece-${piece.id}`)
          .boundingBox();
        expect(box).not.toBeNull();
        const initial = initialBoxes.get(piece.id);
        if (
          initial !== undefined &&
          (Math.abs((box?.x ?? 0) - initial.x) > 0.5 ||
            Math.abs((box?.y ?? 0) - initial.y) > 0.5)
        ) {
          leftYard = true;
        }
      }
      expect(leftYard, 'no piece left its yard after a six').toBe(true);
      await expectNonZeroBox(page.getByTestId('mensch-board'), 'mensch-board');
      for (const id of pieceIds) {
        await expectNonZeroBox(
          page.getByTestId(`mensch-piece-${id}`),
          `mensch-piece-${id}`,
        );
      }
    } finally {
      await context.close();
    }
  });

  test('Stadt Land Fluss draws the seeded letter, takes answers and scores the self-review', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games/stadtlandfluss', {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.getByTestId('slf-form')).toBeVisible();

      const plan = slfPlan(SEED);
      await expect(page.getByTestId('slf-letter')).toContainText(plan.letter);
      await page.getByTestId('slf-field-city').fill('Berlin');
      await page.getByTestId('slf-field-river').fill('Donau');
      await page.getByTestId('slf-finish').click({ force: true });
      await expect(page.getByTestId('slf-review')).toBeVisible();
      await page.getByTestId('slf-invalid-city').click({ force: true });
      await page.getByTestId('slf-valid-river').click({ force: true });
      await page.getByTestId('slf-submit').click({ force: true });

      const result = page.getByTestId('slf-result');
      await expect(result).toBeVisible();
      await expect(result).toContainText(
        en.kids_game_stadtlandfluss_result_points.replace(
          '{{points}}',
          String(plan.score),
        ),
      );
      await page.getByTestId('slf-new-game').click({ force: true });
      await expect(result).toHaveCount(0);
      await expect(page.getByTestId('slf-timer')).toBeVisible();
      await expect(page.getByTestId('slf-letter')).toContainText(
        plan.nextLetter,
      );
    } finally {
      await context.close();
    }
  });

  test('Galgenmaennchen shows the seeded word, reveals a hit, counts a miss and can be won', async ({
    browser,
  }) => {
    const context = await seedContext(browser);
    sharedContext = context;
    const page = await context.newPage();
    sharedPage = page;
    page.setDefaultTimeout(60000);
    try {
      await page.goto('/games', { waitUntil: 'domcontentloaded' });
      const hubCard = page.getByTestId('game-card-galgenmaennchen');
      await expect(hubCard).toBeVisible();
      await hubCard.click({ force: true });
      await expect(page.getByTestId('galgenmaennchen-board')).toBeVisible();

      const plan = hangmanPlan(SEED);
      const word = page.getByTestId('galgenmaennchen-word');
      const initialMasked = maskedWord(plan.start).join(' ');
      await expect(word).toHaveText(initialMasked);
      expect(initialMasked.split(' ')).toHaveLength(plan.start.word.length);

      const hitTile = page.getByTestId(`galgenmaennchen-letter-${plan.hit}`);
      await hitTile.click({ force: true });
      await expect(hitTile).toHaveAttribute('aria-disabled', 'true');
      await expect(word).toHaveText(maskedWord(plan.afterHit).join(' '));

      const missTile = page.getByTestId(`galgenmaennchen-letter-${plan.miss}`);
      await missTile.click({ force: true });
      await expect(missTile).toHaveAttribute('aria-disabled', 'true');
      await expect(page.getByTestId('galgenmaennchen-misses')).toHaveText(
        en.kids_game_galgenmaennchen_misses.replace(
          '{{misses}}',
          String(plan.afterMiss.misses),
        ),
      );

      for (const step of plan.steps) {
        await page
          .getByTestId(`galgenmaennchen-letter-${step.letter}`)
          .click({ force: true });
        await expect(word).toHaveText(step.masked);
      }
      const result = page.getByTestId('galgenmaennchen-result');
      await expect(result).toBeVisible();
      await expect(result).toContainText(
        en.kids_game_galgenmaennchen_result_misses.replace(
          '{{misses}}',
          String(plan.final.misses),
        ),
      );
      sharedBestText = en.kids_game_best_misses.replace(
        '{{misses}}',
        String(plan.final.misses),
      );

      await page.getByTestId('galgenmaennchen-new-game').click({
        force: true,
      });
      await expect(result).toHaveCount(0);
      await expect(word).toHaveText(maskedWord(plan.next).join(' '));
    } catch (error) {
      await context.close();
      sharedContext = undefined;
      sharedPage = undefined;
      throw error;
    }
  });

  test('the hub best lines show the recorded results', async () => {
    if (sharedPage === undefined || sharedContext === undefined) {
      throw new Error('the Galgenmaennchen test left no seeded page');
    }
    const page = sharedPage;
    if (sharedBestText === undefined) {
      throw new Error('the Galgenmaennchen test recorded no best line');
    }
    const expectedBest = sharedBestText;
    try {
      await page.goBack();
      await expect(page.getByTestId('game-card-galgenmaennchen')).toBeVisible();
      const best = page.getByTestId('game-card-best-galgenmaennchen');
      await expect(best).toBeVisible();
      await expect(best).toHaveText(expectedBest);
    } finally {
      await sharedContext.close();
      sharedContext = undefined;
      sharedPage = undefined;
    }
  });
});
