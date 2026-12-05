import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  BEST_TEXT,
  CONTROL_BORDER,
  RADIUS,
  SPACING,
  TYPE,
  withAlpha,
} from './theme';
import type { GameLevel } from '@/services/games/gameProgress';

/**
 * The smallest a segment may be: Apple's 44 pt, which Android's 48 dp clears.
 * A control a child has to find and press does not get to be smaller.
 */
const SEGMENT_HEIGHT = 44;

type LevelPickerProps = {
  /** The game's stored level, which one segment draws as chosen. */
  level: GameLevel;
  /**
   * Both labels, already translated. This component calls no `t()`: the screen
   * owns the language, so the control stays a piece of layout.
   */
  easyLabel: string;
  hardLabel: string;
  /** The game's accent, so the control reads as part of its own screen. */
  accent: string;
  /** A tap on a segment. Storing the choice is the caller's job. */
  onChange: (level: GameLevel) => void;
};

const SEGMENTS: readonly { level: GameLevel; testID: string }[] = [
  { level: 'easy', testID: 'level-easy' },
  { level: 'hard', testID: 'level-hard' },
];

/**
 * The two-segment level control every English game carries, one line under the
 * back row and always visible: a sibling sharing a tablet has to be able to
 * change it without a dialog to dismiss. Both segments are the same size, so the
 * control never moves as the choice changes, and the chosen one is marked by its
 * fill, its brighter label and `aria-selected` for a screen reader.
 */
export function LevelPicker({
  level,
  easyLabel,
  hardLabel,
  accent,
  onChange,
}: LevelPickerProps) {
  return (
    <View style={styles.row} testID="level-picker">
      {SEGMENTS.map((segment) => {
        const active = segment.level === level;
        const label = segment.level === 'easy' ? easyLabel : hardLabel;
        return (
          <Pressable
            key={segment.level}
            onPress={() => onChange(segment.level)}
            accessibilityRole="button"
            accessibilityLabel={label}
            aria-selected={active}
            style={[
              styles.segment,
              active && { backgroundColor: withAlpha(accent, 0.24) },
            ]}
            testID={segment.testID}
          >
            <Text style={[styles.label, !active && styles.labelInactive]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: SPACING.section,
    marginBottom: SPACING.section,
  },
  segment: {
    flex: 1,
    minHeight: SEGMENT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
  },
  label: {
    ...TYPE.label,
  },
  /**
   * The unchosen segment's label, at 0.75 white. Measured from rendered pixels
   * at 390 px it is 5.59:1 on the gradient, and the chosen segment's white label
   * is 6.98:1 on its accent-tinted fill, so both clear the 4.5:1 a label needs.
   * The 0.65 support neutral was not used: across the top of that gradient it
   * measures 4.4:1 to 4.7:1, which is too close to the line.
   */
  labelInactive: {
    color: BEST_TEXT,
  },
});

export default LevelPicker;
