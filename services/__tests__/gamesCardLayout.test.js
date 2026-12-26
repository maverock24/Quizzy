import fs from 'fs';
import path from 'path';

import {
  CARD_ASPECT,
  cardWidthFor,
  fanAngleFor,
  handCardWidthFor,
  handGeometryFor,
  handRowsFor,
  liftFor,
  overlapStepFor,
  peekCardSizeFor,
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

  it('handCardWidthFor scales with the phone width between 64 and 92', () => {
    expect(handCardWidthFor(350)).toBe(70);
    expect(handCardWidthFor(335)).toBe(67);
    expect(handCardWidthFor(510)).toBe(92);
    expect(handCardWidthFor(200)).toBe(64);
    expect(handCardWidthFor(40)).toBe(40);
    expect(handCardWidthFor(0)).toBe(1);
    expect(handCardWidthFor(Number.NaN)).toBe(1);
  });

  it('handRowsFor overlaps by a readable strip and keeps every row inside the width', () => {
    const setups = [
      [70, 350],
      [67, 335],
    ];

    for (const [cardWidth, availableWidth] of setups) {
      for (const count of [5, 7, 10, 12, 14]) {
        const plan = handRowsFor(cardWidth, count, availableWidth);
        expect(plan.step).toBeGreaterThan(0);
        expect(plan.step).toBeGreaterThanOrEqual(Math.floor(cardWidth * 0.6));
        expect(plan.step).toBeLessThanOrEqual(Math.floor(cardWidth * (2 / 3)));
        expect(cardWidth + (plan.perRow - 1) * plan.step).toBeLessThanOrEqual(
          availableWidth,
        );
        expect(plan.rows * plan.perRow).toBeGreaterThanOrEqual(count);
      }
    }
  });

  it('handRowsFor splits into two rows when one row cannot hold the hand', () => {
    expect(handRowsFor(70, 5, 350)).toMatchObject({ rows: 1, perRow: 5 });
    expect(handRowsFor(70, 8, 350)).toMatchObject({
      rows: 2,
      perRow: 4,
      step: 46,
    });
    expect(handRowsFor(64, 12, 510)).toMatchObject({
      rows: 1,
      perRow: 12,
      step: 40,
    });
    expect(handRowsFor(70, 14, 350)).toMatchObject({
      rows: 2,
      perRow: 7,
      step: 46,
    });
  });

  it('handGeometryFor keeps the 64 px floor on the phone and reserves the table', () => {
    const phone = handGeometryFor(350, 10, 734 - 224);
    expect(phone.cardWidth).toBe(70);
    expect(phone.rows).toBe(2);
    expect(phone.height).toBe(217);
    expect(734 - 224 - phone.height).toBe(293);

    const tight = handGeometryFor(335, 12, 557 - 332);
    expect(tight.cardWidth).toBe(67);
    expect(tight.rows).toBe(2);
    expect(tight.height).toBe(209);
    expect(557 - 332 - tight.height).toBe(16);
  });

  it('handGeometryFor shrinks below the floor only when the height budget cannot hold it', () => {
    const short = handGeometryFor(510, 12, 490 - 332);
    expect(short.cardWidth).toBe(66);
    expect(short.rows).toBe(1);
    expect(short.height).toBe(109);
    expect(490 - 332 - short.height).toBe(49);

    const tall = handGeometryFor(510, 12, 610 - 332);
    expect(tall.cardWidth).toBe(74);
    expect(tall.rows).toBe(2);
    expect(tall.height).toBe(230);
    expect(610 - 332 - tall.height).toBe(48);
  });

  it('peekCardSizeFor fits the enlarged card inside the shell height', () => {
    const phone = peekCardSizeFor(350, 734);
    expect(phone).toEqual({ width: 273, height: 383 });
    expect(phone.height + 160).toBeLessThanOrEqual(734);

    expect(peekCardSizeFor(335, 557)).toEqual({ width: 261, height: 366 });

    const empty = peekCardSizeFor(0, 0);
    expect(empty.width).toBeGreaterThan(0);
    expect(empty.height).toBeGreaterThan(0);
  });
});
