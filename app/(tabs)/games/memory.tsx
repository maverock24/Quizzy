import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { MemoryTile } from '@/components/games/MemoryTile';
import { ACCENTS, OVERLAY_PANEL } from '@/components/games/theme';
import { useMemoryBoard } from '@/hooks/useMemoryBoard';
import { buildDeck } from '@/services/games/memoryDeck';

/**
 * The memory pairs game: find the two cards showing the same animal. The board
 * machine is `useMemoryBoard`; what belongs to this screen is the animal deck
 * and the names a reader hears for its cards.
 */
export default function MemoryScreen() {
  const { t } = useTranslation();
  const { cards, flipped, matched, moves, finished, press, newGame, result } =
    useMemoryBoard({ gameId: 'memory', deal: () => buildDeck() });

  const bestMoves = result.bestMoves;

  /** What the finished game earned, the best in the accent. */
  const resultLines: GameResultLine[] = [
    { text: `${t('kids_game_moves')}: ${moves}` },
  ];
  if (bestMoves !== undefined) {
    resultLines.push({
      text: t('kids_game_best_moves', { moves: bestMoves }),
      accent: true,
    });
  }

  /** The win notice: over the board, so it cannot land below the fold. */
  const resultPanel = finished ? (
    <GameResultPanel
      title={t('kids_game_win')}
      lines={resultLines}
      actionLabel={t('kids_game_new_game')}
      accent={ACCENTS.memory}
      testID="memory-result"
      actionTestID="memory-new-game"
      style={OVERLAY_PANEL}
      onAction={newGame}
    />
  ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="memory-moves">
          {t('kids_game_moves')}: {moves}
        </Text>
      </View>

      <View style={styles.board} testID="memory-board">
        {cards.map((card, index) => {
          const faceUp = flipped.includes(index) || matched.includes(index);
          const isMatched = matched.includes(index);
          // What a reader hears for one card: the animal's name once it is
          // face up, plus the fact that it is done. The name is content, so it
          // stays English on a German screen, the way the pair words did.
          const spoken = isMatched
            ? `${card.subject}, ${t('kids_game_card_matched')}`
            : faceUp
            ? card.subject
            : t('kids_game_card_hidden');

          return (
            <MemoryTile
              key={card.id}
              index={index}
              image={card.image}
              face="photo"
              accent={ACCENTS.memory}
              accessibilityLabel={spoken}
              faceUp={faceUp}
              matched={isMatched}
              onPress={press}
            />
          );
        })}
      </View>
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
});
