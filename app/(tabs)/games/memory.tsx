import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { MemoryTile } from '@/components/games/MemoryTile';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  HUD_HEIGHT,
  OVERLAY_PANEL,
  tileSideFor,
} from '@/components/games/theme';
import { useMemoryBoard } from '@/hooks/useMemoryBoard';
import { buildDeck } from '@/services/games/memoryDeck';

/** The board is sixteen cards, four to a row. */
const COLUMNS = 4;
const ROWS = 4;

/** The gap between two cards, in pixels. */
const CARD_GAP = 8;

/**
 * What the board does not get: the shell's back row and the moves HUD above it.
 *
 * The cards were a percentage of the board's width, which no height could cap:
 * at 1280 x 720 the board was 479 px tall and cleared the tab bar by luck, and
 * any shorter window put the last row under it. The screen declares this and
 * the cards are fitted to what is left.
 */
const MEMORY_CHROME = BACK_ROW_HEIGHT + HUD_HEIGHT;

/**
 * The memory pairs game: find the two cards showing the same animal. The board
 * machine is `useMemoryBoard`; what belongs to this screen is the animal deck
 * and the names a reader hears for its cards.
 */
export default function MemoryScreen() {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { cards, flipped, matched, moves, finished, press, newGame, result } =
    useMemoryBoard({ gameId: 'memory', deal: () => buildDeck() });

  const side = tileSideFor({
    windowWidth: width,
    windowHeight: height,
    gap: CARD_GAP,
    columns: COLUMNS,
    rows: ROWS,
    chrome: MEMORY_CHROME,
  });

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

      <View
        // Pinned to the four columns the deck is dealt as. Left to wrap on its
        // own, sixteen cards reflow to five a row as soon as a short window makes
        // `side` small enough, and the board becomes 5-5-5-1.
        style={[
          styles.board,
          { width: COLUMNS * side + CARD_GAP * (COLUMNS - 1) },
        ]}
        testID="memory-board"
      >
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
              side={side}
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
    // An explicit gap, not `space-between`: the cards' side and these gaps are
    // exactly the budget the screen fitted, so a row ends where it was measured,
    // and the width is given from that sum, so exactly four fit across.
    gap: CARD_GAP,
    alignSelf: 'center',
  },
});
