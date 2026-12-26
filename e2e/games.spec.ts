import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';

import { GRAMMAR_ITEMS } from '../services/games/grammarItems';
import {
  GAP,
  grammarExplanationKey,
  grammarRuleKey,
} from '../services/games/grammarRules';
import type { GrammarItem } from '../services/games/grammarRules';
import { randomFromSeed } from '../services/random';

// The child in these specs is an English one, seeded with `language: 'en'`, so
// the two parts of the explanation are read from the English locale: the screen
// draws its text through `t()`, and the bank's own string is no longer what a
// child reads.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const en = require('../components/locales/en.json');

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
  { id: 'words', path: '/games/words', boardTestId: 'words-board' },
  { id: 'spelling', path: '/games/spelling', boardTestId: 'spelling-board' },
  {
    id: 'listening',
    path: '/games/listening',
    boardTestId: 'listening-board',
  },
  { id: 'grammar', path: '/games/grammar', boardTestId: 'grammar-board' },
  { id: 'skat', path: '/games/skat', boardTestId: 'skat-table' },
  { id: 'romme', path: '/games/romme', boardTestId: 'romme-table' },
  {
    id: 'doppelkopf',
    path: '/games/doppelkopf',
    boardTestId: 'doppelkopf-table',
  },
  { id: 'maumau', path: '/games/maumau', boardTestId: 'maumau-table' },
  { id: 'kniffel', path: '/games/kniffel', boardTestId: 'kniffel-sheet' },
  { id: 'mensch', path: '/games/mensch', boardTestId: 'mensch-board' },
  {
    id: 'stadtlandfluss',
    path: '/games/stadtlandfluss',
    boardTestId: 'slf-form',
  },
  {
    id: 'galgenmaennchen',
    path: '/games/galgenmaennchen',
    boardTestId: 'galgenmaennchen-board',
  },
];

/**
 * The seed the hard-level test writes into the app's own random source, and the
 * first word that seed deals.
 *
 * The word is derived, not typed in: the spec and the page run the same
 * `randomFromSeed` and the same `startRound`, so the two agreeing is the seed
 * path working rather than a literal matching itself. The pool module requires
 * its own jpg and mp3 assets, which this node process has no loader for, so
 * those two extensions answer with their path; only `word` and `level` are
 * read here, never `image` or `audio`. Required inside the function rather than
 * imported at the top so the stub is in place before the pool loads.
 */
const SEED = 7;

function seededFirstHardWord(seed: number): string {
  const loader = require('module') as {
    _extensions: Record<
      string,
      (loaded: { exports: unknown }, path: string) => void
    >;
  };
  for (const asset of ['.jpg', '.mp3']) {
    loader._extensions[asset] ??= (loaded, path) => {
      loaded.exports = path;
    };
  }
  const { startRound } =
    require('../services/games/spellingRules') as typeof import('../services/games/spellingRules');
  const { HARD_WORDS } =
    require('../services/games/englishWords') as typeof import('../services/games/englishWords');
  const dealt = startRound({ words: HARD_WORDS, random: randomFromSeed(seed) });
  return dealt.words[0].word;
}

/** The init script's count of media plays, read back through `page.evaluate`. */
type PlayCounter = { __wordPlays?: number };

/**
 * Everything the screen drew, however briefly, as the init script's
 * `MutationObserver` saw it. A deal that is replaced inside one frame still
 * lands here, because the callback runs at the end of the microtask that drew
 * it: reading the screen after it settles cannot see what a child saw first.
 */
type FirstDealWatch = {
  /** The spelling boxes' text, deduplicated in order. */
  boxes: string[];
  /** The grammar prompt's text, deduplicated in order. */
  prompts: string[];
};

/**
 * An onboarded English child, copied from `seedContext` in
 * `e2e/i18n-coverage.spec.ts`. The `speechSynthesis` stub is the part that
 * matters: left alone, the voice loader re-renders the tree about once a second
 * in headless Chromium and hides screens behind the churn. It is stubbed rather
 * than deleted because `useReadAloud` guards on `'speechSynthesis' in window`
 * and its `else` branch calls expo-speech's `Speech.stop()`, which throws on the
 * web; deleting the property would break answering a question.
 *
 * `seed` adds storage keys on top of the onboarded child, which is how a test
 * starts the app with the sound already turned off.
 */
async function seedContext(
  browser: Browser,
  seed: Record<string, string> = {},
): Promise<BrowserContext> {
  const context = await browser.newContext();
  await context.addInitScript((extra: Record<string, string>) => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'GamesUser');
    window.localStorage.setItem('language', 'en');
    for (const [key, value] of Object.entries(extra)) {
      window.localStorage.setItem(key, value);
    }
    // Every play request the app makes, counted. `expo-av`'s web player
    // builds a `new Audio(source)` and calls `play()` on it, so this counts
    // the request even on a host with no audio sink, which is the only thing
    // a browser can assert about a spoken word. A blocked autoplay rejects,
    // and a rejection here would fail the page instead of the test.
    const counter = window as unknown as PlayCounter;
    counter.__wordPlays = 0;
    const media = HTMLMediaElement.prototype;
    const play = media.play;
    media.play = function patched(this: HTMLMediaElement) {
      counter.__wordPlays = (counter.__wordPlays ?? 0) + 1;
      return play.call(this).catch(() => undefined);
    };
    window.speechSynthesis = {
      cancel() {},
      speak() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
      getVoices: () => [],
    } as unknown as SpeechSynthesis;
    /*
     * Every reading of the spelling boxes and the grammar prompt, in order and
     * deduplicated: the record of what was drawn, not only of what is left when
     * the screen settles. `firstDeal` reads it back.
     */
    const watch = window as unknown as { __seen?: FirstDealWatch };
    watch.__seen = { boxes: [], prompts: [] };
    const push = (key: 'boxes' | 'prompts', value: string) => {
      const list = watch.__seen?.[key];
      if (value && list && list[list.length - 1] !== value) {
        list.push(value);
      }
    };
    new MutationObserver(() => {
      push(
        'boxes',
        Array.from(document.querySelectorAll('[data-testid^="spelling-box-"]'))
          .map((node) => node.textContent)
          .join(''),
      );
      push(
        'prompts',
        document.querySelector('[data-testid="grammar-prompt"]')?.textContent ??
          '',
      );
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  }, seed);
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

/**
 * How many letters the spelling game has placed. The boxes are read as one
 * string with the whitespace between them dropped, so the count is the number
 * of letters on the screen and not the word's length.
 */
async function placedCount(page: Page): Promise<number> {
  const text = await page.getByTestId('spelling-boxes').innerText();
  return text.replace(/\s+/g, '').length;
}

/** How many times the app has asked a media element to play, so far. */
async function wordPlays(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as PlayCounter).__wordPlays ?? 0,
  );
}

/**
 * True when the placed letter count rose above `before` inside `ms`. A refused
 * tap never moves the count, so a caller cannot tell the two apart by reading
 * once: the screen re-renders after the tap and the count follows it.
 */
