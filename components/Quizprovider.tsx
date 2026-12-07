import i18n from '@/components/i18n';
import { REMOTE_QUIZ } from '@/constants/Urls';
import { createMultiplicationQuiz } from '@/services/MultiplicationQuiz';
import { nameToRemember, resolveInitialName } from '@/services/playerName';
import { isValidQuizList } from '@/services/multiplayerRules';
import { clearProgressStorage, loadCounters } from '@/services/progressReset';
import { AppSplash } from '@/components/AppSplash';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { CategoryEssay, Quiz } from './types';

type QuizContextType = {
  // User personalization
  userName: string;
  setUserName: (name: string) => void;
  multiplayerName: string;
  setMultiplayerName: (name: string) => void;
  onboardingCompleted: boolean;
  completeOnboarding: (name: string, language: string) => void;
  kidsMode: boolean;
  setKidsMode: (enabled: boolean) => void;
  // User quiz settings
  userQuizLoadEnabled: boolean;
  setUserQuizLoadEnabled: (enabled: boolean) => void;
  language: string;
  setLanguage: (lang: string) => void;
  selectedQuizName: string | null;
  setSelectedQuizName: (name: string | null) => void;
  flashcardsEnabled: boolean;
  setFlashcardsEnabled: (enabled: boolean) => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  showExplanation: boolean;
  setShowExplanation: (show: boolean) => void;
  quizzes: Quiz[];
  checkForQuizzesUpdate: () => Promise<boolean>;
  totalQuestionsAnswered: number;
  setTotalQuestionsAnswered: (total: number) => void;
  totalCorrectAnswers: number;
  setTotalCorrectAnswers: (total: number) => void;
  totalWrongAnswers: number;
  setTotalWrongAnswers: (total: number) => void;
  totalWonGames: number;
  setTotalWonGames: (total: number) => void;
  totalLostGames: number;
  setTotalLostGames: (total: number) => void;
  setAudioEnabled: (enabled: boolean) => void;
  audioEnabled: boolean;
  setRemoteUpdateEnabled: (enabled: boolean) => void;
  remoteUpdateEnabled: boolean;
  setRemoteAdress: (address: string) => void;
  remoteAddress: string;
  resetState: () => Promise<void>;
  musicEnabled: boolean;
  setMusicEnabled: (enabled: boolean) => void;
  readerModeEnabled: boolean;
  setReaderModeEnabled: (enabled: boolean) => void;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoice: SpeechSynthesisVoice | null;
  setSelectedVoice: (voice: SpeechSynthesisVoice | null) => void;
  textInputAnswerMode: boolean;
  setTextInputAnswerMode: (enabled: boolean) => void;
  timerEnabled: boolean;
  setTimerEnabled: (enabled: boolean) => void;
  timerDuration: number;
  setTimerDuration: (duration: number) => void;
  // Essays
  essays: CategoryEssay[];
  getEssayByCategory: (category: string) => CategoryEssay | undefined;
};

const QuizContext = createContext<QuizContextType | undefined>(undefined);

// Updated getLocalQuizzes to accept userQuizzes
const getLocalQuizzes = (userQuizzes?: Quiz[]) => {
  const lang = i18n.language || 'en';
  const getQuizName = (quiz: { name?: string; nimi?: string }) =>
    quiz.name || quiz.nimi || '';
  let quizzes;
  if (lang.startsWith('fi')) {
    quizzes = require('../assets/quizzes_fi.json');
  } else if (lang.startsWith('de')) {
    quizzes = require('../assets/quizzes_de.json');
  } else {
    quizzes = require('../assets/quizzes_en.json');
  }
  let all = quizzes;
  if (userQuizzes && userQuizzes.length > 0) {
    all = quizzes.concat(userQuizzes);
  }
  // Generated Einmaleins practice round. German-only for now.
  if (lang.startsWith('de')) {
    all = all.concat(createMultiplicationQuiz());
  }
  return all.sort(
    (
      a: { name?: string; nimi?: string },
      b: { name?: string; nimi?: string },
    ) => getQuizName(a).localeCompare(getQuizName(b)),
  );
};

