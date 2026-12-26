import {
  Browser,
  BrowserContext,
  Locator,
  Page,
  expect,
  test,
} from '@playwright/test';

/**
 * The accessibility guardrail for the games section, built to be read rather
 * than trusted.
 *
 * ## What it asserts
 *
 * 1. Every glyph a child can read on these screens reaches 4.5:1 against the
 *    pixels actually behind it.
 * 2. Every mark that carries meaning on its own reaches 3:1: the edges of the
 *    controls a child has to find and press, the Dame board's destination dot
 *    and its capture ring.
 * 3. No control that is `aria-disabled` or `disabled` is still drawn at full
 *    strength: it is dimmed under 0.7 or it is not in the layout.
 * 4. No screen scrolls sideways and no control hides under the tab bar, at
 *    390x844 and at 1024x768, both at rest and scrolled to the end.
 *
 * ## How, and why this way
 *
 * One method, applied everywhere: the **background** is always sampled from the
 * rendered pixels of the screen, and the **foreground** is always the colour
 * `getComputedStyle` says the browser paints with, composited over each sampled
 * pixel. No colour is written down in this file, so a token that changes in
 * `components/games/theme.ts` is measured at its new value and nobody has to
 * remember to edit a table here.
 *
 * Pixels rather than computed styles alone because every screen in this section
 * sits on a gradient, and the hub's cards and the listening options carry
 * translucent fills over it: a solid-colour calculation would have to guess at a
 * blend, and the contrast defects that shipped from this section were both
 * translucent layers over that gradient (`words` at 2.61:1, the spelling edge at
 * 1.74:1). To photograph the background without the mark in it, the element's
 * own text, and by kind its border, its fill or its circle stroke, is made
 * transparent for the length of one screenshot and put back afterwards. The
 * picture is decoded by the browser on a canvas, so this file needs no image
 * library and adds no dependency.
 *
 * ## The two rules that keep it from rotting
 *
 * - **A named selector that stops matching fails the run.** Every row below is
 *   resolved before anything is measured, and a row that matches nothing throws
 *   with the selector in the message. `grammar-next` being renamed, a level
 *   segment losing its `testID` or a text row losing its text all read as a
 *   failure, never as a silent skip.
 * - **Nothing is compared against the constant that produced it.** There is no
 *   hex literal and no theme import in this file. The only numbers in here are
 *   the WCAG thresholds themselves (4.5, 3, 0.7), which are the standard rather
 *   than a copy of the implementation.
 *
 * Adding a screen means adding its entry to `SCREENS` and its rows to `ROWS`,
 * plus a drive if it has to be opened on something other than its arrival state.
 */

/** Text a child reads. */
const TEXT_MIN = 4.5;
/** A mark that carries meaning on its own: a boundary, a destination. */
const MARK_MIN = 3;
/** A control that is out of play must be dimmed below this. */
const INACTIVE_MAX_OPACITY = 0.7;

/**
 * What a row measures.
 *
 * - `text`: every leaf text element inside the match, each against its own
 *   background.
 * - `border`: the match's own border colour against everything in its box.
 * - `mark`: an SVG mark's `fill`, or its `stroke` where it has no fill.
 * - `inactive`: every match must be `aria-disabled` or `disabled`, and dimmed.
 */
type Kind = 'text' | 'border' | 'mark' | 'inactive';

type ScreenName =
  | 'hub'
  | 'memory'
  | 'words'
  | 'puzzle'
  | 'spelling'
  | 'listening'
  | 'grammar'
  | 'dame'
  | 'dame-capture'
  | 'skat'
  | 'romme'
  | 'doppelkopf'
  | 'maumau'
  | 'kniffel'
  | 'mensch'
  | 'stadtlandfluss'
  | 'galgenmaennchen'
  | 'galgenmaennchen-guessed'
  | 'guide-skat'
  | 'guide-romme'
  | 'guide-doppelkopf'
  | 'guide-maumau';

type Screen = {
  name: ScreenName;
  path: string;
  /** Reached before anything is measured. */
  drive?: (page: Page) => Promise<void>;
  /** False where a second entry shares the same screen's layout. */
  layout?: boolean;
};

type Row = {
  screen: ScreenName;
  /** Resolved with `page.locator`. A miss fails the run. */
  selector: string;
  kind: Kind;
};

/**
 * One row per thing worth measuring, named by what a child sees rather than by
 * how it is built. Deliberately *not* in the table, each for a reason:
 *
 * - The hub card's accent edge at a quarter strength, its icon well and the
 *   raised surfaces' six per cent white. Every card carries the same edge, so
 *   it separates nothing; a card is identified by its title, which is measured,
 *   and by its place in the list.
 * - The puzzle's selection ring. It is drawn on the photograph itself, so the
 *   pixels behind it are the picture and no threshold can hold: the ring needs a
 *   halo the section has not designed, and the swap state is also carried by
 *   `aria-selected`. Recorded in that file's sibling `docs/environment.md` note
 *   as a known gap rather than measured against a number that would mean
 *   nothing.
 * - Result panels. Every game ends in `GamesScreenShell`'s overlay, which the
 *   games spec already holds to a fixed position, and no state below opens one.
 */
