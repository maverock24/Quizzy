import {
  SLF_CATEGORIES,
  SLF_LETTERS,
  SLF_ROUND_MS,
  SLF_VALID_POINTS,
  drawLetter,
  emptyAnswers,
  normaliseAnswer,
  prefillReview,
  scoreSlf,
  slfDeadline,
  startsWithLetter,
} from '../games/stadtLandFlussRules';
import { remainingSeconds } from '../timedRound';

describe('stadtLandFlussRules', () => {
  it('SLF_CATEGORIES lists the six D8 categories in order', () => {
    expect(SLF_CATEGORIES).toEqual([
      'city',
      'country',
      'river',
      'animal',
      'plant',
      'job',
    ]);
  });

  it('SLF_LETTERS has 26 unique uppercase letters from A to Z', () => {
    expect(SLF_LETTERS).toHaveLength(26);
    expect(new Set(SLF_LETTERS).size).toBe(26);
    expect(SLF_LETTERS.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  });

  it('drawLetter maps 0 to A and 0.999 to Z and clamps a bad source', () => {
    expect(drawLetter(() => 0)).toBe('A');
    expect(drawLetter(() => 0.999)).toBe('Z');
    expect(drawLetter(() => 1)).toBe('Z');
    expect(drawLetter(() => -0.5)).toBe('A');
  });

  it('slfDeadline is now plus ninety seconds', () => {
    expect(SLF_ROUND_MS).toBe(90000);
    expect(slfDeadline(0)).toBe(90000);
    expect(slfDeadline(5000)).toBe(95000);
  });

  it('remainingSeconds reads ninety at the start and zero at the deadline', () => {
    const start = 1234;
    const deadline = slfDeadline(start);
    expect(remainingSeconds(deadline, start)).toBe(90);
    expect(remainingSeconds(deadline, deadline)).toBe(0);
    expect(remainingSeconds(deadline, deadline + 5000)).toBe(0);
  });

  it('normaliseAnswer trims, collapses spaces, lowercases and maps sharp s to ss', () => {
    expect(normaliseAnswer('  GROßE   STADT  ')).toBe('grosse stadt');
    expect(normaliseAnswer('  Straße ')).toBe('strasse');
    expect(normaliseAnswer('New\tYork')).toBe('new york');
  });

  it('normaliseAnswer keeps umlauts apart from plain vowels', () => {
    expect(normaliseAnswer('München')).toBe('münchen');
    expect(normaliseAnswer('MÜNCHEN')).toBe('münchen');
    expect(normaliseAnswer('München')).not.toBe(normaliseAnswer('Munchen'));
  });

  it('startsWithLetter accepts the right initial in either case and rejects another', () => {
    expect(SLF_VALID_POINTS).toBe(10);
    expect(startsWithLetter('Berlin', 'b')).toBe(true);
    expect(startsWithLetter('berlin', 'B')).toBe(true);
    expect(startsWithLetter('Berlin', 'H')).toBe(false);
    expect(startsWithLetter('', 'B')).toBe(false);
  });

  it('emptyAnswers has one empty string per category', () => {
    const answers = emptyAnswers();
    expect(Object.keys(answers).sort()).toEqual([...SLF_CATEGORIES].sort());
    for (const category of SLF_CATEGORIES) {
      expect(answers[category]).toBe('');
    }
    expect(emptyAnswers()).not.toBe(answers);
  });

  it('prefillReview marks filled right-letter answers valid and others invalid', () => {
    const answers = {
      city: 'Berlin',
      country: '',
      river: 'Rhein',
      animal: 'Bär',
      plant: '',
      job: 'Bäcker',
    };
    expect(prefillReview(answers, 'B')).toEqual({
      city: true,
      country: false,
      river: false,
      animal: true,
      plant: false,
      job: true,
    });
    expect(prefillReview(answers, 'r')).toEqual({
      city: false,
      country: false,
      river: true,
      animal: false,
      plant: false,
      job: false,
    });
  });

  it('scoreSlf counts ten per valid non-empty answer and zero for a valid-marked empty field', () => {
    const answers = {
      city: 'Berlin',
      country: '',
      river: 'Rhein',
      animal: 'Bär',
      plant: '',
      job: '',
    };
    expect(
      scoreSlf(answers, {
        city: true,
        country: true,
        river: true,
        animal: false,
        plant: false,
        job: true,
      }),
    ).toBe(20);
    expect(
      scoreSlf(answers, {
        city: false,
        country: false,
        river: false,
        animal: false,
        plant: false,
        job: false,
      }),
    ).toBe(0);
  });

  it('scoreSlf never exceeds sixty', () => {
    const answers = {
      city: 'Berlin',
      country: 'Belgien',
      river: 'Bodensee',
      animal: 'Bär',
      plant: 'Birke',
      job: 'Bäcker',
    };
    const review = {
      city: true,
      country: true,
      river: true,
      animal: true,
      plant: true,
      job: true,
    };
    expect(scoreSlf(answers, review)).toBe(60);
    expect(scoreSlf(emptyAnswers(), review)).toBe(0);
  });
});
