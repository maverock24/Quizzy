import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  EMPTY_PROGRESS,
  GameId,
  GameOutcome,
  GamesProgress,
  mergeResult,
  parseProgress,
} from '@/services/games/gameProgress';

export const KIDS_GAMES_STORAGE_KEY = 'quizzy_kids_games';

/**
 * The three games' best results, loaded once on mount and saved as one blob
 * after every change. `record` is the only writer and it reports whether the
 * finished game beat a personal best, which is what the reward layer pays out
 * on. No translated string lives here: the screens pass them in.
 */
export function useGameProgress() {
  const [progress, setProgress] = useState<GamesProgress>(EMPTY_PROGRESS);
  const [isLoaded, setIsLoaded] = useState(false);
  /**
   * The ref is the source of truth so `record` can answer `improved` in the
   * same tick, before React has run the state updater. Every write goes
   * through here and through the state together, so the two cannot diverge.
   */
  const latest = useRef<GamesProgress>(EMPTY_PROGRESS);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(KIDS_GAMES_STORAGE_KEY);
        if (cancelled) {
          return;
        }
        const parsed = parseProgress(raw);
        latest.current = parsed;
        setProgress(parsed);
      } catch (error) {
        console.error('Failed to load kids games progress:', error);
      } finally {
        if (!cancelled) {
          setIsLoaded(true);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    const save = async () => {
      try {
        await AsyncStorage.setItem(
          KIDS_GAMES_STORAGE_KEY,
          JSON.stringify(progress),
        );
      } catch (error) {
        console.error('Failed to save kids games progress:', error);
      }
    };
    save();
  }, [progress, isLoaded]);

  const record = useCallback(
    (gameId: GameId, outcome: GameOutcome): boolean => {
      const { result, improved } = mergeResult(latest.current[gameId], outcome);
      const next: GamesProgress = { ...latest.current, [gameId]: result };
      latest.current = next;
      setProgress(next);
      return improved;
    },
    [],
  );

  return { progress, isLoaded, record };
}
