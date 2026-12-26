import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CardBack } from './CardBack';
import { CardFace } from './CardFace';
import {
  CARD_ASPECT,
  fanAngleFor,
  overlapStepFor,
  trickWidthFor,
} from '@/services/games/cardLayout';
import type { Card } from '@/services/games/cardDeck';
import {
  CREAM,
  FELT_GRADIENT,
  GOLD,
  SURFACE_BORDER,
  TYPE,
  withAlpha,
} from '@/components/games/theme';

/** One seat around the table, as the screen sees it. */
export type SeatView = {
  seat: number;
  name: string;
  cardCount: number;
  isHuman: boolean;
  role?: string;
};

/** One card played to a trick, with the seat that played it. */
export type PlayedCard = {
  seat: number;
  card: Card;
};

type CardTableProps = {
  /** Every seat in play, in seat order; the human seat is not drawn here. */
  seats: readonly SeatView[];
  /** Completed tricks, in the order they were played. */
  tricks: readonly PlayedCard[][];
  /** The current trick, in seat order. */
  trick: readonly PlayedCard[];
  /** Already translated: what a reader hears for a played card. */
  labelFor: (card: Card) => string;
  /** Already translated: what a reader hears for an opponent's card back. */
  backLabelFor: (seatName: string, cardIndex: number) => string;
  /** The measured table width; every seat and card size derives from it. */
  side: number;
  turnSeat: number;
  /** Draws each opponent's hand as a fan of card backs while true. */
  opponentsFaceDown: boolean;
  /** The caller's table handle, e.g. `skat-table`. */
  testID: string;
};

/** Where a seat sits around the table: index 0 at the bottom, then clockwise. */
function seatAngle(index: number, count: number): number {
  return Math.PI / 2 + (index / Math.max(count, 1)) * 2 * Math.PI;
}

/**
 * The felt table: a rounded deep-green surface with a cream rim, the opponents
 * around it as card-back fans with a name and a turn pill, the current trick
 * in the centre in seat order and the last trick when there is one to review.
 * All geometry is computed from `side` and the seat count, never literal pixel
 * card or seat sizes.
 */
