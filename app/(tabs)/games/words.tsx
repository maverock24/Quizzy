import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { MemoryTile } from '@/components/games/MemoryTile';
import {
  ACCENTS,
  SECONDARY_TEXT,
  SPACING,
  TYPE,
} from '@/components/games/theme';
import { useMemoryBoard } from '@/hooks/useMemoryBoard';
import { buildWordDeck } from '@/services/games/wordMemoryDeck';

/**
 * Word memory: find the photograph and the word that mean the same thing. The
 * board is the memory board, so the flip, the turn-back and the payout are
 * `useMemoryBoard`'s; the difference is that one card of each pair prints its
 * word instead of showing it.
 *
 * The word stays English on every screen: the photograph carries the meaning,
 * so nothing here translates content. Only the marker that tells a word card
 * from a photo card is interface.
 */
export default function WordsScreen() {
  const { t } = useTranslation();
  const { cards, flipped, matched, moves, finished, press, newGame, result } =
    useMemoryBoard({ gameId: 'words', deal: () => buildWordDeck() });

  /** The word card's own accessible noun, so the two faces differ non-visually. */
  const nounFor = (word: string, kind: 'photo' | 'word') =>
    kind === 'word' ? `${word}, ${t('kids_game_card_word')}` : word;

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

  return (
    <GamesScreenShell title={t('kids_game_words_title')} entranceBase={2}>
      {result.plays === 0 ? (
        <Text style={styles.coaching} testID="words-coaching">
          {t('kids_game_words_coaching')}
        </Text>
      ) : null}

      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="words-moves">
          {t('kids_game_moves')}: {moves}
        </Text>
      </View>

      <View style={styles.board} testID="words-board">
        {cards.map((card, index) => {
          const faceUp = flipped.includes(index) || matched.includes(index);
          const isMatched = matched.includes(index);
          // A word card announces the word and the fact that it is the word:
          // two cards announcing one noun are unusable non-visually.
          const noun = nounFor(card.word, card.kind);
          const spoken = isMatched
            ? `${noun}, ${t('kids_game_card_matched')}`
            : faceUp
            ? noun
            : t('kids_game_card_hidden');

          return (
            <MemoryTile
              key={card.id}
              index={index}
              image={card.image}
              word={card.word}
              face={card.kind}
              accent={ACCENTS.words}
              accessibilityLabel={spoken}
              faceUp={faceUp}
              matched={isMatched}
              onPress={press}
            />
          );
        })}
      </View>

      {finished ? (
        <GameResultPanel
          title={t('kids_game_win')}
          lines={resultLines}
          actionLabel={t('kids_game_new_game')}
          accent={ACCENTS.words}
          testID="words-result"
          actionTestID="words-new-game"
          onAction={newGame}
        />
      ) : null}
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  coaching: {
    ...TYPE.body,
    color: SECONDARY_TEXT,
    marginBottom: SPACING.hud,
  },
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
    color: SECONDARY_TEXT,
  },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
});
