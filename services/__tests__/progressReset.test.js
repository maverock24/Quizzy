/**
 * The reset button, key by key.
 *
 * async-storage is mocked with its own jest mock, so these cases run against an
 * in-memory map and never touch a device.
 *
 * Two decisions are pinned here rather than in prose: the keys the button
 * removes, and the keys it must leave alone. The second list matters more. A
 * reset that also took `userQuizzes` or `onboardingCompleted` would look like
 * data loss or a factory reset, and neither is what "Reset Settings" offers.
 *
 * The SRS key is asserted by reading `components/learning/SRSManager.ts` rather
 * than importing it, because that constant is module-private (`:9`) and the
 * module belongs to another slice. Reading the declaration still fails if either
 * side renames its key, which is the whole point of the case.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { KIDS_GAMES_STORAGE_KEY } from '../../hooks/useGameProgress';
import { RANDOM_SEED_STORAGE_KEY } from '../random';
import {
  COUNTER_KEYS,
  PROGRESS_STORAGE_KEYS,
  clearProgressStorage,
  loadCounters,
} from '../progressReset';

const stored = (key) => AsyncStorage.__INTERNAL_MOCK_STORAGE__[key];

const seedAllProgressKeys = async () => {
  for (const key of PROGRESS_STORAGE_KEYS) {
    await AsyncStorage.setItem(key, `value-of-${key}`);
  }
};

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('clearProgressStorage', () => {
  it('removes every key it claims to', async () => {
    await seedAllProgressKeys();
    expect(await AsyncStorage.getAllKeys()).toHaveLength(
      PROGRESS_STORAGE_KEYS.length,
    );

    await clearProgressStorage();

    for (const key of PROGRESS_STORAGE_KEYS) {
      expect(await AsyncStorage.getItem(key)).toBeNull();
    }
  });

  it('removes the keys that are present when the store is only partly filled', async () => {
    await AsyncStorage.setItem('musicEnabled', 'true');
    await AsyncStorage.setItem('totalCorrectAnswers', '7');
    await AsyncStorage.setItem('userQuizzes', '[{"name":"mine"}]');

    await clearProgressStorage();

    expect(await AsyncStorage.getItem('musicEnabled')).toBeNull();
    expect(await AsyncStorage.getItem('totalCorrectAnswers')).toBeNull();
    expect(await AsyncStorage.getItem('userQuizzes')).not.toBeNull();
  });

  it('removes a review record that carries its own probe fields', async () => {
    // Probe results live inside the review record, so the one `@quizzy_srs_data`
    // entry in PROGRESS_STORAGE_KEYS already covers them and no probe key is
    // added to the list. The second assertion is the guard: if probe data ever
    // moves to a key of its own and that key misses the list, it survives the
    // reset still holding `probeDueAt`, and this case names it.
    const PROBE_FIELDS = [
      'firstCorrectAt',
      'probeDueAt',
      'probeStage',
      'probeResults',
    ];
    const record = {
      questionId: 'q_1',
      quizName: 'Biology',
      nextReviewDate: Date.now() + 86_400_000,
      interval: 1,
      easeFactor: 2.5,
      repetitions: 1,
      v: 2,
      grade: 4,
      firstCorrectAt: Date.now(),
      probeDueAt: Date.now() + 7 * 86_400_000,
      probeStage: 1,
      probeResults: [{ stage: 1, correct: true, answeredAt: Date.now() }],
    };
    await AsyncStorage.setItem(
      '@quizzy_srs_data',
      JSON.stringify({ q_1: record }),
    );

    await clearProgressStorage();

    expect(await AsyncStorage.getItem('@quizzy_srs_data')).toBeNull();

    const carriers = [];
    for (const key of await AsyncStorage.getAllKeys()) {
      const value = String(await AsyncStorage.getItem(key));
      const fields = PROBE_FIELDS.filter((field) => value.includes(field));
      if (fields.length > 0) carriers.push({ key, fields });
    }
    expect(carriers).toEqual([]);
  });

  it('removes the random seed, so a reset unpins the deal', async () => {
    // Nothing in the app writes this key; a spec or a debugger does. While it
    // exists every shuffle in the profile is fixed, so the reset is the one way
    // out. A dev build reads the key on its first draw, which is why removing it
    // is enough to make the next load draw from Math.random again.
    await AsyncStorage.setItem(RANDOM_SEED_STORAGE_KEY, '42');
    expect(await AsyncStorage.getItem(RANDOM_SEED_STORAGE_KEY)).toBe('42');

    await clearProgressStorage();

    expect(await AsyncStorage.getItem(RANDOM_SEED_STORAGE_KEY)).toBeNull();
  });

  it('resolves on an empty store', async () => {
    await expect(clearProgressStorage()).resolves.toBeUndefined();
    expect(await AsyncStorage.getAllKeys()).toHaveLength(0);
  });

  it('resolves twice in a row', async () => {
    await seedAllProgressKeys();
    await clearProgressStorage();
    await expect(clearProgressStorage()).resolves.toBeUndefined();
    expect(await AsyncStorage.getAllKeys()).toHaveLength(0);
  });

  it('still removes the other keys when storage throws on one of them', async () => {
    // One unreadable key is the case a single multiRemove cannot survive: it
    // rejects as a unit and leaves every key in place. The reset falls back to
    // one call per key, so this storage loses 21 keys and keeps only the bad one.
    //
    // The mock is replaced by assignment rather than `jest.spyOn`: the mock
    // module's methods are `jest.fn(impl)` and not spies, so `mockRestore` (and
    // `jest.restoreAllMocks`) resets the implementation to nothing, which would
    // leave every later case writing into a store that no longer works.
    const badKey = 'totalWonGames';
    const memory = AsyncStorage.__INTERNAL_MOCK_STORAGE__;
    const original = AsyncStorage.multiRemove;
    await seedAllProgressKeys();
    AsyncStorage.multiRemove = async (keys) => {
      for (const key of keys) {
        if (key === badKey) {
          throw new Error(`storage unavailable for ${key}`);
        }
        delete memory[key];
      }
    };

    try {
      await expect(clearProgressStorage()).resolves.toBeUndefined();

      expect(stored(badKey)).toBe('value-of-totalWonGames');
      const survivors = PROGRESS_STORAGE_KEYS.filter(
        (key) => stored(key) !== undefined,
      );
      expect(survivors).toEqual([badKey]);
    } finally {
      AsyncStorage.multiRemove = original;
    }
  });

  it('leaves imported quizzes and the chosen language alone', async () => {
    await AsyncStorage.setItem('userQuizzes', '[{"name":"Mine"}]');
    await AsyncStorage.setItem('language', 'de');

    await clearProgressStorage();

    expect(await AsyncStorage.getItem('userQuizzes')).toBe('[{"name":"Mine"}]');
    expect(await AsyncStorage.getItem('language')).toBe('de');
  });

  it('leaves the profile and the onboarding flag alone', async () => {
    // Clearing `onboardingCompleted` would re-run onboarding, which reads as a
    // factory reset rather than the settings reset the button offers.
    await AsyncStorage.setItem('userName', 'Ada');
    await AsyncStorage.setItem('multiplayerName', 'Ada');
    await AsyncStorage.setItem('onboardingCompleted', 'true');

    await clearProgressStorage();

    expect(await AsyncStorage.getItem('userName')).toBe('Ada');
    expect(await AsyncStorage.getItem('multiplayerName')).toBe('Ada');
    expect(await AsyncStorage.getItem('onboardingCompleted')).toBe('true');
  });

  it('leaves the wrong-answer list alone', async () => {
    // `quizzy_learning_todos` is learning content the review screens read, not
    // a setting, so the reset keeps it.
    await AsyncStorage.setItem('quizzy_learning_todos', '{"todos":[]}');

    await clearProgressStorage();

    expect(await AsyncStorage.getItem('quizzy_learning_todos')).toBe(
      '{"todos":[]}',
    );
  });

  it('leaves the gamification key to resetGamification', async () => {
    // The settings screen calls `resetGamification` alongside this function
    // because that call also clears the streak and XP held in memory. Two
    // owners of one key is how a reset ends up racing itself.
    await AsyncStorage.setItem('quizzy_gamification', '{"xp":10}');

    await clearProgressStorage();

    expect(await AsyncStorage.getItem('quizzy_gamification')).not.toBeNull();
  });
});

describe('the key list', () => {
  it('names the kids-games key the hook owns', () => {
    expect(PROGRESS_STORAGE_KEYS).toContain(KIDS_GAMES_STORAGE_KEY);
  });

  it('names the SRS key the manager writes', () => {
    const source = readFileSync(
      join(__dirname, '../../components/learning/SRSManager.ts'),
      'utf8',
    );
    const declaration = /const SRS_STORAGE_KEY = '([^']+)'/.exec(source);

    expect(declaration).not.toBeNull();
    expect(PROGRESS_STORAGE_KEYS).toContain(declaration[1]);
  });

  it('names the random seed key the random module exports', () => {
    expect(PROGRESS_STORAGE_KEYS).toContain(RANDOM_SEED_STORAGE_KEY);
  });

  it('removes every counter it reads back', () => {
    for (const key of COUNTER_KEYS) {
      expect(PROGRESS_STORAGE_KEYS).toContain(key);
    }
  });

  it('lists no key twice', () => {
    expect(new Set(PROGRESS_STORAGE_KEYS).size).toBe(
      PROGRESS_STORAGE_KEYS.length,
    );
  });
});

describe('loadCounters', () => {
  it('reads back what the provider wrote', async () => {
    await AsyncStorage.setItem('totalQuestionsAnswered', '40');
    await AsyncStorage.setItem('totalCorrectAnswers', '31');
    await AsyncStorage.setItem('totalWrongAnswers', '9');
    await AsyncStorage.setItem('totalWonGames', '3');
    await AsyncStorage.setItem('totalLostGames', '2');

    expect(await loadCounters()).toEqual({
      totalQuestionsAnswered: 40,
      totalCorrectAnswers: 31,
      totalWrongAnswers: 9,
      totalWonGames: 3,
      totalLostGames: 2,
    });
  });

  it('reads an empty store as five zeros', async () => {
    expect(await loadCounters()).toEqual({
      totalQuestionsAnswered: 0,
      totalCorrectAnswers: 0,
      totalWrongAnswers: 0,
      totalWonGames: 0,
      totalLostGames: 0,
    });
  });

  it('turns junk into zero instead of NaN', async () => {
    await AsyncStorage.setItem('totalQuestionsAnswered', 'seven');
    await AsyncStorage.setItem('totalCorrectAnswers', '');
    await AsyncStorage.setItem('totalWrongAnswers', '12abc');

    const counters = await loadCounters();

    expect(counters.totalQuestionsAnswered).toBe(0);
    expect(counters.totalCorrectAnswers).toBe(0);
    expect(counters.totalWrongAnswers).toBe(12);
    expect(counters.totalWonGames).toBe(0);
    expect(counters.totalLostGames).toBe(0);
  });

  it('reads the counters as zero after a reset', async () => {
    for (const key of COUNTER_KEYS) {
      await AsyncStorage.setItem(key, '5');
    }
    expect((await loadCounters()).totalWonGames).toBe(5);

    await clearProgressStorage();

    expect(await loadCounters()).toEqual({
      totalQuestionsAnswered: 0,
      totalCorrectAnswers: 0,
      totalWrongAnswers: 0,
      totalWonGames: 0,
      totalLostGames: 0,
    });
  });
});
