import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleProp, Text, ViewStyle } from 'react-native';

import { CARD_CONTROL_STYLES } from './cardScreen';

type PeekButtonProps = {
  /** Opens the enlarge peek, or arms the screen's peek mode. */
  onPress: () => void;
  /** Selected by the browser spec, which reads the id per game. */
  testID: string;
  /** Marks an armed peek mode; omitted by screens that peek a selected card. */
  active?: boolean;
  /** The armed fill, from the screen's own accent. */
  activeStyle?: StyleProp<ViewStyle>;
};

/**
 * The 44 px enlarge control beside a card hand's other controls. One component
 * for the four card screens, so the label, size and press target stay shared.
 */
export function PeekButton({
  onPress,
  testID,
  active,
  activeStyle,
}: PeekButtonProps) {
  const { t } = useTranslation();
  const label = t('kids_game_card_enlarge');
  return (
    <Pressable
      onPress={onPress}
      style={[CARD_CONTROL_STYLES.control, active ? activeStyle : null]}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-pressed={active}
      testID={testID}
    >
      <Text style={CARD_CONTROL_STYLES.controlLabel}>{label}</Text>
    </Pressable>
  );
}

export default PeekButton;
