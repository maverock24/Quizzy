import React from 'react';
import { View } from 'react-native';

import { CARD_ART } from './cardArt';
import type { CardBackId } from '@/services/games/cardDeck';

type CardBackProps = {
  /** The width its caller fitted, in pixels. */
  width: number;
  /** The height its caller fitted, in pixels. */
  height: number;
  /** Which of the deck's two backs to draw; the first unless told otherwise. */
  back?: CardBackId;
  /** Already translated: what a reader hears for a face-down card. */
  label: string;
  testID?: string;
};

/**
 * One face-down card at the size its caller measured. Like `CardFace`, it sets
 * no size of its own: the seat that shows it computes the width and height.
 */
export function CardBack({
  width,
  height,
  back = '1B',
  label,
  testID,
}: CardBackProps) {
  const Art = CARD_ART[back];

  return (
    <View
      style={{ width, height }}
      accessibilityRole="image"
      accessibilityLabel={label}
      testID={testID}
    >
      <Art width={width} height={height} />
    </View>
  );
}

export default CardBack;
