/**
 * The reset and the loader have to agree on what a fresh install looks like.
 *
 * They did not: the reset wrote `notificationsEnabled: true` and
 * `audioEnabled: false` into memory, while `loadSettings` read an empty store
 * as `false` and `true`. A reset followed by a reload therefore flipped both
 * switches. Both paths now read `readSettings`, and this file holds them
 * together: the reset hands it a reader that always returns nothing, the loader
 * hands it AsyncStorage, so the case below feeds the second through the
 * in-memory double the reset tests already use.
 *
 * The literals are pinned separately. An equality check on its own passes if
 * someone defaults both paths to the wrong value, which is how a "single source
 * of truth" quietly becomes a single source of the same mistake.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import {
  COUNTER_KEYS,
  PROGRESS_STORAGE_KEYS,
} from '../../services/progressReset';
import { RANDOM_SEED_STORAGE_KEY } from '../../services/random';
import { readFreshSettings, readSettings } from '../Quizprovider';

const readFromStorage = () => readSettings((key) => AsyncStorage.getItem(key));

// The exact call `resetState` makes: no key is readable, as on a fresh install.
const readFromEmptyStore = readFreshSettings;

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('fresh-install settings', () => {
  it('lands memory where a reload of an empty store lands', async () => {
    expect(await readFromEmptyStore()).toEqual(await readFromStorage());
  });

  it('matches the values a reload produces after a reset', async () => {
    await AsyncStorage.setItem('notificationsEnabled', 'true');
    await AsyncStorage.setItem('audioEnabled', 'false');
    await AsyncStorage.setItem('kidsMode', 'true');
    await AsyncStorage.setItem('userQuizLoadEnabled', 'true');
    await AsyncStorage.setItem('timerDuration', '25');
    await AsyncStorage.clear();

    expect(await readFromStorage()).toEqual(await readFromEmptyStore());
  });

  it('turns notifications off, as an absent key does', async () => {
    // The reset hardcoded `true` here while the loader read an absent key as
    // `false`, so the switch looked on until the next launch.
    expect((await readFromEmptyStore()).notificationsEnabled).toBe(false);
  });

  it('leaves audio on, as an absent key does', async () => {
    // The reset hardcoded `false` here while the loader treated an absent key
    // as `true`, which is the default a fresh install ships with.
    expect((await readFromEmptyStore()).audioEnabled).toBe(true);
  });

  it('is the whole default snapshot, not just the two switches', async () => {
    expect(await readFromEmptyStore()).toEqual({
      language: 'en',
      notificationsEnabled: false,
      flashcardsEnabled: false,
      showExplanation: false,
      audioEnabled: true,
      remoteUpdateEnabled: false,
      remoteAddress: '',
      musicEnabled: false,
      readerModeEnabled: false,
      textInputAnswerMode: false,
      kidsMode: false,
      timerEnabled: false,
      timerDuration: 5,
      userQuizLoadEnabled: false,
    });
  });
});

describe('stored settings', () => {
  it('reads a stored value over the default', async () => {
    await AsyncStorage.setItem('notificationsEnabled', 'true');
    await AsyncStorage.setItem('audioEnabled', 'false');
    await AsyncStorage.setItem('kidsMode', 'true');
    await AsyncStorage.setItem('timerDuration', '25');
    await AsyncStorage.setItem('remoteAddress', 'https://example.test/q.json');

    const settings = await readFromStorage();

    expect(settings.notificationsEnabled).toBe(true);
    expect(settings.audioEnabled).toBe(false);
    expect(settings.kidsMode).toBe(true);
    expect(settings.timerDuration).toBe(25);
    expect(settings.remoteAddress).toBe('https://example.test/q.json');
  });

  it('reads junk durations as the default instead of NaN', async () => {
    await AsyncStorage.setItem('timerDuration', 'twenty-five');

    expect((await readFromStorage()).timerDuration).toBe(5);
  });
});

describe('coverage of the reset key list', () => {
  // Keys the reset removes but the settings snapshot deliberately leaves out:
  // the voice is restored from storage by its own effect, the counters have
  // their own loader, and three keys belong to other modules.
  const NOT_A_SETTING = [
    ...COUNTER_KEYS,
    'selectedVoiceName',
    'selectedVoiceLang',
    'quizzy_kids_games',
    '@quizzy_srs_data',
    // A seed pin has no fresh-install value: the fresh install is the absence
    // of the key, which is what the reset restores and what `random.ts` draws
    // from when it finds nothing.
    RANDOM_SEED_STORAGE_KEY,
  ];

  it('has a fresh-install value for every setting the reset removes', async () => {
    // A key added to `PROGRESS_STORAGE_KEYS` without a field here is how
    // `kidsMode` and `userQuizLoadEnabled` survived the reset while their
    // stored copies were being deleted.
    const resetSettingsKeys = PROGRESS_STORAGE_KEYS.filter(
      (key) => !NOT_A_SETTING.includes(key),
    );
    const fresh = await readFromEmptyStore();

    expect(resetSettingsKeys.length).toBeGreaterThan(0);
    for (const key of resetSettingsKeys) {
      expect(Object.prototype.hasOwnProperty.call(fresh, key)).toBe(true);
    }
  });

  it('applies the shared snapshot instead of setting values inline', () => {
    // The equality above holds even if `resetState` stops using the shared
    // reader, because the test calls the reader itself. This reads the reset
    // body so a hand-written setter list fails here rather than in a bug
    // report six months from now.
    const source = readFileSync(join(__dirname, '../Quizprovider.tsx'), 'utf8');
    const body =
      /const resetState = useCallback\(async \(\) => \{([\s\S]*?)\n {2}\}, \[applySettings\]\)/.exec(
        source,
      );

    expect(body).not.toBeNull();
    expect(body[1]).toContain('readFreshSettings()');

    const inlineSetters =
      /set(NotificationsEnabled|FlashcardsEnabled|ShowExplanation|AudioEnabled|RemoteUpdateEnabled|RemoteAddress|MusicEnabled|ReaderModeEnabled|TextInputAnswerMode|KidsMode|TimerEnabled|TimerDuration|UserQuizLoadEnabled)State\(/.exec(
        body[1],
      );
    expect(inlineSetters).toBeNull();
  });
});
