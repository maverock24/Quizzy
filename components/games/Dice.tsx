import React from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

import { CONTROL_BORDER, CREAM, GOLD } from '@/components/games/theme';
import { DieValue, pipCentres } from '@/services/games/dice';

/** The ink of every pip: far above 3:1 on the cream face. */
const PIP_COLOR = '#1B2430';

/** How wide the gold ring around a held die is drawn. */
const HELD_RING = 3;

/** The face dims when the die is held, so the ring reads as the state. */
const HELD_OPACITY = 0.65;

/** The pip radius as a share of the die's side. */
const PIP_SCALE = 0.085;

type DiceProps = {
  /** Which face is drawn. */
  value: DieValue;
  /** The side of the square, in pixels. A pressable die keeps `size >= 44`. */
  size: number;
  /** Already translated: what a reader hears, including the held state. */
  label: string;
  /** Whether the die is held; drawn as a ring and a dimmed face. */
  held?: boolean;
  /** Given when the die can be pressed to hold or release it. */
  onPress?: () => void;
  testID?: string;
};

/**
 * One drawn die face: a rounded cream square with dark pips from
 * `pipCentres(value)`, an optional gold ring and dimmed face for the held
 * state, and an optional press. The border is `CONTROL_BORDER`, so the die's
 * edge clears 3:1 against the page gradient.
 *
 * A pressable die is a button with its own label; a static die is an image.
 * The held state also travels as `aria-selected`.
 */
export function Dice({
  value,
  size,
  label,
  held = false,
  onPress,
  testID,
}: DiceProps) {
  const stroke = Math.max(1, Math.round(size * 0.02));
  const radius = Math.max(4, Math.round(size * 0.16));
  const pipRadius = Math.max(1.5, size * PIP_SCALE);
  const inset = stroke / 2;
  const ringInset = HELD_RING / 2;

  const face = (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} pointerEvents="none">
        <Rect
          x={inset}
          y={inset}
          width={size - stroke}
          height={size - stroke}
          rx={radius}
          fill={CREAM}
          fillOpacity={held ? HELD_OPACITY : 1}
          stroke={CONTROL_BORDER}
          strokeWidth={stroke}
        />
        {held ? (
          <Rect
            x={ringInset}
            y={ringInset}
            width={size - HELD_RING}
            height={size - HELD_RING}
            rx={radius}
            fill="none"
            stroke={GOLD}
            strokeWidth={HELD_RING}
          />
        ) : null}
        {pipCentres(value).map(([x, y], index) => (
          <Circle
            key={`${x}-${y}-${index}`}
            cx={x * size}
            cy={y * size}
            r={pipRadius}
            fill={PIP_COLOR}
          />
        ))}
      </Svg>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-selected={held}
        testID={testID}
        style={{ width: size, height: size }}
      >
        {face}
      </Pressable>
    );
  }

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={label}
      aria-selected={held}
      testID={testID}
      style={{ width: size, height: size }}
    >
      {face}
    </View>
  );
}