const ROWS: Row[] = [
  // The hub: every card, its title, its one-line instruction and its best line.
  { screen: 'hub', selector: 'body', kind: 'text' },
  { screen: 'hub', selector: '[data-testid^="game-card-"]', kind: 'text' },
  { screen: 'hub', selector: '[role="tablist"]', kind: 'text' },
  { screen: 'hub', selector: '[data-testid^="game-guide-"]', kind: 'border' },

  // Memory, after one pair is found: those two cards are the disabled controls
  // this screen has, and the rest are face down.
  { screen: 'memory', selector: 'body', kind: 'text' },
  { screen: 'memory', selector: '[data-testid="memory-moves"]', kind: 'text' },
  {
    screen: 'memory',
    selector: '[data-testid^="memory-tile-"] > div',
    kind: 'border',
  },

  // Picture words: the same cards, with a printed word on the back.
  { screen: 'words', selector: 'body', kind: 'text' },
  {
    screen: 'words',
    selector: '[data-testid="words-coaching"]',
    kind: 'text',
  },
  {
    screen: 'words',
    selector: '[data-testid^="memory-tile-"] > div',
    kind: 'border',
  },

  { screen: 'puzzle', selector: 'body', kind: 'text' },
  { screen: 'puzzle', selector: '[data-testid="puzzle-time"]', kind: 'text' },

  // Spelling, after one letter is placed: that tile is out of play.
  { screen: 'spelling', selector: 'body', kind: 'text' },
  {
    screen: 'spelling',
    selector: '[data-testid="spelling-progress"]',
    kind: 'text',
  },
  {
    screen: 'spelling',
    selector: '[data-testid^="spelling-box-"]',
    kind: 'text',
  },
  {
    screen: 'spelling',
    selector: '[data-testid^="spelling-box-"]',
    kind: 'border',
  },
  {
    screen: 'spelling',
    selector: '[data-testid^="spelling-tile-"]',
    kind: 'border',
  },
  {
    screen: 'spelling',
    selector: '[data-testid="spelling-hear"]',
    kind: 'border',
  },
  {
    screen: 'spelling',
    selector: '[data-testid="level-easy"]',
    kind: 'border',
  },

  // Listening, on the hard level and after one pick: the four option cards are
  // the gloss cards, so the edge a child finds them by is measured beside text.
  { screen: 'listening', selector: 'body', kind: 'text' },
  {
    screen: 'listening',
    selector: '[data-testid^="listening-gloss-"]',
    kind: 'text',
  },
  {
    screen: 'listening',
    selector: '[data-testid^="listening-option-"]',
    kind: 'border',
  },
  {
    screen: 'listening',
    selector: '[data-testid="listening-replay"]',
    kind: 'border',
  },
  {
    screen: 'listening',
    selector: '[data-testid="listening-show-word"]',
    kind: 'border',
  },
  {
    screen: 'listening',
    selector: '[data-testid="level-hard"]',
    kind: 'border',
  },

  // Grammar, after one answer: the two parts of the explanation, Next, and
  // three choices that are all out of play and must all look it.
  { screen: 'grammar', selector: 'body', kind: 'text' },
  {
    screen: 'grammar',
    selector: '[data-testid="grammar-prompt"]',
    kind: 'text',
  },
  {
    screen: 'grammar',
    selector: '[data-testid="grammar-explanation"]',
    kind: 'text',
  },
  { screen: 'grammar', selector: '[data-testid="grammar-rule"]', kind: 'text' },
  {
    screen: 'grammar',
    selector: '[data-testid^="grammar-choice-"]',
    kind: 'border',
  },
  {
    screen: 'grammar',
    selector: '[data-testid="grammar-next"]',
    kind: 'border',
  },
  {
    screen: 'grammar',
    selector: '[data-testid^="grammar-choice-"]',
    kind: 'inactive',
  },

  // Dame as it opens: Undo is the one control out of play.
  { screen: 'dame', selector: 'body', kind: 'text' },
  { screen: 'dame', selector: '[data-testid="dame-turn"]', kind: 'text' },
  { screen: 'dame', selector: '[data-testid="dame-undo"]', kind: 'inactive' },

  // Dame once a capture is offered: Undo is live again, and the marks the board
  // has just drawn are the destination dot and the capture ring.
  { screen: 'dame-capture', selector: 'body', kind: 'text' },
  {
    screen: 'dame-capture',
    selector: '[data-testid="dame-undo"]',
    kind: 'border',
  },
  { screen: 'dame-capture', selector: '[data-a11y-marker]', kind: 'mark' },

  // Skat as it opens: the seat names, HUD lines, hand controls and table.
  { screen: 'skat', selector: 'body', kind: 'text' },
  { screen: 'skat', selector: '[data-testid="skat-turn"]', kind: 'text' },
  {
    screen: 'skat',
    selector: '[data-testid="skat-guide"]',
    kind: 'border',
  },

  // Rommé as it opens: the seat picker, HUD lines, hint and table.
  { screen: 'romme', selector: 'body', kind: 'text' },
  { screen: 'romme', selector: '[data-testid="romme-turn"]', kind: 'text' },
  {
    screen: 'romme',
    selector: '[data-testid="romme-seat-2"]',
    kind: 'text',
  },
  {
    screen: 'romme',
    selector: '[data-testid="romme-guide"]',
    kind: 'border',
  },

  // Doppelkopf as it opens: the announcement chips, HUD lines, hint and table.
  { screen: 'doppelkopf', selector: 'body', kind: 'text' },
  {
    screen: 'doppelkopf',
    selector: '[data-testid="doppelkopf-turn"]',
    kind: 'text',
  },
  {
    screen: 'doppelkopf',
    selector: '[data-testid="doppelkopf-guide"]',
    kind: 'border',
  },

  // Mau-Mau as it opens: the seat names, HUD lines, hint, hand controls and
  // table. The two controls are out of play at the opening hand, so their
  // borders are measured whenever they are live.
  { screen: 'maumau', selector: 'body', kind: 'text' },
  { screen: 'maumau', selector: '[data-testid="maumau-turn"]', kind: 'text' },
  {
    screen: 'maumau',
    selector: '[data-testid="maumau-draw"]',
    kind: 'border',
  },
  {
    screen: 'maumau',
    selector: '[data-testid="maumau-mau"]',
    kind: 'border',
  },
  {
    screen: 'maumau',
    selector: '[data-testid="maumau-guide"]',
    kind: 'border',
  },

  // The four card guides as they open: every paragraph and heading, and the
  // bordered example box. Each guide scrolls, so its body is a scrolling list,
  // which is why the fit test skips the `guide-` prefix like the hub.
  { screen: 'guide-skat', selector: 'body', kind: 'text' },
  {
    screen: 'guide-skat',
    selector: '[data-testid="guide-example"]',
    kind: 'text',
  },
  { screen: 'guide-romme', selector: 'body', kind: 'text' },
  {
    screen: 'guide-romme',
    selector: '[data-testid="guide-example"]',
    kind: 'text',
  },
  { screen: 'guide-doppelkopf', selector: 'body', kind: 'text' },
  {
    screen: 'guide-doppelkopf',
    selector: '[data-testid="guide-example"]',
    kind: 'text',
  },
  { screen: 'guide-maumau', selector: 'body', kind: 'text' },
  {
    screen: 'guide-maumau',
    selector: '[data-testid="guide-example"]',
    kind: 'text',
  },

  // Kniffel as it opens: the HUD lines, the five die faces, the roll control
  // and the score sheet. The dice are pressable to hold, so the roll control
  // and the dice are live at the opening roll.
  { screen: 'kniffel', selector: 'body', kind: 'text' },
  {
    screen: 'kniffel',
    selector: '[data-testid="kniffel-total"]',
    kind: 'text',
  },
  {
    screen: 'kniffel',
    selector: '[data-testid^="kniffel-die-"]',
    kind: 'mark',
  },
  {
    screen: 'kniffel',
    selector: '[data-testid="kniffel-roll"]',
    kind: 'border',
  },

  // Mensch as it opens: the rules, HUD lines, hint, the die and the roll
  // control, above the drawn cross board. The roll control is live at the
  // opening roll, so its edge is measured there.
  { screen: 'mensch', selector: 'body', kind: 'text' },
  { screen: 'mensch', selector: '[data-testid="mensch-turn"]', kind: 'text' },
  {
    screen: 'mensch',
    selector: '[data-testid="mensch-roll"]',
    kind: 'border',
  },

  // Stadt Land Fluss as it opens: the timer, letter, rules, six answer fields
  // and the finish control. The first field and the finish control are the
  // controls a child finds by their edge.
  { screen: 'stadtlandfluss', selector: 'body', kind: 'text' },
  {
    screen: 'stadtlandfluss',
    selector: '[data-testid="slf-field-city"]',
    kind: 'border',
  },
  {
    screen: 'stadtlandfluss',
    selector: '[data-testid="slf-finish"]',
    kind: 'border',
  },

  // Galgenmännchen as it opens: the rules, misses line, masked word, the
  // gallows frame and the 29 letter tiles. The guessed entry below measures
  // the tile a guess put out of play.
  { screen: 'galgenmaennchen', selector: 'body', kind: 'text' },
  {
    screen: 'galgenmaennchen',
    selector: '[data-testid="galgenmaennchen-word"]',
    kind: 'text',
  },
  {
    screen: 'galgenmaennchen',
    selector: '[data-testid="galgenmaennchen-gallows"]',
    kind: 'mark',
  },
  {
    screen: 'galgenmaennchen-guessed',
    selector: '[data-testid="galgenmaennchen-letter-A"]',
    kind: 'inactive',
  },
];

