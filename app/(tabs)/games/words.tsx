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
  SECONDARY_TEXT,
  SPACING,
  TYPE,
  tileSideFor,
} from '@/components/games/theme';
import { useMemoryBoard } from '@/hooks/useMemoryBoard';
import { buildWordDeck } from '@/services/games/wordMemoryDeck';

/** The board is sixteen cards, four to a row. */
const COLUMNS = 4;
const ROWS = 4;

/** The gap between two cards, in pixels. */
const CARD_GAP = 8;

/**
 * The coaching line's cost while it is drawn: its 20 px line and the 14 px
 * under it. It is only shown before the first move, but it is reserved always,
 * so the board does not jump up under the child's finger when it goes.
 */
const COACHING_HEIGHT = 20 + SPACING.hud;

/**
 * What the board does not get: the shell's back row, the coaching line and the
 * moves HUD.
 *
 * The cards were a percentage of the board's width, which no height could cap,
 * so a window shorter than the board needed put its last row under the tab bar.
 * The screen declares this and the cards are fitted to what is left; at
 * 1280 x 720 the 119 px card also ends the board inside the 610 px a game gets.
 */
const WORDS_CHROME = BACK_ROW_HEIGHT + COACHING_HEIGHT + HUD_HEIGHT;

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
  const { width, height } = useWindowDimensions();
  const { cards, flipped, matched, moves, finished, press, newGame, result } =
    useMemoryBoard({ gameId: 'words', deal: () => buildWordDeck() });

  const side = tileSideFor({
    windowWidth: width,
    windowHeight: height,
    gap: CARD_GAP,
    columns: COLUMNS,
    rows: ROWS,
    chrome: WORDS_CHROME,
  });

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

  /** The win notice: over the board, so it cannot land below the fold. */
  const resultPanel = finished ? (
    <GameResultPanel
      title={t('kids_game_win')}
      lines={resultLines}
      actionLabel={t('kids_game_new_game')}
      accent={ACCENTS.words}
      testID="words-result"
      actionTestID="words-new-game"
      style={OVERLAY_PANEL}
      onAction={newGame}
    />
  ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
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

      <View
        // Pinned to the four columns the deck is dealt as. Left to wrap on its
        // own, sixteen cards reflow to five a row as soon as a short window makes
        // `side` small enough, and the board becomes 5-5-5-1.
        style={[
          styles.board,
          { width: COLUMNS * side + CARD_GAP * (COLUMNS - 1) },
        ]}
        testID="words-board"
      >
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
  coaching: {
    ...TYPE.body,
    color: SECONDARY_TEXT,
    marginBottom: SPACING.hud,
  },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.hud,
  },
  hudLabel: {
    ...TYPE.hud,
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
