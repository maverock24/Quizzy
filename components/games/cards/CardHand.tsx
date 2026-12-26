import React from 'react';
import { StyleSheet, View } from 'react-native';

import { CardFace } from './CardFace';
import { HAND_ROW_GAP, fanAngleFor } from '@/services/games/cardLayout';
import type { HandGeometry } from '@/services/games/cardLayout';
import type { Card } from '@/services/games/cardDeck';

type CardHandProps = {
  /** The human's cards, in display order. */
  cards: readonly Card[];
  /** The lifted card, or null when nothing is selected. */
  selectedId: string | null;
  /** Cards that may legally be played now; each carries the gold ring. */
  playableIds: readonly string[];
  /** Cards that are illegal on the human's turn; each is dimmed but pressable. */
  illegalIds?: readonly string[];
  /** The hand's measured layout: card size, overlap step, rows and height. */
  geometry: HandGeometry;
  /** Already translated: what a reader hears for this card. */
  labelFor: (card: Card) => string;
  /** Called with the pressed card's id. */
  onCardPress: (id: string) => void;
  /** The hand's prefix for its card testIDs. */
  testIDPrefix: string;
};

/**
 * The human's fanned hand. Every size comes from `cardLayout`'s
 * `handGeometryFor`: cards sit `geometry.step` apart, wrap onto a second row
 * when the hand does not fit one, turn by `fanAngleFor` around a far origin,
 * the selected card lifts by `geometry.lift` with a shadow, and playable cards
 * carry the gold ring. Cards illegal on the human's turn are dimmed (D4
 * supersedes D14) but stay pressable, so a tap shows the illegal hint; they are
 * never marked `aria-disabled`.
 */
export function CardHand({
  cards,
  selectedId,
  playableIds,
  illegalIds = [],
  geometry,
  labelFor,
  onCardPress,
  testIDPrefix,
}: CardHandProps) {
  const count = cards.length;
  const {
    availableWidth,
    cardWidth,
    cardHeight,
    step,
    perRow,
    lift: maxLift,
    height,
  } = geometry;

  return (
    <View style={[styles.hand, { width: availableWidth, height }]}>
      {cards.map((card, index) => {
        const selected = card.id === selectedId;
        const playable = playableIds.includes(card.id);
        const dimmed = illegalIds.includes(card.id);
        const lift = selected ? maxLift : 0;
        const angle = fanAngleFor(index, count);
        const row = Math.floor(index / perRow);
        const col = index % perRow;

        return (
          <CardFace
            key={card.id}
            face={card.face}
            width={cardWidth}
            height={cardHeight}
            label={labelFor(card)}
            selected={selected}
            ring={playable}
            dimmed={dimmed}
            onPress={() => onCardPress(card.id)}
            testID={`${testIDPrefix}-card-${card.id}`}
            style={[
              styles.card,
              {
                left: Math.round(col * step),
                bottom: lift + row * (cardHeight + HAND_ROW_GAP),
                zIndex: selected ? count + 1 : row * perRow + col + 1,
                transform: [{ rotate: `${angle}deg` }],
                transformOrigin: '50% 150%',
                shadowOpacity: selected ? 0.4 : 0,
                elevation: selected
                  ? Math.max(Math.round(cardWidth * 0.2), 2)
                  : 0,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  hand: {
    position: 'relative',
  },
  card: {
    position: 'absolute',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
});

export default CardHand;