/**
 * The hub, the fifteen games and the four card guides. Every route exists under
 * `app/(tabs)/games/`.
 * `dame-capture` is the same route driven to a position where the board offers a
 * capture, because a dot and a ring do not both exist in the opening position.
 */
const SCREENS: Screen[] = [
  { name: 'hub', path: '/games' },
  { name: 'memory', path: '/games/memory', drive: matchOnePair },
  { name: 'words', path: '/games/words' },
  { name: 'puzzle', path: '/games/puzzle' },
  { name: 'spelling', path: '/games/spelling', drive: placeOneLetter },
  { name: 'listening', path: '/games/listening', drive: pickOnHardLevel },
  { name: 'grammar', path: '/games/grammar', drive: answerOneItem },
  { name: 'dame', path: '/games/dame' },
  {
    name: 'dame-capture',
    path: '/games/dame',
    drive: findCapture,
    layout: false,
  },
  { name: 'skat', path: '/games/skat' },
  { name: 'romme', path: '/games/romme' },
  { name: 'doppelkopf', path: '/games/doppelkopf' },
  { name: 'maumau', path: '/games/maumau' },
  { name: 'guide-skat', path: '/games/guide?game=skat' },
  { name: 'guide-romme', path: '/games/guide?game=romme', layout: false },
  {
    name: 'guide-doppelkopf',
    path: '/games/guide?game=doppelkopf',
    layout: false,
  },
  { name: 'guide-maumau', path: '/games/guide?game=maumau', layout: false },
  { name: 'kniffel', path: '/games/kniffel' },
  { name: 'mensch', path: '/games/mensch' },
  { name: 'stadtlandfluss', path: '/games/stadtlandfluss' },
  { name: 'galgenmaennchen', path: '/games/galgenmaennchen' },
  {
    name: 'galgenmaennchen-guessed',
    path: '/games/galgenmaennchen',
    drive: guessLetterA,
    layout: false,
  },
];

/**
 * An onboarded English child, copied from `seedContext` in `e2e/games.spec.ts`,
 * with the deck pinned. Pinned because several of these screens deal at random,
 * and a measurement that depends on which word came up would pass or fail by
 * luck; the games spec pins the same seed for the same reason.
 */
async function seedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.localStorage.clear();
    window.localStorage.setItem('onboardingCompleted', 'true');
    window.localStorage.setItem('userName', 'A11yUser');
    window.localStorage.setItem('language', 'en');
    // This sweep pins the frame rather than a word: it measures layout on
    // screens the seeded services do not drive, so it patches `Math.random`
    // where `e2e/games.spec.ts` now writes a seed instead.
    Math.random = () => 0.0000001;
    // Stubbed, not deleted: the voice loader re-renders the tree about once a
    // second in headless Chromium and hides screens behind the churn, and
    // `useReadAloud`'s fallback calls expo-speech, which throws when the
    // property is missing.
    const stub = {
      getVoices: () => [],
      speak: () => {},
      cancel: () => {},
      pause: () => {},
      resume: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      onvoiceschanged: null,
    };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      get: () => stub,
    });
  });
  return context;
}

/** Opens a screen, runs its drive, and lets the entrance animation finish. */
async function visit(page: Page, screen: Screen): Promise<void> {
  await page.goto(screen.path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  if (screen.drive) {
    await screen.drive(page);
    await page.waitForTimeout(500);
  }
}

/* ------------------------------------------------------------------ drives */

/** How many spelling boxes already carry a letter. */
async function placedCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const boxes = document.querySelector('[data-testid="spelling-boxes"]');
    if (!boxes) return 0;
    return Array.from(
      boxes.querySelectorAll('[data-testid^="spelling-box-"]'),
    ).filter((box) => (box.textContent ?? '').trim() !== '').length;
  });
}

/**
 * Places the first letter of the dealt word. The word is read off the study
 * beat, which fills the boxes with it before emptying them, so the tap is never
 * a wrong one and the screen never shakes mid-measurement.
 */
async function placeOneLetter(page: Page): Promise<void> {
  let word = '';
  for (let attempt = 0; attempt < 100 && word === ''; attempt += 1) {
    word = (await page.getByTestId('spelling-boxes').innerText()).replace(
      /\s+/g,
      '',
    );
    if (word === '') await page.waitForTimeout(50);
  }
  expect(word, 'the study beat showed no word to spell').not.toBe('');
  await expect.poll(() => placedCount(page), { timeout: 15000 }).toBe(0);

  const tiles = await page
    .locator('[data-testid^="spelling-tile-"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => ({
        index: Number((node.getAttribute('data-testid') ?? '').split('-')[2]),
        letter: (node.textContent ?? '').trim(),
      })),
    );
  const tile = tiles.find((candidate) => candidate.letter === word[0]);
  expect(tile, `no tile carries the first letter of ${word}`).toBeTruthy();
  if (!tile) return;
  await page.getByTestId(`spelling-tile-${tile.index}`).click({ force: true });
  await expect.poll(() => placedCount(page), { timeout: 10000 }).toBe(1);
  // The state this entry measures is the one where a tile is out of play, so
  // the drive proves it got there instead of assuming it.
  expect(await inactiveCount(page)).toBeGreaterThan(0);
}

/**
 * Switches listening to the hard level, where an option is a gloss card, and
 * makes one pick. The wait covers the beat between a pick and the next word, so
 * the measurement lands on a settled screen rather than mid-advance.
 */
async function pickOnHardLevel(page: Page): Promise<void> {
  await page.getByTestId('level-hard').click({ force: true });
  await expect(page.getByTestId('level-hard')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByTestId('listening-gloss-0')).toBeVisible();
  await page.getByTestId('listening-option-0').click({ force: true });
  await page.waitForTimeout(1800);
}

