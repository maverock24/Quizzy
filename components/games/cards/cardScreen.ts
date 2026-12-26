import type { TextStyle, ViewStyle } from 'react-native';

import {
  CONTROL_BORDER,
  RADIUS,
  SPACING,
  SURFACE,
  TYPE,
} from '@/components/games/theme';
import { CARD_ASPECT, liftFor } from '@/services/games/cardLayout';

/**
 * The card screens' shared geometry and neutral control styles. Each screen
 * keeps only its own chrome sum and accent colour.
 */

/**
 * The card width the hand keeps after the deck shrinks: a wider card fills the
 * page and a single leftover card would otherwise be as tall as the table.
 */
export const HAND_CARD_MAX = 56;
/** The gap `cardLayout` holds between two visible cards in a row. */
export const HAND_GAP = 6;

/** The largest height the hand container can take, from `cardLayout`'s formula. */
export function handHeightFor(cardWidth: number): number {
  const cardHeight = Math.max(Math.round(cardWidth / CARD_ASPECT), 1);
  return cardHeight + liftFor(cardWidth) + Math.ceil(cardWidth * 0.12);
}

export const HAND_MAX_HEIGHT = handHeightFor(HAND_CARD_MAX);

/** The 44 pt control floor every pressable on this screen clears. */
export const CONTROL_HEIGHT = 44;

/** A chip row's gap, also used between wrapped chips. */
export const CONTROL_GAP = 8;

/** The rules line at its worst: two 18 px lines and the gap under them. */
export const RULES_HEIGHT = 18 * 2 + SPACING.section;
/** The HUD row's 20 px line and its gap. */
export const HUD_ROW_HEIGHT = 20 + SPACING.section;
/** The hint line's held 20 px and its gap. */
export const HINT_HEIGHT = 20 + SPACING.section;

/** The hand's width for a count: never wider than the page or the card cap. */
export function handWidthFor(availableWidth: number, count: number): number {
  if (count <= 0) {
    return availableWidth;
  }
  const capped = HAND_CARD_MAX * count + HAND_GAP * (count - 1);
  return Math.min(availableWidth, capped);
}

/** Neutral control styles shared by the card screens; accents stay local. */
export const CARD_CONTROL_STYLES: {
  control: ViewStyle;
  primary: ViewStyle;
  chip: ViewStyle;
  controlLabel: TextStyle;
} = {
  control: {
    minHeight: CONTROL_HEIGHT,
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: 10,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    borderColor: CONTROL_BORDER,
  },
  chip: {
    minHeight: CONTROL_HEIGHT,
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: 10,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlLabel: {
    ...TYPE.label,
    fontSize: 14,
  },
};
