import { useCallback, useEffect, useRef, useState } from 'react';

import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { GameId, GameResult } from '@/services/games/gameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import { canFlip, isBoardSolved, isMatch } from '@/services/games/memoryRules';

/** How long a wrong pair stays face up before it turns back over. */
const MISS_RESOLVE_MS = 700;

/** What a board needs from its screen: an id to store under, and a deal. */
export interface MemoryBoardOptions<C extends { pairId: string }> {
  /** The game this board records and pays out under. */
  gameId: GameId;
  /**
   * Deals one board. Called for the first board and for every deal after it,
   * never as a dependency: a caller is free to pass a fresh function.
   */
  deal: () => C[];
}

export interface MemoryBoard<C extends { pairId: string }> {
  cards: C[];
  flipped: number[];
  matched: number[];
  moves: number;
  finished: boolean;
  /** One tap on the card at `index`, refused by the rules when it must be. */
  press: (index: number) => void;
  newGame: () => void;
  /** This game's stored results, so the screen prints its own best. */
  result: GameResult;
}

/**
 * The board machine both memory screens run: the deck, the flip state, the beat
 * a wrong pair stays face up, the solved check, and the one record plus one
 * payout a finished board earns.
 *
 * It holds no translated string: the screen composes every label. It is not
 * tied to a card shape either, only to cards that know their `pairId`, so the
 * word deck and the animal deck share it.
 */
export function useMemoryBoard<C extends { pairId: string }>({
  gameId,
  deal,
}: MemoryBoardOptions<C>): MemoryBoard<C> {
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { match, miss } = useFeedback();

  const [cards, setCards] = useState<C[]>(deal);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [finished, setFinished] = useState(false);

  const resolveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Bumped on every deal, so a pending turn-back cannot land on a new board. */
  const dealRef = useRef(0);
  /** A finished board records and pays out once, however many renders follow. */
  const settled = useRef(false);

  const clearResolveTimer = useCallback(() => {
    if (resolveTimer.current !== null) {
      clearTimeout(resolveTimer.current);
      resolveTimer.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      // Leaving the screen drops whatever was still counting down.
      dealRef.current += 1;
      clearResolveTimer();
    };
  }, [clearResolveTimer]);

  /** A wrong pair turns back over after a beat, unless the board changed. */
  const turnBack = () => {
    const current = dealRef.current;
    clearResolveTimer();
    resolveTimer.current = setTimeout(() => {
      resolveTimer.current = null;
      if (current !== dealRef.current) {
        return;
      }
      setFlipped([]);
    }, MISS_RESOLVE_MS);
  };

  /** One finished board: one recorded result, one payout, once. */
  const finish = (moveCount: number) => {
    if (settled.current) {
      return;
    }
    settled.current = true;
    const improved = record(gameId, { moves: moveCount });
    awardGameXp(rewardFor(improved));
    setFinished(true);
  };

  const press = (index: number) => {
    if (!canFlip(cards, flipped, matched, index)) {
      return;
    }

    const faceUp = [...flipped, index];
    const moveCount = moves + 1;
    setFlipped(faceUp);
    setMoves(moveCount);

    if (faceUp.length < 2) {
      return;
    }

    const [first, second] = faceUp;
    if (!isMatch(cards, first, second)) {
      miss();
      turnBack();
      return;
    }

    match();
    const nextMatched = [...matched, first, second];
    setMatched(nextMatched);
    setFlipped([]);
    if (isBoardSolved(nextMatched, cards.length)) {
      finish(moveCount);
    }
  };

  const newGame = () => {
    dealRef.current += 1;
    settled.current = false;
    clearResolveTimer();
    setCards(deal());
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setFinished(false);
  };

  return {
    cards,
    flipped,
    matched,
    moves,
    finished,
    press,
    newGame,
    result: progress[gameId],
  };
}
