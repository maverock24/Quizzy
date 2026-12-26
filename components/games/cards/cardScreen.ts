import type { TextStyle, ViewStyle } from 'react-native';

import {
  CONTROL_BORDER,
  RADIUS,
  SPACING,
  SURFACE,
  TYPE,
} from '@/components/games/theme';

/**
 * The card screens' shared control tokens and neutral control styles. Each
 * screen keeps only its own chrome sum, hand geometry and accent colour; the
 * card sizes come from `services/games/cardLayout`. The five other game
 * screens that reuse `CARD_CONTROL_STYLES` read these tokens too.
 */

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
/** The one-line event slot under the hint. */
export const CARD_EVENT_HEIGHT = 20;
/** The hint line plus the event line: what the status block holds. */
export const CARD_STATUS_HEIGHT = HINT_HEIGHT + CARD_EVENT_HEIGHT;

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
