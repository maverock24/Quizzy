/**
 * What the reset button removes, and the counters it has to read back.
 *
 * The button is labelled "Reset Settings" and described as "Resets settings /
 * quiz stats" (`components/locales/en.json:31-32`). Before this module it only
 * set React state, so every one of these keys survived a reload: the button
 * promised a reset the app never performed.
 *
 * Two kinds of key are deliberately absent, because removing them is the
 * surprise a user feels rather than the cleanup they asked for:
 *
 * - `userQuizzes`: imported content, with no way back unless the user still has
 *   the JSON they pasted.
 * - `language`: removing it changes the visible interface language.
 *
 * The profile keys (`userName`, `multiplayerName`, `onboardingCompleted`) and
 * the wrong-answer list (`quizzy_learning_todos`) are also kept: losing the
 * onboarding flag re-runs onboarding, which reads as a factory reset, and the
 * wrong-answer list is learning content rather than a setting.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { RANDOM_SEED_STORAGE_KEY } from './random';

/**
 * Every key the reset removes. The settings keys are owned by
 * `components/Quizprovider.tsx`, the five `total*` counters likewise.
 *
 * `quizzy_kids_games` is owned by `hooks/useGameProgress.ts:19` (exported there
 * as `KIDS_GAMES_STORAGE_KEY`) and `@quizzy_srs_data` by
 * `components/learning/SRSManager.ts:9`. They are literals here rather than
 * imports so `services/` does not depend on `components/`; the test pins each
 * literal to the module that owns it.
 *
 * `quizzy_gamification` is absent on purpose: it belongs to
 * `resetGamification` (`components/gamification/GamificationProvider.tsx:582`),
 * which also resets the streak and XP held in memory. The screen calls it
 * alongside this function.
 *
 * The random seed is here for the opposite reason: nothing in the app writes
 * it, a spec or a debugger does, and while it exists every shuffle in the
 * profile is fixed. Removing it is the only way a seeded profile gets its own
 * deals back.
 */
export const PROGRESS_STORAGE_KEYS: readonly string[] = [
  // Settings written by the provider's own setters.
  'musicEnabled',
  'readerModeEnabled',
  'textInputAnswerMode',
  'timerEnabled',
  'timerDuration',
  'kidsMode',
  'userQuizLoadEnabled',
  'selectedVoiceName',
  'selectedVoiceLang',
  'audioEnabled',
  'remoteUpdateEnabled',
  'remoteAddress',
  'flashcardsEnabled',
  'notificationsEnabled',
  'showExplanation',
  // Stats. Written by `setTotal*` and, before this module, never read back.
  'totalQuestionsAnswered',
  'totalCorrectAnswers',
  'totalWrongAnswers',
  'totalWonGames',
  'totalLostGames',
  // Progress owned by other modules, cleared through this list.
  'quizzy_kids_games',
  '@quizzy_srs_data',
  // A seed pins every shuffle in the profile, so a reset is the one way a user
  // gets the unpinned app back. Imported rather than copied: the key belongs to
  // `services/random.ts:12`, which is the module that reads it.
  RANDOM_SEED_STORAGE_KEY,
];

/** The five stat counters, in the order the provider exposes them. */
export const COUNTER_KEYS = [
  'totalQuestionsAnswered',
  'totalCorrectAnswers',
  'totalWrongAnswers',
  'totalWonGames',
  'totalLostGames',
] as const;

export type CounterKey = (typeof COUNTER_KEYS)[number];

/**
 * Remove stored progress. Never rejects: the caller is a button press, and a
 * storage fault should cost a log line rather than an unhandled rejection.
 */
export async function clearProgressStorage(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([...PROGRESS_STORAGE_KEYS]);
    return;
  } catch (error) {
    console.error('Failed to clear stored progress in one call', error);
  }

  // One unreadable key must not keep the other 22 in storage, and a multiRemove
  // that fails as a unit removes nothing. Each key gets its own attempt.
  await Promise.all(
    PROGRESS_STORAGE_KEYS.map(async (key) => {
      try {
        await AsyncStorage.removeItem(key);
      } catch (error) {
        console.error(`Failed to clear stored progress for ${key}`, error);
      }
    }),
  );
}

/**
 * Read the five counters the provider has always written and never read.
 *
 * `loadSettings` calls this on mount, so a stored total is what the user sees
 * in the stats screens: before, the counters started at 0 on every launch and
 * a reset that cleared them was invisible.
 *
 * Anything that is not a number reads as 0, which is also what an absent key
 * means. A stored value is only ever written as `String(total)`, so a value
 * that fails to parse is a corrupted store rather than a legitimate state.
 */
export async function loadCounters(): Promise<Record<CounterKey, number>> {
  const counters = {} as Record<CounterKey, number>;
  for (const key of COUNTER_KEYS) {
    counters[key] = 0;
  }

  const stored = await AsyncStorage.multiGet([...COUNTER_KEYS]);
  for (const [key, value] of stored) {
    if ((COUNTER_KEYS as readonly string[]).includes(key)) {
      counters[key as CounterKey] = parseInt(value ?? '0', 10) || 0;
    }
  }
  return counters;
}