/**
 * Answers the first grammar item, which is what puts the explanation, the Next
 * control and three out-of-play choices on the screen at once.
 */
async function answerOneItem(page: Page): Promise<void> {
  await page.getByTestId('grammar-choice-0').click({ force: true });
  await expect(page.getByTestId('grammar-next')).toBeVisible();
  expect(await inactiveCount(page)).toBeGreaterThan(0);
}

/** Guesses letter A, which puts that tile out of play for the inactive row. */
async function guessLetterA(page: Page): Promise<void> {
  await page.getByTestId('galgenmaennchen-letter-A').click({ force: true });
  await expect(page.getByTestId('galgenmaennchen-letter-A')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(await inactiveCount(page)).toBeGreaterThan(0);
}

/** What a memory card is called, without the state words either side of it. */
async function cardName(page: Page, index: number): Promise<string> {
  const label =
    (await page
      .getByTestId(`memory-tile-${index}`)
      .getAttribute('aria-label')) ?? '';
  return label.replace(/, .*$/, '');
}

/**
 * Finds one matching pair, so the two matched cards are on the screen as
 * disabled controls. A wrong pair turns itself back over, so each attempt waits
 * that beat out before trying the next card.
 */
async function matchOnePair(page: Page): Promise<void> {
  const hidden = 'Hidden card';
  for (let candidate = 1; candidate < 16; candidate += 1) {
    await page.getByTestId('memory-tile-0').click({ force: true });
    await page.getByTestId(`memory-tile-${candidate}`).click({ force: true });
    await page.waitForTimeout(250);
    const first = await cardName(page, 0);
    if (first !== hidden && first === (await cardName(page, candidate))) {
      expect(await inactiveCount(page)).toBeGreaterThan(0);
      return;
    }
    await page.waitForTimeout(900);
  }
  throw new Error('no matching pair reached the memory board in 15 tries');
}

/** The dame cells a child can press right now, by `testID`. */
async function pressableCells(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid^="dame-cell-"]')).map(
      (node) => node.getAttribute('data-testid') ?? '',
    ),
  );
}

/**
 * Picks a piece up and marks the destination marks the board draws for it.
 *
 * Which circles are new is the whole identification: the discs' own outlines are
 * on the board before the pick and the destinations are added by it, and they
 * are drawn before the outlines, so the count that arrived is the count at the
 * front of the layer. That keeps this free of any colour or geometry of its own,
 * which is the point: a mark measured through a copy of its own hex value proves
 * nothing.
 */
async function markDestinations(
  page: Page,
  piece: string,
): Promise<{ marks: number; ring: boolean }> {
  const before = await page.evaluate(
    () => document.querySelectorAll('[data-testid="dame-board"] circle').length,
  );
  await page.getByTestId(piece).click({ force: true });
  await page.waitForTimeout(200);
  return page.evaluate((previous: number) => {
    const board = document.querySelector('[data-testid="dame-board"]');
    if (!board) return { marks: 0, ring: false };
    const circles = Array.from(board.querySelectorAll('circle'));
    const added = circles.slice(0, Math.max(circles.length - previous, 0));
    added.forEach((circle, index) => {
      circle.setAttribute('data-a11y-marker', String(index));
    });
    // A quiet destination is a filled dot; a capture is a ring with no fill.
    return {
      marks: added.length,
      ring: added.some((circle) => getComputedStyle(circle).fill === 'none'),
    };
  }, before);
}

/** Clears the marks `markDestinations` left behind. */
async function clearMarkers(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const node of document.querySelectorAll('[data-a11y-marker]')) {
      node.removeAttribute('data-a11y-marker');
    }
  });
}

/**
 * Plays the opening until the board offers a capture, leaving the piece picked up
 * so the ring is on the screen. Dame has no randomness, so this is the same game
 * every run, and it throws rather than returning quietly if no capture turns up:
 * a ring that stopped being reachable is exactly the silent skip this file
 * exists to prevent.
 */
async function findCapture(page: Page): Promise<void> {
  for (let move = 0; move < 8; move += 1) {
    for (const piece of await pressableCells(page)) {
      const before = await pressableCells(page);
      const found = await markDestinations(page, piece);
      if (found.ring) {
        expect(found.marks).toBeGreaterThan(0);
        return;
      }
      if (found.marks > 0) {
        const destinations = (await pressableCells(page)).filter(
          (cell) => !before.includes(cell),
        );
        await clearMarkers(page);
        const target = destinations[0];
        expect(target, 'a picked piece offered no destination').toBeTruthy();
        if (!target) return;
        await page.getByTestId(target).click({ force: true });
        // On the bot's turn nothing is pressable, so a board that offers a
        // press again is a board that has handed the turn back.
        await expect
          .poll(() => pressableCells(page).then((cells) => cells.length), {
            timeout: 15000,
          })
          .toBeGreaterThan(1);
        await page.waitForTimeout(300);
        break;
      }
      // A frozen piece: put it down again and try the next one.
      await clearMarkers(page);
      await page.getByTestId(piece).click({ force: true });
      await page.waitForTimeout(120);
    }
  }
  throw new Error('no capture ring appeared within eight moves of Dame');
}

/* -------------------------------------------------------------- page probes */

type Inspection = {
  paint: string;
  label: string;
  text: string;
  inactive: boolean;
  turnedAway: boolean;
  width: number;
  height: number;
  borderWidth: number;
  opacity: number;
};

type Boxes = {
  box: [number, number, number, number];
  descendants: Array<[number, number, number, number]>;
};

/** An element's own computed paint, how strongly it is drawn, and its name. */
function inspect(element: HTMLElement | SVGElement, kind: string): Inspection {
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const testId = element.getAttribute('data-testid');
  const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  let paint = '';
  if (kind === 'text') paint = style.color;
  else if (kind === 'border') paint = style.borderTopColor;
  else paint = style.fill !== 'none' ? style.fill : style.stroke;
  let opacity = 1;
  let node: Element | null = element;
  while (node && node !== document.documentElement) {
    const nodeStyle = getComputedStyle(node);
    opacity *= Number(nodeStyle.opacity || '1');
    if (nodeStyle.display === 'none' || nodeStyle.visibility === 'hidden') {
      opacity = 0;
    }
    node = node.parentElement;
  }
  // A card face turned away is in the DOM with a box and a full opacity, and
  // paints nothing. Its glyphs belong to the other face of the same card, which
  // is measured on its own, so this one is skipped rather than read as an
  // invisible word.
  let turnedAway = false;
  node = element;
  while (node && node !== document.documentElement) {
    const nodeStyle = getComputedStyle(node);
    if (nodeStyle.backfaceVisibility === 'hidden') {
      const matrix = new DOMMatrix(
        nodeStyle.transform === 'none' ? undefined : nodeStyle.transform,
      );
      turnedAway = matrix.m11 < 0;
      break;
    }
    node = node.parentElement;
  }
  return {
    paint,
    label: testId ? `#${testId}` : text.slice(0, 40) || element.tagName,
    text,
    inactive: element.closest('[aria-disabled="true"], [disabled]') !== null,
    turnedAway,
    width: Math.round(box.width),
    height: Math.round(box.height),
    borderWidth: Number.parseFloat(style.borderTopWidth) || 0,
    opacity: Math.round(opacity * 1000) / 1000,
  };
}