// Load essays based on current language (only English for now)
const getLocalEssays = (): CategoryEssay[] => {
  // Only English essays exist for now; extend with de/fi when available
  return require('../assets/essays_en.json');
};

/**
 * Every storage-backed setting, as one value.
 *
 * There is one reader for these fields so the reset and the loader cannot
 * drift: `loadSettings` hands it storage, `resetState` hands it a reader that
 * always returns nothing, which is exactly the store a fresh install has. They
 * drifted once. The loader read an empty store as `notificationsEnabled: false`
 * and `audioEnabled: true`, while the reset wrote `true` and `false` into
 * memory, so a reset followed by a reload flipped both switches. The loader is
 * the authority because it is what a fresh install actually runs.
 *
 * Left out on purpose: `selectedVoice`, a browser object the voice effect
 * restores from storage, and the profile keys and counters, which
 * `clearProgressStorage` keeps in storage. Blanking those in memory would show
 * the user something a reload immediately undoes.
 */
export type QuizSettings = {
  language: string;
  notificationsEnabled: boolean;
  flashcardsEnabled: boolean;
  showExplanation: boolean;
  audioEnabled: boolean;
  remoteUpdateEnabled: boolean;
  remoteAddress: string;
  musicEnabled: boolean;
  readerModeEnabled: boolean;
  textInputAnswerMode: boolean;
  kidsMode: boolean;
  timerEnabled: boolean;
  timerDuration: number;
  userQuizLoadEnabled: boolean;
};

export const readSettings = async (
  read: (key: string) => Promise<string | null>,
): Promise<QuizSettings> => {
  // A missing key means the shipped default, which is `true` for audio only.
  const flag = async (key: string, whenAbsent: boolean) => {
    const stored = await read(key);
    return stored === null ? whenAbsent : stored === 'true';
  };
  const storedDuration = parseInt((await read('timerDuration')) ?? '', 10);

  return {
    language: (await read('language')) || i18n.language || 'en',
    notificationsEnabled: await flag('notificationsEnabled', false),
    flashcardsEnabled: await flag('flashcardsEnabled', false),
    showExplanation: await flag('showExplanation', false),
    audioEnabled: await flag('audioEnabled', true),
    remoteUpdateEnabled: await flag('remoteUpdateEnabled', false),
    remoteAddress: (await read('remoteAddress')) ?? '',
    musicEnabled: await flag('musicEnabled', false),
    readerModeEnabled: await flag('readerModeEnabled', false),
    textInputAnswerMode: await flag('textInputAnswerMode', false),
    kidsMode: await flag('kidsMode', false),
    timerEnabled: await flag('timerEnabled', false),
    timerDuration: storedDuration || 5,
    userQuizLoadEnabled: await flag('userQuizLoadEnabled', false),
  };
};

/** What a fresh install has: the same reader, with no key readable. */
export const readFreshSettings = (): Promise<QuizSettings> =>
  readSettings(async () => null);

