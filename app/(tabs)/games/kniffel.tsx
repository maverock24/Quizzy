import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Dice } from '@/components/games/Dice';
import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import {
  CARD_CONTROL_STYLES,
  CONTROL_HEIGHT,
} from '@/components/games/cards/cardScreen';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  CONTROL_BORDER,
  OVERLAY_PANEL,
  RADIUS,
  SPACING,
  SURFACE,
  SURFACE_BORDER,
  TYPE,
  contentWidth,
  tileSideFor,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  KNIFFEL_CATEGORIES,
  KNIFFEL_DICE,
  KNIFFEL_ROUNDS,
  applyScore,
  newKniffel,
  openCategories,
  rollKniffel,
  scoreFor,
  toggleHold,
  totalScore,
  upperBonus,
} from '@/services/games/kniffelRules';
import type {
  KniffelCategory,
  KniffelState,
} from '@/services/games/kniffelRules';

/** The gap between two dice in the row. */
const DICE_GAP = 6;

/** A pressable die clears the 44 pt control floor and this is its cap. */
const MIN_DIE = 44;
const MAX_DIE = 62;

/** The sheet: three columns of five 44 pt cells with 4 px gaps. */
const SHEET_COLUMNS = 3;
const SHEET_ROWS = 5;
const SHEET_GAP = 4;
const CELL_HEIGHT = 44;
const SHEET_HEIGHT = CELL_HEIGHT * SHEET_ROWS + SHEET_GAP * (SHEET_ROWS - 1);

/** The HUD line: its 20 px line and the gap under it. */
const HUD_HEIGHT = 20 + SPACING.section;
/** The gap under the dice row, before the roll control. */
const DICE_ROW_GAP = SPACING.section;
/** The roll control and the gap under it. */
const ROLL_ROW_HEIGHT = CONTROL_HEIGHT + SPACING.section;

/**
 * What the dice row does not get: the shell's back row, the HUD line, the
 * roll row and the whole sheet, with every gap between them. The sheet is 236
 * px tall, so at 1280 x 600 the dice still fit above the fold.
 */
export const KNIFFEL_CHROME =
  BACK_ROW_HEIGHT + HUD_HEIGHT + DICE_ROW_GAP + ROLL_ROW_HEIGHT + SHEET_HEIGHT;

/** The label keys for the thirteen score categories, in sheet order. */
const CATEGORY_KEYS: Record<KniffelCategory, string> = {
  ones: 'kids_game_kniffel_cat_ones',
  twos: 'kids_game_kniffel_cat_twos',
  threes: 'kids_game_kniffel_cat_threes',
  fours: 'kids_game_kniffel_cat_fours',
  fives: 'kids_game_kniffel_cat_fives',
  sixes: 'kids_game_kniffel_cat_sixes',
  threeOfAKind: 'kids_game_kniffel_cat_threeOfAKind',
  fourOfAKind: 'kids_game_kniffel_cat_fourOfAKind',
  fullHouse: 'kids_game_kniffel_cat_fullHouse',
  smallStraight: 'kids_game_kniffel_cat_smallStraight',
  largeStraight: 'kids_game_kniffel_cat_largeStraight',
  kniffel: 'kids_game_kniffel_cat_kniffel',
  chance: 'kids_game_kniffel_cat_chance',
};

/**
 * Kniffel, the solo score chase: roll five drawn dice, hold the ones worth
 * keeping and score or cross out one of thirteen categories per turn. The
 * finished sheet total is recorded once through `useGameProgress` against the
 * stored best. Every state change goes through the pure `kniffelRules`.
 */
