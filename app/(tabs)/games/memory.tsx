import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { MemoryTile } from '@/components/games/MemoryTile';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import { MemoryCard, buildDeck } from '@/services/games/memoryDeck';
import { canFlip, isBoardSolved, isMatch } from '@/services/games/memoryRules';

/** How long a wrong pair stays face up before it turns back over. */
const MISS_RESOLVE_MS = 700;

/**
 * The memory pairs game: find the two words that belong together. The deck is
 * dealt once per game, every tap goes through the pure rules, and a finished
 * board is recorded and paid out exactly once.
 */
export default function MemoryScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { match, miss } = useFeedback();

  const [deck, setDeck] = useState<MemoryCard[]>(() => buildDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [finished, setFinished] = useState(false);

  const resolveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Bumped on every deal, so a pending turn-back cannot land on a new board. */
  const deal = useRef(0);

  const clearResolveTimer = useCallback(() => {
    if (resolveTimer.current !== null) {
      clearTimeout(resolveTimer.current);
      resolveTimer.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      // Leaving the screen drops whatever was still counting down.
      deal.current += 1;
      clearResolveTimer();
    };
  }, [clearResolveTimer]);

  /** A wrong pair turns back over after a beat, unless the board changed. */
  const turnBack = () => {
    const current = deal.current;
    clearResolveTimer();
    resolveTimer.current = setTimeout(() => {
      resolveTimer.current = null;
      if (current !== deal.current) {
        return;
      }
      setFlipped([]);
    }, MISS_RESOLVE_MS);
  };

  /** One finished board: one recorded result, one payout, once. */
  const finish = (moveCount: number) => {
    const improved = record('memory', { moves: moveCount });
    awardGameXp(rewardFor(improved));
    setFinished(true);
  };

  const handlePress = (index: number) => {
    if (!canFlip(deck, flipped, matched, index)) {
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
    if (!isMatch(deck, first, second)) {
      miss();
      turnBack();
      return;
    }

    match();
    const nextMatched = [...matched, first, second];
    setMatched(nextMatched);
    setFlipped([]);
    if (isBoardSolved(nextMatched, deck.length)) {
      finish(moveCount);
    }
  };

  const newGame = () => {
    deal.current += 1;
    clearResolveTimer();
    setDeck(buildDeck());
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setFinished(false);
  };

  const bestMoves = progress.memory.bestMoves;

  return (
    <GamesScreenShell title={t('kids_game_memory_title')} entranceBase={2}>
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="memory-moves">
          {t('kids_game_moves')}: {moves}
        </Text>
      </View>

      <View style={styles.board} testID="memory-board">
        {deck.map((card, index) => {
          const faceUp = flipped.includes(index) || matched.includes(index);
          const isMatched = matched.includes(index);
          // What a reader hears for one card: the word once it is face up,
          // plus the fact that it is done.
          const spoken = isMatched
            ? `${card.label}, ${t('kids_game_card_matched')}`
            : faceUp
            ? card.label
            : t('kids_game_card_hidden');

          return (
            <MemoryTile
              key={card.id}
              index={index}
              label={card.label}
              accessibilityLabel={spoken}
              faceUp={faceUp}
              matched={isMatched}
              onPress={handlePress}
            />
          );
        })}
      </View>

      {finished ? (
        <View style={styles.result} testID="memory-result">
          <Text style={styles.resultTitle}>{t('kids_game_win')}</Text>
          <Text style={styles.resultLine}>
            {t('kids_game_moves')}: {moves}
          </Text>
          {bestMoves !== undefined ? (
            <Text style={styles.resultBest}>
              {t('kids_game_best_moves', { moves: bestMoves })}
            </Text>
          ) : null}
          <Pressable
            onPress={newGame}
            style={styles.newGame}
            testID="memory-new-game"
          >
            <Text style={styles.newGameLabel}>{t('kids_game_new_game')}</Text>
          </Pressable>
        </View>
      ) : null}
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  hudLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.65)',
  },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  result: {
    marginTop: 22,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(79,195,247,0.40)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: 'white',
    marginBottom: 8,
  },
  resultLine: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.75)',
    marginBottom: 4,
  },
  resultBest: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4FC3F7',
    marginBottom: 14,
  },
  newGame: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: 'rgba(79,195,247,0.20)',
  },
  newGameLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: 'white',
  },
});
