import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Entrance } from '@/components/Entrance';
import { CardHand } from '@/components/games/cards/CardHand';
import { CardPeek } from '@/components/games/cards/CardPeek';
import { CardStatus, cardEventKey } from '@/components/games/cards/CardStatus';
import { CardTable } from '@/components/games/cards/CardTable';
import type { SeatView } from '@/components/games/cards/CardTable';
import { PeekButton } from '@/components/games/cards/PeekButton';
import {
  CARD_CONTROL_STYLES,
  CARD_STATUS_HEIGHT,
  CONTROL_GAP,
  CONTROL_HEIGHT,
  HUD_ROW_HEIGHT,
  RULES_HEIGHT,
} from '@/components/games/cards/cardScreen';
import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { GuideButton } from '@/components/games/GuideButton';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  OVERLAY_PANEL,
  SECONDARY_TEXT,
  SPACING,
  TYPE,
  boardSideFor,
  contentHeight,
  contentWidth,
  withAlpha,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { SUITS, rankOf, suitOf } from '@/services/games/cardDeck';
import type { Card, Suit } from '@/services/games/cardDeck';
import { handGeometryFor, peekCardSizeFor } from '@/services/games/cardLayout';
import { eventForMauMau } from '@/services/games/cardStatus';
import type { CardEvent } from '@/services/games/cardStatus';
import { rewardFor } from '@/services/games/gameRewards';
import {
  applyMove,
  botMove,
  dealMauMau,
  legalPlays,
  roundPoints,
} from '@/services/games/mauMauRules';
import type { MauMauSeat, MauMauState } from '@/services/games/mauMauRules';

/** How long a bot thinks, so a child sees their own move land first. */
const BOT_DELAY_MS = 700;

/** This device's seat; the two bots sit at 1 and 2. */
const HUMAN: MauMauSeat = 0;

/** The suit chips row that appears while a played Bube waits for a wish. */
const SUIT_ROW_HEIGHT = CONTROL_HEIGHT + SPACING.section;

/**
 * What the table does not get: the shell's back row, this screen's own rules,
 * HUD and hint lines, and the control row. The hand's real height is added by
 * `handGeometryFor` below, so no card size is summed in here.
 */
export const MAUMAU_BASE_CHROME =
  BACK_ROW_HEIGHT +
  RULES_HEIGHT +
  HUD_ROW_HEIGHT +
  CARD_STATUS_HEIGHT +
  SPACING.section +
  SPACING.section +
  CONTROL_HEIGHT;

type HintKind = 'illegal' | null;

/**
 * Mau-Mau against two bots on the felt table. Every state change goes through
 * `applyMove` or `botMove`; the screen only holds the pending Bube wish and
 * the hint line. One hand is one round, settled once through `useGameProgress`.
 */
