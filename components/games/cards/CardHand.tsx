import React from 'react';
import { StyleSheet, View } from 'react-native';

import { CardFace } from './CardFace';
import {
  CARD_ASPECT,
  cardWidthFor,
  fanAngleFor,
  liftFor,
  overlapStepFor,
} from '@/services/games/cardLayout';
import type { Card } from '@/services/games/cardDeck';

type CardHandProps = {
  /** The human's cards, in display order. */
  cards: readonly Card[];
  /** The lifted card, or null when nothing is selected. */
  selectedId: string | null;
  /** Cards that may legally be played now; each carries the gold ring. */
  playableIds: readonly string[];
  /** The width the caller measured for the hand. */
  availableWidth: number;
  /** Already translated: what a reader hears for this card. */
  labelFor: (card: Card) => string;
  /** Called with the pressed card's id. */
  onCardPress: (id: string) => void;
  /** The hand's prefix for its card testIDs. */
  testIDPrefix: string;
};

/**
 * The human's fanned hand. Every size comes from `cardLayout`: cards overlap
 * by `overlapStepFor`, turn by `fanAngleFor` around a far origin, the selected
 * card lifts by `liftFor` with a shadow, and playable cards carry the gold
 * ring. No card is dimmed: a card that cannot be played keeps its full colour
 * (D14).
 */
export function CardHand({
  cards,
  selectedId,
  playableIds,
  availableWidth,
  labelFor,
  onCardPress,
  testIDPrefix,
}: CardHandProps) {
  const count = cards.length;
  const cardWidth = cardWidthFor(availableWidth, count);
  const cardHeight = Math.max(Math.round(cardWidth / CARD_ASPECT), 1);
  const step = overlapStepFor(cardWidth, count, availableWidth);
  const maxLift = liftFor(cardWidth);
  const containerHeight = cardHeight + maxLift + Math.ceil(cardWidth * 0.12);

  return (
    <View
      style={[styles.hand, { width: availableWidth, height: containerHeight }]}
    >
      {cards.map((card, index) => {
        const selected = card.id === selectedId;
        const playable = playableIds.includes(card.id);
        const lift = selected ? maxLift : 0;
        const angle = fanAngleFor(index, count);

        return (
          <CardFace
            key={card.id}
            face={card.face}
            width={cardWidth}
            height={cardHeight}
            label={labelFor(card)}
            selected={selected}
            ring={playable}
            onPress={() => onCardPress(card.id)}
            testID={`${testIDPrefix}-card-${card.id}`}
            style={[
              styles.card,
              {
                left: Math.round(index * step),
                bottom: lift,
                zIndex: selected ? count + 1 : index + 1,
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