export function CardTable({
  seats,
  tricks,
  trick,
  labelFor,
  backLabelFor,
  side,
  turnSeat,
  opponentsFaceDown,
  testID,
}: CardTableProps) {
  const centre = side / 2;
  const orbit = side * 0.32;
  const seatBoxWidth = side * 0.36;
  const seatBoxHeight = side * 0.34;
  const trickCardWidth = trickWidthFor(side);
  const trickCardHeight = Math.max(Math.round(trickCardWidth / CARD_ASPECT), 1);
  const lastWidth = Math.max(Math.floor(trickWidthFor(side) * 0.7), 1);
  const lastHeight = Math.max(Math.round(lastWidth / CARD_ASPECT), 1);
  const reviewedTrick = tricks.length > 0 ? tricks[tricks.length - 1] : null;
  const lastStep = reviewedTrick
    ? overlapStepFor(lastWidth, reviewedTrick.length, side * 0.8)
    : 0;
  const angleFor = (seat: number): number => {
    const index = seats.findIndex((candidate) => candidate.seat === seat);
    return seatAngle(index >= 0 ? index : 0, seats.length);
  };

  return (
    <View
      style={[
        styles.table,
        {
          width: side,
          height: side,
          borderRadius: side * 0.08,
          borderWidth: Math.max(Math.round(side * 0.008), 1),
        },
      ]}
      testID={testID}
    >
      <LinearGradient
        colors={FELT_GRADIENT}
        style={[StyleSheet.absoluteFill, { borderRadius: side * 0.08 }]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
      />

      {seats.map((seat, index) => {
        if (seat.isHuman) {
          return null;
        }
        const angle = seatAngle(index, seats.length);
        const seatX = centre + Math.cos(angle) * orbit;
        const seatY = centre + Math.sin(angle) * orbit;
        const isTurn = seat.seat === turnSeat;
        const backStep = overlapStepFor(
          trickCardWidth,
          seat.cardCount,
          seatBoxWidth,
        );
        const backs = Array.from({ length: seat.cardCount }, (_, cardIndex) => (
          <View
            key={`back-${cardIndex}`}
            style={[
              styles.back,
              {
                left: Math.round(cardIndex * backStep),
                zIndex: cardIndex + 1,
                transform: [
                  { rotate: `${fanAngleFor(cardIndex, seat.cardCount)}deg` },
                ],
                transformOrigin: '50% 150%',
              },
            ]}
          >
            <CardBack
              width={trickCardWidth}
              height={trickCardHeight}
              label={backLabelFor(seat.name, cardIndex)}
              testID={`${testID}-back-${seat.seat}-${cardIndex}`}
            />
          </View>
        ));

        return (
          <View
            key={seat.seat}
            testID={`${testID}-seat-${seat.seat}`}
            style={[
              styles.seat,
              {
                width: seatBoxWidth,
                height: seatBoxHeight,
                left: seatX - seatBoxWidth / 2,
                top: seatY - seatBoxHeight / 2,
              },
            ]}
          >
            {opponentsFaceDown ? (
              <View
                style={[
                  styles.fan,
                  {
                    width: seatBoxWidth,
                    height: trickCardHeight + Math.ceil(trickCardWidth * 0.12),
                  },
                ]}
              >
                {backs}
              </View>
            ) : null}
            <View style={styles.seatLine}>
              <Text style={styles.seatName} numberOfLines={1}>
                {seat.name}
              </Text>
              <View
                testID={`${testID}-turn-${seat.seat}`}
                style={[
                  styles.turnPill,
                  {
                    width: Math.max(Math.round(side * 0.04), 8),
                    height: Math.max(Math.round(side * 0.022), 5),
                    borderRadius: side,
                    borderColor: isTurn ? GOLD : SURFACE_BORDER,
                    backgroundColor: isTurn
                      ? withAlpha(GOLD, 0.85)
                      : 'transparent',
                  },
                ]}
              />
            </View>
            <Text style={styles.seatMeta} numberOfLines={1}>
              {seat.role ? `${seat.role} · ${seat.cardCount}` : seat.cardCount}
            </Text>
          </View>
        );
      })}

      {trick.map((played) => {
        const angle = angleFor(played.seat);
        const offset = side * 0.14;
        return (
          <CardFace
            key={`trick-${played.seat}-${played.card.id}`}
            face={played.card.face}
            width={trickCardWidth}
            height={trickCardHeight}
            label={labelFor(played.card)}
            testID={`${testID}-trick-${played.card.id}`}
            style={[
              styles.trickCard,
              {
                left: centre + Math.cos(angle) * offset - trickCardWidth / 2,
                top: centre + Math.sin(angle) * offset - trickCardHeight / 2,
                zIndex: 2,
              },
            ]}
          />
        );
      })}

      {reviewedTrick && reviewedTrick.length > 0 ? (
        <View
          testID={`${testID}-last-trick`}
          style={[
            styles.lastTrick,
            {
              left: side * 0.1,
              top: side * 0.76,
              width: side * 0.8,
              height: lastHeight,
            },
          ]}
        >
          {reviewedTrick.map((played, index) => (
            <CardFace
              key={`last-${played.seat}-${played.card.id}`}
              face={played.card.face}
              width={lastWidth}
              height={lastHeight}
              label={labelFor(played.card)}
              testID={`${testID}-last-${played.card.id}`}
              style={[
                styles.lastCard,
                { left: Math.round(index * lastStep), zIndex: index + 1 },
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    position: 'relative',
    borderColor: CREAM,
  },
  seat: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  fan: {
    position: 'relative',
  },
  back: {
    position: 'absolute',
    top: 0,
  },
  seatLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  seatName: {
    ...TYPE.body,
    fontWeight: '700',
    color: CREAM,
  },
  seatMeta: {
    ...TYPE.best,
    color: CREAM,
  },
  turnPill: {
    borderWidth: 1,
  },
  trickCard: {
    position: 'absolute',
  },
  lastTrick: {
    position: 'absolute',
  },
  lastCard: {
    position: 'absolute',
  },
});

export default CardTable;