export default function MauMauScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap } = useFeedback();

  const [state, setState] = useState<MauMauState>(() => dealMauMau());
  /** The Bube tapped for a play, waiting for its suit chip. */
  const [pendingCard, setPendingCard] = useState<Card | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  /** The card shown in the enlarge peek, or null while it is closed. */
  const [peekId, setPeekId] = useState<string | null>(null);
  /** True while the next card tap enlarges it instead of playing it (D9). */
  const [peekArmed, setPeekArmed] = useState(false);
  const [hint, setHint] = useState<HintKind>(null);
  /** The last observable state transition, shown on the event line. */
  const [event, setEvent] = useState<CardEvent | null>(null);
  const prevStateRef = useRef(state);

  const botTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished hand records and pays out once, however many renders follow. */
  const settled = useRef(false);

  const clearBotTimer = useCallback(() => {
    if (botTimer.current !== null) {
      clearTimeout(botTimer.current);
      botTimer.current = null;
    }
  }, []);

  // One bot step at a time. The updater recomputes the acting seat from the
  // state it is handed, so a stale timer can never play a seat that has acted.
  useEffect(() => {
    if (state.phase !== 'play' || state.turn === HUMAN) {
      return;
    }
    if (botTimer.current !== null) {
      return;
    }
    botTimer.current = setTimeout(() => {
      botTimer.current = null;
      setState((current) => {
        if (current.phase !== 'play' || current.turn === HUMAN) {
          return current;
        }
        const move = botMove(current, current.turn);
        return move === null ? current : applyMove(current, move);
      });
    }, BOT_DELAY_MS);
  }, [state]);

  // Leaving the screen drops a pending bot turn.
  useEffect(() => {
    return () => {
      clearBotTimer();
    };
  }, [clearBotTimer]);

  // One finished hand: one recorded result, one payout, once.
  useEffect(() => {
    if (state.phase !== 'finished' || settled.current) {
      return;
    }
    settled.current = true;
    clearBotTimer();
    const improved = record('maumau', { points: roundPoints(state, HUMAN) });
    awardGameXp(rewardFor(improved));
  }, [state, record, awardGameXp, clearBotTimer]);

  // Name what just happened, one transition at a time.
  useEffect(() => {
    if (state === prevStateRef.current) {
      return;
    }
    const nextEvent = eventForMauMau(prevStateRef.current, state);
    if (nextEvent !== null) {
      setEvent(nextEvent);
    }
    prevStateRef.current = state;
  }, [state]);

  const humanCards = state.hands[HUMAN] ?? [];
  const isHumanTurn = state.phase === 'play' && state.turn === HUMAN;
  const plays = isHumanTurn ? legalPlays(state) : [];
  const playableIds = pendingCard === null ? plays.map((card) => card.id) : [];
  const illegalIds =
    isHumanTurn && pendingCard === null
      ? humanCards
          .filter((card) => !plays.some((play) => play.id === card.id))
          .map((card) => card.id)
      : [];
  const canDraw = isHumanTurn && plays.length === 0;
  const canMau =
    isHumanTurn && humanCards.length === 2 && !state.mauCalled[HUMAN];

  const extraRows = pendingCard !== null ? SUIT_ROW_HEIGHT : 0;
  const baseChrome = MAUMAU_BASE_CHROME + extraRows;
  const hand = handGeometryFor(
    contentWidth(width),
    Math.max(humanCards.length, 1),
    contentHeight(height) - baseChrome,
  );
  const chrome = baseChrome + hand.height;
  const tableSide = boardSideFor(width, height, chrome);
  const peekCard = humanCards.find((card) => card.id === peekId) ?? null;
  const peekSize = peekCardSizeFor(contentWidth(width), contentHeight(height));

  const applyHumanMove = (next: MauMauState) => {
    if (next === state) {
      return;
    }
    setState(next);
    setSelected(null);
    setPendingCard(null);
    setPeekArmed(false);
    setHint(null);
    tap();
  };

  const handleCardPress = (id: string) => {
    const card = humanCards.find((candidate) => candidate.id === id);
    if (card === undefined) {
      return;
    }
    if (peekArmed) {
      setPeekArmed(false);
      setPeekId(id);
      return;
    }
    if (state.phase !== 'play' || !isHumanTurn || pendingCard !== null) {
      return;
    }
    if (!playableIds.includes(id)) {
      setSelected(null);
      setHint('illegal');
      return;
    }
    setHint(null);
    if (rankOf(card.face) === 'J') {
      setPendingCard(card);
      setSelected(id);
      tap();
      return;
    }
    const next = applyMove(state, { type: 'play', cardId: id });
    if (next === state) {
      setHint('illegal');
      return;
    }
    applyHumanMove(next);
  };

  const handleWish = (suit: Suit) => {
    if (pendingCard === null) {
      return;
    }
    const next = applyMove(state, {
      type: 'play',
      cardId: pendingCard.id,
      wish: suit,
    });
    if (next === state) {
      setPendingCard(null);
      setSelected(null);
      setHint('illegal');
      return;
    }
    applyHumanMove(next);
  };

  const handleDraw = () => {
    if (!canDraw) {
      return;
    }
    const next = applyMove(state, { type: 'draw' });
    if (next === state) {
      return;
    }
    applyHumanMove(next);
  };

  const handleMau = () => {
    if (!canMau) {
      return;
    }
    const next = applyMove(state, { type: 'mau' });
    if (next === state) {
      return;
    }
    applyHumanMove(next);
  };

  const newRound = () => {
    clearBotTimer();
    settled.current = false;
    setState(dealMauMau());
    setSelected(null);
    setPendingCard(null);
    setPeekArmed(false);
    setHint(null);
    setEvent(null);
  };

  const seatName = (seat: MauMauSeat): string =>
    seat === HUMAN
      ? t('kids_game_maumau_seat_you')
      : t('kids_game_maumau_seat_bot', { seat });

  const suitLabel = (suit: Suit): string =>
    suit === 'C'
      ? t('kids_game_maumau_suit_c')
      : suit === 'S'
      ? t('kids_game_maumau_suit_s')
      : suit === 'H'
      ? t('kids_game_maumau_suit_h')
      : t('kids_game_maumau_suit_d');

  const cardLabel = (card: Card): string => {
    const rank = rankOf(card.face);
    const suit = suitOf(card.face);
    const parts = [rank ?? '', suit === null ? '' : suitLabel(suit)];
    return parts.filter((part) => part !== '').join(' ');
  };

  const cardBackLabel = (seat: string, cardIndex: number): string =>
    t('kids_game_card_back', { seat, n: cardIndex + 1 });

  const turnText =
    state.phase === 'finished'
      ? state.winner === HUMAN
        ? t('kids_game_maumau_result_win')
        : t('kids_game_maumau_result_lose')
      : isHumanTurn
      ? t('kids_game_maumau_turn_you')
      : t('kids_game_maumau_turn_bot', { seat: seatName(state.turn) });

  const phaseLabel = t('kids_game_maumau_phase_play');

  const eventText = (() => {
    if (event === null) {
      return '';
    }
    const key = cardEventKey(event.kind);
    switch (event.kind) {
      case 'play':
        return t(key, {
          seat: seatName(event.seat as MauMauSeat),
          card: cardLabel(event.card),
        });
      case 'wish':
        return t(key, {
          seat: seatName(event.seat as MauMauSeat),
          suit: suitLabel(event.suit),
        });
      case 'draw':
      case 'drawTwo':
      case 'skip':
      case 'mau':
      case 'penalty':
        return t(key, { seat: seatName(event.seat as MauMauSeat) });
      default:
        return '';
    }
  })();

  const hintText = peekArmed
    ? t('kids_game_card_enlarge_hint')
    : pendingCard !== null
    ? t('kids_game_maumau_hint_wish')
    : hint === 'illegal'
    ? t('kids_game_maumau_hint_illegal')
    : state.phase !== 'play'
    ? ''
    : !isHumanTurn
    ? t('kids_game_maumau_hint_wait')
    : plays.length === 0
    ? t('kids_game_maumau_hint_draw')
    : t('kids_game_maumau_prompt_play');

  const seats: SeatView[] = [
    {
      seat: 0,
      name: seatName(0),
      cardCount: state.hands[0]?.length ?? 0,
      isHuman: true,
    },
    {
      seat: 1,
      name: seatName(1),
      cardCount: state.hands[1]?.length ?? 0,
      isHuman: false,
    },
    {
      seat: 2,
      name: seatName(2),
      cardCount: state.hands[2]?.length ?? 0,
      isHuman: false,
    },
  ];

  const top = state.discard[state.discard.length - 1];
  const discardTrick = top ? [{ seat: HUMAN, card: top }] : [];

  const bestPoints = progress.maumau.bestPoints;
  const seatBestLine =
    bestPoints !== undefined
      ? `${t('kids_game_maumau_seat_you')} · ${t('kids_game_best_points', {
          points: bestPoints,
        })}`
      : t('kids_game_maumau_seat_you');

  const finishedPoints =
    state.phase === 'finished' ? roundPoints(state, HUMAN) : 0;
  const resultLines: GameResultLine[] = [];
  if (state.phase === 'finished') {
    resultLines.push({
      text: t('kids_game_maumau_result_points', { points: finishedPoints }),
    });
  }
  if (bestPoints !== undefined) {
    resultLines.push({
      text: t('kids_game_best_points', { points: bestPoints }),
      accent: true,
    });
  }

  const resultPanel =
    state.phase === 'finished' ? (
      <GameResultPanel
        title={
          state.winner === HUMAN
            ? t('kids_game_maumau_result_win')
            : t('kids_game_maumau_result_lose')
        }
        lines={resultLines}
        actionLabel={t('kids_game_new_game')}
        accent={ACCENTS.maumau}
        testID="maumau-result"
        actionTestID="maumau-new-game"
        style={OVERLAY_PANEL}
        onAction={newRound}
      />
    ) : undefined;

  return (
    <GamesScreenShell
      entranceBase={2}
      rightAction={
        <GuideButton
          testID="maumau-guide"
          accessibilityLabel={t('kids_game_guide_open')}
          onPress={() =>
            router.push({
              pathname: '/games/guide',
              params: { game: 'maumau' },
            })
          }
        />
      }
      overlay={
        resultPanel ??
        (peekCard ? (
          <CardPeek
            card={peekCard}
            label={cardLabel(peekCard)}
            width={peekSize.width}
            height={peekSize.height}
            closeLabel={t('kids_game_card_close')}
            onClose={() => setPeekId(null)}
          />
        ) : null)
      }
    >
      <Text style={styles.rules}>{t('kids_game_maumau_rules')}</Text>

      <View style={styles.hud}>
        <Text style={styles.turn} testID="maumau-turn">
          {`${phaseLabel} · ${turnText}`}
        </Text>
        {state.wish !== null ? (
          <Text style={styles.hudText} testID="maumau-wish">
            {t('kids_game_maumau_wish_line', {
              suit: suitLabel(state.wish),
            })}
          </Text>
        ) : (
          <Text style={styles.hudText} testID="maumau-best">
            {seatBestLine}
          </Text>
        )}
      </View>

      <CardStatus prefix="maumau" hint={hintText} event={eventText} />

      <Entrance index={4}>
        <CardTable
          seats={seats}
          tricks={[]}
          trick={discardTrick}
          labelFor={cardLabel}
          backLabelFor={cardBackLabel}
          side={tableSide}
          turnSeat={state.turn}
          opponentsFaceDown
          testID="maumau-table"
        />
      </Entrance>

      <View style={styles.handArea}>
        {humanCards.length > 0 ? (
          <CardHand
            cards={humanCards}
            selectedId={selected}
            playableIds={playableIds}
            illegalIds={illegalIds}
            geometry={hand}
            labelFor={cardLabel}
            onCardPress={handleCardPress}
            testIDPrefix="maumau-hand"
          />
        ) : null}
      </View>

      <View style={styles.controls}>
        <Pressable
          onPress={handleDraw}
          disabled={!canDraw}
          style={[styles.control, canDraw ? null : styles.controlOff]}
          accessibilityRole="button"
          accessibilityLabel={t('kids_game_maumau_draw')}
          testID="maumau-draw"
        >
          <Text style={styles.controlLabel}>{t('kids_game_maumau_draw')}</Text>
        </Pressable>
        <Pressable
          onPress={handleMau}
          disabled={!canMau}
          style={[styles.control, canMau ? null : styles.controlOff]}
          accessibilityRole="button"
          accessibilityLabel={t('kids_game_maumau_mau')}
          testID="maumau-mau"
        >
          <Text style={styles.controlLabel}>{t('kids_game_maumau_mau')}</Text>
        </Pressable>
        {humanCards.length > 0 ? (
          <PeekButton
            onPress={() => {
              if (selected !== null) {
                setPeekId(selected);
                return;
              }
              setPeekArmed((armed) => !armed);
            }}
            testID="maumau-peek-open"
            active={peekArmed}
            activeStyle={styles.peekOn}
          />
        ) : null}
      </View>

      {pendingCard !== null ? (
        <View style={styles.chips} testID="maumau-suits">
          {SUITS.map((suit) => {
            const label = suitLabel(suit);
            return (
              <Pressable
                key={suit}
                onPress={() => handleWish(suit)}
                style={styles.chip}
                accessibilityRole="button"
                accessibilityLabel={`${t(
                  'kids_game_maumau_suit_choose',
                )}: ${label}`}
                testID={`maumau-suit-${suit.toLowerCase()}`}
              >
                <Text style={styles.controlLabel}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  rules: {
    marginBottom: SPACING.section,
    fontSize: 13,
    lineHeight: 18,
    color: SECONDARY_TEXT,
  },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.section,
    marginBottom: SPACING.section,
  },
  turn: {
    ...TYPE.label,
    lineHeight: 20,
  },
  hudText: {
    ...TYPE.hud,
    lineHeight: 20,
  },
  handArea: {
    marginTop: SPACING.section,
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: CONTROL_GAP,
    marginTop: SPACING.section,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: CONTROL_GAP,
    marginTop: SPACING.section,
  },
  ...CARD_CONTROL_STYLES,
  controlOff: {
    opacity: 0.55,
  },
  peekOn: {
    backgroundColor: withAlpha(ACCENTS.maumau, 0.14),
  },
});
