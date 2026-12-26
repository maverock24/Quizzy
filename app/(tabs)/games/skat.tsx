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
import { SUITS, rankOf, suitOf } from '@/services/games/cardDeck';
import type { Card, Suit } from '@/services/games/cardDeck';
import { handGeometryFor, peekCardSizeFor } from '@/services/games/cardLayout';
import { eventForSkat } from '@/services/games/cardStatus';
import type { CardEvent } from '@/services/games/cardStatus';
import { rewardFor } from '@/services/games/gameRewards';
import {
  applyMove,
  botMove,
  dealSkat,
  legalBids,
  legalCards,
  scoreRound,
} from '@/services/games/skatRules';
import type {
  SkatContract,
  SkatSeat,
  SkatState,
} from '@/services/games/skatRules';

/** How long a bot thinks, so the human sees their own move land first. */
const BOT_DELAY_MS = 700;

/** This device's seat; the two bots sit at 1 and 2. */
const HUMAN: SkatSeat = 0;

/** The opening dealer; forehand is always the next seat clockwise. */
const FIRST_DEALER: SkatSeat = 2;

/**
 * Two wrapped rows of contract chips plus the gap above and between them.
 */
const CONTRACT_ROWS_HEIGHT = CONTROL_HEIGHT * 2 + CONTROL_GAP + SPACING.section;
/** One more row when the Schneider and Schwarz chips show. */
const CONTRACT_EXTRA_ROW = CONTROL_HEIGHT + CONTROL_GAP;

/**
 * The Skat HUD carries three items (phase banner and turn, bid line, points).
 * At phone widths the longer phase banner wraps the row onto a second 20 px
 * line plus the row's 12 px gap, which the one-line `HUD_ROW_HEIGHT` misses.
 */
const HUD_WRAP_HEIGHT = 20 + SPACING.section;

/**
 * What the table does not get: the shell's back row, this screen's own rules,
 * HUD and status lines, and the control row. The hand's real height is added
 * by `handGeometryFor` below, so no card size is summed in here.
 */
const SKAT_BASE_CHROME =
  BACK_ROW_HEIGHT +
  RULES_HEIGHT +
  HUD_ROW_HEIGHT +
  HUD_WRAP_HEIGHT +
  CARD_STATUS_HEIGHT +
  SPACING.section +
  SPACING.section +
  CONTROL_HEIGHT;

type SortMode = 'suit' | 'trump';
type HintKind = 'illegal' | 'bidFirst' | 'declareFirst' | 'wait' | 'twoPicked';

type ContractDraft = {
  kind: 'suit' | 'grand' | 'null';
  suit: Suit;
  hand: boolean;
  schneider: boolean;
  schwarz: boolean;
};

const INITIAL_DRAFT: ContractDraft = {
  kind: 'suit',
  suit: 'C',
  hand: false,
  schneider: false,
  schwarz: false,
};

/** The card orders the sort buttons read; display only, rules stay in `skatRules`. */
const SUIT_ORDER: readonly Suit[] = ['C', 'S', 'H', 'D'];
const SUIT_MODE_RANKS = ['A', 'K', 'Q', 'J', '10', '9', '8', '7'];
const PLAIN_SUIT_RANKS = ['A', '10', 'K', 'Q', 'J', '9', '8', '7'];
const TRUMP_SUIT_RANKS = ['A', '10', 'K', 'Q', '9', '8', '7'];
const NULL_RANKS = ['A', 'K', 'Q', 'J', '10', '9', '8', '7'];

function orderIndex(order: readonly string[], value: string | null): number {
  if (value === null) {
    return order.length;
  }
  const index = order.indexOf(value);
  return index < 0 ? order.length : index;
}

/**
 * Sort keys for the display order. The rules module decides what is legal and
 * what wins; this only decides which card sits on the left of the fan.
 */
function suitSortKey(card: Card): [number, number] {
  const suit = suitOf(card.face);
  const rank = rankOf(card.face);
  return [
    suit === null ? SUIT_ORDER.length : SUIT_ORDER.indexOf(suit),
    orderIndex(SUIT_MODE_RANKS, rank),
  ];
}