/**
 * Hides every glyph on the page, plus the element's own boundary or mark, so the
 * screenshot taken next holds only what is behind them.
 *
 * Every glyph, not just this element's, because react-native-web draws some
 * labels twice inside the same box: the tab bar keeps an active copy and a
 * dimmed copy of each icon and each word, and hiding only the one being measured
 * photographs its twin at exactly the pixels the measurement is about. A
 * neighbour's text bleeding into the box would also be a background nobody
 * meant, so the whole page goes quiet for the one frame.
 */
function hidePaint(element: HTMLElement | SVGElement, kind: string): void {
  const rule = document.createElement('style');
  rule.id = 'a11y-glyph-hider';
  rule.textContent =
    '*, *::before, *::after { color: transparent !important;' +
    ' -webkit-text-fill-color: transparent !important; }';
  document.head.append(rule);
  const saved = { style: element.getAttribute('style'), paint: kind };
  if (kind === 'border') {
    element.style.setProperty('border-color', 'transparent', 'important');
  }
  if (kind === 'mark') {
    element.style.setProperty('fill', 'none', 'important');
    element.style.setProperty('stroke', 'none', 'important');
  }
  (element as unknown as { __a11ySaved?: unknown }).__a11ySaved = saved;
}

/** Puts back whatever `hidePaint` replaced. */
function showPaint(element: HTMLElement | SVGElement): void {
  document.getElementById('a11y-glyph-hider')?.remove();
  const holder = element as unknown as {
    __a11ySaved?: { style: string | null };
  };
  const style = holder.__a11ySaved?.style ?? null;
  if (style === null) element.removeAttribute('style');
  else element.setAttribute('style', style);
  delete holder.__a11ySaved;
}

/** The element's box and its children's boxes, in viewport coordinates. */
function boxesOf(element: HTMLElement | SVGElement): Boxes {
  const rect = (node: Element): [number, number, number, number] => {
    const box = node.getBoundingClientRect();
    return [box.left, box.top, box.right, box.bottom];
  };
  return {
    box: rect(element),
    descendants: Array.from(element.querySelectorAll('*')).map(rect),
  };
}

type Analysis = {
  ratio: number;
  backdrop: string;
  pixels: number;
  painted: number;
};

/**
 * The lowest contrast the mark reaches, over the pixels it is actually drawn on.
 *
 * Two screenshots are compared: one as the screen stands, one with the mark made
 * transparent. A pixel the two disagree about is a pixel carrying the mark, so
 * that is the only place the measurement looks. That is what separates a word
 * from the photograph beside it, the letters of a gap from the sentence they sit
 * in, and a border from the fill it encloses, without any of those needing a
 * threshold of their own. A pixel covered by a child element is skipped: the
 * child is measured as itself.
 *
 * At each of those pixels the mark's own colour, with its alpha and the opacity
 * of the card it sits on folded in, is composited over what is behind and
 * compared with it. The mark's colour may be faint by design (a 0.65 white
 * label, a border at 0.6), and then the ratio says so.
 */
