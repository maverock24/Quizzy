import fs from 'fs';
import path from 'path';

import {
  CARD_ASPECT,
  cardWidthFor,
  fanAngleFor,
  liftFor,
  overlapStepFor,
  trickWidthFor,
} from '../games/cardLayout';

describe('cardLayout', () => {
  it('cardWidthFor splits the available width across the visible cards', () => {
    expect(cardWidthFor(300, 5)).toBeGreaterThan(0);
    expect(cardWidthFor(300, 5)).toBeLessThanOrEqual(300 / 5);
    expect(cardWidthFor(300, 5)).toBeGreaterThanOrEqual(300 / 5 - 6);
    expect(cardWidthFor(300, 5)).toBeLessThan(cardWidthFor(300, 4));
    expect(cardWidthFor(600, 5)).toBeGreaterThan(cardWidthFor(300, 5));
  });

  it('cardWidthFor never goes below one pixel', () => {
    expect(cardWidthFor(0, 5)).toBe(1);
    expect(cardWidthFor(3, 10)).toBe(1);
    expect(cardWidthFor(-100, 4)).toBe(1);
  });

  it('overlapStepFor keeps every card inside the available width', () => {
    const cases = [
      [20, 16, 300],
      [24, 13, 350],
      [10, 40, 300],
    ];

    for (const [cardWidth, count, availableWidth] of cases) {
      const step = overlapStepFor(cardWidth, count, availableWidth);
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThanOrEqual(cardWidth);
      expect((count - 1) * step + cardWidth).toBeLessThanOrEqual(
        availableWidth,
      );
    }

    expect(overlapStepFor(40, 1, 300)).toBe(40);
    expect(overlapStepFor(40, 0, 300)).toBe(40);
  });

  it('fanAngleFor is zero for a single card and symmetric around the middle', () => {
    expect(fanAngleFor(0, 1)).toBe(0);

    const count = 7;
    for (let index = 0; index < count; index += 1) {
      expect(fanAngleFor(index, count)).toBeCloseTo(
        -fanAngleFor(count - 1 - index, count),
        10,
      );
    }
    expect(fanAngleFor(3, count)).toBeCloseTo(0, 10);
    const sum = Array.from({ length: count }, (_, index) =>
      fanAngleFor(index, count),
    ).reduce((total, angle) => total + angle, 0);
    expect(sum).toBeCloseTo(0, 10);
  });

  it('fanAngleFor stays inside five degrees for a fourteen-card hand', () => {
    const count = 14;
    for (let index = 0; index < count; index += 1) {
      expect(Math.abs(fanAngleFor(index, count))).toBeLessThanOrEqual(5);
    }
    expect(fanAngleFor(0, count)).toBeLessThan(0);
    expect(fanAngleFor(count - 1, count)).toBeGreaterThan(0);
    expect(fanAngleFor(0, count)).toBeCloseTo((0.5 / count - 0.5) * 2 * 5, 10);
  });

  it('liftFor scales with card width and is never zero', () => {
    expect(liftFor(0)).toBe(2);
    expect(liftFor(5)).toBe(2);
    expect(liftFor(25)).toBe(3);
    expect(liftFor(100)).toBe(12);
    expect(liftFor(200)).toBeGreaterThan(liftFor(100));
    expect(liftFor(1)).toBeGreaterThanOrEqual(2);
  });

  it('trickWidthFor is smaller than a five-card hand width at the same width', () => {
    for (const width of [100, 200, 350, 510, 1024]) {
      expect(trickWidthFor(width)).toBeGreaterThan(0);
      expect(trickWidthFor(width)).toBeLessThan(cardWidthFor(width, 5));
    }
  });

  it('no geometry function mutates its arguments', () => {
    const args = [300, 5, 40, 6, 2, 240];
    const before = [...args];
    const [availableWidth, count, cardWidth, handCount, index, side] = args;

    cardWidthFor(availableWidth, count);
    overlapStepFor(cardWidth, handCount, availableWidth);
    fanAngleFor(index, count);
    liftFor(cardWidth);
    trickWidthFor(side);

    expect(args).toEqual(before);
  });

  it('CARD_ASPECT is the measured ratio of the fetched deck', () => {
    const svg = fs.readFileSync(
      path.join(__dirname, '../../components/games/cards/art/as.svg'),
      'utf8',
    );
    const match = svg.match(
      /viewBox="(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?) (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/,
    );
    expect(match).not.toBeNull();

    const width = Number(match[3]);
    const height = Number(match[4]);
    expect(Math.abs(CARD_ASPECT - width / height)).toBeLessThan(0.01);
    expect(Number(CARD_ASPECT.toFixed(4))).toBe(0.7143);
  });
});
