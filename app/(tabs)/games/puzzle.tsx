import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { PuzzleTile } from '@/components/games/PuzzleTile';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  BEST_TEXT,
  HUD_HEIGHT,
  OVERLAY_PANEL,
  SPACING,
  tileSideFor,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { formatBestTime } from '@/services/games/gameProgress';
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
 * What the board does not get: the shell's back row, the moves HUD above it and
 * the scoreboard under it. Measured at 390 x 844 the board started 102 px into
 * the page, and a width-only 4x4 board on a 720 px window ended under the tab
 * bar, so the screen declares this and the grid is fitted to what is left.
 */
const PUZZLE_CHROME = BACK_ROW_HEIGHT + HUD_HEIGHT + HUD_HEIGHT;

/** One tick of the clock, in milliseconds: the board is timed in whole seconds. */
const TICK_MS = 1000;

/**
 * The live clock, `m:ss` from zero. `formatBestTime` refuses a zero because a
 * stored best of zero is nonsense, but a clock has to start somewhere.
 */
function formatClock(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

/**
 * The picture puzzle: tap two pieces to swap them, until the picture is whole.
 * The board and the picture are dealt once per game, every tap goes through the
 * pure rules, and a solved board is recorded and paid out exactly once.
 *
 * The screen is also the only one that times itself: the clock starts when the
 * board is dealt, stops when the picture is whole, and the finish is stored as
 * a best time beside the move count.
 */
export default function PuzzleScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap } = useFeedback();
  const { width, height } = useWindowDimensions();

  // The picture and the rest of the bag are one deal, and the bag itself is in
  // `puzzleTiles`, not here: a bag in this state dies with the screen, so a
  // back press to the hub rerolled it. The screen deals once per mount, which
  // is the next picture of the session's cycle.
  const [deal, setDeal] = useState(() => drawSessionPicture());
  const [order, setOrder] = useState<number[]>(() => shuffledOrder());
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [finished, setFinished] = useState(false);
  /** How long this board has taken, in milliseconds, as the clock shows it. */
  const [elapsedMs, setElapsedMs] = useState(0);
  /** When this board was dealt: the clock counts from here. */
  const startedAt = useRef(Date.now());
  /** A solved board records and pays out once, however many renders follow it. */
  const settled = useRef(false);

  // The one interval a board owns. It is dropped the moment the round is over,
  // and again when the screen goes, so a finished game never ticks.
  useEffect(() => {
    if (finished) {
      return;
    }
    const timer = setInterval(() => {
      setElapsedMs(Date.now() - startedAt.current);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [finished]);

  const side = tileSideFor({
    windowWidth: width,
    windowHeight: height,
    gap: TILE_GAP,
    columns: PUZZLE_SIZE,
    rows: PUZZLE_SIZE,
    chrome: PUZZLE_CHROME,
  });
  const boardSide = side * PUZZLE_SIZE + TILE_GAP * (PUZZLE_SIZE - 1);
  const picture = PUZZLE_IMAGES[deal.picture];
  const bestMoves = progress.puzzle.bestMoves;
  const bestTimeMs = progress.puzzle.bestTimeMs;

  /** What the solved puzzle earned, the best in the accent. */
  const resultLines: GameResultLine[] = [
    { text: `${t('kids_game_moves')}: ${moves}` },
    { text: `${t('kids_game_time')}: ${formatClock(elapsedMs)}` },
  ];
  if (bestMoves !== undefined) {
    resultLines.push({
      text: t('kids_game_best_moves', { moves: bestMoves }),
      accent: true,
    });
  }

  /** One solved puzzle: one recorded result, one payout, once. */
  const finish = (moveCount: number) => {
    if (settled.current) {
      return;
    }
    settled.current = true;
    const timeMs = Date.now() - startedAt.current;
    setElapsedMs(timeMs);
    const improved = record('puzzle', { moves: moveCount, timeMs });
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
    settled.current = false;
    startedAt.current = Date.now();
    setElapsedMs(0);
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
      style={OVERLAY_PANEL}
      onAction={newGame}
    />
  ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="puzzle-moves">
          {t('kids_game_moves')}: {moves}
        </Text>
      </View>

      {/* The round's clock beside the bests it is chasing: the time and the
          moves, each with the child's own best. A best that does not exist yet
          is not printed, so nothing pretends to be a record. */}
      <View style={styles.scoreboard} testID="puzzle-scoreboard">
        <Text style={styles.scoreboardLine} testID="puzzle-time">
          {t('kids_game_time')}: {formatClock(elapsedMs)}
        </Text>
        {bestTimeMs !== undefined ? (
          <Text style={styles.scoreboardLine} testID="puzzle-best-time">
            {t('kids_game_best_time', { time: formatBestTime(bestTimeMs) })}
          </Text>
        ) : null}
        {bestMoves !== undefined ? (
          <Text style={styles.scoreboardLine} testID="puzzle-best-moves">
            {t('kids_game_best_moves', { moves: bestMoves })}
          </Text>
        ) : null}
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
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.hud,
  },
  hudLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.65)',
  },
  scoreboard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACING.section,
    marginBottom: SPACING.hud,
  },
  // `BEST_TEXT` rather than the HUD's dimmer grey: this strip sits high on the
  // screen, where the gradient is at its lightest, and 13 px there needs 4.5:1.
  scoreboardLine: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: BEST_TEXT,
  },
  board: {
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
