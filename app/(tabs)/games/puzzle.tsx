import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { PuzzleTile } from '@/components/games/PuzzleTile';
import { ACCENTS, tileSideFor } from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  PUZZLE_IMAGES,
  PUZZLE_SIZE,
  drawSessionPicture,
  isSolved,
  shuffledOrder,
  sourceForTile,
  swapPieces,
} from '@/services/games/puzzleTiles';

/** Space between two tiles, in pixels. */
const TILE_GAP = 6;

/**
 * The picture puzzle: tap two pieces to swap them, until the picture is whole.
 * The board and the picture are dealt once per game, every tap goes through the
 * pure rules, and a solved board is recorded and paid out exactly once.
 */
export default function PuzzleScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap } = useFeedback();
  const { width } = useWindowDimensions();

  // The picture and the rest of the bag are one deal, and the bag itself is in
  // `puzzleTiles`, not here: a bag in this state dies with the screen, so a
  // back press to the hub rerolled it. The screen deals once per mount, which
  // is the next picture of the session's cycle.
  const [deal, setDeal] = useState(() => drawSessionPicture());
  const [order, setOrder] = useState<number[]>(() => shuffledOrder());
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [finished, setFinished] = useState(false);

  const side = tileSideFor(width, TILE_GAP, PUZZLE_SIZE);
  const boardSide = side * PUZZLE_SIZE + TILE_GAP * (PUZZLE_SIZE - 1);
  const picture = PUZZLE_IMAGES[deal.picture];
  const bestMoves = progress.puzzle.bestMoves;

  /** What the solved puzzle earned, the best in the accent. */
  const resultLines: GameResultLine[] = [
    { text: `${t('kids_game_moves')}: ${moves}` },
  ];
  if (bestMoves !== undefined) {
    resultLines.push({
      text: t('kids_game_best_moves', { moves: bestMoves }),
      accent: true,
    });
  }

  /** One solved puzzle: one recorded result, one payout, once. */
  const finish = (moveCount: number) => {
    const improved = record('puzzle', { moves: moveCount });
    awardGameXp(rewardFor(improved));
    setFinished(true);
  };

  const handlePress = (slot: number) => {
    if (finished) {
      return;
    }

    if (selected === null) {
      setSelected(slot);
      return;
    }

    if (selected === slot) {
      setSelected(null);
      return;
    }

    const nextOrder = swapPieces(order, selected, slot);
    setSelected(null);
    // A refused swap is the board handed back unchanged: no move, no sound.
    if (nextOrder === order) {
      return;
    }

    const moveCount = moves + 1;
    setOrder(nextOrder);
    setMoves(moveCount);
    tap();

    if (isSolved(nextOrder)) {
      finish(moveCount);
    }
  };

  const newGame = () => {
    // The next picture off the session's bag, which is a clean cycle once the
    // last one has been played, and never the picture that just closed it.
    setDeal(drawSessionPicture());
    setOrder(shuffledOrder());
    setSelected(null);
    setMoves(0);
    setFinished(false);
  };

  /** The win notice: over the board, so it cannot land below the fold. */
  const resultPanel = finished ? (
    <GameResultPanel
      title={t('kids_game_win')}
      lines={resultLines}
      actionLabel={t('kids_game_new_game')}
      accent={ACCENTS.puzzle}
      testID="puzzle-result"
      actionTestID="puzzle-new-game"
      style={styles.resultPanel}
      onAction={newGame}
    />
  ) : undefined;

  return (
    <GamesScreenShell
      title={t('kids_game_puzzle_title')}
      entranceBase={2}
      overlay={resultPanel}
    >
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="puzzle-moves">
          {t('kids_game_moves')}: {moves}
        </Text>
      </View>

      {/* Out of the accessibility tree once the round is over: the notice is
          what a reader has to hear, and the board under it is finished. */}
      <View style={styles.board} testID="puzzle-board" aria-hidden={finished}>
        <View style={[styles.grid, { width: boardSide, gap: TILE_GAP }]}>
          {order.map((_source, slot) => {
            const { row, col } = sourceForTile(order, slot);

            return (
              <PuzzleTile
                key={slot}
                slot={slot}
                image={picture}
                side={side}
                row={row}
                col={col}
                accessibilityLabel={t('kids_game_piece', { number: slot + 1 })}
                selected={selected === slot}
                onPress={handlePress}
              />
            );
          })}
        </View>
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
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  /** In the overlay, so it needs no gap above it and no run of full width. */
  resultPanel: {
    marginTop: 0,
    width: '100%',
    maxWidth: 420,
  },
});
