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
import { isJoker, rankOf, suitOf } from '@/services/games/cardDeck';
import type { Card, Suit } from '@/services/games/cardDeck';
import { handGeometryFor, peekCardSizeFor } from '@/services/games/cardLayout';
import { eventForRomme } from '@/services/games/cardStatus';
import type { CardEvent } from '@/services/games/cardStatus';
import { rewardFor } from '@/services/games/gameRewards';
import {
  applyMove,
  botMove,
  dealRomme,
  isValidMeld,
  legalLayoffs,
  meldValue,
  scoreRound,
} from '@/services/games/rommeRules';
import type { RommeSeat, RommeState } from '@/services/games/rommeRules';

/** How long a bot thinks, so the human sees their own move land first. */
const BOT_DELAY_MS = 700;

/** This device's seat; every other seat is a bot. */
const HUMAN: RommeSeat = 0;

/**
 * The opening dealer. Vorhand is the next seat clockwise, so dealer seat 3
 * opens the first four-seat deal with the human on turn.
 */
const FIRST_DEALER: RommeSeat = 3;

/** The seat counts the picker offers, the default first in the row's middle. */
const SEAT_COUNTS: readonly (2 | 3 | 4)[] = [2, 3, 4];
const DEFAULT_SEATS: 2 | 3 | 4 = 4;

/** The seat picker row and its gap. */
const SEAT_ROW_HEIGHT = CONTROL_HEIGHT + SPACING.section;

/**
 * What the table does not get: the shell's back row, this screen's own rules,
 * seat picker, HUD and hint lines, and the control row. The hand's real height
 * is added by `handGeometryFor` below, so no card size is summed in here.
 */
const ROMME_BASE_CHROME =
  BACK_ROW_HEIGHT +
  RULES_HEIGHT +
  SEAT_ROW_HEIGHT +
  HUD_ROW_HEIGHT +
  CARD_STATUS_HEIGHT +
  SPACING.section +
  SPACING.section +
  CONTROL_HEIGHT;

type HintKind = 'wait' | 'drawFirst' | null;
/** A derived event plus the local redeal notice set by the seat picker. */
type RommeEvent = CardEvent | { kind: 'redeal'; count: number };
type ActionKind = 'draw' | 'meld' | 'discard';
type SortMode = 'suit' | 'rank';

/** The card orders the hand display reads; rules stay in `rommeRules`. */
const SUIT_ORDER: readonly Suit[] = ['C', 'S', 'H', 'D'];
const DISPLAY_RANKS = [
  'A',
  'K',
  'Q',
  'J',
  '10',
  '9',
  '8',
  '7',
  '6',
  '5',
  '4',
  '3',
  '2',
];

function orderIndex(order: readonly string[], value: string | null): number {
  if (value === null) {
    return order.length;
  }
  const index = order.indexOf(value);
  return index < 0 ? order.length : index;
}

/**
 * Sort keys for the display order. The rules module decides what is a meld,
 * what is a legal layoff and what wins; this only decides which card sits on
 * the left of the fan: by suit so runs sit together, or by rank so sets do.
 */
function suitKey(card: Card): [number, number] {
  if (isJoker(card.face)) {
    return [SUIT_ORDER.length, 0];
  }
  const suit = suitOf(card.face);
  const rank = rankOf(card.face);
  return [
    suit === null ? SUIT_ORDER.length : SUIT_ORDER.indexOf(suit),
    orderIndex(DISPLAY_RANKS, rank),
  ];
}

function rankKey(card: Card): [number, number] {
  if (isJoker(card.face)) {
    return [DISPLAY_RANKS.length, 0];
  }
  const suit = suitOf(card.face);
  const rank = rankOf(card.face);
  return [
    orderIndex(DISPLAY_RANKS, rank),
    suit === null ? SUIT_ORDER.length : SUIT_ORDER.indexOf(suit),
  ];
}

