import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CardFace } from './CardFace';
import { CONTROL_HEIGHT } from './cardScreen';
import {
  CONTROL_BORDER,
  RADIUS,
  SPACING,
  SURFACE,
  TYPE,
} from '@/components/games/theme';
import type { Card } from '@/services/games/cardDeck';

type CardPeekProps = {
  /** The card to show large; nothing here changes the round. */
  card: Card;
  /** Already translated: what a reader hears for this card. */
  label: string;
  /** The face's width, from `peekCardSizeFor`. */
  width: number;
  /** The face's height, from `peekCardSizeFor`. */
  height: number;
  /** Already translated: the close control's label. */
  closeLabel: string;
  /** Called when the reader dismisses the peek. */
  onClose: () => void;
};

/**
 * One card shown large in the shell's overlay. It sits beside the hand rather
 * than in it: opening or closing it never selects, deselects or plays a card
 * (D9). The face is a plain image, the one control is the 44 px close button.
 */
export function CardPeek({
  card,
  label,
  width,
  height,
  closeLabel,
  onClose,
}: CardPeekProps) {
  return (
    <View style={styles.panel} testID="card-peek">
      <CardFace
        face={card.face}
        width={width}
        height={height}
        label={label}
        testID="card-peek-face"
      />
      <Pressable
        onPress={onClose}
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        testID="card-peek-close"
      >
        <Text style={styles.closeLabel}>{closeLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignItems: 'center',
    gap: SPACING.section,
    padding: SPACING.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
  },
  close: {
    minHeight: CONTROL_HEIGHT,
    minWidth: CONTROL_HEIGHT,
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: TYPE.label,
});

export default CardPeek;
