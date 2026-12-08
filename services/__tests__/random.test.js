/**
 * The seed module, and the deal it actually reaches.
 *
 * The point of the module is negative: with no seed the app must draw exactly
 * as it did before, which is why the unpinned cases stub `Math.random` instead
 * of asserting that two draws differ. The point of the seeded cases is that one
 * seed fixes a real deal in `services/quizSession.ts`, not just a helper. The
 * seeded cases also pin the two ways a seed must stop applying: a shipped build
 * ignores the stored key, and clearing the seed removes it.
 */
import {
  RANDOM_SEED_STORAGE_KEY,
  random,
  randomFromSeed,
  setRandomSeed,
  shuffleArray,
} from '../random';
import { dealAnswers, dealQuestions } from '../quizSession';
import { pickWords } from '../games/englishWords';
import { buildDeck } from '../games/memoryDeck';

const QUIZ = {
  name: 'Seeded',
  questions: [
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
  ].map((text) => ({
    question: `${text}?`,
    answer: text,
    answers: [{ answer: text }, { answer: `${text} but wrong` }],
    explanation: '',
  })),
};

const texts = (deal) => deal.map((dealt) => dealt.ref.text);

const expectedOrder = (seed) =>
  shuffleArray(
    QUIZ.questions.map((question) => question.question),
    randomFromSeed(seed),
  );

/**
 * A stand-in for `window.localStorage` that answers like the real one. A fresh
 * map per call, so one case's key cannot leak into the next, and `written` is
 * how a case checks what the module removed rather than what it read.
 */
const fakeStorage = (entries = []) => {
  const written = new Map(entries);
  return {
    written,
    localStorage: {
      getItem: (key) => (written.has(key) ? written.get(key) : null),
      setItem: (key, value) => written.set(key, String(value)),
      removeItem: (key) => written.delete(key),
    },
  };
};

const originalWindow = global.window;

afterEach(() => {
  // The module remembers its resolved source, so a test that pinned it has to
  // hand the source back or every later file in this process inherits the seed.
  setRandomSeed(null);
  if (originalWindow === undefined) {
    delete global.window;
  } else {
    global.window = originalWindow;
  }
  jest.restoreAllMocks();
});

describe('randomFromSeed', () => {
  it('gives the same stream for the same seed', () => {
    const first = Array.from({ length: 8 }, randomFromSeed(7));
    const second = Array.from({ length: 8 }, randomFromSeed(7));

    expect(second).toEqual(first);
  });

  it('gives a different stream for a different seed', () => {
    const first = Array.from({ length: 8 }, randomFromSeed(7));
    const second = Array.from({ length: 8 }, randomFromSeed(8));

    expect(second).not.toEqual(first);
  });

  it('stays inside [0, 1)', () => {
    const draw = randomFromSeed(1234);
    for (let i = 0; i < 500; i++) {
      const value = draw();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('the seed reaches the deal', () => {
  it('deals the same question order twice under one seed', () => {
    setRandomSeed(42);
    const first = texts(dealQuestions(QUIZ));
    setRandomSeed(42);
    const second = texts(dealQuestions(QUIZ));

    expect(first).toHaveLength(QUIZ.questions.length);
    expect(second).toEqual(first);
  });

  it('deals the order the seed names, not just any stable order', () => {
    // `randomFromSeed` is pure, so this is the order the seed owes without
    // touching module state: a pin that ignored the seed cannot match it.
    const expected = shuffleArray(
      QUIZ.questions.map((question) => question.question),
      randomFromSeed(42),
    );

    setRandomSeed(42);

    expect(texts(dealQuestions(QUIZ))).toEqual(expected);
  });

  it('deals a different order under a different seed', () => {
    setRandomSeed(42);
    const first = texts(dealQuestions(QUIZ));
    setRandomSeed(43);

    expect(texts(dealQuestions(QUIZ))).not.toEqual(first);
  });

  it('pins the answer order of one question too', () => {
    const [dealt] = dealQuestions(QUIZ);

    setRandomSeed(42);
    const first = dealAnswers(QUIZ, dealt).map((answer) => answer.answer);
    setRandomSeed(42);
    const second = dealAnswers(QUIZ, dealt).map((answer) => answer.answer);

    expect(second).toEqual(first);
  });

  it('reads a seed the page wrote before the first draw', () => {
    // Unpin first: the store the module will read is the one installed after
    // this call, which is the state of a page that wrote the key before the
    // bundle ran.
    setRandomSeed(null);
    global.window = fakeStorage([[RANDOM_SEED_STORAGE_KEY, '42']]);

    expect(texts(dealQuestions(QUIZ))).toEqual(expectedOrder(42));
  });

  it('ignores a stored seed in a production build', () => {
    // A key in a shipped profile pins every shuffle forever and the user has no
    // way to see it, so the store is read in development only. Dev runs against
    // this file with `__DEV__` true, which is why the case has to unset it.
    const originalDev = global.__DEV__;
    global.__DEV__ = false;
    try {
      setRandomSeed(null);
      global.window = fakeStorage([[RANDOM_SEED_STORAGE_KEY, '42']]);
      jest.spyOn(Math, 'random').mockReturnValue(0.75);

      expect(random()).toBe(0.75);
    } finally {
      global.__DEV__ = originalDev;
    }
  });

  it('prefers a set seed over the stored one', () => {
    setRandomSeed(43);
    global.window = fakeStorage([[RANDOM_SEED_STORAGE_KEY, '42']]);

    expect(texts(dealQuestions(QUIZ))).toEqual(expectedOrder(43));
  });

  it('treats a stored value that is not a number as no seed', () => {
    setRandomSeed(null);
    global.window = fakeStorage([[RANDOM_SEED_STORAGE_KEY, 'not a number']]);
    jest.spyOn(Math, 'random').mockReturnValue(0.75);

    expect(random()).toBe(0.75);
  });

  it('drops the stored key when the seed is cleared', () => {
    const store = fakeStorage([[RANDOM_SEED_STORAGE_KEY, '42']]);
    global.window = store;

    setRandomSeed(null);

    expect(store.written.has(RANDOM_SEED_STORAGE_KEY)).toBe(false);
  });

  it('draws from Math.random after the seed is cleared, not from the key it dropped', () => {
    // The old clear forgot the resolved source but re-read the key, so the app
    // stayed pinned through the one call that was meant to free it.
    setRandomSeed(42);
    global.window = fakeStorage([[RANDOM_SEED_STORAGE_KEY, '42']]);
    jest.spyOn(Math, 'random').mockReturnValue(0.75);

    setRandomSeed(null);

    expect(random()).toBe(0.75);
  });
});

describe('no seed means the old source', () => {
  it('draws through Math.random', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.75);
    setRandomSeed(null);

    expect(random()).toBe(0.75);
  });

  it('shuffles with Math.random when no source is passed', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.75);
    setRandomSeed(null);

    expect(shuffleArray([1, 2, 3, 4, 5])).toEqual(
      shuffleArray([1, 2, 3, 4, 5], () => 0.75),
    );
  });

  it('leaves an unwired service default working', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.75);
    setRandomSeed(null);

    // No `random` argument: the default parameter is the module's source.
    const dealt = pickWords({ count: 3 });

    expect(dealt).toHaveLength(3);
    expect(new Set(dealt.map((word) => word.word)).size).toBe(3);
    expect(dealt).toEqual(pickWords({ count: 3, random: () => 0.75 }));
    expect(buildDeck({ pairCount: 2 })).toHaveLength(4);
  });
});