function sortForDisplay(cards: readonly Card[], mode: SortMode): Card[] {
  const keyOf = mode === 'rank' ? rankKey : suitKey;
  return [...cards].sort((left, right) => {
    const [firstA, secondA] = keyOf(left);
    const [firstB, secondB] = keyOf(right);
    return (
      firstA - firstB ||
      secondA - secondB ||
      (left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
    );
  });
}

/**
 * Rommé against one to three bots on the felt table: pick the seat count, draw,
 * meld sets or runs worth at least 40 points on the first meld, lay off, then
 * discard. Every state change goes through `applyMove` or `botMove`; the screen
 * only holds the seat picker, the multi-card selection and the hint line. One
 * deal is one round, settled once through `useGameProgress` under `tries`.
 */
export default function RommeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap } = useFeedback();

  const [seatCount, setSeatCount] = useState<2 | 3 | 4>(DEFAULT_SEATS);
  const [state, setState] = useState<RommeState>(() =>
    dealRomme(DEFAULT_SEATS, FIRST_DEALER),
  );
  /** The cards picked for the current meld, layoff or discard. */
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  /** The card shown in the enlarge peek, or null while it is closed. */
  const [peekId, setPeekId] = useState<string | null>(null);
  /** The hand's display order: suits for runs, ranks for sets. */
  const [sortMode, setSortMode] = useState<SortMode>('suit');
  /** Which meld the player picked when the selected card fits several. */
  const [meldChoice, setMeldChoice] = useState<number | null>(null);
  const [hint, setHint] = useState<HintKind>(null);
  /** The last observable state transition, shown on the event line. */
  const [event, setEvent] = useState<RommeEvent | null>(null);
  const prevStateRef = useRef(state);

  const botTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished round records and pays out once, however many renders follow. */
  const settled = useRef(false);

  const clearBotTimer = useCallback(() => {
    if (botTimer.current !== null) {
      clearTimeout(botTimer.current);
      botTimer.current = null;
    }
  }, []);

  // One bot step at a time, for whichever bot seat holds the turn. The updater
  // recomputes the seat from the state it is handed, so a stale timer can never
  // act for a seat that has already moved.
  useEffect(() => {
    if (state.phase === 'scored' || state.turn === HUMAN) {
      return;
    }
    if (botTimer.current !== null) {
      return;
    }
    botTimer.current = setTimeout(() => {
      botTimer.current = null;
      setState((current) => {
        if (current.phase === 'scored' || current.turn === HUMAN) {
          return current;
        }
        const move = botMove(current, current.turn);
        return move === null ? current : applyMove(current, current.turn, move);
      });
    }, BOT_DELAY_MS);
  }, [state]);

  // Leaving the screen drops a pending bot turn.
  useEffect(() => {
    return () => {
      clearBotTimer();
    };
  }, [clearBotTimer]);

  // One finished deal: one recorded penalty, one payout, once.
  useEffect(() => {
    if (state.phase !== 'scored' || settled.current) {
      return;
    }
    settled.current = true;
    clearBotTimer();
    const scored = scoreRound(state);
    const improved = record('romme', { tries: scored.humanPenalty });
    awardGameXp(rewardFor(improved));
  }, [state, record, awardGameXp, clearBotTimer]);

  // Name what just happened, one transition at a time.
  useEffect(() => {
    if (state === prevStateRef.current) {
      return;
    }
    const nextEvent = eventForRomme(prevStateRef.current, state);
    if (nextEvent !== null) {
      setEvent(nextEvent);
    }
    prevStateRef.current = state;
  }, [state]);

  const humanTurn = state.phase !== 'scored' && state.turn === HUMAN;
  const humanHand = state.hands[HUMAN] ?? [];
  const sortedHand = sortForDisplay(humanHand, sortMode);
  const needsFirstMeld = state.hasMelded[HUMAN] !== true;
  const humanLayoffs =
    humanTurn && state.phase === 'play' ? legalLayoffs(state, HUMAN) : [];
  const selectedCards = selectedIds
    .map((id) => humanHand.find((card) => card.id === id))
    .filter((card): card is Card => card !== undefined);
  const meldReady =
    selectedCards.length >= 3 &&
    isValidMeld(selectedCards) &&
    (!needsFirstMeld || meldValue(selectedCards) >= 40);

  /**
   * Every meld the single selected card may be laid off on, lowest index
   * first. Empty until the human has melded, as `legalLayoffs` requires.
   */
  const layoffFits =
    selectedCards.length === 1
      ? humanLayoffs.filter(
          (entry) =>
            entry.card.id === selectedCards[0].id &&
            entry.card.face === selectedCards[0].face,
        )
      : [];
  const layoffTarget =
    layoffFits.find((entry) => entry.meld === meldChoice) ??
    layoffFits[0] ??
    null;

  // The gold ring marks the cards that are legal right now, never the
  // selection: a card that fits some meld, or one that turns the current
  // selection into a legal meld (worth 40 or more while the first meld is due).
  // Romme keeps full colour (D4 supersedes D14): any single card can be
  // discarded while the human is in play, so no card is illegal.
  const layoffIds = new Set(humanLayoffs.map((entry) => entry.card.id));
  const playableIds =
    humanTurn && state.phase === 'play'
      ? humanHand
          .filter((card) => {
            if (layoffIds.has(card.id)) {
              return true;
            }
            if (selectedIds.includes(card.id) || selectedCards.length < 2) {
              return false;
            }
            const candidate = [...selectedCards, card];
            return (
              isValidMeld(candidate) &&
              (!needsFirstMeld || meldValue(candidate) >= 40)
            );
          })
          .map((card) => card.id)
      : [];

  let actionKind: ActionKind | null = null;
  if (humanTurn && state.phase === 'draw') {
    actionKind = 'draw';
  } else if (humanTurn && state.phase === 'play') {
    if (meldReady) {
      actionKind = 'meld';
    } else if (selectedCards.length === 1) {
      // One card selected: Discard is always legal and ends the turn. A
      // separate Lay off button appears beside it when the card fits a meld.
      actionKind = 'discard';
    }
  }

  const actionLabel =
    actionKind === 'draw'
      ? t('kids_game_romme_draw')
      : actionKind === 'meld'
      ? t('kids_game_romme_meld')
      : actionKind === 'discard'
      ? t('kids_game_romme_discard')
      : '';

  const invalidMeldHint =
    humanTurn && state.phase === 'play' && selectedCards.length >= 3
      ? !isValidMeld(selectedCards)
        ? t('kids_game_romme_hint_invalid_meld')
        : needsFirstMeld && meldValue(selectedCards) < 40
        ? t('kids_game_romme_hint_first_meld')
        : ''
      : '';
  const twoPickedHint =
    humanTurn && state.phase === 'play' && selectedCards.length === 2
      ? t('kids_game_romme_hint_two_picked')
      : '';
  const baseHint =
    state.phase === 'scored'
      ? ''
      : !humanTurn
      ? t('kids_game_romme_hint_wait')
      : state.phase === 'draw'
      ? t('kids_game_romme_prompt_draw')
      : needsFirstMeld
      ? t('kids_game_romme_prompt_first_meld')
      : t('kids_game_romme_prompt_play');
  const hintText =
    hint === 'wait'
      ? t('kids_game_romme_hint_wait')
      : hint === 'drawFirst'
      ? t('kids_game_romme_hint_draw_first')
      : invalidMeldHint !== ''
      ? invalidMeldHint
      : twoPickedHint !== ''
      ? twoPickedHint
      : baseHint;

  const selectedId =
    selectedIds.length > 0 ? selectedIds[selectedIds.length - 1] : null;
  const baseChrome = ROMME_BASE_CHROME;
  const hand = handGeometryFor(
    contentWidth(width),
    Math.max(humanHand.length, 1),
    contentHeight(height) - baseChrome,
  );
  const chrome = baseChrome + hand.height;
  const tableSide = boardSideFor(width, height, chrome);
  const peekCard = humanHand.find((card) => card.id === peekId) ?? null;
  const peekSize = peekCardSizeFor(contentWidth(width), contentHeight(height));

  const applyHumanMove = (next: RommeState) => {
    if (next === state) {
      return;
    }
    setState(next);
    setSelectedIds([]);
    setMeldChoice(null);
    setHint(null);
    tap();
  };

  const handleAction = () => {
    if (actionKind === 'draw') {
      applyHumanMove(applyMove(state, HUMAN, { kind: 'draw' }));
      return;
    }
    if (actionKind === 'meld') {
      applyHumanMove(
        applyMove(state, HUMAN, { kind: 'meld', cards: selectedCards }),
      );
      return;
    }
    if (actionKind === 'discard' && selectedCards.length === 1) {
      applyHumanMove(
        applyMove(state, HUMAN, { kind: 'discard', card: selectedCards[0] }),
      );
    }
  };

  const handleLayoff = () => {
    if (layoffTarget === null) {
      return;
    }
    applyHumanMove(
      applyMove(state, HUMAN, {
        kind: 'layoff',
        card: layoffTarget.card,
        meld: layoffTarget.meld,
      }),
    );
  };

  const handleCardPress = (id: string) => {
    if (state.phase === 'scored') {
      return;
    }
    if (!humanTurn) {
      setHint('wait');
      return;
    }
    if (state.phase === 'draw') {
      setHint('drawFirst');
      return;
    }
    setHint(null);
    setMeldChoice(null);
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((entry) => entry !== id)
        : [...current, id],
    );
    tap();
  };

  const newRound = () => {
    clearBotTimer();
    settled.current = false;
    setState((current) => {
      const nextDealer = ((current.dealer + 1) %
        current.seatCount) as RommeSeat;
      return dealRomme(current.seatCount, nextDealer);
    });
    setSelectedIds([]);
    setMeldChoice(null);
    setHint(null);
    setEvent(null);
  };

  const changeSeatCount = (next: 2 | 3 | 4) => {
    if (next === seatCount) {
      return;
    }
    clearBotTimer();
    settled.current = false;
    setSeatCount(next);
    setState((current) => dealRomme(next, current.dealer));
    setSelectedIds([]);
    setMeldChoice(null);
    setHint(null);
    setEvent({ kind: 'redeal', count: next });
    tap();
  };

  const seatName = (seat: RommeSeat): string =>
    seat === HUMAN
      ? t('kids_game_romme_seat_you')
      : t('kids_game_romme_seat_bot', { seat: seat + 1 });

  const suitLabel = (suit: Suit): string =>
    suit === 'C'
      ? t('kids_game_romme_suit_c')
      : suit === 'S'
      ? t('kids_game_romme_suit_s')
      : suit === 'H'
      ? t('kids_game_romme_suit_h')
      : t('kids_game_romme_suit_d');

  const cardLabel = (card: Card): string => {
    if (isJoker(card.face)) {
      return t('kids_game_romme_joker');
    }
    const rank = rankOf(card.face);
    const suit = suitOf(card.face);
    const parts = [rank ?? '', suit === null ? '' : suitLabel(suit)];
    return parts.filter((part) => part !== '').join(' ');
  };

  const cardBackLabel = (seatName: string, cardIndex: number): string =>
    t('kids_game_card_back', { seat: seatName, n: cardIndex + 1 });

  const turnText =
    state.turn === HUMAN
      ? t('kids_game_romme_turn_you')
      : t('kids_game_romme_turn_bot', { seat: seatName(state.turn) });

  const phaseLabel =
    state.phase === 'draw'
      ? t('kids_game_romme_phase_draw')
      : t('kids_game_romme_phase_play');

  const eventText = (() => {
    if (event === null) {
      return '';
    }
    if (event.kind === 'redeal') {
      return t('kids_game_romme_hint_redeal', { count: event.count });
    }
    const key = cardEventKey(event.kind);
    switch (event.kind) {
      case 'draw':
        return t(key, { seat: seatName(event.seat as RommeSeat) });
      case 'meld':
        return t(key, {
          seat: seatName(event.seat as RommeSeat),
          count: event.count,
        });
      case 'layoff':
        return t(key, {
          seat: seatName(event.seat as RommeSeat),
          count: event.count,
        });
      case 'discardCard':
        return t(key, {
          seat: seatName(event.seat as RommeSeat),
          card: cardLabel(event.card),
        });
      default:
        return '';
    }
  })();

  const seats: SeatView[] = Array.from(
    { length: state.seatCount },
    (_unused, seat) => ({
      seat,
      name: seatName(seat as RommeSeat),
      cardCount: state.hands[seat]?.length ?? 0,
      isHuman: seat === HUMAN,
      role:
        state.hasMelded[seat] === true
          ? t('kids_game_romme_melded')
          : undefined,
    }),
  );

  const scored = state.phase === 'scored' ? scoreRound(state) : null;
  const bestPenalty = progress.romme.bestTries;

  const resultLines: GameResultLine[] = [];
  if (scored !== null) {
    resultLines.push({
      text: t('kids_game_romme_result_penalty', {
        points: scored.humanPenalty,
      }),
    });
  }
  if (bestPenalty !== undefined) {
    resultLines.push({
      text: t('kids_game_best_penalty', { points: bestPenalty }),
      accent: true,
    });
  }

  const resultTitle =
    scored === null
      ? ''
      : scored.winner === HUMAN
      ? t('kids_game_romme_result_win')
      : scored.winner === null
      ? t('kids_game_romme_result_talon')
      : t('kids_game_romme_result_lose', { seat: seatName(scored.winner) });

  const resultPanel =
    scored !== null ? (
      <GameResultPanel
        title={resultTitle}
        lines={resultLines}
        actionLabel={t('kids_game_next_round')}
        accent={ACCENTS.romme}
        testID="romme-result"
        actionTestID="romme-next"
        style={OVERLAY_PANEL}
        onAction={newRound}
      />
    ) : undefined;

  const sortButton = (
    mode: SortMode,
    label: string,
    accessibilityLabel: string,
    testID: string,
  ) => {
    const active = sortMode === mode;
    return (
      <Pressable
        onPress={() => {
          setSortMode(mode);
          tap();
        }}
        style={[styles.control, active ? styles.chipOn : null]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        aria-pressed={active}
        testID={testID}
      >
        <Text style={styles.controlLabel}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <GamesScreenShell
      entranceBase={2}
      rightAction={
        <GuideButton
          testID="romme-guide"
          accessibilityLabel={t('kids_game_guide_open')}
          onPress={() =>
            router.push({
              pathname: '/games/guide',
              params: { game: 'romme' },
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
      <Text style={styles.rules}>{t('kids_game_romme_rules')}</Text>

      <View style={styles.seatRow} testID="romme-seats">
        {SEAT_COUNTS.map((count) => {
          const active = seatCount === count;
          const label = t('kids_game_romme_players', { count });
          return (
            <Pressable
              key={count}
              onPress={() => changeSeatCount(count)}
              style={[styles.chip, active ? styles.chipOn : null]}
              accessibilityRole="button"
              accessibilityLabel={label}
              aria-pressed={active}
              testID={`romme-seat-${count}`}
            >
              <Text style={styles.controlLabel}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.hud}>
        <Text style={styles.turn} testID="romme-turn">
          {`${phaseLabel} · ${turnText}`}
        </Text>
        <Text style={styles.hudText} testID="romme-talon">
          {t('kids_game_romme_talon_line', { count: state.talon.length })}
        </Text>
      </View>

      <CardStatus prefix="romme" hint={hintText} event={eventText} />

      <Entrance index={4}>
        <CardTable
          seats={seats}
          tricks={[]}
          trick={[]}
          labelFor={cardLabel}
          backLabelFor={cardBackLabel}
          side={tableSide}
          turnSeat={state.turn}
          opponentsFaceDown
          testID="romme-table"
        />
      </Entrance>

      <View style={styles.handArea}>
        {humanHand.length > 0 ? (
          <CardHand
            cards={sortedHand}
            selectedId={selectedId}
            playableIds={playableIds}
            geometry={hand}
            labelFor={cardLabel}
            onCardPress={handleCardPress}
            testIDPrefix="romme"
          />
        ) : null}
      </View>

      <View style={styles.controls}>
        {humanHand.length > 0
          ? sortButton(
              'suit',
              t('kids_game_romme_sort_suit'),
              t('kids_game_romme_sort_suit_a11y'),
              'romme-sort-suit',
            )
          : null}
        {humanHand.length > 0
          ? sortButton(
              'rank',
              t('kids_game_romme_sort_rank'),
              t('kids_game_romme_sort_rank_a11y'),
              'romme-sort-rank',
            )
          : null}
        {layoffFits.length > 1
          ? layoffFits.map((fit) => {
              const meld = state.melds[fit.meld];
              const cards = meld ? meld.cards.map(cardLabel).join(', ') : '';
              const index = fit.meld + 1;
              const active = layoffTarget?.meld === fit.meld;
              return (
                <Pressable
                  key={fit.meld}
                  onPress={() => {
                    setMeldChoice(fit.meld);
                    tap();
                  }}
                  style={[styles.control, active ? styles.chipOn : null]}
                  accessibilityRole="button"
                  accessibilityLabel={t('kids_game_romme_meld_target_a11y', {
                    index,
                    cards,
                  })}
                  aria-pressed={active}
                  testID={`romme-meld-target-${fit.meld}`}
                >
                  <Text style={styles.controlLabel}>
                    {t('kids_game_romme_meld_target', { index, cards })}
                  </Text>
                </Pressable>
              );
            })
          : null}
        {selectedId !== null ? (
          <Pressable
            onPress={() => setPeekId(selectedId)}
            style={styles.control}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_card_enlarge')}
            testID="romme-peek-open"
          >
            <Text style={styles.controlLabel}>
              {t('kids_game_card_enlarge')}
            </Text>
          </Pressable>
        ) : null}
        {actionKind !== null ? (
          <Pressable
            onPress={handleAction}
            style={[styles.control, styles.primary]}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            testID="romme-action"
          >
            <Text style={styles.controlLabel}>{actionLabel}</Text>
          </Pressable>
        ) : null}
        {actionKind === 'discard' && layoffTarget !== null ? (
          <Pressable
            onPress={handleLayoff}
            style={[styles.control, styles.primary]}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_romme_layoff')}
            testID="romme-layoff"
          >
            <Text style={styles.controlLabel}>
              {t('kids_game_romme_layoff')}
            </Text>
          </Pressable>
        ) : null}
      </View>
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
  seatRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: CONTROL_GAP,
    marginBottom: SPACING.section,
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
  ...CARD_CONTROL_STYLES,
  chipOn: {
    backgroundColor: withAlpha(ACCENTS.romme, 0.14),
  },
});
