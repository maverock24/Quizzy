import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';

import { CONTROL_BORDER, SURFACE } from '@/components/games/theme';

type GuideButtonProps = {
  testID: string;
  /** Already translated: resolving the key is the caller's job. */
  accessibilityLabel: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * The `?` control that opens the card guide: 44x44, bordered like every other
 * control a child has to find, with the glyph centred in the box.
 */
export function GuideButton({
  testID,
  accessibilityLabel,
  onPress,
  style,
}: GuideButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.button, style]}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={styles.glyph}>?</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: {
    fontSize: 20,
    fontWeight: '800',
    color: 'white',
  },
});

export default GuideButton;
