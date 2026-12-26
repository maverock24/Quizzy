import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BEST_TEXT, SECONDARY_TEXT, SPACING } from '@/components/games/theme';
import type { CardEvent } from '@/services/games/cardStatus';

/**
 * Locale keys for the shared event line. The entries carry a `key` property so
 * `localeParity.test.js` scans them even though the screens pass them to `t` by
 * variable.
 */
export const CARD_EVENT_KEYS: readonly {
  kind: CardEvent['kind'];
  key: string;
}[] = [
  { kind: 'bid', key: 'kids_game_event_bid' },
  { kind: 'pass', key: 'kids_game_event_pass' },
  { kind: 'ramsch', key: 'kids_game_event_ramsch' },
  { kind: 'declare', key: 'kids_game_event_declare' },
  { kind: 'discard', key: 'kids_game_event_discard' },
  { kind: 'play', key: 'kids_game_event_play' },
  { kind: 'trick', key: 'kids_game_event_trick' },
  { kind: 'announce', key: 'kids_game_event_announce' },
  { kind: 'leads', key: 'kids_game_event_leads' },
  { kind: 'draw', key: 'kids_game_event_draw' },
  { kind: 'meld', key: 'kids_game_event_meld' },
  { kind: 'layoff', key: 'kids_game_event_layoff' },
  { kind: 'discardCard', key: 'kids_game_event_discard_card' },
  { kind: 'wish', key: 'kids_game_event_wish' },
  { kind: 'drawTwo', key: 'kids_game_event_draw_two' },
  { kind: 'skip', key: 'kids_game_event_skip' },
  { kind: 'mau', key: 'kids_game_event_mau' },
  { kind: 'penalty', key: 'kids_game_event_penalty' },
];

/** The locale key for one derived event kind, from the scanned table above. */
export function cardEventKey(kind: CardEvent['kind']): string {
  return CARD_EVENT_KEYS.find((entry) => entry.kind === kind)?.key ?? '';
}

type CardStatusProps = {
  /** The screen prefix, e.g. `skat`; the lines read `<prefix>-hint` and `<prefix>-event`. */
  prefix: string;
  /** Already translated: what to do now or the error hint just triggered. */
  hint: string;
  /** Already translated: the one-line summary of what just happened. */
  event?: string;
  /** When false the event line is not rendered (Doppelkopf announce only). */
  showEvent?: boolean;
};

/**
 * The card screens' shared status block: the hint line with its existing
 * `<prefix>-hint` testID and, unless suppressed, a one-line event summary with
 * an honest 20 px reserved height even when it is empty.
 */
export function CardStatus({
  prefix,
  hint,
  event = '',
  showEvent = true,
}: CardStatusProps) {
  return (
    <View style={styles.status}>
      <Text style={styles.hint} testID={`${prefix}-hint`}>
        {hint}
      </Text>
      {showEvent !== false ? (
        <Text style={styles.event} testID={`${prefix}-event`}>
          {event}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  status: {
    marginBottom: SPACING.section,
  },
  hint: {
    minHeight: 20,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '700',
    color: BEST_TEXT,
  },
  event: {
    minHeight: 20,
    fontSize: 13,
    lineHeight: 20,
    color: SECONDARY_TEXT,
  },
});

export default CardStatus;
