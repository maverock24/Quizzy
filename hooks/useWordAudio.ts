import { Audio } from 'expo-av';
import { useCallback, useEffect, useRef } from 'react';

import { useQuiz } from '@/components/Quizprovider';

/**
 * The player for the bundled recordings of the English words: one play per
 * request, one `Audio.Sound` per play, silent when the player turned the app's
 * sound off, and nothing left loaded behind a finished play or a screen that
 * went away.
 *
 * It takes the asset handle rather than a word, so the caller resolves it from
 * `ENGLISH_WORDS` and this file stays free of content and of translated
 * strings: both live in the screen.
 */
export function useWordAudio() {
  const { audioEnabled } = useQuiz();
  const soundRef = useRef<Audio.Sound | null>(null);
  /**
   * True while the screen is mounted. A sound is created across an `await`, and
   * the unmount cleanup can run inside that gap: without this the sound would
   * start after the screen had gone and never be unloaded.
   */
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    // Nothing in this app has ever set the audio mode, so an iPhone with the
    // ringer switched off would play no word at all. Set once, and a platform
    // that does not know the mode still plays through the speaker.
    const configure = async () => {
      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      } catch {
        // The recording still plays; only the silent switch is unaffected.
      }
    };
    configure();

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

  const playWord = useCallback(
    async (handle: number) => {
      if (!audioEnabled) return;

      try {
        // One word at a time: the previous recording never overlaps the next.
        if (soundRef.current) {
          await soundRef.current.unloadAsync();
          soundRef.current = null;
        }

        const { sound } = await Audio.Sound.createAsync(handle);
        if (!mounted.current) {
          // The screen went while the recording was loading: drop it.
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
        // A browser that blocks autoplay rejects here, and an unhandled
        // rejection would be worse than a word that did not play.
        console.warn('Failed to play the word:', error);
      }
    },
    [audioEnabled],
  );

  return { playWord };
}
