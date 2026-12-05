import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import {
  RADIUS,
  SPACING,
  SURFACE,
  TYPE,
  withAlpha,
} from '@/components/games/theme';

/** One line of the panel: the best one is set apart, not recoloured. */
export type GameResultLine = {
  text: string;
  accent?: boolean;
};

type GameResultPanelProps = {
  /** Already translated: resolving the keys is the caller's job. */
  title: string;
  /** The numbers the finished game earned, in the order they are read. */
  lines: readonly GameResultLine[];
  /** Already translated: the label on the one control here. */
  actionLabel: string;
  /** The game's accent, so its panel matches its hub card. */
  accent: string;
  /** Selected by the browser spec, which reads the same id per game. */
  testID: string;
  actionTestID: string;
  /**
   * The caller's own frame, merged last: a panel in a screen's flow wants the
   * gap above it, one in an overlay must not have it.
   */
  style?: StyleProp<ViewStyle>;
  onAction: () => void;
};

/**
 * The panel a finished game leaves open: what happened, the child's best, and
 * the one control that deals again. One component for all three games, so the
 * only difference between them is the accent.
 *
 * The panel is the win notice, so it is an alert: `role` is what a reader
 * announces the moment it appears, and it is the name react-native-web 0.19
 * renders as `role="alert"` (it drops `accessibilityRole` onto the same
 * attribute and warns that the old name is deprecated).
 *
 * The control names itself with a role and a label as well as its `testID`: it
 * used to render as a plain `div` with no role at all.
 */
export function GameResultPanel({
  title,
  lines,
  actionLabel,
  accent,
  testID,
  actionTestID,
  style,
  onAction,
}: GameResultPanelProps) {
  return (
    <View
      style={[styles.panel, { borderColor: withAlpha(accent, 0.4) }, style]}
      testID={testID}
      role="alert"
    >
      <Text style={styles.title}>{title}</Text>
      {lines.map((line, index) => (
        <Text
          key={`${index}-${line.text}`}
          style={line.accent ? styles.best : styles.line}
        >
          {line.text}
        </Text>
      ))}
      <Pressable
        onPress={onAction}
        style={[styles.action, { backgroundColor: withAlpha(accent, 0.2) }]}
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        testID={actionTestID}
      >
        <Text style={styles.actionLabel}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: 22,
    padding: SPACING.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    backgroundColor: SURFACE,
  },
  title: {
    ...TYPE.result,
    marginBottom: 8,
  },
  line: {
    ...TYPE.resultLine,
    marginBottom: 4,
  },
  best: {
    ...TYPE.best,
    marginBottom: 14,
  },
  action: {
    alignSelf: 'flex-start',
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
  },
  actionLabel: TYPE.label,
});

export default GameResultPanel;