export default function KniffelScreen() {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap, roll } = useFeedback();

  const [state, setState] = useState<KniffelState>(newKniffel);
  /** A finished sheet records and pays out once, however many renders follow. */
  const settled = useRef(false);

  // One finished sheet: one recorded result, one payout, once.
  useEffect(() => {
    if (!state.finished || settled.current) {
      return;
    }
    settled.current = true;
    const improved = record('kniffel', { points: totalScore(state.scores) });
    awardGameXp(rewardFor(improved));
  }, [state, record, awardGameXp]);

  const fitted = tileSideFor({
    windowWidth: width,
    windowHeight: height,
    gap: DICE_GAP,
    columns: KNIFFEL_DICE,
    rows: 1,
    chrome: KNIFFEL_CHROME,
  });
  const dieSide = Math.max(MIN_DIE, Math.min(MAX_DIE, fitted));

  const cellWidth = Math.floor(
    (contentWidth(width) - SHEET_GAP * (SHEET_COLUMNS - 1)) / SHEET_COLUMNS,
  );

  const open = openCategories(state);
  const round = Math.min(KNIFFEL_ROUNDS, KNIFFEL_ROUNDS - open.length + 1);
  const total = totalScore(state.scores);
  const bonus = upperBonus(state.scores);
  const canRoll = !state.finished && state.rollsLeft > 0;
  const canHold =
    !state.finished && state.rollsThisTurn > 0 && state.rollsLeft > 0;
  const rollLabel =
    state.rollsThisTurn === 0
      ? t('kids_game_kniffel_roll')
      : t('kids_game_kniffel_roll_again');

  const handleRoll = () => {
    const next = rollKniffel(state);
    if (next === state) {
      return;
    }
    setState(next);
    roll();
  };

  const handleHold = (index: number) => {
    const next = toggleHold(state, index);
    if (next === state) {
      return;
    }
    setState(next);
    tap();
  };

  const handleScore = (category: KniffelCategory) => {
    const next = applyScore(state, category);
    if (next === state) {
      return;
    }
    setState(next);
    tap();
  };

  const newGame = () => {
    settled.current = false;
    setState(newKniffel());
  };

  const bestPoints = progress.kniffel.bestPoints;
  const resultLines: GameResultLine[] = [
    { text: t('kids_game_kniffel_result_points', { points: total }) },
    { text: t('kids_game_kniffel_result_bonus', { points: bonus }) },
  ];
  if (bestPoints !== undefined) {
    resultLines.push({
      text: t('kids_game_best_points', { points: bestPoints }),
      accent: true,
    });
  }

  const resultPanel = state.finished ? (
    <GameResultPanel
      title={t('kids_game_kniffel_result_title')}
      lines={resultLines}
      actionLabel={t('kids_game_new_game')}
      accent={ACCENTS.kniffel}
      testID="kniffel-result"
      actionTestID="kniffel-new-game"
      style={OVERLAY_PANEL}
      onAction={newGame}
    />
  ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <View style={styles.hud} testID="kniffel-hud">
        <Text style={styles.hudLabel}>
          {t('kids_game_kniffel_hud', { round })}
        </Text>
        <Text style={styles.hudLabel} testID="kniffel-total">
          {t('kids_game_kniffel_total', { points: total })}
        </Text>
      </View>

      <View style={styles.diceRow}>
        {state.dice.map((value, index) => (
          <Dice
            key={index}
            value={value}
            size={dieSide}
            held={state.held[index]}
            onPress={canHold ? () => handleHold(index) : undefined}
            label={
              state.held[index]
                ? t('kids_game_kniffel_die_held', { value })
                : t('kids_game_kniffel_die_a11y', { value })
            }
            testID={`kniffel-die-${index}-${value}`}
          />
        ))}
      </View>

      <Pressable
        onPress={handleRoll}
        disabled={!canRoll}
        style={[styles.control, styles.roll, canRoll ? null : styles.off]}
        accessibilityRole="button"
        accessibilityLabel={rollLabel}
        testID="kniffel-roll"
      >
        <Text style={styles.controlLabel}>{rollLabel}</Text>
      </Pressable>

      <View
        style={[
          styles.sheet,
          {
            width: cellWidth * SHEET_COLUMNS + SHEET_GAP * (SHEET_COLUMNS - 1),
          },
        ]}
        testID="kniffel-sheet"
      >
        {KNIFFEL_CATEGORIES.map((category) => {
          const label = t(CATEGORY_KEYS[category]);
          const scored = state.scores[category];
          const filled = scored !== undefined;
          const canScore =
            !filled && state.rollsThisTurn > 0 && !state.finished;
          const value =
            scored ?? (canScore ? scoreFor(category, state.dice) : undefined);
          return (
            <Pressable
              key={category}
              onPress={() => handleScore(category)}
              disabled={!canScore}
              style={[
                styles.cell,
                { width: cellWidth },
                canScore ? null : styles.cellOff,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                value === undefined ? label : `${label}: ${value}`
              }
              testID={`kniffel-cell-${category}`}
            >
              <Text style={styles.cellLabel} numberOfLines={1}>
                {label}
              </Text>
              <Text style={styles.cellValue} numberOfLines={1}>
                {value ?? ''}
              </Text>
            </Pressable>
          );
        })}

        <View
          style={[styles.readout, { width: cellWidth }]}
          testID="kniffel-bonus"
        >
          <Text style={styles.cellLabel} numberOfLines={1}>
            {t('kids_game_kniffel_bonus_label')}
          </Text>
          <Text style={styles.cellValue} numberOfLines={1}>
            {t('kids_game_kniffel_bonus')}
          </Text>
        </View>

        <View
          style={[styles.readout, { width: cellWidth }]}
          testID="kniffel-total-cell"
        >
          <Text style={styles.cellLabel} numberOfLines={1}>
            {t('kids_game_kniffel_total_label')}
          </Text>
          <Text style={styles.cellValue} numberOfLines={1}>
            {total}
          </Text>
        </View>
      </View>
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.section,
    marginBottom: SPACING.section,
  },
  hudLabel: {
    ...TYPE.hud,
    lineHeight: 20,
  },
  diceRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: DICE_GAP,
    marginBottom: SPACING.section,
  },
  ...CARD_CONTROL_STYLES,
  roll: {
    marginBottom: SPACING.section,
  },
  off: {
    opacity: 0.55,
  },
  sheet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SHEET_GAP,
  },
  cell: {
    height: CELL_HEIGHT,
    paddingHorizontal: 4,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellOff: {
    opacity: 0.55,
  },
  readout: {
    height: CELL_HEIGHT,
    paddingHorizontal: 4,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: SURFACE_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellLabel: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
    color: 'white',
  },
  cellValue: {
    fontSize: 13,
    lineHeight: 15,
    fontWeight: '700',
    color: 'white',
  },
});