export const QuizProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<string>(i18n.language || 'en');
  const [isLanguageReady, setIsLanguageReady] = useState(false);
  // The opening splash stays mounted until it has finished fading out.
  const [splashDone, setSplashDone] = useState(false);
  const [selectedQuizName, setSelectedQuizName] = useState<string | null>(null);
  const [flashcardsEnabled, setFlashcardsEnabledState] =
    useState<boolean>(false);
  const [notificationsEnabled, setNotificationsEnabledState] =
    useState<boolean>(true);
  const [showExplanation, setShowExplanationState] = useState<boolean>(false);
  const [quizzes, setQuizzes] = useState<Quiz[]>(getLocalQuizzes());
  const [essays] = useState<CategoryEssay[]>(getLocalEssays());
  const [totalQuestionsAnswered, setTotalQuestionsAnsweredState] =
    useState<number>(0);
  const [totalCorrectAnswers, setTotalCorrectAnswersState] =
    useState<number>(0);
  const [totalWrongAnswers, setTotalWrongAnswersState] = useState<number>(0);
  const [totalWonGames, setTotalWonGamesState] = useState<number>(0);
  const [totalLostGames, setTotalLostGamesState] = useState<number>(0);
  const [audioEnabled, setAudioEnabledState] = useState<boolean>(true);
  const [remoteUpdateEnabled, setRemoteUpdateEnabledState] =
    useState<boolean>(false);
  const [remoteAddress, setRemoteAddressState] = useState<string>('');
  const [lastUpdateDate, setLastUpdateDateState] = useState<string | null>(
    null,
  );
  const [userQuizLoadEnabled, setUserQuizLoadEnabledState] =
    useState<boolean>(false);
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(false);
  const [readerModeEnabled, setReaderModeEnabledState] =
    useState<boolean>(false);
  const [availableVoices, setAvailableVoices] = useState<
    SpeechSynthesisVoice[]
  >([]);
  const [selectedVoice, setSelectedVoiceState] =
    useState<SpeechSynthesisVoice | null>(null);
  const [textInputAnswerMode, setTextInputAnswerModeState] =
    useState<boolean>(false);
  const [timerEnabled, setTimerEnabledState] = useState<boolean>(false);
  const [timerDuration, setTimerDurationState] = useState<number>(5); // Default 5 minutes
  const [kidsMode, setKidsModeState] = useState<boolean>(false);

  // User personalization
  const [userName, setUserNameState] = useState<string>('');
  const [multiplayerName, setMultiplayerNameState] = useState<string>('');
  const [onboardingCompleted, setOnboardingCompletedState] =
    useState<boolean>(false);
  const setMusicEnabled = useCallback(async (enabled: boolean) => {
    setMusicEnabledState(enabled);
    try {
      await AsyncStorage.setItem('musicEnabled', String(enabled));
    } catch (error) {
      console.error('Failed to save music setting', error);
    }
  }, []);

  const setReaderModeEnabled = useCallback(async (enabled: boolean) => {
    setReaderModeEnabledState(enabled);
    try {
      await AsyncStorage.setItem('readerModeEnabled', String(enabled));
    } catch (error) {
      console.error('Failed to save reader mode setting', error);
    }
  }, []);

  const setTextInputAnswerMode = useCallback(async (enabled: boolean) => {
    setTextInputAnswerModeState(enabled);
    try {
      await AsyncStorage.setItem('textInputAnswerMode', String(enabled));
    } catch (error) {
      console.error('Failed to save text input answer mode setting', error);
    }
  }, []);

  const setTimerEnabled = useCallback(async (enabled: boolean) => {
    setTimerEnabledState(enabled);
    try {
      await AsyncStorage.setItem('timerEnabled', String(enabled));
    } catch (error) {
      console.error('Failed to save timer enabled setting', error);
    }
  }, []);

  const setTimerDuration = useCallback(async (duration: number) => {
    setTimerDurationState(duration);
    try {
      await AsyncStorage.setItem('timerDuration', String(duration));
    } catch (error) {
      console.error('Failed to save timer duration setting', error);
    }
  }, []);

  const setKidsMode = useCallback(async (enabled: boolean) => {
    setKidsModeState(enabled);
    try {
      await AsyncStorage.setItem('kidsMode', String(enabled));
    } catch (error) {
      console.error('Failed to save kids mode setting', error);
    }
  }, []);

  const setUserQuizLoadEnabled = useCallback((enabled: boolean) => {
    setUserQuizLoadEnabledState(enabled);
    // Save the user quiz load setting
    AsyncStorage.setItem('userQuizLoadEnabled', String(enabled)).catch(
      (error) => {
        console.error('Failed to save user quiz load setting', error);
      },
    );
  }, []);

  // User personalization functions
  const setUserName = useCallback(async (name: string) => {
    setUserNameState(name);
    try {
      await AsyncStorage.setItem('userName', name);
    } catch (error) {
      console.error('Failed to save user name', error);
    }
  }, []);

  // The multiplayer name is separate from the profile name: changing it in a
  // lobby must not rename the profile.
  const setMultiplayerName = useCallback(async (name: string) => {
    const remembered = nameToRemember(name);
    if (remembered === null) return;
    setMultiplayerNameState(remembered);
    try {
      await AsyncStorage.setItem('multiplayerName', remembered);
    } catch (error) {
      console.error('Failed to save multiplayer name', error);
    }
  }, []);

  const completeOnboarding = useCallback(async (name: string, lang: string) => {
    setUserNameState(name);
    // A fresh install has neither key, so the startup seed ran against two
    // empty strings. Seed the multiplayer name here, or the first lobby after
    // onboarding opens blank even though we just learned the player's name.
    // Display only: D6 keeps the write for the first real game action.
    setMultiplayerNameState((prev) => resolveInitialName(prev, name));
    setOnboardingCompletedState(true);
    setLanguageState(lang);
    i18n.changeLanguage(lang);
    try {
      await AsyncStorage.setItem('userName', name);
      await AsyncStorage.setItem('onboardingCompleted', 'true');
      await AsyncStorage.setItem('language', lang);
    } catch (error) {
      console.error('Failed to save onboarding data', error);
    }
  }, []);

  // Voice management functions
  const setSelectedVoice = useCallback(
    async (voice: SpeechSynthesisVoice | null) => {
      setSelectedVoiceState(voice);
      try {
        if (voice) {
          await AsyncStorage.setItem('selectedVoiceName', voice.name);
          await AsyncStorage.setItem('selectedVoiceLang', voice.lang);
        } else {
          await AsyncStorage.removeItem('selectedVoiceName');
          await AsyncStorage.removeItem('selectedVoiceLang');
        }
      } catch (error) {
        console.error('Failed to save selected voice', error);
      }
    },
    [],
  );

  // Load available voices and restore selected voice
  useEffect(() => {
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      let voicesLoadAttempts = 0;
      const maxAttempts = 20;
      const isMobile =
        /Mobile|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent,
        );

      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);

        // Restore selected voice from storage
        const restoreSelectedVoice = async () => {
          try {
            const savedVoiceName = await AsyncStorage.getItem(
              'selectedVoiceName',
            );
            const savedVoiceLang = await AsyncStorage.getItem(
              'selectedVoiceLang',
            );

            if (savedVoiceName && savedVoiceLang) {
              const matchingVoice = voices.find(
                (v) => v.name === savedVoiceName && v.lang === savedVoiceLang,
              );
              if (matchingVoice) {
                setSelectedVoiceState(matchingVoice);
              } else {
                // On mobile, if saved voice not found, clear the storage to avoid confusion
                if (isMobile) {
                  await AsyncStorage.removeItem('selectedVoiceName');
                  await AsyncStorage.removeItem('selectedVoiceLang');
                }
              }
            }
          } catch (error) {
            console.error('Failed to restore selected voice', error);
          }
        };

        if (voices.length > 0) {
          restoreSelectedVoice();
        } else if (voicesLoadAttempts < maxAttempts) {
          // Retry with longer delays for mobile
          voicesLoadAttempts++;
          const delay = isMobile
            ? voicesLoadAttempts * 200
            : voicesLoadAttempts * 100;
          setTimeout(loadVoices, delay);
        }
      };

      // Load voices immediately
      loadVoices();

      // Also listen for voiceschanged event
      const handleVoicesChanged = () => {
        loadVoices();
      };

      window.speechSynthesis.addEventListener(
        'voiceschanged',
        handleVoicesChanged,
      );

      return () => {
        window.speechSynthesis.removeEventListener(
          'voiceschanged',
          handleVoicesChanged,
        );
      };
    }
  }, []);

  // Helper to load user quizzes (native or web)
  const loadUserQuizzes = async (): Promise<Quiz[]> => {
    try {
      const stored = await AsyncStorage.getItem('userQuizzes');
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        // The stored list is JSON the user pastes in, so it is checked before
        // anything renders it: a hostile entry must not reach the app.
        if (!isValidQuizList(parsed)) {
          console.warn('Ignored a stored quiz list that is not a quiz list');
          return [];
        }
        return parsed as Quiz[];
      }
      return [];
    } catch (e) {
      return [];
    }
  };

  const setLanguage = useCallback((lang: string) => {
    setLanguageState(lang);
    i18n.changeLanguage(lang).catch((error) => {
      console.error('Failed to change language:', error);
    });
    // Save the language setting
    AsyncStorage.setItem('language', lang).catch((error) => {
      console.error('Failed to save language setting', error);
    });
    // No need to call setQuizzes here, effect above will handle it
  }, []);
  const setAudioEnabled = useCallback(async (enabled: boolean) => {
    setAudioEnabledState(enabled);
    try {
      await AsyncStorage.setItem('audioEnabled', String(enabled));
    } catch (error) {
      console.error('Failed to save audio setting', error);
    }
  }, []);
  const setRemoteUpdateEnabled = useCallback(async (enabled: boolean) => {
    setRemoteUpdateEnabledState(enabled);
    try {
      await AsyncStorage.setItem('remoteUpdateEnabled', String(enabled));
    } catch (error) {
      console.error('Failed to save remote update setting', error);
    }
  }, []);
  const setRemoteAdress = useCallback(async (address: string) => {
    setRemoteAddressState(address);
    try {
      await AsyncStorage.setItem('remoteAddress', address);
    } catch (error) {
      console.error('Failed to save remote address setting', error);
    }
  }, []);

  //Get todays date e.g. 12.12.2024
  const getTodaysDate = () => {
    const date = new Date();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getDate()).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
  };

  // Memory only: both the loader and the reset land on a snapshot through here
  // without writing anything back, which is what keeps the two in step.
  const applySettings = useCallback((settings: QuizSettings) => {
    setLanguageState(settings.language);
    setNotificationsEnabledState(settings.notificationsEnabled);
    setFlashcardsEnabledState(settings.flashcardsEnabled);
    setShowExplanationState(settings.showExplanation);
    setAudioEnabledState(settings.audioEnabled);
    setRemoteUpdateEnabledState(settings.remoteUpdateEnabled);
    setRemoteAddressState(settings.remoteAddress);
    setMusicEnabledState(settings.musicEnabled);
    setReaderModeEnabledState(settings.readerModeEnabled);
    setTextInputAnswerModeState(settings.textInputAnswerMode);
    setKidsModeState(settings.kidsMode);
    setTimerEnabledState(settings.timerEnabled);
    setTimerDurationState(settings.timerDuration);
    setUserQuizLoadEnabledState(settings.userQuizLoadEnabled);
  }, []);

  // Function to reset state
  //
  // The reset has to leave the app where a fresh install starts, so it applies
  // `readFreshSettings`, the same function the loader runs against storage.
  // Writing the values here instead is how it fell behind last time: the key
  // list grew and the setters did not.
  //
  // State first, storage after: the press has to look instant, and a storage
  // fault should cost a log line rather than leave the screen on the old
  // values. `clearProgressStorage` owns the key list and the failure handling.
  const resetState = useCallback(async () => {
    const fresh = await readFreshSettings();
    setSelectedQuizName(null);
    applySettings(fresh);
    setSelectedVoiceState(null);
    setQuizzes(getLocalQuizzes());
    // `clearProgressStorage` removes the counters, and `loadCounters` reads an
    // absent key as 0, so zero is the fresh-install value here too.
    setTotalQuestionsAnsweredState(0);
    setTotalCorrectAnswersState(0);
    setTotalWrongAnswersState(0);
    setTotalWonGamesState(0);
    setTotalLostGamesState(0);
    await clearProgressStorage();
  }, [applySettings]);

  const getEssayByCategory = useCallback(
    (category: string) => {
      return essays.find((e) => e.category === category);
    },
    [essays],
  );

  // Function to check for and download updated quizzes
  const checkForQuizzesUpdate = async (): Promise<boolean> => {
    // Don't proceed if remote updates are disabled
    if (!remoteUpdateEnabled) {
      return false;
    }

    // Get the download URL with fallback to default
    const downloadUrl = remoteAddress || REMOTE_QUIZ;

    try {
      // Handle platform-specific update logic
      if (Platform.OS === 'web') {
        return await handleWebUpdate();
      } else {
        return await handleNativeUpdate(downloadUrl);
      }
    } catch (error) {
      console.error('Error checking for quizzes update:', error);
      return false;
    }
  };

  // Handle updates for native platforms (iOS & Android)
  const handleNativeUpdate = async (downloadUrl: string): Promise<boolean> => {
    try {
      const tempPath = FileSystem.documentDirectory + 'temp_quizzes.json';
      const permanentPath = FileSystem.documentDirectory + 'quizzes.json';

      // Download file - iOS has stricter sandbox rules than Android
      const { status } = await FileSystem.downloadAsync(downloadUrl, tempPath);

      if (status !== 200) {
        return false;
      }

      // Read the downloaded temp file
      const newQuizzesJson = await FileSystem.readAsStringAsync(tempPath);
      const newQuizzes = JSON.parse(newQuizzesJson);

      // Check if new quizzes are different
      const currentQuizzesJson = JSON.stringify(quizzes);
      const isNewer = currentQuizzesJson !== JSON.stringify(newQuizzes);

      if (isNewer) {
        // iOS might need additional permissions for certain directories
        if (Platform.OS === 'ios') {
          await FileSystem.writeAsStringAsync(permanentPath, newQuizzesJson, {
            encoding: FileSystem.EncodingType.UTF8,
          });
        } else if (Platform.OS === 'android') {
          // Android can use the same method but might have different permissions
          await FileSystem.writeAsStringAsync(permanentPath, newQuizzesJson);
        }

        // Update state
        setQuizzes(newQuizzes);
      }

      // Clean up temp file
      await FileSystem.deleteAsync(tempPath);
      return isNewer;
    } catch (error) {
      console.error(`${Platform.OS} update error:`, error);
      return false;
    }
  };

  const handleWebUpdate = async (): Promise<boolean> => {
    // Inside handleWebUpdate function
    try {
      const encodedRemoteAddress = encodeURIComponent(
        remoteAddress || REMOTE_QUIZ,
      ); // Use state or default
      const response = await fetch(
        `/remoteUpdate?remoteAddress=${encodedRemoteAddress}`,
      );
      if (!response.ok) {
        // Try to get error text from backend's JSON response
        let errorText = `Failed: ${response.status} ${response.statusText}`;
        try {
          const errorJson = await response.json(); // Backend sends JSON on error
          errorText = errorJson.error || errorText;
        } catch (e) {
          // If parsing error fails, read as text
          errorText = await response.text();
        }
        console.error('Failed to download quizzes:', errorText);
        return false;
      }

      // Get the actual content type from the backend response
      const contentType = response.headers.get('content-type');
      let newQuizzesData;

      // Decide how to process based on expected content (e.g., quizzes are JSON)
      if (contentType && contentType.includes('application/json')) {
        newQuizzesData = await response.json(); // If backend confirms it's JSON
      } else {
        // If it's not JSON (or backend didn't specify), treat as text or handle other types
        const rawData = await response.text();
        // Attempt to parse if you still expect JSON structure within a text file
        try {
          newQuizzesData = JSON.parse(rawData);
        } catch (parseError) {
          console.error('Failed to parse downloaded data as JSON:', parseError);
          // Handle scenario where download succeeded but wasn't valid JSON
          // Maybe save the raw text, or show an error depending on requirements
          return false; // Or handle differently
        }
      }

      const currentQuizzesJson = JSON.stringify(quizzes); // Current state quizzes
      const isNewer = currentQuizzesJson !== JSON.stringify(newQuizzesData);

      if (isNewer) {
        localStorage.setItem('quizzes', JSON.stringify(newQuizzesData)); // Save updated data
        setQuizzes(newQuizzesData); // Update state
        return true;
      } else {
        return false;
      }
    } catch (error) {
      console.error('Web update fetch/processing error:', error);
      return false;
    }
  };

  const setFlashcardsEnabled = useCallback(async (enabled: boolean) => {
    setFlashcardsEnabledState(enabled);
    try {
      await AsyncStorage.setItem('flashcardsEnabled', String(enabled));
    } catch (error) {
      console.error('Failed to save flashcards setting', error);
    }
  }, []);

  const setNotificationsEnabled = useCallback(async (enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    try {
      await AsyncStorage.setItem('notificationsEnabled', String(enabled));
    } catch (error) {
      console.error('Failed to save notifications setting', error);
    }
  }, []);

  const setShowExplanation = useCallback(async (show: boolean) => {
    setShowExplanationState(show);
    try {
      await AsyncStorage.setItem('showExplanation', String(show));
    } catch (error) {
      console.error('Failed to save explanation setting', error);
    }
  }, []);

  const setTotalQuestionsAnswered = useCallback(async (total: number) => {
    setTotalQuestionsAnsweredState(total);
    try {
      await AsyncStorage.setItem('totalQuestionsAnswered', String(total));
    } catch (error) {
      console.error('Failed to save total questions answered', error);
    }
  }, []);

  const setTotalCorrectAnswers = useCallback(async (total: number) => {
    setTotalCorrectAnswersState(total);
    try {
      await AsyncStorage.setItem('totalCorrectAnswers', String(total));
    } catch (error) {
      console.error('Failed to save total correct answers', error);
    }
  }, []);

  const setTotalWrongAnswers = useCallback(async (total: number) => {
    setTotalWrongAnswersState(total);
    try {
      await AsyncStorage.setItem('totalWrongAnswers', String(total));
    } catch (error) {
      console.error('Failed to save total wrong answers', error);
    }
  }, []);

  const setTotalWonGames = useCallback(async (total: number) => {
    setTotalWonGamesState(total);
    try {
      await AsyncStorage.setItem('totalWonGames', String(total));
    } catch (error) {
      console.error('Failed to save total won games', error);
    }
  }, []);

  const setTotalLostGames = useCallback(async (total: number) => {
    setTotalLostGamesState(total);
    try {
      await AsyncStorage.setItem('totalLostGames', String(total));
    } catch (error) {
      console.error('Failed to save total lost games', error);
    }
  }, []);

  const loadSettings = async () => {
    try {
      applySettings(await readSettings((key) => AsyncStorage.getItem(key)));

      const lastUpdateDateSetting = await AsyncStorage.getItem(
        'lastUpdateDate',
      );
      setLastUpdateDateState(lastUpdateDateSetting || null);

      const savedLanguage = await AsyncStorage.getItem('language');
      if (savedLanguage && savedLanguage !== i18n.language) {
        i18n.changeLanguage(savedLanguage);
      }

      // Load user personalization
      const savedUserName = await AsyncStorage.getItem('userName');
      const savedMultiplayerName = await AsyncStorage.getItem(
        'multiplayerName',
      );
      const savedOnboardingCompleted = await AsyncStorage.getItem(
        'onboardingCompleted',
      );
      setUserNameState(savedUserName || '');
      // Nothing remembered yet falls back to the profile name, so the first
      // lobby visit is already filled in.
      setMultiplayerNameState(
        resolveInitialName(savedMultiplayerName, savedUserName),
      );
      setOnboardingCompletedState(savedOnboardingCompleted === 'true');

      // The five counters were written and never read, so every launch started
      // them at 0 and the numbers on the stats screens were session-only. Read
      // them here, inside the try, so a storage fault leaves the zero defaults
      // in place rather than rejecting the mount effect.
      const counters = await loadCounters();
      setTotalQuestionsAnsweredState(counters.totalQuestionsAnswered);
      setTotalCorrectAnswersState(counters.totalCorrectAnswers);
      setTotalWrongAnswersState(counters.totalWrongAnswers);
      setTotalWonGamesState(counters.totalWonGames);
      setTotalLostGamesState(counters.totalLostGames);

      // Create a separate effect to handle checking for updates
    } catch (error) {
      console.error('Failed to load settings', error);
    }
  };

  // Add a separate useEffect that watches remoteUpdateEnabled
  useEffect(() => {
    // Only run checkForQuizzesUpdate after the initial load
    // and when remoteUpdateEnabled changes to true
    if (remoteUpdateEnabled && lastUpdateDate !== getTodaysDate()) {
      checkForQuizzesUpdate().then((updated) => {
        if (updated) {
          AsyncStorage.setItem('lastUpdateDate', getTodaysDate());
        }
      });
    }
  }, [remoteUpdateEnabled]); // This effect runs when remoteUpdateEnabled changes

  // --- Configuration ---

  // Load settings from AsyncStorage on component mount
  useEffect(() => {
    (async () => {
      await loadSettings();
      setIsLanguageReady(true);
    })();
  }, []);

  // Listen for i18n.language or userQuizLoadEnabled changes and update quizzes accordingly
  React.useEffect(() => {
    (async () => {
      if (userQuizLoadEnabled) {
        const userQuizzes = await loadUserQuizzes();
        setQuizzes(getLocalQuizzes(userQuizzes));
      } else {
        setQuizzes(getLocalQuizzes());
      }
      setLanguageState(i18n.language);
    })();
  }, [i18n.language, userQuizLoadEnabled]);

  if (!splashDone) {
    // The splash owns its own timing: it sits until settings are loaded and it
    // has been readable for long enough, then fades away and hands over.
    return (
      <AppSplash ready={isLanguageReady} onDone={() => setSplashDone(true)} />
    );
  }

  return (
    <QuizContext.Provider
      value={{
        // User personalization
        userName,
        setUserName,
        multiplayerName,
        setMultiplayerName,
        onboardingCompleted,
        completeOnboarding,
        // Quiz settings
        selectedQuizName,
        setSelectedQuizName,
        flashcardsEnabled,
        setFlashcardsEnabled,
        notificationsEnabled,
        setNotificationsEnabled,
        showExplanation,
        setShowExplanation,
        quizzes,
        checkForQuizzesUpdate,
        totalQuestionsAnswered,
        setTotalQuestionsAnswered,
        totalCorrectAnswers,
        setTotalCorrectAnswers,
        totalWrongAnswers,
        setTotalWrongAnswers,
        totalWonGames,
        setTotalWonGames,
        totalLostGames,
        setTotalLostGames,
        setAudioEnabled,
        audioEnabled,
        setRemoteUpdateEnabled,
        remoteUpdateEnabled,
        setRemoteAdress,
        remoteAddress,
        resetState,
        language,
        setLanguage,
        userQuizLoadEnabled,
        setUserQuizLoadEnabled,
        musicEnabled,
        setMusicEnabled,
        readerModeEnabled,
        setReaderModeEnabled,
        availableVoices,
        selectedVoice,
        setSelectedVoice,
        textInputAnswerMode,
        setTextInputAnswerMode,
        timerEnabled,
        setTimerEnabled,
        timerDuration,
        setTimerDuration,
        // Kids mode
        kidsMode,
        setKidsMode,
        // Essays
        essays,
        getEssayByCategory,
      }}
    >
      {children}
    </QuizContext.Provider>
  );
};

export const useQuiz = (): QuizContextType => {
  const context = useContext(QuizContext);
  if (!context) {
    throw new Error('useQuiz must be used within a QuizProvider');
  }
  return context;
};