function trumpSortKey(
  card: Card,
  contract: SkatContract | null,
): [number, number, number] {
  const rank = rankOf(card.face);
  const suit = suitOf(card.face);
  if (rank === null || suit === null) {
    return [3, SUIT_ORDER.length, 0];
  }
  if (contract !== null && contract.kind === 'null') {
    return [1, SUIT_ORDER.indexOf(suit), orderIndex(NULL_RANKS, rank)];
  }
  if (rank === 'J') {
    return [0, SUIT_ORDER.indexOf(suit), 0];
  }
  if (contract !== null && contract.kind === 'suit' && suit === contract.suit) {
    return [1, 0, orderIndex(TRUMP_SUIT_RANKS, rank)];
  }
  return [2, SUIT_ORDER.indexOf(suit), orderIndex(PLAIN_SUIT_RANKS, rank)];
}

function sortHand(
  cards: readonly Card[],
  mode: SortMode,
  contract: SkatContract | null,
): Card[] {
  if (mode === 'suit') {
    return [...cards].sort((a, b) => {
      const [suitA, rankA] = suitSortKey(a);
      const [suitB, rankB] = suitSortKey(b);
      return suitA - suitB || rankA - rankB;
    });
  }
  return [...cards].sort((a, b) => {
    const keyA = trumpSortKey(a, contract);
    const keyB = trumpSortKey(b, contract);
    return keyA[0] - keyB[0] || keyA[1] - keyB[1] || keyA[2] - keyB[2];
  });
}

/** The seat a bot is to play for now, or `null` while the human is to act. */
function botSeatNow(state: SkatState): SkatSeat | null {
  if (state.phase === 'bidding') {
    const seat = state.bid.turn;
    return seat !== HUMAN && !state.bid.passed.includes(seat) ? seat : null;
  }
  if (state.phase === 'discard') {
    const declarer = state.declarer;
    return declarer !== null && declarer !== HUMAN ? declarer : null;
  }
  if (state.phase === 'play') {
    const seat = ((state.leader + state.trick.length) % 3) as SkatSeat;
    return seat !== HUMAN ? seat : null;
  }
  return null;
}

/** The seat that leads or follows now, for the table's turn pill and the HUD. */
function actingSeatNow(state: SkatState): SkatSeat {
  if (state.phase === 'bidding') {
    return state.bid.turn;
  }
  if (state.phase === 'discard') {
    return state.declarer ?? state.leader;
  }
  if (state.phase === 'play') {
    return ((state.leader + state.trick.length) % 3) as SkatSeat;
  }
  return state.leader;
}

function contractFromDraft(draft: ContractDraft): SkatContract {
  if (draft.kind === 'suit') {
    return {
      kind: 'suit',
      suit: draft.suit,
      hand: draft.hand,
      schneider: draft.schneider,
      schwarz: draft.schwarz,
    };
  }
  if (draft.kind === 'grand') {
    return {
      kind: 'grand',
      hand: draft.hand,
      schneider: draft.schneider,
      schwarz: draft.schwarz,
    };
  }
  return { kind: 'null', hand: draft.hand };
}

/**
 * Skat against two bots on the felt table: bid, declare a contract, discard
 * two cards, then play tricks. Every state change goes through `applyMove` or
 * `botMove`; the screen only holds selection, sort order and draft chips.
 * One deal is one round, settled once through `useGameProgress`.
 */
