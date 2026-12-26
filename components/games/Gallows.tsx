import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { CREAM, GOLD } from '@/components/games/theme';

/**
 * The gallows is drawn at this height at most, so the screen keeps its
 * no-scroll fit at 1280 x 600 (D4, S13 fit budget).
 */
const MAX_HEIGHT = 88;

/** The viewBox the frame and the six parts are laid out in. */
const VIEW_WIDTH = 96;
const VIEW_HEIGHT = 88;

/** Stroke of every frame line and body part. */
const STROKE = 3;

type GallowsProps = {
  /** Wrong letters so far, 0 to 6: part 1 appears at 1 and part 6 at 6. */
  misses: number;
  /** Drawn height in pixels, capped at 88. */
  height: number;
  /** Already translated: what a reader hears. */
  label: string;
  /**
   * Placed on the two stroke groups rather than on the root Svg: the a11y
   * mark row hides the matched element's own paint to photograph the
   * background, so the id sits on the groups whose inherited CREAM and GOLD
   * strokes are the colours measured.
   */
  testID?: string;
};

/**
 * The Galgenmännchen drawing: the frame (base, post, beam, rope) is always
 * drawn, and misses 1 to 6 add the head, body, arms and legs in order.
 */
export function Gallows({ misses, height, label, testID }: GallowsProps) {
  const size = Math.min(height, MAX_HEIGHT);
  const width = Math.round((size * VIEW_WIDTH) / VIEW_HEIGHT);
  const shown = Math.min(Math.max(Math.floor(misses), 0), 6);

  return (
    <View
      style={[styles.frame, { width, height: size }]}
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <Svg
        width={width}
        height={size}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        fill="none"
      >
        {/* The cream frame: base, post and beam. */}
        <G
          stroke={CREAM}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          testID={testID}
        >
          <Line x1={6} y1={80} x2={56} y2={80} />
          <Line x1={22} y1={80} x2={22} y2={8} />
          <Line x1={22} y1={8} x2={72} y2={8} />
        </G>

        {/* The gold rope, and parts 1 to 6 as the misses arrive. */}
        <G
          stroke={GOLD}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          testID={testID}
        >
          {/* Starts below the beam so the gold never overlaps the cream. */}
          <Line x1={66} y1={12} x2={66} y2={16.5} />
          {/* A knot at the rope's end, so the rope is not a zero-width box. */}
          <Circle cx={66} cy={18.5} r={2} />
          {/* Part 1: head. */}
          {shown >= 1 ? <Circle cx={66} cy={29} r={9} /> : null}
          {/* Part 2: body. */}
          {shown >= 2 ? <Line x1={66} y1={38} x2={66} y2={60} /> : null}
          {/* Part 3: left arm. */}
          {shown >= 3 ? <Line x1={66} y1={44} x2={54} y2={53} /> : null}
          {/* Part 4: right arm. */}
          {shown >= 4 ? <Line x1={66} y1={44} x2={78} y2={53} /> : null}
          {/* Part 5: left leg. */}
          {shown >= 5 ? <Line x1={66} y1={60} x2={54} y2={72} /> : null}
          {/* Part 6: right leg. */}
          {shown >= 6 ? <Line x1={66} y1={60} x2={78} y2={72} /> : null}
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignSelf: 'flex-start',
  },
});

export default Gallows;