async function grewWithin(
  page: Page,
  before: number,
  ms: number,
): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if ((await placedCount(page)) > before) {
      return true;
    }
    await page.waitForTimeout(50);
  }
  return false;
}

/** Tiles along one edge of the picture puzzle. */
const PUZZLE_EDGE = 4;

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
 * Where an element sits and how big it is, in whole pixels against the viewport.
 * Rounded because a layout that changed by a fraction is still a layout that
 * moved, and a measurement nobody can misread is the point of taking it.
 */
async function boxOf(
  page: Page,
  testId: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) {
    throw new Error(`${testId} has no box to measure`);
  }
  return {
    x: Math.round(box.x),
    y: Math.round(box.y),
    width: Math.round(box.width),
    height: Math.round(box.height),
  };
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

/**
 * The seconds the puzzle's clock reads. The label around it is translated, so
 * the reading is the `m:ss` pair and never the words.
 */
async function clockSeconds(page: Page): Promise<number> {
  const text = await page.getByTestId('puzzle-time').innerText();
  const match = text.match(/(\d+):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

/** The name a memory card announces, with the matched marker taken off. */
async function cardName(page: Page, index: number): Promise<string> {
  const label =
    (await page
      .getByTestId(`memory-tile-${index}`)
      .getAttribute('aria-label')) ?? '';
  return label.replace(/, .*$/, '');
}

/** What a face-down card is called, so a card that has not turned is not read. */
const HIDDEN_CARD = 'Hidden card';

/**
 * Finishes the memory board the way a child would, by turning pairs over: the
 * first card of a pair is turned, then candidates until one announces the same
 * animal. A wrong pair turns itself back over, so each attempt waits it out.
 * Returns the number of cards turned, which is not asserted on.
 */
async function solveMemory(page: Page): Promise<number> {
  const pending = new Set(Array.from({ length: 16 }, (_unused, i) => i));
  let turns = 0;
  while (pending.size > 0) {
    const first = pending.values().next().value as number;
    pending.delete(first);
    for (const candidate of [...pending]) {
      await page.getByTestId(`memory-tile-${first}`).click({ force: true });
      await page.getByTestId(`memory-tile-${candidate}`).click({ force: true });
      turns += 2;
      await page.waitForTimeout(120);
      const firstName = await cardName(page, first);
      if (
        firstName !== HIDDEN_CARD &&
        firstName === (await cardName(page, candidate))
      ) {
        pending.delete(candidate);
        break;
      }
      // Both cards turn back after their beat, so the next try starts clean.
      await page.waitForTimeout(900);
    }
  }
  return turns;
}

/**
 * The bank's item for the sentence on screen. The prompt is matched with the
 * gap, the slot and every space removed, so the reading does not depend on how
 * the gap is drawn. It throws rather than returning a guess: a spec that does
 * not know which item it is looking at cannot answer it on purpose.
 */
async function grammarItemOnScreen(page: Page): Promise<GrammarItem> {
  const shown = await page.getByTestId('grammar-prompt').innerText();
  const squash = (text: string) => text.replace(/[\s_]+/g, '');
  const key = squash(shown);
  const item = GRAMMAR_ITEMS.find(
    (candidate) => squash(candidate.prompt.replace(GAP, '')) === key,
  );
  if (!item) {
    throw new Error(
      `no bank item matches the sentence ${JSON.stringify(shown)}`,
    );
  }
  return item;
}

/**
 * The explanation as the child reads it, not the bank's string: the sentence
 * about this item and the rule paragraph under it, both in the language the
 * screen draws them in. The locale writes the words a rule is about in
 * backticks and the screen draws each of them as a run of its own, so the
 * rendered text has no mark in it and every word of the locale's sentence.
 * Asserting the bank's string is what let literal backticks ship: the test
 * blessed the string instead of reading the screen.
 */
async function expectRenderedExplanation(page: Page, item: GrammarItem) {
  const sentence: string = en[grammarExplanationKey(item)];
  const rule: string = en[grammarRuleKey(item.point)];
  const rendered = page.getByTestId('grammar-explanation');
  await expect(rendered).toBeVisible();
  await expect(rendered).toHaveText(sentence.replace(/`/g, ''));
  const shown = await rendered.innerText();
  expect(shown).not.toContain('`');

  // The paragraph is its own block, read on its own: a rule that failed to draw
  // while the sentence still did has to fail here rather than pass on the
  // sentence.
  const drawnRule = page.getByTestId('grammar-rule');
  await expect(drawnRule).toBeVisible();
  await expect(drawnRule).toHaveText(rule.replace(/`/g, ''));
  expect(await drawnRule.innerText()).not.toContain('`');
}

/**
 * True when some element inside `testId` is drawn with a strike through it. The
 * label is a child of the button, so the decoration is read from the subtree
 * rather than from the pressable's own box.
 */
async function struckThrough(page: Page, testId: string): Promise<boolean> {
  return page
    .getByTestId(testId)
    .evaluate((node) =>
      Array.from(node.querySelectorAll('*')).some((child) =>
        getComputedStyle(child).textDecorationLine.includes('line-through'),
      ),
    );
}

/** What the init script's observer recorded, in the order it was drawn. */
async function firstDeal(page: Page): Promise<FirstDealWatch> {
  return page.evaluate(
    () =>
      (window as unknown as { __seen?: FirstDealWatch }).__seen ?? {
        boxes: [],
        prompts: [],
      },
  );
}

/** The top of the absolute tab bar in the viewport, in whole pixels. */
async function tabBarTop(page: Page): Promise<number> {
  return page.evaluate(() => {
    const bar = document.querySelector('[role="tablist"]');
    const rect = bar?.getBoundingClientRect();
    return rect ? Math.round(rect.top) : -1;
  });
}

/**
 * Every control on the screen with the bottom of its box, read wherever the page
 * is scrolled: the caller decides whether that is the state a child arrives in
 * or the end of the page, because a control below the fold has to clear the tab
 * bar in one of the two.
 */
async function controlsOf(
  page: Page,
): Promise<{ name: string; bottom: number }[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="button"]'))
      .map((node) => {
        const name =
          node.getAttribute('data-testid') ?? node.textContent?.trim() ?? '';
        const rect = node.getBoundingClientRect();
        return { name, bottom: Math.round(rect.bottom) };
      })
      .filter((control) => control.name.length > 0),
  );
}

/**
 * Where the shell's scrolling body stands: how tall its content is, how tall the
 * room it has is, how wide it insists on being, and where Next ends. Read
 * through the back row's ancestors rather than by class name, because the frame
 * is a React Native `ScrollView` and which div carries `overflow-y` is the
 * renderer's business.
 */
type ShellBody = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  scrollWidth: number;
  clientWidth: number;
  /** The top of the absolute tab bar, in the viewport. */
  barTop: number;
  /** The bottom of Next, or null while the item is still unanswered. */
  nextBottom: number | null;
};

/**
 * The shell's body, optionally scrolled to its end first, the way a child
 * reaches the bottom of a page that does not fit.
 */
function readShellBody(scrollToEnd: boolean): ShellBody | null {
  const bar = document.querySelector('[role="tablist"]');
  const back = document.querySelector<HTMLElement>(
    '[data-testid="games-back"]',
  );
  if (!bar || !back) return null;

  let shell: HTMLElement | null = back.parentElement;
  while (shell) {
    const overflow = getComputedStyle(shell).overflowY;
    if (overflow === 'scroll' || overflow === 'auto') break;
    shell = shell.parentElement;
  }
  if (!shell) return null;

  if (scrollToEnd) shell.scrollTop = shell.scrollHeight;

  const next = document.querySelector('[data-testid="grammar-next"]');
  return {
    scrollTop: Math.round(shell.scrollTop),
    scrollHeight: shell.scrollHeight,
    clientHeight: shell.clientHeight,
    scrollWidth: shell.scrollWidth,
    clientWidth: shell.clientWidth,
    barTop: Math.round(bar.getBoundingClientRect().top),
    nextBottom: next ? Math.round(next.getBoundingClientRect().bottom) : null,
  };
}

/**
 * Spells the word the study beat shows, by tapping the tiles that carry its
 * letters in order. The word is read off the screen rather than from a pool, so
 * this works at either level and never guesses: every tap is the next letter, so
 * none is refused and each poll after a tap is one whole box.
 */
async function spellStudiedWord(page: Page): Promise<string> {
  let word = '';
  for (let attempt = 0; attempt < 200 && word === ''; attempt += 1) {
    word = (await page.getByTestId('spelling-boxes').innerText()).replace(
      /\s+/g,
      '',
    );
    if (word === '') await page.waitForTimeout(50);
  }
  expect(word, 'the study beat showed no word').not.toBe('');

  const rack = await page
    .locator('[data-testid^="spelling-tile-"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => ({
        index: Number((node.getAttribute('data-testid') ?? '').split('-')[2]),
        letter: (node.textContent ?? '').trim(),
      })),
    );

  // The study beat ends when the boxes empty; a tap before that is not a turn.
  await expect.poll(() => placedCount(page), { timeout: 10000 }).toBe(0);

  const used: number[] = [];
  for (const letter of word) {
    const tile = rack.find(
      (candidate) =>
        candidate.letter === letter && !used.includes(candidate.index),
    );
    if (!tile) throw new Error(`no tile for ${letter} of ${word}`);
    used.push(tile.index);
    const before = await placedCount(page);
    await page
      .getByTestId(`spelling-tile-${tile.index}`)
      .click({ force: true });
    await expect
      .poll(() => placedCount(page), { timeout: 5000 })
      .toBe(before + 1);
  }
  return word;
}

