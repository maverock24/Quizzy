import {
  isTypedAnswer,
  judgeAnswer,
  needsSelfCheck,
  normalizeAnswer,
} from '../answerMode';

describe('isTypedAnswer', () => {
  it('accepts a plain integer', () => {
    expect(isTypedAnswer('19')).toBe(true);
  });

  it('accepts a negative integer', () => {
    expect(isTypedAnswer('-4')).toBe(true);
  });

  it('accepts an integer with surrounding whitespace', () => {
    expect(isTypedAnswer(' 42 ')).toBe(true);
  });

  it('rejects a dot decimal', () => {
    expect(isTypedAnswer('3.5')).toBe(false);
  });

  it('rejects a comma decimal', () => {
    expect(isTypedAnswer('3,5')).toBe(false);
  });

  it('rejects a dot thousands separator', () => {
    expect(isTypedAnswer('1.000')).toBe(false);
  });

  it('rejects a comma thousands separator', () => {
    expect(isTypedAnswer('10,000')).toBe(false);
  });

  it('rejects a number with a unit', () => {
    expect(isTypedAnswer('120 Minuten')).toBe(false);
  });

  it('rejects a clock time', () => {
    expect(isTypedAnswer('12:15 Uhr')).toBe(false);
  });

  it('rejects a fraction', () => {
    expect(isTypedAnswer('3/4')).toBe(false);
  });

  it('rejects a word', () => {
    expect(isTypedAnswer('dreißig')).toBe(false);
  });

  it('rejects a trailing minus', () => {
    expect(isTypedAnswer('5-')).toBe(false);
  });

  it('rejects a doubled minus', () => {
    expect(isTypedAnswer('--5')).toBe(false);
  });

  it('rejects a bare minus', () => {
    expect(isTypedAnswer('-')).toBe(false);
  });

  it('rejects an empty answer', () => {
    expect(isTypedAnswer('')).toBe(false);
  });
});

describe('judgeAnswer', () => {
  it('is right on an exact match', () => {
    expect(judgeAnswer('Paris', 'Paris')).toBe(true);
  });

  it('ignores case', () => {
    expect(judgeAnswer('Paris', 'pARIS')).toBe(true);
  });

  it('ignores surrounding space', () => {
    expect(judgeAnswer('Paris', '  Paris  ')).toBe(true);
  });

  it('trims the stored answer', () => {
    // A stored answer with padding used to be unmatched against its own text.
    expect(judgeAnswer('  Paris ', 'Paris')).toBe(true);
  });

  it('refuses an empty input', () => {
    expect(judgeAnswer('Paris', '')).toBe(false);
  });

  it('refuses a whitespace-only input', () => {
    expect(judgeAnswer('Paris', '   ')).toBe(false);
  });

  it('refuses an empty stored answer', () => {
    expect(judgeAnswer('', 'Paris')).toBe(false);
  });

  it('refuses two blank sides, which the old comparison called a match', () => {
    // Both sides normalised to '', so trim-and-lowercase said they agreed.
    expect(judgeAnswer('', '')).toBe(false);
    expect(judgeAnswer('   ', '   ')).toBe(false);
    expect(judgeAnswer(' ', '')).toBe(false);
  });

  it('refuses a non-string on either side', () => {
    for (const value of [undefined, null, 7, {}, ['Paris']]) {
      expect(judgeAnswer(value, 'Paris')).toBe(false);
      expect(judgeAnswer('Paris', value)).toBe(false);
    }
  });

  it('keeps a diacritic significant', () => {
    expect(judgeAnswer('München', 'Munchen')).toBe(false);
  });

  it('compares an identical accented string as equal', () => {
    expect(judgeAnswer('München', 'münchen')).toBe(true);
  });

  it('does not fold internal whitespace', () => {
    expect(judgeAnswer('New  York', 'New York')).toBe(false);
  });

  it('does not ignore punctuation', () => {
    expect(judgeAnswer('Paris.', 'Paris')).toBe(false);
  });

  it('compares a plain integer numerically', () => {
    expect(judgeAnswer('007', '7')).toBe(true);
    expect(judgeAnswer('7', '007')).toBe(true);
    expect(judgeAnswer('-0', '0')).toBe(true);
  });

  it('does not compare a non-integer numerically', () => {
    // `Number('3/4')` is NaN, so a typed-style conversion would say nothing
    // useful; the string compare is the honest answer.
    expect(judgeAnswer('3/4', '0.75')).toBe(false);
    expect(judgeAnswer('1.000', '1000')).toBe(false);
  });

  it('agrees with normalizeAnswer on a matrix of value pairs', () => {
    // Every pair here is non-empty and not a numeric special case, so the two
    // functions must reach the same verdict. This fails if either drifts.
    const pairs = [
      ['Paris', 'Paris'],
      ['paris', 'Paris'],
      [' Paris', 'Paris'],
      ['Paris ', 'Paris'],
      ['New  York', 'New York'],
      ['New York', 'New\u00a0York'],
      ['Paris.', 'Paris'],
      ['Munchen', 'München'],
      ['M\u00fcnchen', 'Mu\u0308nchen'],
      ['1 000', '1000'],
      ['3/4', '0.75'],
      ['-5', '-5'],
      ['\u22125', '-5'],
      ['  Paris ', 'pARIS '],
    ];

    for (const [correctAnswer, input] of pairs) {
      expect(judgeAnswer(correctAnswer, input)).toBe(
        normalizeAnswer(correctAnswer) === normalizeAnswer(input),
      );
    }
    // A table that only ever agreed on `true` would prove nothing.
    const verdicts = pairs.map(([correctAnswer, input]) =>
      judgeAnswer(correctAnswer, input),
    );
    expect(verdicts).toContain(true);
    expect(verdicts).toContain(false);
  });
});

describe('needsSelfCheck', () => {
  it('a paraphrase of a prose answer asks for a self-check', () => {
    expect(needsSelfCheck('Paris', 'pariss')).toBe(true);
    // The same pair the judge refuses: the question is only asked where the
    // judge has already said no, so confirming cannot overturn a correct score.
    expect(judgeAnswer('Paris', 'pariss')).toBe(false);
  });

  it('a matching prose answer needs no self-check', () => {
    expect(needsSelfCheck('Paris', ' Paris ')).toBe(false);
  });

  it('an integer item never asks', () => {
    // A plain integer is typeable and comparable, so the judge settles it.
    expect(needsSelfCheck('7', '8')).toBe(false);
  });

  it('an answer that is not a plain integer asks, because the card cannot type it', () => {
    // `3/4` is not typeable as a number and `0.75` is not the same string, so
    // the judge cannot tell a miss from a rewording. `1.000` reached through a
    // decimal is the same case, not a gap.
    expect(needsSelfCheck('3/4', '0.75')).toBe(true);
    expect(needsSelfCheck('1.000', '1000')).toBe(true);
  });
});