async function analyse(
  _element: HTMLElement | SVGElement,
  arg: {
    shown: string;
    hidden: string;
    paint: string;
    opacity: number;
    boxes: Boxes;
    clip: { x: number; y: number; width: number; height: number };
  },
): Promise<Analysis> {
  const decode = async (png: string) => {
    const response = await fetch(`data:image/png;base64,${png}`);
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('this browser gave no 2d context');
    context.drawImage(bitmap, 0, 0);
    return {
      width: bitmap.width,
      height: bitmap.height,
      data: context.getImageData(0, 0, bitmap.width, bitmap.height).data,
    };
  };
  const shown = await decode(arg.shown);
  const hidden = await decode(arg.hidden);
  const data = hidden.data;
  const width = hidden.width;
  const height = hidden.height;
  const scale = width / Math.max(arg.clip.width, 1);
  const covered = (x: number, y: number) =>
    arg.boxes.descendants.some(([left, top, right, bottom]) => {
      if (right - left < 1 || bottom - top < 1) return false;
      return (
        x >= (left - arg.clip.x) * scale &&
        x <= (right - arg.clip.x) * scale &&
        y >= (top - arg.clip.y) * scale &&
        y <= (bottom - arg.clip.y) * scale
      );
    });

  const numbers = (arg.paint.match(/[0-9.]+/g) ?? []).map(Number);
  const red = numbers[0] ?? 0;
  const green = numbers[1] ?? 0;
  const blue = numbers[2] ?? 0;
  const alpha = (numbers.length > 3 ? numbers[3] ?? 1 : 1) * arg.opacity;

  const channel = (value: number) => {
    const unit = value / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (r: number, g: number, b: number) =>
    0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

  let worst = Number.POSITIVE_INFINITY;
  let backdrop = '';
  let painted = 0;
  for (let index = 0; index < data.length; index += 4) {
    const difference = Math.max(
      Math.abs(shown.data[index] - data[index]),
      Math.abs(shown.data[index + 1] - data[index + 1]),
      Math.abs(shown.data[index + 2] - data[index + 2]),
    );
    // Anything a repaint cannot change is background, not this mark.
    if (difference < 8) continue;
    const pixel = index / 4;
    if (covered(pixel % width, Math.floor(pixel / width))) continue;
    painted += 1;
    const backRed = data[index];
    const backGreen = data[index + 1];
    const backBlue = data[index + 2];
    const front = luminance(
      red * alpha + backRed * (1 - alpha),
      green * alpha + backGreen * (1 - alpha),
      blue * alpha + backBlue * (1 - alpha),
    );
    const back = luminance(backRed, backGreen, backBlue);
    const ratio =
      (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05);
    if (ratio < worst) {
      worst = ratio;
      backdrop = `rgb(${backRed},${backGreen},${backBlue})`;
    }
  }
  return {
    ratio:
      painted === 0 ? Number.POSITIVE_INFINITY : Math.round(worst * 100) / 100,
    backdrop,
    pixels: height * width,
    painted,
  };
}

/**
 * Marks every leaf text element inside a container, and nothing else, so the
 * walk above measures each run of glyphs against its own background rather than
 * a parent's box against its children's.
 */
function markLeafText(element: HTMLElement | SVGElement): number {
  const holders: Element[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const text = node.textContent ?? '';
    // Icons are not words. An icon font's glyph is a private-use code point and a
    // hub card's mark is an emoji, so both carry meaning the way a drawing does,
    // and a drawn mark has a shape no colour contrast rule can speak about.
    const readable =
      text
        .replace(/\p{Extended_Pictographic}/gu, '')
        .replace(/\u200D/gu, '')
        .replace(/\uFE0F/gu, '')
        .replace(/[\s\u{E000}-\u{F8FF}]/gu, '') !== '';
    const parent = node.parentElement;
    if (readable && parent && !holders.includes(parent)) holders.push(parent);
    node = walker.nextNode();
  }
  for (const [index, holder] of holders.entries()) {
    holder.setAttribute('data-a11y-target', String(index));
  }
  return holders.length;
}

type InactiveControl = { label: string; opacity: number };

/** Every control that is out of play, with how strongly it is drawn. */
function readInactive(): InactiveControl[] {
  const found: InactiveControl[] = [];
  for (const control of Array.from(
    document.querySelectorAll('[aria-disabled="true"], [disabled]'),
  )) {
    const box = control.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    let opacity = 1;
    let node: Element | null = control;
    while (node && node !== document.documentElement) {
      const style = getComputedStyle(node);
      opacity *= Number(style.opacity || '1');
      if (style.display === 'none' || style.visibility === 'hidden')
        opacity = 0;
      node = node.parentElement;
    }
    const testId = control.getAttribute('data-testid');
    const text = (control.textContent ?? '').replace(/\s+/g, ' ').trim();
    found.push({
      label: testId ? `#${testId}` : text.slice(0, 40) || 'unnamed control',
      opacity: Math.round(opacity * 1000) / 1000,
    });
  }
  return found;
}

type LayoutControl = {
  name: string;
  top: number;
  bottom: number;
  right: number;
  drawn: boolean;
};

type Layout = {
  tabTop: number;
  tabBottom: number;
  viewport: number;
  viewportHeight: number;
  scrollWidth: number;
  controls: LayoutControl[];
};

/** Where everything sits, and how wide the page insists on being. */
function readLayout(): Layout | null {
  const bar = document.querySelector('[role="tablist"]');
  if (!bar) return null;
  const controls: LayoutControl[] = [];
  for (const node of Array.from(
    document.querySelectorAll(
      '[role="button"], [role="tab"], a, [tabindex="0"]',
    ),
  )) {
    if (node.closest('[role="tablist"]') !== null) continue;
    const box = node.getBoundingClientRect();
    const testId = node.getAttribute('data-testid');
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    controls.push({
      name: testId ? `#${testId}` : text.slice(0, 30) || 'unnamed control',
      top: Math.round(box.top),
      bottom: Math.round(box.bottom),
      right: Math.round(box.right),
      drawn: box.width > 0 && box.height > 0,
    });
  }
  const barBox = bar.getBoundingClientRect();
  return {
    tabTop: Math.round(barBox.top),
    tabBottom: Math.round(barBox.bottom),
    viewport: window.innerWidth,
    viewportHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    controls,
  };
}

/** Scrolls every scroll container to its end, so the last row can be checked. */
function scrollToEnd(): void {
  for (const node of Array.from(
    document.querySelectorAll<HTMLElement>('div'),
  )) {
    if (node.scrollHeight > node.clientHeight + 2) {
      node.scrollTop = node.scrollHeight;
    }
  }
}

type Fit = {
  tabTop: number;
  viewport: number;
  viewportHeight: number;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  /** True when the shell's body is taller than the room it has. */
  scrollable: boolean;
  /** The element that reaches lowest in the shell, and how low. */
  lowest: { name: string; bottom: number };
  board: number | null;
};

/**
 * How one screen sits in one window before anything has been touched, with no
 * scrolling: how much the shell's body overflows by, where the tab bar starts,
 * and where the board and the lowest thing in the shell end.
 *
 * The shell is found by walking up from the back row to the first ancestor that
 * can scroll, rather than by class name: the frame is a React Native
 * `ScrollView`, and which div carries `overflow-y` is the renderer's business.
 * `null` means there is no tab bar or no back row, which is a screen this file
 * has no business measuring.
 */
function readFit(boardTestId: string): Fit | null {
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

  let lowest: { name: string; bottom: number } | null = null;
  for (const node of Array.from(
    shell.querySelectorAll('[data-testid], [role="button"]'),
  )) {
    if (node.closest('[role="tablist"]') !== null) continue;
    const box = node.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if (lowest !== null && box.bottom <= lowest.bottom) continue;
    const testId = node.getAttribute('data-testid');
    lowest = {
      name: testId ?? `role:${node.getAttribute('role')}`,
      bottom: Math.round(box.bottom),
    };
  }
  // A shell with nothing in it would make every control check below vacuous,
  // so it fails the run instead.
  if (lowest === null) {
    throw new Error('the shell holds nothing to measure');
  }

  const barBox = bar.getBoundingClientRect();
  const drawn = document.querySelector(`[data-testid="${boardTestId}"]`);
  return {
    tabTop: Math.round(barBox.top),
    viewport: window.innerWidth,
    viewportHeight: window.innerHeight,
    scrollTop: Math.round(shell.scrollTop),
    scrollHeight: shell.scrollHeight,
    clientHeight: shell.clientHeight,
    scrollable: shell.scrollHeight > shell.clientHeight + 2,
    lowest,
    board: drawn ? Math.round(drawn.getBoundingClientRect().bottom) : null,
  };
}

/* ------------------------------------------------------------------ helpers */

async function inactiveCount(page: Page): Promise<number> {
  return page.evaluate(readInactive).then((controls) => controls.length);
}

type Measured = {
  label: string;
  text: string;
  ratio: number;
  backdrop: string;
  paint: string;
  opacity: number;
};

/**
 * One element against what is behind it, taken only where it is drawn.
 *
 * The answer is the lowest ratio among the pixels the element paints, so a word
 * is measured against the photograph beside it and not against the whole card,
 * and a border against the pixels it separates rather than against a light
 * corner it never reaches. The background comes from a second screenshot with
 * the mark made transparent, which is why a gradient, a translucent fill or a
 * photo needs no special case.
 *
 * Three things are skipped, each for a reason stated where it happens: an
 * element inside an out-of-play control (WCAG 1.4.3 exempts inactive
 * components, and rule 3 holds those to looking inactive instead), a card face
 * turned away (it is in the DOM and paints nothing), and an element that paints
 * no pixel at all.
 */
async function measure(
  page: Page,
  target: Locator,
  kind: Kind,
): Promise<Measured | null> {
  const meta = await target.evaluate(inspect, kind);
  if (meta.inactive || meta.turnedAway) return null;
  if (meta.width < 1 || meta.height < 1) return null;
  if (kind === 'border' && meta.borderWidth < 1) return null;
  if (/^(none|transparent)$/.test(meta.paint)) return null;

  await target.scrollIntoViewIfNeeded().catch(() => {});
  const boxes = await target.evaluate(boxesOf);
  const viewport = page.viewportSize() ?? { width: 390, height: 844 };
  const [rawLeft, rawTop, rawRight, rawBottom] = boxes.box;
  const left = Math.max(0, Math.floor(rawLeft) - 2);
  const top = Math.max(0, Math.floor(rawTop) - 2);
  const width = Math.min(viewport.width, Math.ceil(rawRight) + 2) - left;
  const height = Math.min(viewport.height, Math.ceil(rawBottom) + 2) - top;
  if (width < 1 || height < 1) return null;
  const clip = { x: left, y: top, width, height };

  const shown = await page.screenshot({ clip, animations: 'disabled' });
  await target.evaluate(hidePaint, kind);
  let hidden: Buffer;
  try {
    hidden = await page.screenshot({ clip, animations: 'disabled' });
  } finally {
    await target.evaluate(showPaint);
  }
  const result = await target.evaluate(analyse, {
    shown: shown.toString('base64'),
    hidden: hidden.toString('base64'),
    paint: meta.paint,
    opacity: meta.opacity,
    boxes,
    clip,
  });
  if (result.painted === 0) return null;
  return {
    label: meta.label,
    text: meta.text,
    ratio: result.ratio,
    backdrop: result.backdrop,
    paint: meta.paint,
    opacity: meta.opacity,
  };
}

/** Resolves one row to the elements it names. A row that matches nothing fails. */
async function targetsOf(
  page: Page,
  row: Row,
): Promise<{ matched: number; list: Locator[] }> {
  const matched = page.locator(row.selector);
  const count = await matched.count();
  expect(
    count,
    `${row.screen}: the table names "${row.selector}" for ${row.kind}, and ` +
      'nothing on the screen matches it any more. Rename the row or fix the ' +
      'screen: a selector that stopped matching must never pass.',
  ).toBeGreaterThan(0);
  if (row.kind !== 'text') {
    return {
      matched: count,
      list: Array.from({ length: count }, (_unused, index) =>
        matched.nth(index),
      ),
    };
  }
  await page.evaluate(() => {
    for (const node of document.querySelectorAll('[data-a11y-target]')) {
      node.removeAttribute('data-a11y-target');
    }
  });
  for (let index = 0; index < count; index += 1) {
    await matched.nth(index).evaluate(markLeafText);
  }
  return {
    matched: count,
    list: await page.locator('[data-a11y-target]').all(),
  };
}

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
];

