import {
  ACCENTS,
  boardSideFor,
  contentHeight,
  tileSideFor,
  widthTileSideFor,
} from '../theme';
import { GAME_IDS } from '../../../services/games/gameProgress';

/**
 * Every number here is a literal, never the constant that produces it: a test
 * that asks `contentHeight(h)` to equal `h - SHELL_PADDING -
 * CONTENT_BOTTOM_PADDING` passes for any value of those tokens, including the
 * wrong one. 844 x 844 is the phone the games are measured on, 720 is the short
 * window the width-only boards ran off the bottom of, and 1280 x 720 is where
 * `SHELL_MAX_WIDTH` stops the width budget moving while the height budget keeps
 * shrinking.
 *
 * The `chrome` values are the ones the screens declare, copied here so a change
 * to one of them is visible as a failing case rather than passing quietly: 102
 * is the puzzle (back row, HUD and scoreboard), 300 the listening screen (its
 * back row, level picker, HUD, word line, sound note and two control rows) and
 * 181 Dame (back row, rules, HUD and hint). The Playwright fit test is what
 * holds the screens to those numbers; this file only holds the arithmetic.
 */

describe('contentHeight', () => {
  it('leaves a 844 px window 734 px, once the padding and the tab bar are paid', () => {
    expect(contentHeight(844)).toBe(734);
  });

  it('gives a window too short to hold anything 1 px rather than a negative', () => {
    expect(contentHeight(60)).toBe(1);
  });
});

describe('widthTileSideFor', () => {
  it('splits the 350 px content width into four 83 px tiles and their gaps', () => {
    expect(widthTileSideFor(390, 6, 4)).toBe(83);
  });
});

describe('tileSideFor', () => {
  it('is the width budget on the phone, where it is the smaller one', () => {
    const side = tileSideFor({
      windowWidth: 390,
      windowHeight: 844,
      gap: 6,
      columns: 4,
      rows: 4,
      chrome: 102,
    });

    expect(side).toBe(83);
  });

  it('is the height budget on a 720 px window, where the width budget no longer fits', () => {
    const side = tileSideFor({
      windowWidth: 1280,
      windowHeight: 720,
      gap: 6,
      columns: 4,
      rows: 4,
      chrome: 102,
    });

    expect(side).toBe(122);
    // 610 is what a 720 px window leaves a game: the board, its gaps and its
    // chrome have to end inside it or the controls go under the tab bar.
    expect(122 * 4 + 6 * 3 + 102).not.toBeGreaterThan(610);
  });

  it('is the height budget for a 2x2 grid at the 550 px content cap', () => {
    const side = tileSideFor({
      windowWidth: 1280,
      windowHeight: 720,
      gap: 8,
      columns: 2,
      rows: 2,
      chrome: 300,
    });

    expect(side).toBe(151);
  });

  it('keeps the listening photos whole on the phone, where the width is the smaller budget', () => {
    const side = tileSideFor({
      windowWidth: 390,
      windowHeight: 844,
      gap: 8,
      columns: 2,
      rows: 2,
      chrome: 300,
    });

    expect(side).toBe(171);
  });

  it('never returns less than 1, however little room a viewport leaves', () => {
    const side = tileSideFor({
      windowWidth: 390,
      windowHeight: 1,
      gap: 6,
      columns: 4,
      rows: 4,
      chrome: 102,
    });

    expect(side).toBe(1);
  });
});

describe('boardSideFor', () => {
  it('takes the height budget at 1280 x 720, where the width is capped at 510', () => {
    expect(boardSideFor(1280, 720, 181)).toBe(429);
  });

  it('keeps the 350 px width budget on the phone, where the height allows more', () => {
    expect(boardSideFor(390, 844, 181)).toBe(350);
  });

  it('never returns less than 1, however little room a viewport leaves', () => {
    expect(boardSideFor(390, 1, 181)).toBe(1);
  });
});

describe('ACCENTS', () => {
  it('has one entry for every GameId and no extra key', () => {
    expect(Object.keys(ACCENTS).sort()).toEqual([...GAME_IDS].sort());
  });

  it('stores six-digit hex colours', () => {
    for (const value of Object.values(ACCENTS)) {
      expect(value).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});
