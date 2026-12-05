import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  EMPTY_LEVELS,
  EMPTY_PROGRESS,
  GameId,
  GameLevel,
  GameLevels,
  GameOutcome,
  GamesProgress,
  formatProgress,
  mergeLevel,
  mergeResult,
  parseProgress,
} from '@/services/games/gameProgress';

export const KIDS_GAMES_STORAGE_KEY = 'quizzy_kids_games';

/**
 * Every solo game's best results and its chosen level, read from storage on
 * mount and again every time the screen holding this hook is focused, and saved
 * as one blob after every change. `record` and `setLevel` are the only writers;
 * `record` reports whether the finished game beat a personal best, which is what
 * the reward layer pays out on, and `setLevel` stores the level a child picked.
 *
 * The focus read is what keeps the hub honest: the stack leaves it mounted
 * behind a game, so without it a best result set by the game would only show up
 * after a reload. No translated string lives here: the screens pass them in.
 */
export function useGameProgress() {
  const [progress, setProgress] = useState<GamesProgress>(EMPTY_PROGRESS);
  const [levels, setLevels] = useState<GameLevels>(EMPTY_LEVELS);
  const [isLoaded, setIsLoaded] = useState(false);
  /**
   * The refs are the source of truth so `record` can answer `improved` in the
   * same tick, before React has run the state updater. Every write goes through
   * here and through the state together, so the two cannot diverge.
   */
  const latestResults = useRef<GamesProgress>(EMPTY_PROGRESS);
  const latestLevels = useRef<GameLevels>(EMPTY_LEVELS);
  /**
   * The blob storage last handed back or last took from us, serialised. It lets
   * a read tell "the same results" from "new ones", so a focus read that
   * changed nothing costs no render, and the save effect never writes a blob
   * back to the storage it just came from.
   */
  const stored = useRef<string | null>(null);
  /**
   * Set by `record` and by `setLevel`. A read that lands after either is
   * dropped: storage may not have caught up with the local write yet, so
   * applying it would undo it.
   */
  const written = useRef(false);

  /** Folds one blob read into the state the rest of this instance reads. */
  const applyStored = useCallback((raw: string | null) => {
    if (written.current) {
      return;
    }
    const parsed = parseProgress(raw);
    // Only `parseProgress` and the merge helpers build these objects, so two
    // equal blobs serialise the same way and this comparison is exact.
    const serialised = formatProgress(parsed.results, parsed.levels);
    if (serialised === stored.current) {
      return;
    }
    stored.current = serialised;
    latestResults.current = parsed.results;
    latestLevels.current = parsed.levels;
    setProgress(parsed.results);
    setLevels(parsed.levels);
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
    const serialised = formatProgress(progress, levels);
    if (serialised === stored.current) {
      return;
    }
    const save = async () => {
      // Claimed before the await: this is the newest blob either way, and a
      // later write starts its own save instead of waiting on this one.
      stored.current = serialised;
      try {
        await AsyncStorage.setItem(KIDS_GAMES_STORAGE_KEY, serialised);
      } catch (error) {
        console.error('Failed to save kids games progress:', error);
      }
    };
    save();
  }, [progress, levels, isLoaded]);

  const record = useCallback(
    (gameId: GameId, outcome: GameOutcome): boolean => {
      const { result, improved } = mergeResult(
        latestResults.current[gameId],
        outcome,
      );
      const next: GamesProgress = {
        ...latestResults.current,
        [gameId]: result,
      };
      written.current = true;
      latestResults.current = next;
      setProgress(next);
      return improved;
    },
    [],
  );

  /**
   * The level a child picked for one game. It takes the same save path as a
   * result: the state change is what the effect above writes, so a level and a
   * result can never be stored separately.
   */
  const setLevel = useCallback((gameId: GameId, level: GameLevel) => {
    const next = mergeLevel(latestLevels.current, gameId, level);
    written.current = true;
    latestLevels.current = next;
    setLevels(next);
  }, []);

  return { progress, levels, isLoaded, record, setLevel };
}
