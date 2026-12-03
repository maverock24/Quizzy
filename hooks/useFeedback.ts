import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useQuiz } from '@/components/Quizprovider';

type HapticKind = 'light' | 'success' | 'error';
type GameSound = 'tap' | 'match' | 'miss' | 'roll';

/**
 * The sounds the games share, all of them already shipped for the quiz. Tap and
 * roll reuse the answer-selected click because the dice and the tiles should
 * sound the same as pressing an answer.
 */
const SOUND_FILES: Record<GameSound, number> = {
  tap: require('../assets/sounds/answer_selected.mp3'),
  roll: require('../assets/sounds/answer_selected.mp3'),
  match: require('../assets/sounds/correct_answer.mp3'),
  miss: require('../assets/sounds/wrong_answer.mp3'),
};

/**
 * Haptics do not exist on web, so every path goes through this helper and the
 * helper leaves early. Calling into `expo-haptics` on web is a no-op only by
 * luck, and a rejected promise there is not worth a crash on a child's tablet.
 */
const triggerHaptic = (kind: HapticKind) => {
  if (Platform.OS === 'web') return;

  try {
    if (kind === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (kind === 'error') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Haptics are missing on some simulators.
  }
};

/**
 * The games' shared feedback: one sound plus one haptic per game event, silent
 * when the player turned audio off. Sounds are created per play and unloaded
 * when they finish and when the screen goes away, so a game screen that is
 * opened and closed twenty times leaves no loaded sounds behind.
 *
 * No translated string lives here: the screens pass their own.
 */
export function useFeedback() {
  const { audioEnabled } = useQuiz();
  const soundRef = useRef<Audio.Sound | null>(null);
  /**
   * True while the screen is mounted. A sound is created across an `await`, and
   * the unmount cleanup can run inside that gap: without this the sound would
   * start after the screen had gone and never be unloaded.
   */
  const mounted = useRef(true);

  const playSound = useCallback(
    async (kind: GameSound) => {
      if (!audioEnabled) return;

      try {
        if (soundRef.current) {
          await soundRef.current.unloadAsync();
          soundRef.current = null;
        }

        const { sound } = await Audio.Sound.createAsync(SOUND_FILES[kind]);
        if (!mounted.current) {
          // The screen went while the sound was loading: drop it.
          sound.unloadAsync().catch(() => {
            // Nothing holds it, so there is nothing to report.
          });
          return;
        }
        soundRef.current = sound;

        sound.setOnPlaybackStatusUpdate((status) => {
          if (!status.isLoaded || !status.didJustFinish) return;
          sound
            .unloadAsync()
            .catch(() => {
              // The unmount cleanup may have got there first.
            })
            .finally(() => {
              if (soundRef.current === sound) {
                soundRef.current = null;
              }
            });
        });

        await sound.playAsync();
      } catch (error) {
        console.warn('Failed to play game sound:', error);
      }
    },
    [audioEnabled],
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const sound = soundRef.current;
      soundRef.current = null;
      if (sound) {
        sound.unloadAsync().catch(() => {
          // Already unloaded by the completion handler.
        });
      }
    };
  }, []);

  const tap = useCallback(() => {
    triggerHaptic('light');
    playSound('tap');
  }, [playSound]);

  const match = useCallback(() => {
    triggerHaptic('success');
    playSound('match');
  }, [playSound]);

  const miss = useCallback(() => {
    triggerHaptic('error');
    playSound('miss');
  }, [playSound]);

  const roll = useCallback(() => {
    triggerHaptic('light');
    playSound('roll');
  }, [playSound]);

  return { tap, match, miss, roll };
}
