import { DIE_FACES, pipCentres, rollDice, rollDie } from '../games/dice';
import { randomFromSeed } from '../random';

describe('dice', () => {
  it('rollDie maps 0 to 1 and 0.999 to 6', () => {
    expect(DIE_FACES).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.999)).toBe(6);
    expect(rollDie(() => 0.5)).toBe(4);
  });

  it('rollDie clamps a source that answers 1 or below 0', () => {
    expect(rollDie(() => 1)).toBe(6);
    expect(rollDie(() => -0.5)).toBe(1);
  });

  it('rollDice rolls five dice from the source and consumes five draws', () => {
    const draws = [];
    const source = () => {
      draws.push(draws.length);
      return 0;
    };
    const dice = rollDice(5, source);
    expect(dice).toEqual([1, 1, 1, 1, 1]);
    expect(draws).toHaveLength(5);
  });

  it('rollDice with the same seed returns the same five dice', () => {
    const first = rollDice(5, randomFromSeed(7));
    const second = rollDice(5, randomFromSeed(7));
    expect(first).toEqual(second);
    expect(first).toHaveLength(5);
    expect(first.every((die) => DIE_FACES.includes(die))).toBe(true);
  });

  it('rollDice clamps a non-finite or out-of-range count', () => {
    const source = () => 0.25;
    expect(rollDice(-1, source)).toEqual([]);
    expect(rollDice(Number.NaN, source)).toEqual([]);
    expect(rollDice(Number.POSITIVE_INFINITY, source)).toEqual([]);
    expect(rollDice(99, source)).toHaveLength(5);
    expect(rollDice(2.9, source)).toHaveLength(2);
  });

  it('pipCentres returns 1 to 6 pips, each inside the safe margin', () => {
    for (const value of DIE_FACES) {
      const pips = pipCentres(value);
      expect(pips).toHaveLength(value);
      for (const [x, y] of pips) {
        expect(x).toBeGreaterThanOrEqual(0.15);
        expect(x).toBeLessThanOrEqual(0.85);
        expect(y).toBeGreaterThanOrEqual(0.15);
        expect(y).toBeLessThanOrEqual(0.85);
      }
    }
  });

  it('pipCentres is symmetric about the centre for every value', () => {
    for (const value of DIE_FACES) {
      const pips = pipCentres(value);
      for (const [x, y] of pips) {
        const mirrored = pips.some(
          ([mx, my]) =>
            Math.abs(mx - (1 - x)) < 1e-9 && Math.abs(my - (1 - y)) < 1e-9,
        );
        expect(mirrored).toBe(true);
      }
    }
  });
});
