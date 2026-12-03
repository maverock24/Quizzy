import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { useFeedback } from '@/hooks/useFeedback';

type DieButtonProps = {
  /** The face showing, or `null` when the next roll is still to come. */
  value: number | null;
  /** Already translated: resolving the key is the screen's job. */
  label: string;
  /** True while the other player is having their turn, or once someone won. */
  disabled: boolean;
  onPress: () => void;
};

/** How far the die shrinks under a finger. */
const PRESSED_SCALE = 0.96;

/**
 * The board's die: the face it is showing, or the words for a roll still to
 * come. The number swaps as plain text rather than through an `Animated` value,
 * because a `Text` child cannot ride the native driver; the press spring on the
 * container carries the feedback instead.
 */
export function DieButton({ value, label, disabled, onPress }: DieButtonProps) {
  const { roll } = useFeedback();
  const scale = useRef(new Animated.Value(1)).current;

  const springTo = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      friction: 6,
      tension: 140,
    }).start();
  };

  return (
    <Pressable
      onPress={() => {
        roll();
        onPress();
      }}
      onPressIn={() => springTo(PRESSED_SCALE)}
      onPressOut={() => springTo(1)}
      disabled={disabled}
      testID="board-roll"
    >
      <Animated.View
        style={[
          styles.die,
          disabled ? styles.waiting : null,
          { transform: [{ scale }] },
        ]}
      >
        <Text style={value === null ? styles.words : styles.face}>
          {value === null ? label : String(value)}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  die: {
    minWidth: 96,
    minHeight: 62,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.55)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  waiting: {
    opacity: 0.45,
  },
  face: {
    fontSize: 30,
    fontWeight: '800',
    color: 'white',
  },
  words: {
    fontSize: 15,
    fontWeight: '700',
    color: 'white',
    textAlign: 'center',
  },
});

export default DieButton;