/**
 * The five shapes the fit test holds the games to: the two above, then the three
 * that were over the fold before the boards started reading the window's
 * height. 390x844 is the reference phone, 375x667 a small one where two control
 * buttons wrap, 1280x720 the laptop shape that was 127 px over, 1024x768 the
 * tablet shape that was 79 px over, and 1280x600 the shortest window in the set:
 * at 490 px of room a 510 px board cannot fit however wide the window is, which
 * is the case the memory board's percentage widths kept passing because no entry
 * here was short enough to catch it.
 */
const FIT_VIEWPORTS = [
  { width: 390, height: 844 }, // the reference phone
  { width: 375, height: 667 }, // a small phone, where two control buttons wrap
  { width: 1280, height: 720 }, // the laptop shape, 127 px over before the fix
  { width: 1024, height: 768 }, // the tablet shape, 79 px over
  { width: 1280, height: 600 }, // a short laptop window, 490 px of room
];

/**
 * Each game's board by name. Every one of these has to exist: a screen that
 * stops drawing its board fails the fit test by name rather than measuring
 * nothing and passing.
 */
const FIT_BOARDS: Record<string, string> = {
  memory: 'memory-board',
  words: 'words-board',
  puzzle: 'puzzle-board',
  spelling: 'spelling-board',
  listening: 'listening-board',
  grammar: 'grammar-board',
  dame: 'dame-board',
  skat: 'skat-table',
  romme: 'romme-table',
  doppelkopf: 'doppelkopf-table',
  maumau: 'maumau-table',
  kniffel: 'kniffel-sheet',
  mensch: 'mensch-board',
  stadtlandfluss: 'slf-form',
  galgenmaennchen: 'galgenmaennchen-board',
};

/* -------------------------------------------------------------------- tests */

