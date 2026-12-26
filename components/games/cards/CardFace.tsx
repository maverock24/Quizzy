import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

import { CARD_ART } from './cardArt';
import type { CardFace as CardFaceId } from '@/services/games/cardDeck';

/**
 * The corner radius the deck's own `rect` uses: rx 12 in a 240-wide viewBox.
 * The radius scales with the caller's width, so no card carries a pixel size
 * of its own.
 */
const CARD_CORNER_RATIO = 12 / 240;

/**
 * The playable ring's gold. The felt tokens in `components/games/theme.ts`
 * gain `GOLD` in the next slice; this is the same `#F1D589`, so the ring is
 * drawn without dimming or recolouring anything under it.
 */
const PLAYABLE_RING_GOLD = '#F1D589';

type CardFaceProps = {
  /** Which card this is, as `services/games/cardDeck.ts` names it. */
  face: CardFaceId;
  /** The width its caller fitted, in pixels. */
  width: number;
  /** The height its caller fitted, in pixels. */
  height: number;
  /** Already translated: what a reader hears for this card. */
  label: string;
  /** Marks the card as the current selection for assistive technology. */
  selected?: boolean;
  /** Draws the gold playable ring; the card keeps its full colour. */
  ring?: boolean;
  /** Makes the card a button when given; a plain image otherwise. */
  onPress?: () => void;
  testID?: string;
  /** The caller's placement (lift, fan transform, shadow). */
  style?: StyleProp<ViewStyle>;
};

/**
 * One face card at the size its caller measured. The art is the imported SVG
 * component; nothing here sets a card size of its own, and the component adds
 * no offset or dimming, so the hand that places it decides both.
 */
export function CardFace({
  face,
  width,
  height,
  label,
  selected = false,
  ring = false,
  onPress,
  testID,
  style,
}: CardFaceProps) {
  const Art = CARD_ART[face];
  const corner = width * CARD_CORNER_RATIO;
  const frame: StyleProp<ViewStyle> = [
    { width, height, borderRadius: corner },
    style,
  ];
  const content = (
    <>
      <Art width={width} height={height} />
      {ring ? (
        <View
          style={[styles.ring, { borderRadius: corner }]}
          pointerEvents="none"
        />
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={frame}
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-selected={selected}
        testID={testID}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      style={frame}
      accessibilityRole="image"
      accessibilityLabel={label}
      testID={testID}
    >
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 3,
    borderColor: PLAYABLE_RING_GOLD,
  },
});

export default CardFace;
