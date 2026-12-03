import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { PuzzleTile } from '@/components/games/PuzzleTile';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  PUZZLE_IMAGES,
  PUZZLE_SIZE,
  isSolved,
  pickImage,
  shuffledOrder,
  sourceForTile,
  swapPieces,
} from '@/services/games/puzzleTiles';

/** Space between two tiles, in pixels. */
const TILE_GAP = 6;

/** What `GamesScreenShell` already leaves around its content. */
const SHELL_PADDING = 20;

/** The width the shell caps its content at. */
const SHELL_MAX_WIDTH = 550;

/**
 * Side of one tile: three of them plus their gaps fill the content width, so
 * one scale factor serves a phone and a desktop window alike.
 */
function tileSideFor(windowWidth: number): number {
  const content = Math.min(windowWidth, SHELL_MAX_WIDTH) - SHELL_PADDING * 2;
  const side = (content - TILE_GAP * (PUZZLE_SIZE - 1)) / PUZZLE_SIZE;
  return Math.max(Math.floor(side), 1);
}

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

  const [image, setImage] = useState<string>(() => pickImage());
  const [order, setOrder] = useState<number[]>(() => shuffledOrder());
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [finished, setFinished] = useState(false);

  const side = tileSideFor(width);
  const boardSide = side * PUZZLE_SIZE + TILE_GAP * (PUZZLE_SIZE - 1);
  const picture = PUZZLE_IMAGES[image];
  const bestMoves = progress.puzzle.bestMoves;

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
    // A different picture each time, so the deal cannot repeat the last one.
    setImage(pickImage({ exclude: image }));
    setOrder(shuffledOrder());
    setSelected(null);
    setMoves(0);
    setFinished(false);
  };

  return (
    <GamesScreenShell title={t('kids_game_puzzle_title')} entranceBase={2}>
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="puzzle-moves">
          {t('kids_game_moves')}: {moves}
        </Text>
      </View>

      <View style={styles.board} testID="puzzle-board">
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

      {finished ? (
        <View style={styles.result} testID="puzzle-result">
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
            testID="puzzle-new-game"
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
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