test.describe('games accessibility', () => {
  for (const screen of SCREENS) {
    test(`${screen.name}: text and marks clear their contrast floor`, async ({
      browser,
    }) => {
      test.setTimeout(300000);
      const context = await seedContext(browser);
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      try {
        await visit(page, screen);
        const findings: Measured[] = [];
        for (const row of ROWS.filter(
          (entry) => entry.screen === screen.name,
        )) {
          if (row.kind === 'inactive') continue;
          const { list } = await targetsOf(page, row);
          expect(
            list.length,
            `${screen.name}: "${row.selector}" is on the screen but holds no ` +
              'readable text, so this row would measure nothing',
          ).toBeGreaterThan(0);
          for (const target of list) {
            const result = await measure(page, target, row.kind);
            if (!result) continue;
            const floor = row.kind === 'text' ? TEXT_MIN : MARK_MIN;
            if (result.ratio < floor) findings.push(result);
          }
        }
        expect(
          findings,
          `${screen.name} draws something under its contrast floor (text ` +
            `${TEXT_MIN}:1, marks ${MARK_MIN}:1). Each line is the lowest ` +
            "ratio inside that element's own box, against the rendered pixel " +
            'at which it was taken:\n' +
            findings
              .map(
                (finding) =>
                  `  ${finding.ratio}:1 on ${finding.backdrop}  ` +
                  `${finding.paint} at opacity ${finding.opacity}  ` +
                  `${finding.label} "${finding.text.slice(0, 40)}"`,
              )
              .join('\n'),
        ).toEqual([]);
      } finally {
        await context.close();
      }
    });

    test(`${screen.name}: no control out of play still looks live`, async ({
      browser,
    }) => {
      test.setTimeout(120000);
      const context = await seedContext(browser);
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      try {
        await visit(page, screen);
        // The rows name the controls this screen is expected to put out of play,
        // so a screen that quietly stopped disabling them fails here rather than
        // reporting an empty list of offenders.
        for (const row of ROWS.filter(
          (entry) => entry.screen === screen.name && entry.kind === 'inactive',
        )) {
          const matched = page.locator(row.selector);
          const count = await matched.count();
          expect(
            count,
            `${screen.name}: the table names "${row.selector}" as out of play ` +
              'and nothing matches it any more',
          ).toBeGreaterThan(0);
          const states = await matched.evaluateAll((nodes) =>
            nodes.map(
              (node) =>
                node.getAttribute('aria-disabled') === 'true' ||
                node.hasAttribute('disabled'),
            ),
          );
          expect(
            states,
            `${screen.name}: every "${row.selector}" must be aria-disabled or ` +
              'disabled',
          ).toEqual(states.map(() => true));
        }

        const offenders = (await page.evaluate(readInactive)).filter(
          (control) => control.opacity >= INACTIVE_MAX_OPACITY,
        );
        expect(
          offenders,
          `${screen.name} leaves a control out of play while drawing it at ` +
            `${INACTIVE_MAX_OPACITY} opacity or more, which is the shape that ` +
            'shipped three times: dim it or take it out of the layout.\n' +
            offenders
              .map((control) => `  opacity ${control.opacity} ${control.label}`)
              .join('\n'),
        ).toEqual([]);
      } finally {
        await context.close();
      }
    });

    if (screen.layout === false) continue;

    test(`${screen.name}: nothing scrolls sideways or hides under the tab bar`, async ({
      browser,
    }) => {
      test.setTimeout(120000);
      const context = await seedContext(browser);
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      try {
        for (const viewport of VIEWPORTS) {
          await page.setViewportSize(viewport);
          await page.goto(screen.path, { waitUntil: 'domcontentloaded' });
          await page.waitForTimeout(2000);
          const where = `${screen.name} at ${viewport.width}x${viewport.height}`;
          const states = ['at rest', 'scrolled to the end'];

          /**
           * Two readings per viewport, and a control has to clear the tab bar in
           * one of them. That is the honest shape of the trap the level picker
           * introduced: a control whose middle ends up behind the tab bar, so
           * the tap a child aims at lands on a tab. A long list legitimately has
           * its last card cut by the bar at rest; what it must never have is a
           * control that is behind the bar with no scroll position that rescues
           * it, which is what the second reading catches, and what the 90 px of
           * bottom padding exists to prevent.
           */
          const clears = new Map<string, { rest: boolean; end: boolean }>();
          for (const [index, state] of states.entries()) {
            if (index > 0) {
              await page.evaluate(scrollToEnd);
              await page.waitForTimeout(400);
            }
            const layout = await page.evaluate(readLayout);
            expect(
              layout,
              `${where}: there is no tab bar to measure against`,
            ).not.toBeNull();
            if (!layout) continue;
            expect(
              layout.scrollWidth,
              `${where}, ${state}: the page is ${layout.scrollWidth} px wide ` +
                `in a ${layout.viewport} px viewport, so it scrolls sideways`,
            ).toBeLessThanOrEqual(layout.viewport);
            for (const control of layout.controls) {
              expect(
                control.right,
                `${where}, ${state}: ${control.name} ends at x=` +
                  `${control.right}, past the right edge`,
              ).toBeLessThanOrEqual(layout.viewport + 1);
              const middle = (control.top + control.bottom) / 2;
              const clear =
                middle < 0 ||
                middle < layout.tabTop ||
                middle > layout.viewportHeight;
              const known = clears.get(control.name) ?? {
                rest: false,
                end: false,
              };
              if (index === 0) known.rest = clear;
              else known.end = clear;
              clears.set(control.name, known);
            }
          }
          const stuck = [...clears].filter(
            ([, clear]) => !clear.rest && !clear.end,
          );
          expect(
            stuck,
            `${where}: these controls sit behind the tab bar at every scroll ` +
              'position, so a child cannot reach them:\n' +
              stuck.map(([name]) => `  ${name}`).join('\n'),
          ).toEqual([]);
        }
      } finally {
        await context.close();
      }
    });

    // The hub is fifteen cards in a list and is meant to scroll, and the four
    // guides are long scrolling pages, so these are the entries the fit test
    // says nothing about. `dame-capture` never reaches this point: the
    // `layout: false` guard above continued the loop, because it drives the
    // `dame` route and has no layout of its own.
    if (screen.name === 'hub' || screen.name.startsWith('guide-')) continue;

    test(`${screen.name}: fits the window without a scroll`, async ({
      browser,
    }) => {
      test.setTimeout(300000);
      const context = await seedContext(browser);
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const boardSelector = FIT_BOARDS[screen.name];
      try {
        for (const viewport of FIT_VIEWPORTS) {
          await page.setViewportSize(viewport);
          // The arrival state, and the screen's `drive` is deliberately not
          // run. A child sees this frame first, and the fix reserves the room a
          // later state adds, so a board that only fits once something has been
          // tapped is a board that starts over the fold.
          await page.goto(screen.path, { waitUntil: 'domcontentloaded' });
          await page.waitForTimeout(2000);
          const where = `${screen.name} at ${viewport.width}x${viewport.height}`;
          const fit = await page.evaluate(readFit, boardSelector);
          expect(
            fit,
            `${where}: no tab bar, back row or scrolling shell to measure in`,
          ).not.toBeNull();
          if (!fit) continue;

          // Every game in this section is sized from both dimensions of the
          // window, so the body it draws has to end inside the fold at every
          // shape above. This is the assertion the old layout test cannot make:
          // that one lets a control sit under the tab bar as long as scrolling
          // rescues it, which is how spelling shipped 25 px over at 390x844.
          const overflow = fit.scrollHeight - fit.clientHeight;
          expect(
            fit.scrollable,
            `${where}: the shell's body is ${overflow} px past the fold, so ` +
              'the game needs a scroll. Lowest control: ' +
              fit.lowest.name,
          ).toBe(false);

          // A body that fits can still be drawn already scrolled, which puts a
          // board nobody placed under the eye and hides the top row.
          expect(
            fit.scrollTop,
            `${where}: the screen arrives scrolled ${fit.scrollTop} px from ` +
              'the top, so a child does not see the game from its first frame',
          ).toBe(0);

          expect(
            fit.board,
            `${where}: ${boardSelector} is not drawn, so nothing was measured`,
          ).not.toBeNull();

          // The board itself has to end above the tab bar: a board is the thing
          // a child taps, and its last row is the row that was cut.
          expect(
            fit.board,
            `${where}: ${boardSelector} ends at y=${fit.board} and the tab ` +
              `bar starts at y=${fit.tabTop}, so the bottom of the board is ` +
              'under the bar',
          ).toBeLessThanOrEqual(fit.tabTop + 1);

          // And so has whatever reaches lowest in the shell, not just a control
          // and not just the board: the bar is absolute, so anything below its
          // top edge takes a tap meant for the game and opens a tab instead.
          expect(
            fit.lowest.bottom,
            `${where}: ${fit.lowest.name} ends at y=${fit.lowest.bottom} and ` +
              `the tab bar starts at y=${fit.tabTop}, so a tap aimed at it ` +
              'lands on a tab',
          ).toBeLessThanOrEqual(fit.tabTop + 1);
        }
      } finally {
        await context.close();
      }
    });
  }
});