test.describe('games', () => {
  // One Expo dev server and one page per test: the hub test walks six routes
  // and the refresh test plays a game, so the 30 s default is not enough and
  // the file must not fold into the other specs' workers. The budget is what
  // six routes on a cold Metro need, which is about twice the three-route one.
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(180000);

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

  test('the hub shows every game card and each opens its own screen', async () => {
    for (const card of GAME_CARDS) {
      await expect(page.getByTestId(`game-card-${card.id}`)).toBeVisible();
    }

    // The card count. The cards are named one by one from `GAME_CARDS` rather
    // than matched by a `game-card-` prefix, so a card that goes missing fails
    // here and a new `game-card-…` testID of any shape (a best line, say) can
    // never be silently counted or silently excluded.
    const cards = page.locator(
      GAME_CARDS.map((card) => `[data-testid="game-card-${card.id}"]`).join(
        ',',
      ),
    );
    await expect(cards).toHaveCount(GAME_CARDS.length);

    // The five group headings, and which group each card sits in: each
    // card's nearest ancestor holding a group heading is its group.
    await expect(page.getByTestId('games-group-classics')).toBeVisible();
    await expect(page.getByTestId('games-group-english')).toBeVisible();
    await expect(page.getByTestId('games-group-cards')).toBeVisible();
    await expect(page.getByTestId('games-group-board')).toBeVisible();
    await expect(page.getByTestId('games-group-parlour')).toBeVisible();
    const groups = await page.evaluate(
      (ids: string[]) =>
        ids.map((id) => {
          let node: Element | null = document.querySelector(
            `[data-testid="game-card-${id}"]`,
          );
          while (node && !node.querySelector('[data-testid^="games-group-"]')) {
            node = node.parentElement;
          }
          const heading = node?.querySelector('[data-testid^="games-group-"]');
          return heading?.getAttribute('data-testid') ?? 'none';
        }),
      GAME_CARDS.map((card) => card.id),
    );
    expect(groups).toEqual([
      'games-group-classics',
      'games-group-classics',
      'games-group-classics',
      'games-group-english',
      'games-group-english',
      'games-group-english',
      'games-group-english',
      'games-group-cards',
      'games-group-cards',
      'games-group-cards',
      'games-group-cards',
      'games-group-board',
      'games-group-board',
      'games-group-parlour',
      'games-group-parlour',
    ]);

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

  test('the back row goes to the games hub, whether or not a child came from it', async () => {
    // The bug this pins: the row called `router.back()`, which is only the hub
    // when a hub card is what opened the screen. A reload, a bookmark or a link
    // leaves the games stack holding one screen, so popping it left the section
    // and landed on whichever tab was visited last, which is the quiz selector.
    await page.goto('/games/listening', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    await expect(page.getByTestId('listening-board')).toBeVisible();

    await page.getByTestId('games-back').click({ force: true });
    await expect(page).toHaveURL(/\/games$/);
    await expect(page.getByTestId('game-card-listening')).toBeVisible();
    await expect(page.getByTestId('listening-board')).toHaveCount(0);

    // And the path a child actually walks, so the fix cannot have bought the
    // reload case by pushing a second hub instead of returning to the one under
    // the card.
    await page.getByTestId('game-card-memory').click({ force: true });
    await expect(page.getByTestId('memory-board')).toBeVisible();
    await page.getByTestId('games-back').click({ force: true });
    await expect(page).toHaveURL(/\/games$/);
    await expect(page.getByTestId('game-card-memory')).toBeVisible();
    await expect(page.getByTestId('memory-board')).toHaveCount(0);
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

  test('memory finishes onto the same overlay, above a board that does not move', async () => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.getByTestId('game-card-memory').click({ force: true });
    await expect(page.getByTestId('memory-board')).toBeVisible();
    await expect(page.getByTestId('memory-result')).toHaveCount(0);

    // Where the board and its HUD sit before the win. The panel that appears
    // must not move either of them, so both are measured first.
    const boardBefore = await boxOf(page, 'memory-board');
    const hudBefore = await boxOf(page, 'memory-moves');

    await solveMemory(page);

    await expect(page.getByTestId('memory-result')).toBeVisible();
    await expect(page.getByTestId('memory-new-game')).toBeVisible();
    expect(await boxOf(page, 'memory-board')).toEqual(boardBefore);
    // The HUD's own text grows from one digit to two as the moves are counted,
    // so its width is expected to change; its place and height are not.
    const hudAfter = await boxOf(page, 'memory-moves');
    expect({ x: hudAfter.x, y: hudAfter.y, height: hudAfter.height }).toEqual({
      x: hudBefore.x,
      y: hudBefore.y,
      height: hudBefore.height,
    });

    // An overlay, not a row in the flow: it starts at or above the board and
    // ends inside it, which a panel appended after the board cannot do.
    const panel = await boxOf(page, 'memory-result');
    const board = await boxOf(page, 'memory-board');
    expect(panel.y).toBeLessThanOrEqual(board.y);
    expect(panel.y + panel.height).toBeLessThanOrEqual(board.y + board.height);

    // The panel is the alert, and the board behind it is out of the tree.
    await expect(page.getByTestId('memory-result')).toHaveAttribute(
      'role',
      'alert',
    );
    await expect(
      page.locator('[aria-hidden="true"] [data-testid="memory-board"]'),
    ).toHaveCount(1);
  });

  test('the puzzle swaps two tiles, counts one move, and its win panel moves nothing', async () => {
    // A phone first, the shape the complaint was filed on, then a tablet.
    await page.setViewportSize({ width: 390, height: 900 });
    await page.getByTestId('game-card-puzzle').click({ force: true });
    await expect(page.getByTestId('puzzle-board')).toBeVisible();
    expect(await counterOf(page, 'puzzle-moves')).toBe(0);

    // The scoreboard is under the HUD and its clock runs: a whole second at a
    // time, from the deal, so two seconds of waiting is at least two seconds
    // of clock.
    await expect(page.getByTestId('puzzle-scoreboard')).toBeVisible();
    await expect(page.getByTestId('puzzle-time')).toBeVisible();
    const clockAtStart = await clockSeconds(page);
    await page.waitForTimeout(2200);
    const clockLater = await clockSeconds(page);
    expect(clockLater).toBeGreaterThan(clockAtStart);
    expect(clockLater - clockAtStart).toBeGreaterThanOrEqual(2);

    // Two different slots: a swap of two equal slots is refused by the rules.
    await page.getByTestId('puzzle-tile-0').click({ force: true });
    await page.getByTestId('puzzle-tile-4').click({ force: true });

    await expect.poll(() => counterOf(page, 'puzzle-moves')).toBe(1);
    await expect(page.getByTestId('puzzle-result')).toHaveCount(0);

    // Where the board sits before the win, so the panel that appears can be
    // held to moving nothing. Measured, not argued from the stylesheet.
    const boardBefore = await boxOf(page, 'puzzle-board');
    await solvePuzzle(page);
    await expect(page.getByTestId('puzzle-result')).toBeVisible();
    expect(await boxOf(page, 'puzzle-board')).toEqual(boardBefore);

    // The clock stops with the round, and the time it stopped at is the best
    // the scoreboard now prints beside the live reading.
    const stoppedAt = await clockSeconds(page);
    await page.waitForTimeout(1600);
    expect(await clockSeconds(page)).toBe(stoppedAt);
    await expect(page.getByTestId('puzzle-best-time')).toContainText(
      `${Math.floor(stoppedAt / 60)}:${String(stoppedAt % 60).padStart(
        2,
        '0',
      )}`,
    );

    // The panel is an alert and the board behind it is out of the tree: the
    // shell hides the body while an overlay is up, for every game at once.
    await expect(page.getByTestId('puzzle-result')).toHaveAttribute(
      'role',
      'alert',
    );
    await expect(
      page.locator('[aria-hidden="true"] [data-testid="puzzle-board"]'),
    ).toHaveCount(1);

    // A new game deals a fresh board and the clock starts again from zero.
    await page.getByTestId('puzzle-new-game').click({ force: true });
    await expect(page.getByTestId('puzzle-result')).toHaveCount(0);
    expect(await clockSeconds(page)).toBeLessThanOrEqual(1);

    // The notice is above the picture and on screen without scrolling. The
    // board re-lays out for the wider window, so the reading waits for that
    // rather than for a fixed sleep.
    await solvePuzzle(page);
    await expect(page.getByTestId('puzzle-result')).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect
      .poll(async () => (await boxOf(page, 'puzzle-board')).width)
      .toBe(510);
    const panel = await boxOf(page, 'puzzle-result');
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(1024);
    expect(panel.y + panel.height).toBeLessThanOrEqual(768);

    // The notice is anchored to the top of the overlay, not centred over the
    // picture: its top is at or above the board's, and its body ends inside the
    // top half of the picture. The centred layer put it at y 306 against a
    // board at 144, across the middle of the photo, so the finished picture was
    // never seen whole.
    const board = await boxOf(page, 'puzzle-board');
    expect(panel.y).toBeLessThanOrEqual(board.y);
    expect(panel.y + panel.height).toBeLessThanOrEqual(
      board.y + board.height / 2,
    );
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

  test('word memory flips a photo card and a word card and counts two moves', async () => {
    await page.getByTestId('game-card-words').click({ force: true });
    await expect(page.getByTestId('words-board')).toBeVisible();
    // The coaching line is for the first board only, which a fresh context is.
    await expect(page.getByTestId('words-coaching')).toBeVisible();
    expect(await counterOf(page, 'words-moves')).toBe(0);

    // Eight pairs, so sixteen cards, each pair one photograph and one printed
    // word. Only a photo card carries an `img`, so the two faces are told
    // apart by the DOM and not by a guess at where they were dealt.
    const tiles = page.locator('[data-testid^="memory-tile-"]');
    await expect(tiles).toHaveCount(16);
    const dealt = await page.evaluate(() => {
      const indexOf = (card: Element) =>
        Number((card.getAttribute('data-testid') ?? '').split('-')[2]);
      const cards = Array.from(
        document.querySelectorAll('[data-testid^="memory-tile-"]'),
      );
      return {
        photoCards: cards.filter((c) => c.querySelector('img')).map(indexOf),
        wordCards: cards.filter((c) => !c.querySelector('img')).map(indexOf),
      };
    });
    const photo = dealt.photoCards[0] ?? -1;
    const word = dealt.wordCards[0] ?? -1;
    expect(photo).toBeGreaterThanOrEqual(0);
    expect(word).toBeGreaterThanOrEqual(0);

    await page.getByTestId(`memory-tile-${photo}`).click({ force: true });
    await page.getByTestId(`memory-tile-${word}`).click({ force: true });

    // One move per flip, whether or not the two match.
    await expect.poll(() => counterOf(page, 'words-moves')).toBe(2);
    await expect(page.getByTestId('words-result')).toHaveCount(0);

    // A pair's two faces announce differently: the photo card's name is the
    // word and the word card's ends with the marker that says which face it
    // is, so a reader that hears one pair twice can tell the two apart. A pair
    // is found by turning the first photo card and then word cards in turn; a
    // wrong pair turns itself back over, so each attempt waits that out.
    const labelOf = async (index: number) =>
      (await page
        .getByTestId(`memory-tile-${index}`)
        .getAttribute('aria-label')) ?? '';
    const bare = (label: string) => label.replace(/, Matched$/, '');
    let pair: { photoName: string; wordName: string } | null = null;
    for (const candidate of dealt.wordCards) {
      if (pair) break;
      await page.waitForTimeout(900);
      await page.getByTestId(`memory-tile-${photo}`).click({ force: true });
      await page.getByTestId(`memory-tile-${candidate}`).click({ force: true });
      await page.waitForTimeout(250);
      const photoName = bare(await labelOf(photo));
      const wordName = bare(await labelOf(candidate));
      // A pair is recognised by the word both faces share, not by the marker:
      // the marker is the thing asserted below.
      if (wordName.split(',')[0] === photoName) {
        pair = { photoName, wordName };
      }
    }
    expect(pair).not.toBeNull();
    expect(pair?.photoName).toMatch(/^[a-z]{3,7}$/);
    expect(pair?.wordName).toBe(`${pair?.photoName}, word`);
  });

  test('spelling refuses the wrong letter and a word can be spelled by tapping', async () => {
    await page.getByTestId('game-card-spelling').click({ force: true });
    await expect(page.getByTestId('spelling-board')).toBeVisible();
    expect(await counterOf(page, 'spelling-progress')).toBe(1);

    // The word shows itself and is spoken once, then the boxes empty: the
    // look-say-cover-write beat. A tap during it is not a turn, so it is
    // waited out rather than raced.
    await page.waitForTimeout(1500);
    expect(await placedCount(page)).toBe(0);

    // The Hear-the-word control is live while the round is, and pressing it
    // asks for the word again rather than doing nothing.
    await expect(page.getByTestId('spelling-hear')).toBeVisible();
    const plays = await wordPlays(page);
    await page.getByTestId('spelling-hear').click();
    await expect
      .poll(() => wordPlays(page), { timeout: 20000 })
      .toBeGreaterThan(plays);

    const boxes = await page.locator('[data-testid^="spelling-box-"]').count();
    const tiles = await page.locator('[data-testid^="spelling-tile-"]').count();
    // The rack is the word's own letters, one tile each.
    expect(tiles).toBe(boxes);

    // Tap the rack in order and keep the letters that land, which spells the
    // word without the spec knowing which word it is. A tile that is not the
    // next letter is refused: the box count holds where it was, which is the
    // whole reason a wrong letter is refused rather than printed.
    const used: number[] = [];
    for (let pass = 0; pass < boxes && used.length < boxes; pass += 1) {
      for (let index = 0; index < tiles; index += 1) {
        if (used.includes(index)) continue;
        const before = await placedCount(page);
        if (before >= boxes) break;
        await page.getByTestId(`spelling-tile-${index}`).click({ force: true });
        if (await grewWithin(page, before, 800)) {
          // A placement fills exactly one box and never skips one.
          expect(await placedCount(page)).toBe(before + 1);
          used.push(index);
        } else {
          // A refusal leaves the boxes where they were.
          expect(await placedCount(page)).toBe(before);
        }
      }
    }
    expect(used).toHaveLength(boxes);
    await expect(page.getByTestId('spelling-result')).toHaveCount(0);

    // The spelled word gives way to the second of the round's six.
    await expect
      .poll(() => counterOf(page, 'spelling-progress'), { timeout: 20000 })
      .toBe(2);
  });

  test('listening plays the word and the muted app shows it instead', async () => {
    await page.getByTestId('game-card-listening').click({ force: true });
    await expect(page.getByTestId('listening-board')).toBeVisible();
    expect(await counterOf(page, 'listening-progress')).toBe(1);

    // The first word plays itself. The count is the request, never the sound:
    // no audio sink on this host, so a play that was asked for is all a
    // browser can attest to.
    await expect.poll(() => wordPlays(page), { timeout: 20000 }).toBe(1);

    // Not forced, though nothing forces it: the controls sit at 511 to 551 at
    // 390 x 844, well clear of a tab bar that starts at 775, and the layout test
    // below holds every control on this screen to that. The plain click is kept
    // because it scrolls nothing and presses the button where it is drawn.
    await page.getByTestId('listening-replay').click();
    await expect.poll(() => wordPlays(page), { timeout: 20000 }).toBe(2);

    // Replay never leaks the answer, because the answer is a photo. The
    // written word is behind its own button and is the only thing that does.
    await expect(page.getByTestId('listening-word')).toHaveCount(0);
    await page.getByTestId('listening-show-word').click();
    await expect(page.getByTestId('listening-word')).toHaveText(/^[a-z]{3,7}$/);
  });

  test('listening says so and shows the word when the play is blocked', async ({
    browser,
  }) => {
    // A browser that refuses autoplay rejects `play()` with a `NotAllowedError`,
    // which is what a deep link or a stricter policy does. Its own context, and
    // the stub goes on after `seedContext`'s own patched `play` so it is the one
    // that answers: nothing about this failure depends on storage.
    const blockedContext = await seedContext(browser);
    await blockedContext.addInitScript(() => {
      HTMLMediaElement.prototype.play = function blocked() {
        const refusal = new Error('blocked by the autoplay policy');
        refusal.name = 'NotAllowedError';
        return Promise.reject(refusal);
      };
    });
    const blockedPage = await blockedContext.newPage();
    blockedPage.setDefaultTimeout(60000);
    try {
      await blockedPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await blockedPage.waitForTimeout(2000);
      await blockedPage
        .getByTestId('game-card-listening')
        .click({ force: true });
      await expect(blockedPage.getByTestId('listening-board')).toBeVisible();

      // Nothing is pressed: the first word's rejected play is enough to put the
      // word on the screen and say why the screen is quiet. The game stays
      // playable, so all four photos are there to be tapped.
      await expect(blockedPage.getByTestId('listening-word')).toBeVisible();
      await expect(
        blockedPage.getByTestId('listening-sound-note'),
      ).toBeVisible();
      for (const index of [0, 1, 2, 3]) {
        await expect(
          blockedPage.getByTestId(`listening-option-${index}`),
        ).toBeEnabled();
      }
    } finally {
      await blockedContext.close();
    }
  });

  test('listening shows the word instead of playing it when the app is muted', async ({
    browser,
  }) => {
    // Its own context: the sound setting is read from storage before the first
    // word is dealt, so it has to be seeded, not toggled afterwards.
    const mutedContext = await seedContext(browser, { audioEnabled: 'false' });
    const mutedPage = await mutedContext.newPage();
    mutedPage.setDefaultTimeout(60000);
    try {
      await mutedPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await mutedPage.waitForTimeout(2000);
      await mutedPage.getByTestId('game-card-listening').click({ force: true });
      await expect(mutedPage.getByTestId('listening-board')).toBeVisible();

      // Still playable, and honest about what it is testing: the word is on the
      // screen and nothing was asked to play.
      await expect(mutedPage.getByTestId('listening-word')).toHaveText(
        /^[a-z]{3,7}$/,
      );
      await mutedPage.waitForTimeout(1000);
      expect(await wordPlays(mutedPage)).toBe(0);
    } finally {
      await mutedContext.close();
    }
  });

  test('grammar strikes a wrong choice through, then draws the right one into the gap', async () => {
    await page.getByTestId('game-card-grammar').click({ force: true });
    await expect(page.getByTestId('grammar-board')).toBeVisible();

    // The picker sits under the back row and starts on easy, which is A2. The
    // state is `aria-pressed`, not `aria-selected`: the segment is a button, and
    // `aria-selected` is not supported on that role.
    await expect(page.getByTestId('level-easy')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByTestId('level-hard')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(await counterOf(page, 'grammar-progress')).toBe(1);

    // Which option is the key is read from the bank, never guessed: a wrong tap
    // has to be wrong on purpose for the rest of this test to mean anything.
    const item = await grammarItemOnScreen(page);
    const answer = item.answer;
    const wrong = [0, 1, 2].find((choice) => choice !== answer) ?? -1;
    expect(wrong).toBeGreaterThanOrEqual(0);
    const right = item.options[answer];
    const mistaken = item.options[wrong];

    // Before the tap the gap holds no word at all, so nothing ungrammatical is
    // ever drawn into the sentence.
    await expect(page.getByTestId('grammar-gap')).not.toHaveText(right);
    await expect(page.getByTestId('grammar-explanation')).toHaveCount(0);

    await page.getByTestId(`grammar-choice-${wrong}`).click({ force: true });

    // The wrong choice is struck through at once, and the answer waits its beat.
    expect(await struckThrough(page, `grammar-choice-${wrong}`)).toBe(true);
    await expect(page.getByTestId(`grammar-choice-${wrong}`)).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.getByTestId('grammar-explanation')).toHaveCount(0);

    // Then the correct option is drawn into the gap, with the line that says
    // why, and the key is the marked choice rather than the one tapped.
    await expect(page.getByTestId('grammar-gap')).toHaveText(right);
    await expect(page.getByTestId('grammar-explanation')).toBeVisible();
    await expectRenderedExplanation(page, item);
    await expect(page.getByTestId('grammar-gap')).not.toHaveText(mistaken);
    await expect(page.getByTestId(`grammar-choice-${answer}`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // The round moves on the child's own tap, never a timer.
    await page.getByTestId('grammar-next').click({ force: true });
    await expect(page.getByTestId('grammar-progress')).toContainText('2');
    await expect(page.getByTestId('grammar-explanation')).toHaveCount(0);
    await expect(page.getByTestId('grammar-result')).toHaveCount(0);
  });

  test('grammar draws a right choice into the gap and the round moves on', async () => {
    await page.getByTestId('game-card-grammar').click({ force: true });
    await expect(page.getByTestId('grammar-board')).toBeVisible();

    const item = await grammarItemOnScreen(page);
    const answer = item.answer;
    const right = item.options[answer];

    await page.getByTestId(`grammar-choice-${answer}`).click({ force: true });

    // The child's own word goes into the gap, so the sentence is complete and
    // the rule is printed under it whether the tap was right or wrong.
    await expect(page.getByTestId('grammar-gap')).toHaveText(right);
    await expectRenderedExplanation(page, item);
    await expect(page.getByTestId(`grammar-choice-${answer}`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // A right answer is not a miss, and nothing but the last sentence ends the
    // round.
    await expect(page.getByTestId('grammar-result')).toHaveCount(0);

    await page.getByTestId('grammar-next').click({ force: true });
    await expect(page.getByTestId('grammar-progress')).toContainText('2');
  });
  /**
   * A hard-level child, seeded with all three games on hard. Storage answers
   * asynchronously, so this is the case that used to open on easy content: the
   * deal, the drawing and the spoken word all have to wait for it.
   */
  test('a stored hard level deals hard content from the first frame', async ({
    browser,
  }) => {
    const hardContext = await seedContext(browser, {
      quizzy_kids_games: JSON.stringify({
        levels: { spelling: 'hard', listening: 'hard', grammar: 'hard' },
      }),
    });
    // The deal is pinned by the seed the app's own random source reads on its
    // first draw (`services/random.ts`), so the round is the same one every
    // run: six words, sorted shortest first, out of the hard pool. The two
    // pools hold no word in common, so a first deal at the wrong level cannot
    // produce the seeded word.
    await hardContext.addInitScript((seed: string) => {
      window.localStorage.setItem('quizzy_random_seed', seed);
    }, String(SEED));
    const hardPage = await hardContext.newPage();
    hardPage.setDefaultTimeout(60000);
    try {
      await hardPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await hardPage.waitForTimeout(2000);

      // Spelling. Every reading the boxes ever showed is recorded by the init
      // script's observer, so a `cat` drawn for one frame cannot hide.
      await hardPage.getByTestId('game-card-spelling').click({ force: true });
      await expect(hardPage.getByTestId('spelling-board')).toBeVisible();
      await hardPage.waitForTimeout(1600);
      const dealt = await firstDeal(hardPage);
      // One deal, at the hard level, and no easy word before it. The page has
      // to have drawn the first word of the seeded stream: a screen that dealt
      // easy and then re-dealt hard would have spent the seed's first draws and
      // land on a different word here. The word itself comes from `HARD_WORDS`,
      // so the pool the first frame drew from is settled by construction.
      expect(dealt.boxes).toEqual([seededFirstHardWord(SEED)]);
      await expect(hardPage.getByTestId('level-picker')).toBeVisible();
      await expect(hardPage.getByTestId('level-hard')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(hardPage.getByTestId('spelling-rack')).toBeVisible();
      await expect(hardPage.getByTestId('spelling-gloss')).toBeVisible();

      // Listening: one play for the first word, never the easy word and then
      // the hard one. A fresh load rather than a back press, so each screen's
      // first deal is read from a page that has just been built.
      await hardPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await hardPage.waitForTimeout(1500);
      await hardPage.getByTestId('game-card-listening').click({ force: true });
      await expect(hardPage.getByTestId('listening-board')).toBeVisible();
      await hardPage.waitForTimeout(1600);
      expect(await wordPlays(hardPage)).toBe(1);
      for (const index of [0, 1, 2, 3]) {
        await expect(
          hardPage.getByTestId(`listening-gloss-${index}`),
        ).not.toBeEmpty();
      }

      // Grammar: the first sentence mounted is already a B1 item.
      await hardPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await hardPage.waitForTimeout(1500);
      await hardPage.getByTestId('game-card-grammar').click({ force: true });
      await expect(hardPage.getByTestId('grammar-board')).toBeVisible();
      await hardPage.waitForTimeout(1600);
      const prompts = (await firstDeal(hardPage)).prompts;
      expect(prompts.length).toBeGreaterThan(0);
      for (const shown of prompts) {
        const key = shown.replace(/[\s_]+/g, '');
        const item = GRAMMAR_ITEMS.find(
          (candidate) =>
            candidate.prompt.replace(GAP, '').replace(/[\s_]+/g, '') === key,
        );
        expect(item, `no bank item for ${JSON.stringify(shown)}`).toBeDefined();
        expect(item?.level, `the first sentence was ${shown}`).toBe('b1');
      }
    } finally {
      await hardContext.close();
    }
  });

  test('the picker switches spelling to hard, and a hard round plays through', async () => {
    await page.getByTestId('game-card-spelling').click({ force: true });
    await expect(page.getByTestId('spelling-board')).toBeVisible();
    await expect(page.getByTestId('level-easy')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // The switch itself, which no test used to reach: the segment, the stored
    // level and the re-deal all have to happen for the gloss to appear.
    await page.getByTestId('level-hard').click({ force: true });
    await expect(page.getByTestId('level-hard')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByTestId('level-easy')).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    const words: string[] = [];
    for (let index = 1; index <= 6; index += 1) {
      if (index > 1) {
        await expect
          .poll(() => counterOf(page, 'spelling-progress'), { timeout: 20000 })
          .toBe(index);
      }
      words.push(await spellStudiedWord(page));
      // Every word above A1 is glossed and only four of the forty A1 words are,
      // so six glossed words in a row is the hard pool: an easy round would
      // have to deal all four of `tree`, `water`, `breakfast` and
      // `grandmother` to pass, which is not a deal it can make.
      await expect(page.getByTestId('spelling-gloss')).toBeVisible();
    }
    expect(new Set(words).size).toBe(6);

    // Six words are a round, and the round's panel says so.
    await expect(page.getByTestId('spelling-result')).toBeVisible();
    await expect(page.getByTestId('spelling-new-game')).toBeVisible();
  });

  test('the picker switches grammar to hard, and a hard round plays through', async () => {
    await page.getByTestId('game-card-grammar').click({ force: true });
    await expect(page.getByTestId('grammar-board')).toBeVisible();
    await page.getByTestId('level-hard').click({ force: true });
    await expect(page.getByTestId('level-hard')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    for (let index = 1; index <= 10; index += 1) {
      if (index > 1) {
        await expect
          .poll(() => counterOf(page, 'grammar-progress'))
          .toBe(index);
      }
      const item = await grammarItemOnScreen(page);
      expect(item.level, `sentence ${index} was ${item.id}`).toBe('b1');

      await page.getByTestId(`grammar-choice-${item.answer}`).click({
        force: true,
      });
      await expect(page.getByTestId('grammar-gap')).toHaveText(
        item.options[item.answer],
      );
      await expectRenderedExplanation(page, item);
      // The round moves on the child's own tap, the tenth included: ten
      // sentences are a round, so index ten is what draws the panel, and
      // nothing advances on a timer.
      await page.getByTestId('grammar-next').click({ force: true });
    }

    await expect(page.getByTestId('grammar-result')).toBeVisible();
  });

  test('the picker switches listening to hard, and a hard item is four gloss cards', async () => {
    await page.getByTestId('game-card-listening').click({ force: true });
    await expect(page.getByTestId('listening-board')).toBeVisible();
    // Easy is four photographs: every option draws an `img`.
    await expect(
      page.locator('[data-testid^="listening-option-"] img'),
    ).toHaveCount(4);

    await page.getByTestId('level-hard').click({ force: true });
    await expect(page.getByTestId('level-hard')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // The hard item is four gloss cards: no photograph inside any option, and
    // a clause in each one.
    await expect(
      page.locator('[data-testid^="listening-option-"] img'),
    ).toHaveCount(0);
    for (const index of [0, 1, 2, 3]) {
      await expect(
        page.getByTestId(`listening-gloss-${index}`),
      ).not.toBeEmpty();
    }

    // One easy word and one hard word were played, which is two requests and
    // nowhere near the four an easy deal followed by a hard one would make.
    await expect.poll(() => wordPlays(page), { timeout: 20000 }).toBe(2);
    await page.waitForTimeout(1200);
    expect(await wordPlays(page)).toBe(2);

    // The round played out the way a stuck child plays it: every option of
    // every item, until the third wrong pick reveals the answer. Six items and
    // the panel at the end, which no spec used to reach.
    for (let item = 1; item <= 6; item += 1) {
      const before = await counterOf(page, 'listening-progress');
      for (const index of [0, 1, 2]) {
        await page
          .getByTestId(`listening-option-${index}`)
          .click({ force: true, timeout: 5000 })
          .catch(() => undefined);
        await page.waitForTimeout(120);
      }
      if (item < 6) {
        await expect
          .poll(() => counterOf(page, 'listening-progress'), { timeout: 10000 })
          .toBe(before + 1);
      }
    }
    await expect(page.getByTestId('listening-result')).toBeVisible();
  });

  test('every control on the three English screens clears the tab bar at 390 x 844', async ({
    browser,
  }) => {
    // The shortest easy word at the exact viewport the picker broke: the rack is
    // at its widest there, so this is the tallest the screen gets.
    const layoutContext = await seedContext(browser);
    // Still pinned through `Math.random`, not a seed: the layout case needs the
    // shortest easy word, and the shortest word a seed deals is whichever word
    // the seed happens to draw, so seeding would move the measurement instead
    // of making it stricter. The hard-level test above proves the seeded path.
    await layoutContext.addInitScript(() => {
      Math.random = () => 0.0000001;
    });
    const layoutPage = await layoutContext.newPage();
    layoutPage.setDefaultTimeout(60000);
    await layoutPage.setViewportSize({ width: 390, height: 844 });

    try {
      await layoutPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await layoutPage.waitForTimeout(2000);

      // Spelling, at rest with the study beat over.
      await layoutPage.getByTestId('game-card-spelling').click({ force: true });
      await expect(layoutPage.getByTestId('spelling-board')).toBeVisible();
      const studied = await layoutPage
        .getByTestId('spelling-boxes')
        .innerText();
      expect(
        studied.replace(/\s+/g, '').length,
        'the layout case needs the shortest word',
      ).toBe(3);
      await expect
        .poll(() => placedCount(layoutPage), { timeout: 10000 })
        .toBe(0);
      const barTop = await tabBarTop(layoutPage);
      expect(barTop).toBeGreaterThan(0);
      const spellingControls = await controlsOf(layoutPage);
      expect(spellingControls.map((control) => control.name)).toContain(
        'spelling-hear',
      );
      for (const control of spellingControls) {
        expect(
          control.bottom,
          `${control.name} ends at ${control.bottom}, past the tab bar at ${barTop}`,
        ).toBeLessThanOrEqual(barTop);
      }

      // Listening, at rest. A fresh load rather than a back press: the hub's
      // entrance animation leaves the card hidden for longer than a test wants
      // to wait, and the screen's layout is the same either way.
      await layoutPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await layoutPage.waitForTimeout(1500);
      await layoutPage
        .getByTestId('game-card-listening')
        .click({ force: true });
      await expect(layoutPage.getByTestId('listening-board')).toBeVisible();
      await layoutPage.waitForTimeout(800);
      for (const control of await controlsOf(layoutPage)) {
        expect(
          control.bottom,
          `${control.name} ends at ${control.bottom}, past the tab bar at ${barTop}`,
        ).toBeLessThanOrEqual(barTop);
      }

      // Grammar, at rest and then after a miss, when the two parts of the
      // explanation and the Next control are the furthest down the page. The
      // answered state is read scrolled to its end: the explanation is a
      // sentence and a paragraph, so Next sits below the fold at a phone's
      // height, and the rule it has to meet is that a scroll reaches it rather
      // than that it fits unscrolled. The arrival state above is still read
      // where a child arrives in it.
      await layoutPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await layoutPage.waitForTimeout(1500);
      await layoutPage.getByTestId('game-card-grammar').click({ force: true });
      await expect(layoutPage.getByTestId('grammar-board')).toBeVisible();
      const item = await grammarItemOnScreen(layoutPage);
      for (const control of await controlsOf(layoutPage)) {
        expect(
          control.bottom,
          `${control.name} ends at ${control.bottom}, past the tab bar at ${barTop}`,
        ).toBeLessThanOrEqual(barTop);
      }
      const wrong = [0, 1, 2].find((choice) => choice !== item.answer) ?? 0;
      await layoutPage.getByTestId(`grammar-choice-${wrong}`).click({
        force: true,
      });
      await expect(layoutPage.getByTestId('grammar-next')).toBeVisible();
      expect(await layoutPage.evaluate(readShellBody, true)).not.toBeNull();
      for (const control of await controlsOf(layoutPage)) {
        expect(
          control.bottom,
          `${control.name} ends at ${control.bottom}, past the tab bar at ${barTop}`,
        ).toBeLessThanOrEqual(barTop);
      }
    } finally {
      await layoutContext.close();
    }
  });

  test('the grammar explanation and Next stay reachable at three window shapes', async ({
    browser,
  }) => {
    // D10: the explanation is not capped, so on a short window the page gets
    // longer and a scroll is what makes Next reachable. This is the case that
    // holds that: three shapes, one wrong answer each, then the bottom of the
    // page.
    const roomContext = await seedContext(browser);
    const roomPage = await roomContext.newPage();
    roomPage.setDefaultTimeout(60000);
    try {
      for (const viewport of [
        { width: 390, height: 844 },
        { width: 375, height: 667 },
        { width: 1280, height: 600 },
      ]) {
        const where = `grammar at ${viewport.width}x${viewport.height}`;
        await roomPage.setViewportSize(viewport);
        await roomPage.goto('/games', { waitUntil: 'domcontentloaded' });
        await roomPage.waitForTimeout(1500);
        await roomPage.getByTestId('game-card-grammar').click({ force: true });
        await expect(roomPage.getByTestId('grammar-board')).toBeVisible();

        const item = await grammarItemOnScreen(roomPage);
        const wrong = [0, 1, 2].find((choice) => choice !== item.answer) ?? 0;
        await roomPage.getByTestId(`grammar-choice-${wrong}`).click({
          force: true,
        });
        // Both parts are on the page before anything is measured: the sentence
        // and the paragraph are what added the height.
        await expect(roomPage.getByTestId('grammar-explanation')).toBeVisible();
        await expect(roomPage.getByTestId('grammar-rule')).toBeVisible();

        const rest = await roomPage.evaluate(readShellBody, false);
        expect(
          rest,
          `${where}: no tab bar, back row or scrolling shell to measure in`,
        ).not.toBeNull();
        if (!rest) continue;

        // Sideways is never allowed: the paragraph wraps inside the shell's
        // width, so the body must not insist on being wider than its room.
        expect(
          rest.scrollWidth,
          `${where}: the body is ${rest.scrollWidth} px wide in ${rest.clientWidth} px ` +
            'of room, so it scrolls sideways',
        ).toBeLessThanOrEqual(rest.clientWidth + 1);
        expect(rest.scrollTop, `${where}: the page arrives scrolled`).toBe(0);

        // The vertical scroll is asserted at 1280x600 only. That is the
        // shortest window in the set, at 600 px, and the one D10 names: the
        // board, the three choices and both parts are taller than the room it
        // has, so it must scroll. A taller or wider window that fits the block
        // unscrolled is not a failure, so only the short one is pinned here;
        // the reachability checks below hold all three shapes.
        if (viewport.width === 1280 && viewport.height === 600) {
          expect(
            rest.scrollHeight,
            `${where}: the body is ${rest.scrollHeight} px tall in ` +
              `${rest.clientHeight} px of room, so nothing scrolls and the ` +
              'explanation was expected to overflow this window',
          ).toBeGreaterThan(rest.clientHeight);
        }

        // Scrolled to its end: Next clears the tab bar and its tap moves the
        // round on, which is the whole of reachability.
        const end = await roomPage.evaluate(readShellBody, true);
        expect(end, `${where}: the shell's body disappeared`).not.toBeNull();
        if (!end) continue;
        const nextBottom = end.nextBottom;
        expect(
          nextBottom,
          `${where}: Next is not on the page after a miss`,
        ).not.toBeNull();
        expect(
          nextBottom ?? Number.POSITIVE_INFINITY,
          `${where}: Next ends at y=${nextBottom} scrolled to the end, ` +
            `and the tab bar starts at y=${end.barTop}, so its tap lands on a tab`,
        ).toBeLessThanOrEqual(end.barTop);

        await roomPage.getByTestId('grammar-next').click({ force: true });
        await expect(roomPage.getByTestId('grammar-progress')).toContainText(
          '2',
        );
      }
    } finally {
      await roomContext.close();
    }
  });

  test('spelling says so and shows the word when the play is blocked', async ({
    browser,
  }) => {
    // The spelling half of the fallback listening already has: a rejected
    // autoplay leaves the word written out beside the boxes and says why.
    const blockedContext = await seedContext(browser);
    await blockedContext.addInitScript(() => {
      HTMLMediaElement.prototype.play = function blocked() {
        const refusal = new Error('blocked by the autoplay policy');
        refusal.name = 'NotAllowedError';
        return Promise.reject(refusal);
      };
    });
    const blockedPage = await blockedContext.newPage();
    blockedPage.setDefaultTimeout(60000);
    try {
      await blockedPage.goto('/games', { waitUntil: 'domcontentloaded' });
      await blockedPage.waitForTimeout(2000);
      await blockedPage
        .getByTestId('game-card-spelling')
        .click({ force: true });
      await expect(blockedPage.getByTestId('spelling-board')).toBeVisible();

      await expect(blockedPage.getByTestId('spelling-study-word')).toHaveText(
        /^[a-z]{3,7}$/,
      );
      await expect(
        blockedPage.getByTestId('spelling-sound-note'),
      ).toBeVisible();
      // The game is still playable: the rack is there to tap.
      const tiles = blockedPage.locator('[data-testid^="spelling-tile-"]');
      await expect(tiles).not.toHaveCount(0);
    } finally {
      await blockedContext.close();
    }
  });
});