export default function SkatScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap } = useFeedback();

  const [state, setState] = useState<SkatState>(() => dealSkat(FIRST_DEALER));
  /** The card lifted in the hand, or the newest card picked for the discard. */
  const [selected, setSelected] = useState<string | null>(null);
  /** The card shown in the enlarge peek, or null while it is closed. */
  const [peekId, setPeekId] = useState<string | null>(null);
  /** The two cards picked for the discard while it is the human's to decide. */
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [sortMode, setSortMode] = useState<SortMode>('suit');
  const [draft, setDraft] = useState<ContractDraft>(INITIAL_DRAFT);
  const [hint, setHint] = useState<HintKind | null>(null);
  /** The last observable state transition, shown on the event line. */
  const [event, setEvent] = useState<CardEvent | null>(null);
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

  // One bot step at a time. The updater recomputes the seat from the state it
  // is handed, so a stale timer can never play a seat that has already acted.
  useEffect(() => {
    if (state.phase === 'scored') {
      return;
    }
    const seat = botSeatNow(state);
    if (seat === null || botTimer.current !== null) {
      return;
    }
    botTimer.current = setTimeout(() => {
      botTimer.current = null;
      setState((current) => {
        const acting = botSeatNow(current);
        if (acting === null) {
          return current;
        }
        const move = botMove(current, acting);
        return move === null ? current : applyMove(current, acting, move);
      });
    }, BOT_DELAY_MS);
  }, [state]);

  // Leaving the screen drops a pending bot turn.
  useEffect(() => {
    return () => {
      clearBotTimer();
    };
  }, [clearBotTimer]);

  // One finished deal: one recorded result, one payout, once.
  useEffect(() => {
    if (state.phase !== 'scored' || settled.current) {
      return;
    }
    settled.current = true;
    clearBotTimer();
    const scored = scoreRound(state);
    const improved = record('skat', { points: scored.humanPoints });
    awardGameXp(rewardFor(improved));
  }, [state, record, awardGameXp, clearBotTimer]);

  // Name what just happened, one transition at a time.
  useEffect(() => {
    if (state === prevStateRef.current) {
      return;
    }
    const nextEvent = eventForSkat(prevStateRef.current, state);
    if (nextEvent !== null) {
      setEvent(nextEvent);
    }
    prevStateRef.current = state;
  }, [state]);

  const humanCards = state.hands[HUMAN] ?? [];
  const sortedHand = sortHand(humanCards, sortMode, state.contract);
  const turnSeat = actingSeatNow(state);
  const isHumanBidding =
    state.phase === 'bidding' &&
    state.bid.turn === HUMAN &&
    !state.bid.passed.includes(HUMAN);
  const isHumanDeclarer = state.phase === 'discard' && state.declarer === HUMAN;
  const showContractChips = isHumanDeclarer && state.contract === null;
  const needsDiscard = isHumanDeclarer && state.contract !== null;
  const isHumanTurn = state.phase === 'play' && turnSeat === HUMAN;
  const legalIds = isHumanTurn
    ? legalCards(state, HUMAN).map((card) => card.id)
    : [];
  const playableIds = isHumanTurn ? legalIds : needsDiscard ? picked : [];
  const illegalIds =
    state.phase === 'play' && isHumanTurn
      ? humanCards
          .filter((card) => !legalIds.includes(card.id))
          .map((card) => card.id)
      : [];
  const nextBidValue = isHumanBidding ? legalBids(state)[0] ?? null : null;

  const contractExtraRow = draft.kind !== 'null';
  const extraRows = showContractChips
    ? CONTRACT_ROWS_HEIGHT + (contractExtraRow ? CONTRACT_EXTRA_ROW : 0)
    : 0;
  const baseChrome = SKAT_BASE_CHROME + extraRows;
  const hand = handGeometryFor(
    contentWidth(width),
    Math.max(humanCards.length, 1),
    contentHeight(height) - baseChrome,
  );
  const chrome = baseChrome + hand.height;
  const tableSide = boardSideFor(width, height, chrome);
  const peekCard = humanCards.find((card) => card.id === peekId) ?? null;
  const peekSize = peekCardSizeFor(contentWidth(width), contentHeight(height));

  const applyHumanMove = (next: SkatState) => {
    if (next === state) {
      return;
    }
    setState(next);
    setSelected(null);
    setPicked([]);
    setHint(null);
    tap();
  };

  const playCard = (card: Card) => {
    const next = applyMove(state, HUMAN, { kind: 'play', card });
    if (next === state) {
      setSelected(null);
      setHint('illegal');
      return;
    }
    applyHumanMove(next);
  };

  const handleBid = () => {
    if (nextBidValue === null) {
      return;
    }
    applyHumanMove(
      applyMove(state, HUMAN, { kind: 'bid', value: nextBidValue }),
    );
  };

  const handlePass = () => {
    if (!isHumanBidding) {
      return;
    }
    applyHumanMove(applyMove(state, HUMAN, { kind: 'pass' }));
  };

  const handleDeclare = () => {
    if (!showContractChips) {
      return;
    }
    applyHumanMove(
      applyMove(state, HUMAN, {
        kind: 'declare',
        contract: contractFromDraft(draft),
      }),
    );
  };

  const handleDiscard = () => {
    if (!needsDiscard || picked.length !== 2) {
      return;
    }
    const cards = picked
      .map((id) => humanCards.find((card) => card.id === id))
      .filter((card): card is Card => card !== undefined);
    if (cards.length !== 2) {
      return;
    }
    applyHumanMove(
      applyMove(state, HUMAN, { kind: 'discard', cards: [cards[0], cards[1]] }),
    );
  };

  const handlePlaySelected = () => {
    if (selected === null) {
      return;
    }
    const card = humanCards.find((candidate) => candidate.id === selected);
    if (card !== undefined) {
      playCard(card);
    }
  };

  const handleCardPress = (id: string) => {
    const card = humanCards.find((candidate) => candidate.id === id);
    if (card === undefined) {
      return;
    }
    if (state.phase === 'bidding') {
      setSelected(null);
      setHint('bidFirst');
      return;
    }
    if (state.phase === 'discard') {
      if (state.declarer !== HUMAN) {
        setHint('wait');
        return;
      }
      if (state.contract === null) {
        setSelected(null);
        setHint('declareFirst');
        return;
      }
      if (picked.includes(id)) {
        const next = picked.filter((entry) => entry !== id);
        setPicked(next);
        setSelected(next.length > 0 ? next[next.length - 1] : null);
        setHint(null);
        tap();
        return;
      }
      if (picked.length >= 2) {
        setHint('twoPicked');
        return;
      }
      setPicked([...picked, id]);
      setSelected(id);
      setHint(null);
      tap();
      return;
    }
    if (state.phase === 'play') {
      if (!isHumanTurn) {
        setHint('wait');
        return;
      }
      if (!legalIds.includes(id)) {
        setSelected(null);
        setHint('illegal');
        return;
      }
      if (selected === id) {
        playCard(card);
        return;
      }
      setSelected(id);
      setHint(null);
      tap();
    }
  };

  const newRound = () => {
    clearBotTimer();
    settled.current = false;
    setState((current) => dealSkat(((current.dealer + 1) % 3) as SkatSeat));
    setSelected(null);
    setPicked([]);
    setSortMode('suit');
    setDraft(INITIAL_DRAFT);
    setHint(null);
    setEvent(null);
  };

  const seatName = (seat: SkatSeat): string =>
    seat === 0
      ? t('kids_game_skat_seat_you')
      : seat === 1
      ? t('kids_game_skat_seat_left')
      : t('kids_game_skat_seat_right');

  const suitLabel = (suit: Suit): string =>
    suit === 'C'
      ? t('kids_game_skat_suit_c')
      : suit === 'S'
      ? t('kids_game_skat_suit_s')
      : suit === 'H'
      ? t('kids_game_skat_suit_h')
      : t('kids_game_skat_suit_d');

  const cardLabel = (card: Card): string => {
    const rank = rankOf(card.face);
    const suit = suitOf(card.face);
    const parts = [rank ?? '', suit === null ? '' : suitLabel(suit)];
    return parts.filter((part) => part !== '').join(' ');
  };

  const cardBackLabel = (seatName: string, cardIndex: number): string =>
    t('kids_game_card_back', { seat: seatName, n: cardIndex + 1 });

  const contractLabel = (contract: SkatContract): string => {
    if (contract.kind === 'suit') {
      const parts = [suitLabel(contract.suit)];
      if (contract.hand) parts.push(t('kids_game_skat_contract_hand'));
      if (contract.schneider) {
        parts.push(t('kids_game_skat_contract_schneider'));
      }
      if (contract.schwarz) parts.push(t('kids_game_skat_contract_schwarz'));
      return parts.join(' · ');
    }
    if (contract.kind === 'grand') {
      const parts = [t('kids_game_skat_contract_grand')];
      if (contract.hand) parts.push(t('kids_game_skat_contract_hand'));
      if (contract.schneider) {
        parts.push(t('kids_game_skat_contract_schneider'));
      }
      if (contract.schwarz) parts.push(t('kids_game_skat_contract_schwarz'));
      return parts.join(' · ');
    }
    if (contract.kind === 'null') {
      return contract.hand
        ? `${t('kids_game_skat_contract_null')} · ${t(
            'kids_game_skat_contract_hand',
          )}`
        : t('kids_game_skat_contract_null');
    }
    return t('kids_game_skat_contract_ramsch');
  };

  const turnText =
    isHumanBidding || isHumanDeclarer || isHumanTurn
      ? t('kids_game_skat_turn_you')
      : t('kids_game_skat_turn_bot', { seat: seatName(turnSeat) });

  const phaseLabel =
    state.phase === 'bidding'
      ? t('kids_game_skat_phase_bidding')
      : state.phase === 'discard'
      ? t('kids_game_skat_phase_discard')
      : t('kids_game_skat_phase_play');

  const declareContractLabel = (contract: 'suit' | 'grand' | 'null'): string =>
    contract === 'suit'
      ? t('kids_game_skat_contract_suit')
      : contract === 'grand'
      ? t('kids_game_skat_contract_grand')
      : t('kids_game_skat_contract_null');

  const eventText = (() => {
    if (event === null) {
      return '';
    }
    const key = cardEventKey(event.kind);
    switch (event.kind) {
      case 'bid':
        return t(key, {
          seat: seatName(event.seat as SkatSeat),
          value: event.value,
        });
      case 'pass':
        return t(key, { seat: seatName(event.seat as SkatSeat) });
      case 'ramsch':
        return t(key);
      case 'declare':
        return t(key, {
          seat: seatName(event.seat as SkatSeat),
          contract: declareContractLabel(event.contract),
        });
      case 'discard':
        return t(key, { seat: seatName(event.seat as SkatSeat) });
      case 'play':
        return t(key, {
          seat: seatName(event.seat as SkatSeat),
          card: cardLabel(event.card),
        });
      case 'trick':
        return t(key, {
          seat: seatName(event.seat as SkatSeat),
          points: event.points,
        });
      default:
        return '';
    }
  })();
  const bidText =
    state.contract !== null
      ? state.contract.kind === 'ramsch'
        ? contractLabel(state.contract)
        : `${contractLabel(state.contract)} · ${t('kids_game_skat_bid_line', {
            value: state.bid.value,
          })}`
      : state.bid.value > 0
      ? t('kids_game_skat_bid_line', { value: state.bid.value })
      : t('kids_game_skat_bid_none');

  const baseHint =
    state.phase === 'bidding'
      ? isHumanBidding
        ? t('kids_game_skat_prompt_bid')
        : t('kids_game_skat_hint_wait')
      : needsDiscard
      ? t('kids_game_skat_discard_prompt')
      : showContractChips
      ? t('kids_game_skat_declare_prompt')
      : state.phase === 'discard'
      ? t('kids_game_skat_hint_wait')
      : state.phase === 'play'
      ? isHumanTurn
        ? t('kids_game_skat_prompt_play')
        : t('kids_game_skat_hint_wait')
      : '';
  const hintText =
    hint === 'illegal'
      ? t('kids_game_skat_hint_illegal')
      : hint === 'bidFirst'
      ? t('kids_game_skat_hint_bid_first')
      : hint === 'declareFirst'
      ? t('kids_game_skat_hint_declare_first')
      : hint === 'wait'
      ? t('kids_game_skat_hint_wait')
      : hint === 'twoPicked'
      ? t('kids_game_skat_hint_two_picked')
      : baseHint;

  const roleFor = (seat: SkatSeat): string | undefined => {
    if (
      state.contract === null ||
      state.contract.kind === 'ramsch' ||
      state.declarer === null
    ) {
      return undefined;
    }
    return seat === state.declarer
      ? t('kids_game_skat_declarer')
      : t('kids_game_skat_defender');
  };

  const seats: SeatView[] = [
    {
      seat: 0,
      name: seatName(0),
      cardCount: state.hands[0]?.length ?? 0,
      isHuman: true,
      role: roleFor(0),
    },
    {
      seat: 1,
      name: seatName(1),
      cardCount: state.hands[1]?.length ?? 0,
      isHuman: false,
      role: roleFor(1),
    },
    {
      seat: 2,
      name: seatName(2),
      cardCount: state.hands[2]?.length ?? 0,
      isHuman: false,
      role: roleFor(2),
    },
  ];

  const scored = state.phase === 'scored' ? scoreRound(state) : null;
  const bestPoints = progress.skat.bestPoints;

  const resultLines: GameResultLine[] = [];
  if (state.contract !== null) {
    resultLines.push({
      text: t('kids_game_skat_result_contract', {
        contract: contractLabel(state.contract),
      }),
    });
  }
  if (scored !== null) {
    resultLines.push({
      text: t('kids_game_skat_result_points', {
        points: scored.humanPoints,
      }),
    });
  }
  if (bestPoints !== undefined) {
    resultLines.push({
      text: t('kids_game_best_points', { points: bestPoints }),
      accent: true,
    });
  }

  const resultPanel =
    scored !== null ? (
      <GameResultPanel
        title={
          scored.humanPoints > 0
            ? t('kids_game_skat_result_win')
            : scored.humanPoints < 0
            ? t('kids_game_skat_result_lose')
            : t('kids_game_skat_result_draw')
        }
        lines={resultLines}
        actionLabel={t('kids_game_next_round')}
        accent={ACCENTS.skat}
        testID="skat-result"
        actionTestID="skat-next"
        style={OVERLAY_PANEL}
        onAction={newRound}
      />
    ) : undefined;

  let action: { label: string; onPress: () => void } | null = null;
  if (isHumanBidding && nextBidValue !== null) {
    action = {
      label: t('kids_game_skat_bid_button', { value: nextBidValue }),
      onPress: handleBid,
    };
  } else if (showContractChips) {
    action = {
      label: t('kids_game_skat_declare'),
      onPress: handleDeclare,
    };
  } else if (needsDiscard && picked.length === 2) {
    action = {
      label: t('kids_game_skat_discard_button'),
      onPress: handleDiscard,
    };
  } else if (isHumanTurn && selected !== null && legalIds.includes(selected)) {
    action = {
      label: t('kids_game_skat_play'),
      onPress: handlePlaySelected,
    };
  }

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
        style={[styles.control, active ? styles.controlOn : null]}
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
          testID="skat-guide"
          accessibilityLabel={t('kids_game_guide_open')}
          onPress={() =>
            router.push({
              pathname: '/games/guide',
              params: { game: 'skat' },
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
      <Text style={styles.rules}>{t('kids_game_skat_rules')}</Text>

      <View style={styles.hud}>
        <Text style={styles.turn} testID="skat-turn">
          {`${phaseLabel} · ${turnText}`}
        </Text>
        <Text style={styles.hudText} testID="skat-bid">
          {bidText}
        </Text>
        <Text style={styles.hudText} testID="skat-points">
          {t('kids_game_skat_points_line', { points: state.points[0] })}
        </Text>
      </View>

      <CardStatus prefix="skat" hint={hintText} event={eventText} />

      <Entrance index={4}>
        <CardTable
          seats={seats}
          tricks={state.tricks.map((trick) => trick.cards)}
          trick={state.trick}
          labelFor={cardLabel}
          backLabelFor={cardBackLabel}
          side={tableSide}
          turnSeat={turnSeat}
          opponentsFaceDown
          testID="skat-table"
        />
      </Entrance>

      <View style={styles.handArea}>
        {humanCards.length > 0 ? (
          <CardHand
            cards={sortedHand}
            selectedId={selected}
            playableIds={playableIds}
            illegalIds={illegalIds}
            geometry={hand}
            labelFor={cardLabel}
            onCardPress={handleCardPress}
            testIDPrefix="skat-hand"
          />
        ) : null}
      </View>

      {showContractChips ? (
        <View style={styles.chips} testID="skat-contracts">
          {[
            {
              kind: 'suit' as const,
              label: t('kids_game_skat_contract_suit'),
              testID: 'skat-contract-suit',
            },
            {
              kind: 'grand' as const,
              label: t('kids_game_skat_contract_grand'),
              testID: 'skat-contract-grand',
            },
            {
              kind: 'null' as const,
              label: t('kids_game_skat_contract_null'),
              testID: 'skat-contract-null',
            },
          ].map((entry) => (
            <Pressable
              key={entry.kind}
              onPress={() => {
                setDraft((current) => ({
                  ...current,
                  kind: entry.kind,
                  schneider: entry.kind === 'null' ? false : current.schneider,
                  schwarz: entry.kind === 'null' ? false : current.schwarz,
                }));
                tap();
              }}
              style={[
                styles.chip,
                draft.kind === entry.kind ? styles.chipOn : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel={entry.label}
              aria-pressed={draft.kind === entry.kind}
              testID={entry.testID}
            >
              <Text style={styles.controlLabel}>{entry.label}</Text>
            </Pressable>
          ))}
          {draft.kind === 'suit'
            ? SUITS.map((suit) => {
                const label = suitLabel(suit);
                const active = draft.suit === suit;
                return (
                  <Pressable
                    key={suit}
                    onPress={() => {
                      setDraft((current) => ({ ...current, suit }));
                      tap();
                    }}
                    style={[styles.chip, active ? styles.chipOn : null]}
                    accessibilityRole="button"
                    accessibilityLabel={`${t(
                      'kids_game_skat_contract_suit',
                    )}: ${label}`}
                    aria-pressed={active}
                    testID={`skat-suit-${suit}`}
                  >
                    <Text style={styles.controlLabel}>{label}</Text>
                  </Pressable>
                );
              })
            : null}
          <Pressable
            onPress={() => {
              setDraft((current) => ({
                ...current,
                hand: !current.hand,
              }));
              tap();
            }}
            style={[styles.chip, draft.hand ? styles.chipOn : null]}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_skat_contract_hand')}
            aria-pressed={draft.hand}
            testID="skat-toggle-hand"
          >
            <Text style={styles.controlLabel}>
              {t('kids_game_skat_contract_hand')}
            </Text>
          </Pressable>
          {draft.kind !== 'null' ? (
            <>
              <Pressable
                onPress={() => {
                  setDraft((current) => ({
                    ...current,
                    schneider: !current.schneider,
                  }));
                  tap();
                }}
                style={[styles.chip, draft.schneider ? styles.chipOn : null]}
                accessibilityRole="button"
                accessibilityLabel={t('kids_game_skat_contract_schneider')}
                aria-pressed={draft.schneider}
                testID="skat-toggle-schneider"
              >
                <Text style={styles.controlLabel}>
                  {t('kids_game_skat_contract_schneider')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setDraft((current) => ({
                    ...current,
                    schwarz: !current.schwarz,
                  }));
                  tap();
                }}
                style={[styles.chip, draft.schwarz ? styles.chipOn : null]}
                accessibilityRole="button"
                accessibilityLabel={t('kids_game_skat_contract_schwarz')}
                aria-pressed={draft.schwarz}
                testID="skat-toggle-schwarz"
              >
                <Text style={styles.controlLabel}>
                  {t('kids_game_skat_contract_schwarz')}
                </Text>
              </Pressable>
            </>
          ) : null}
        </View>
      ) : null}

      <View style={styles.controls}>
        {humanCards.length > 0
          ? sortButton(
              'trump',
              t('kids_game_skat_sort_trump'),
              t('kids_game_skat_sort_trump_a11y'),
              'skat-sort-trump',
            )
          : null}
        {humanCards.length > 0
          ? sortButton(
              'suit',
              t('kids_game_skat_sort_suit'),
              t('kids_game_skat_sort_suit_a11y'),
              'skat-sort-suit',
            )
          : null}
        {selected !== null ? (
          <Pressable
            onPress={() => setPeekId(selected)}
            style={styles.control}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_card_enlarge')}
            testID="skat-peek-open"
          >
            <Text style={styles.controlLabel}>
              {t('kids_game_card_enlarge')}
            </Text>
          </Pressable>
        ) : null}
        {action !== null ? (
          <Pressable
            onPress={action.onPress}
            style={[styles.control, styles.primary]}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            testID="skat-action"
          >
            <Text style={styles.controlLabel}>{action.label}</Text>
          </Pressable>
        ) : null}
        {isHumanBidding ? (
          <Pressable
            onPress={handlePass}
            style={styles.control}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_skat_pass')}
            testID="skat-pass"
          >
            <Text style={styles.controlLabel}>{t('kids_game_skat_pass')}</Text>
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: CONTROL_GAP,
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
  controlOn: {
    backgroundColor: withAlpha(ACCENTS.skat, 0.14),
  },
  chipOn: {
    backgroundColor: withAlpha(ACCENTS.skat, 0.14),
  },
});
