import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

import { CARD_ART } from './cardArt';
import { GOLD, ILLEGAL_CARD_OPACITY } from '@/components/games/theme';
import type { CardFace as CardFaceId } from '@/services/games/cardDeck';

/**
 * The corner radius the deck's own `rect` uses: rx 12 in a 240-wide viewBox.
 * The radius scales with the caller's width, so no card carries a pixel size
 * of its own.
 */
const CARD_CORNER_RATIO = 12 / 240;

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
  /** Dims a card that cannot be played now (D4); it stays pressable. */
  dimmed?: boolean;
  /** Makes the card a button when given; a plain image otherwise. */
  onPress?: () => void;
  testID?: string;
  /** The caller's placement (lift, fan transform, shadow). */
  style?: StyleProp<ViewStyle>;
};

/**
 * One face card at the size its caller measured. The art is the imported SVG
 * component; nothing here sets a card size of its own, and the component adds
 * no offset, so the hand that places it decides placement. `dimmed` marks a
 * card illegal on the human's turn: it keeps its role, label, `aria-selected`
 * and press, so a tap can still show the illegal hint.
 */
export function CardFace({
  face,
  width,
  height,
  label,
  selected = false,
  ring = false,
  dimmed = false,
  onPress,
  testID,
  style,
}: CardFaceProps) {
  const Art = CARD_ART[face];
  const corner = width * CARD_CORNER_RATIO;
  const frame: StyleProp<ViewStyle> = [
    { width, height, borderRadius: corner },
    dimmed ? { opacity: ILLEGAL_CARD_OPACITY } : null,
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
    borderColor: GOLD,
  },
});

export default CardFace;
