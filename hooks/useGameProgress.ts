import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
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
 * Every solo game's best results, read from storage on mount and again every
 * time the screen holding this hook is focused, and saved as one blob after
 * every change. `record` is the only writer and it reports whether the finished
 * game beat a personal best, which is what the reward layer pays out on.
 *
 * The focus read is what keeps the hub honest: the stack leaves it mounted
 * behind a game, so without it a best result set by the game would only show up
 * after a reload. No translated string lives here: the screens pass them in.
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
  /**
   * The blob storage last handed back or last took from us, serialised. It lets
   * a read tell "the same results" from "new ones", so a focus read that
   * changed nothing costs no render, and the save effect never writes a blob
   * back to the storage it just came from.
   */
  const stored = useRef<string | null>(null);
  /**
   * Set by `record`. A read that lands after it is dropped: storage may not
   * have caught up with the result yet, so applying it would undo the record.
   */
  const recorded = useRef(false);

  /** Folds one blob read into the state the rest of this instance reads. */
  const applyStored = useCallback((raw: string | null) => {
    if (recorded.current) {
      return;
    }
    const parsed = parseProgress(raw);
    // Only `parseProgress` and `mergeResult` build these objects, so two equal
    // blobs serialise the same way and this comparison is exact.
    const serialised = JSON.stringify(parsed);
    if (serialised === stored.current) {
      return;
    }
    stored.current = serialised;
    latest.current = parsed;
    setProgress(parsed);
  }, []);

  const read = useCallback(async () => {
    try {
      applyStored(await AsyncStorage.getItem(KIDS_GAMES_STORAGE_KEY));
    } catch (error) {
      console.error('Failed to load kids games progress:', error);
    }
  }, [applyStored]);

  // The first read, and the one that unlocks saving.
  useEffect(() => {
    read().finally(() => setIsLoaded(true));
  }, [read]);

  // Coming back to a screen re-reads what the game in front of it wrote.
  useFocusEffect(
    useCallback(() => {
      read();
    }, [read]),
  );

  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    const serialised = JSON.stringify(progress);
    if (serialised === stored.current) {
      return;
    }
    const save = async () => {
      // Claimed before the await: this is the newest blob either way, and a
      // later `record` starts its own save instead of waiting on this one.
      stored.current = serialised;
      try {
        await AsyncStorage.setItem(KIDS_GAMES_STORAGE_KEY, serialised);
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
      recorded.current = true;
      latest.current = next;
      setProgress(next);
      return improved;
    },
    [],
  );

  return { progress, isLoaded, record };
}
