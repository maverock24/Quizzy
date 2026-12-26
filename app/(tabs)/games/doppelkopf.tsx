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
  CARD_EVENT_HEIGHT,
  CONTROL_GAP,
  CONTROL_HEIGHT,
  HINT_HEIGHT,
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
import { rankOf, suitOf } from '@/services/games/cardDeck';
import type { Card, Suit } from '@/services/games/cardDeck';
import { handGeometryFor, peekCardSizeFor } from '@/services/games/cardLayout';
import { eventForDoppelkopf } from '@/services/games/cardStatus';
import type { CardEvent } from '@/services/games/cardStatus';
import { rewardFor } from '@/services/games/gameRewards';
import {
  applyMove,
  botMove,
  dealDoppelkopf,
  drainBotAnnouncements,
  isTrump,
  legalAnnouncements,
  legalCards,
  pendingBotAnnouncement,
  scoreRound,
  trumpRank,
} from '@/services/games/doppelkopfRules';
import type {
  DokoAnnouncement,
  DokoSeat,
  DokoSide,
  DokoState,
} from '@/services/games/doppelkopfRules';

/** How long a bot thinks, so the human sees their own move land first. */
const BOT_DELAY_MS = 700;

/** This device's seat, Vorhand; the three bots sit at 1, 2 and 3. */
const HUMAN: DokoSeat = 0;
const ALL_SEATS: readonly DokoSeat[] = [0, 1, 2, 3];

/** Two wrapped rows of announcement chips and the gap under them. */
const ANNOUNCE_ROWS_HEIGHT = CONTROL_HEIGHT * 2 + CONTROL_GAP + SPACING.section;

/**
 * What the table does not get, before the phase's extra rows: the shell's back
 * row, this screen's own rules, HUD and status lines, and the control row. The
 * announcement chips count only in `announce` and the event line only once
 * play starts. The hand's real height is added by `handGeometryFor` below.
 */
const DOPPELKOPF_BASE_CHROME =
  BACK_ROW_HEIGHT +
  RULES_HEIGHT +
  HUD_ROW_HEIGHT +
  HINT_HEIGHT +
  SPACING.section +
  SPACING.section +
  CONTROL_HEIGHT;

type SortMode = 'trump' | 'suit';
type HintKind = 'announceFirst' | 'wait' | 'illegal';

/** The card orders the hand display reads; rules stay in `doppelkopfRules`. */
const SUIT_ORDER: readonly Suit[] = ['C', 'S', 'H', 'D'];
const RANK_ORDER = ['A', 'K', 'Q', 'J', '10', '9'];

function orderIndex(order: readonly string[], value: string | null): number {
  if (value === null) {
    return order.length;
  }
  const index = order.indexOf(value);
  return index < 0 ? order.length : index;
}

/**
 * Sort keys for the display order. The rules module decides what is trump and
 * what wins; this only decides which card sits on the left of the fan. Trump
 * order is the default because trumps beat plain suits in Doppelkopf.
 */
function displayKey(card: Card, mode: SortMode): [number, number, number] {
  const suit = suitOf(card.face);
  const rank = rankOf(card.face);
  const suitIndex =
    suit === null ? SUIT_ORDER.length : SUIT_ORDER.indexOf(suit);
  const rankIndex = orderIndex(RANK_ORDER, rank);
  if (mode === 'trump') {
    if (isTrump(card)) {
      return [0, 1000 - trumpRank(card), suitIndex * 10 + rankIndex];
    }
    return [1, suitIndex, rankIndex];
  }
  return [suitIndex, rankIndex, 0];
}

function sortHand(cards: readonly Card[], mode: SortMode): Card[] {
  return [...cards].sort((left, right) => {
    const keyA = displayKey(left, mode);
    const keyB = displayKey(right, mode);
    return (
      keyA[0] - keyB[0] ||
      keyA[1] - keyB[1] ||
      keyA[2] - keyB[2] ||
      (left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
    );
  });
}

/**
 * Doppelkopf against three bots on the felt table: announce Re/Kontra and the
 * Absagen, then play tricks with two-tap confirm while the party badge shows
 * only the human's own seat and the side that announced. Every state change
 * goes through `applyMove` or `botMove`; the screen only holds selection, sort
 * order, the announcement draft and the hint line. One deal is one round,
 * settled once through `useGameProgress`.
 */
export default function DoppelkopfScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap } = useFeedback();

  const [state, setState] = useState<DokoState>(() => dealDoppelkopf());
  /** The card lifted in the hand. */
  const [selected, setSelected] = useState<string | null>(null);
  /** The card shown in the enlarge peek, or null while it is closed. */
  const [peekId, setPeekId] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('trump');
  /** The announcements picked on the chip row, applied together on Continue. */
  const [pickedAnnouncements, setPickedAnnouncements] = useState<
    readonly DokoAnnouncement[]
  >([]);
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

  // One bot step at a time: a bot announcement during the announcement phase,
  // or a bot play during play. The updater recomputes from the state it is
  // handed, so a stale timer can never act on a phase that has already moved.
  useEffect(() => {
    if (state.phase === 'scored') {
      return;
    }
    if (state.phase === 'announce' && pendingBotAnnouncement(state) === null) {
      return;
    }
    if (state.phase === 'play' && state.turn === HUMAN) {
      return;
    }
    if (botTimer.current !== null) {
      return;
    }
    botTimer.current = setTimeout(() => {
      botTimer.current = null;
      setState((current) => {
        if (current.phase === 'announce') {
          const pending = pendingBotAnnouncement(current);
          return pending === null
            ? current
            : applyMove(current, pending.seat, pending.move);
        }
        if (current.phase !== 'play' || current.turn === HUMAN) {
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

  // One finished deal: one recorded result, one payout, once.
  useEffect(() => {
    if (state.phase !== 'scored' || settled.current) {
      return;
    }
    settled.current = true;
    clearBotTimer();
    const scored = scoreRound(state);
    const improved = record('doppelkopf', { points: scored.humanPoints });
    awardGameXp(rewardFor(improved));
  }, [state, record, awardGameXp, clearBotTimer]);

  // Name what just happened, one transition at a time.
  useEffect(() => {
    if (state === prevStateRef.current) {
      return;
    }
    const nextEvent = eventForDoppelkopf(prevStateRef.current, state);
    if (nextEvent !== null) {
      setEvent(nextEvent);
    }
    prevStateRef.current = state;
  }, [state]);

  const humanCards = state.hands[HUMAN] ?? [];
  const sortedHand = sortHand(humanCards, sortMode);
  const isHumanTurn = state.phase === 'play' && state.turn === HUMAN;
  const legalIds = isHumanTurn
    ? legalCards(state, HUMAN).map((card) => card.id)
    : [];
  const illegalIds =
    state.phase === 'play' && isHumanTurn
      ? humanCards
          .filter((card) => !legalIds.includes(card.id))
          .map((card) => card.id)
      : [];
  const announceOptions =
    state.phase === 'announce' ? legalAnnouncements(state, HUMAN) : [];

  const extraRows =
    (state.phase === 'announce' ? ANNOUNCE_ROWS_HEIGHT : 0) +
    (state.phase === 'announce' ? 0 : CARD_EVENT_HEIGHT);
  const baseChrome = DOPPELKOPF_BASE_CHROME + extraRows;
  const hand = handGeometryFor(
    contentWidth(width),
    Math.max(humanCards.length, 1),
    contentHeight(height) - baseChrome,
  );
  const chrome = baseChrome + hand.height;
  const tableSide = boardSideFor(width, height, chrome);
  const peekCard = humanCards.find((card) => card.id === peekId) ?? null;
  const peekSize = peekCardSizeFor(contentWidth(width), contentHeight(height));

  const applyHumanMove = (next: DokoState) => {
    if (next === state) {
      return;
    }
    setState(next);
    setSelected(null);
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

  const handlePlaySelected = () => {
    if (selected === null) {
      return;
    }
    const card = humanCards.find((candidate) => candidate.id === selected);
    if (card !== undefined) {
      playCard(card);
    }
  };

  const toggleAnnouncement = (announcement: DokoAnnouncement) => {
    if (state.phase !== 'announce') {
      return;
    }
    setPickedAnnouncements((current) =>
      current.includes(announcement)
        ? current.filter((entry) => entry !== announcement)
        : [...current, announcement],
    );
    setHint(null);
    tap();
  };

  const handleContinue = () => {
    if (state.phase !== 'announce') {
      return;
    }
    clearBotTimer();
    setState((current) => {
      if (current.phase !== 'announce') {
        return current;
      }
      // Drain pending bot announcements first so a quick Continue cannot
      // cancel one the bots already decided on.
      const drained = drainBotAnnouncements(current);
      const legal = legalAnnouncements(drained, HUMAN);
      let next = drained;
      for (const announcement of pickedAnnouncements) {
        if (legal.includes(announcement)) {
          next = applyMove(next, HUMAN, { kind: 'announce', announcement });
        }
      }
      return applyMove(next, HUMAN, { kind: 'continue' });
    });
    setPickedAnnouncements([]);
    setSelected(null);
    setHint(null);
    tap();
  };

  const handleCardPress = (id: string) => {
    const card = humanCards.find((candidate) => candidate.id === id);
    if (card === undefined) {
      return;
    }
    if (state.phase === 'announce') {
      setSelected(null);
      setHint('announceFirst');
      return;
    }
    if (state.phase !== 'play') {
      return;
    }
    if (!isHumanTurn) {
      setSelected(null);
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
  };

  const newRound = () => {
    clearBotTimer();
    settled.current = false;
    setState(dealDoppelkopf());
    setSelected(null);
    setPickedAnnouncements([]);
    setSortMode('trump');
    setHint(null);
    setEvent(null);
  };

  const seatName = (seat: DokoSeat): string =>
    seat === HUMAN
      ? t('kids_game_doppelkopf_seat_you')
      : t('kids_game_doppelkopf_seat_bot', { seat: seat + 1 });

  const partyLabel = (side: DokoSide): string =>
    side === 're'
      ? t('kids_game_doppelkopf_party_re')
      : t('kids_game_doppelkopf_party_kontra');

  const announcementLabel = (announcement: DokoAnnouncement): string => {
    switch (announcement) {
      case 're':
        return t('kids_game_doppelkopf_announce_re');
      case 'kontra':
        return t('kids_game_doppelkopf_announce_kontra');
      case 'no90':
        return t('kids_game_doppelkopf_announce_no90');
      case 'no60':
        return t('kids_game_doppelkopf_announce_no60');
      case 'no30':
        return t('kids_game_doppelkopf_announce_no30');
      default:
        return t('kids_game_doppelkopf_announce_schwarz');
    }
  };

  const suitLabel = (suit: Suit): string =>
    suit === 'C'
      ? t('kids_game_doppelkopf_suit_c')
      : suit === 'S'
      ? t('kids_game_doppelkopf_suit_s')
      : suit === 'H'
      ? t('kids_game_doppelkopf_suit_h')
      : t('kids_game_doppelkopf_suit_d');

  const cardLabel = (card: Card): string => {
    const rank = rankOf(card.face);
    const suit = suitOf(card.face);
    const parts = [rank ?? '', suit === null ? '' : suitLabel(suit)];
    return parts.filter((part) => part !== '').join(' ');
  };

  const cardBackLabel = (seatName: string, cardIndex: number): string =>
    t('kids_game_card_back', { seat: seatName, n: cardIndex + 1 });

  const turnText =
    state.phase === 'announce' || state.turn === HUMAN
      ? t('kids_game_doppelkopf_turn_you')
      : t('kids_game_doppelkopf_turn_bot', {
          seat: seatName(state.turn),
        });

  const phaseLabel =
    state.phase === 'announce'
      ? t('kids_game_doppelkopf_phase_announce')
      : t('kids_game_doppelkopf_phase_play');

  const eventText = (() => {
    if (event === null) {
      return '';
    }
    const key = cardEventKey(event.kind);
    switch (event.kind) {
      case 'announce':
        return t(key, {
          announcement: announcementLabel(event.announcement),
        });
      case 'leads':
        return t(key, { seat: seatName(event.seat as DokoSeat) });
      case 'trick':
        return t(key, {
          seat: seatName(event.seat as DokoSeat),
          points: event.points,
        });
      case 'play':
        return t(key, {
          seat: seatName(event.seat as DokoSeat),
          card: cardLabel(event.card),
        });
      default:
        return '';
    }
  })();

  // The announce phase keeps a single status line: a bot announcement takes
  // the hint line until the next one, and the announcement prompt is the
  // fallback.
  const announceEventText =
    state.phase === 'announce' && event !== null && event.kind === 'announce'
      ? eventText
      : '';
  const baseHint =
    state.phase === 'announce'
      ? announceEventText !== ''
        ? announceEventText
        : t('kids_game_doppelkopf_prompt_announce')
      : isHumanTurn
      ? t('kids_game_doppelkopf_prompt_play')
      : t('kids_game_doppelkopf_hint_wait');
  const hintText =
    hint === 'announceFirst'
      ? t('kids_game_doppelkopf_hint_announce_first')
      : hint === 'wait'
      ? t('kids_game_doppelkopf_hint_wait')
      : hint === 'illegal'
      ? t('kids_game_doppelkopf_hint_illegal')
      : baseHint;

  // The human's own party is on the HUD from the deal. Another seat's party
  // badge appears only once its side has announced Re or Kontra; an
  // unannounced seat stays hidden until the result panel.
  const announcedSide: DokoSide | null = state.announcements.re
    ? 're'
    : state.announcements.kontra
    ? 'kontra'
    : null;
  const seats: SeatView[] = ALL_SEATS.map((seat) => {
    const partyVisible =
      seat === HUMAN ||
      (announcedSide !== null && state.parties[seat] === announcedSide);
    return {
      seat,
      name: seatName(seat),
      cardCount: state.hands[seat]?.length ?? 0,
      isHuman: seat === HUMAN,
      role: partyVisible ? partyLabel(state.parties[seat]) : undefined,
    };
  });

  const scored = state.phase === 'scored' ? scoreRound(state) : null;
  const bestPoints = progress.doppelkopf.bestPoints;

  const resultLines: GameResultLine[] = [];
  if (scored !== null) {
    resultLines.push({
      text: t('kids_game_doppelkopf_result_party', {
        party: partyLabel(scored.winner),
      }),
    });
    resultLines.push({
      text: t('kids_game_doppelkopf_result_points', {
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
            ? t('kids_game_doppelkopf_result_win')
            : t('kids_game_doppelkopf_result_lose')
        }
        lines={resultLines}
        actionLabel={t('kids_game_next_round')}
        accent={ACCENTS.doppelkopf}
        testID="doppelkopf-result"
        actionTestID="doppelkopf-next"
        style={OVERLAY_PANEL}
        onAction={newRound}
      />
    ) : undefined;

  let action: { label: string; onPress: () => void } | null = null;
  if (state.phase === 'announce') {
    action = {
      label: t('kids_game_doppelkopf_continue'),
      onPress: handleContinue,
    };
  } else if (isHumanTurn && selected !== null && legalIds.includes(selected)) {
    action = {
      label: t('kids_game_doppelkopf_play'),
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
          testID="doppelkopf-guide"
          accessibilityLabel={t('kids_game_guide_open')}
          onPress={() =>
            router.push({
              pathname: '/games/guide',
              params: { game: 'doppelkopf' },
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
      <Text style={styles.rules}>{t('kids_game_doppelkopf_rules')}</Text>

      <View style={styles.hud}>
        <Text style={styles.turn} testID="doppelkopf-turn">
          {`${phaseLabel} · ${turnText}`}
        </Text>
        <Text style={styles.hudText} testID="doppelkopf-party">
          {t('kids_game_doppelkopf_party_line', {
            party: partyLabel(state.parties[HUMAN]),
          })}
        </Text>
      </View>

      <CardStatus
        prefix="doppelkopf"
        hint={hintText}
        event={eventText}
        showEvent={state.phase !== 'announce'}
      />

      {state.phase === 'announce' ? (
        <View style={styles.chips} testID="doppelkopf-announcements">
          {announceOptions.map((announcement) => {
            const label = announcementLabel(announcement);
            const active = pickedAnnouncements.includes(announcement);
            return (
              <Pressable
                key={announcement}
                onPress={() => toggleAnnouncement(announcement)}
                style={[styles.chip, active ? styles.chipOn : null]}
                accessibilityRole="button"
                accessibilityLabel={label}
                aria-pressed={active}
                testID={`doppelkopf-announce-${announcement}`}
              >
                <Text style={styles.controlLabel}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Entrance index={4}>
        <CardTable
          seats={seats}
          tricks={state.tricks.map((trick) => [...trick.cards])}
          trick={state.trick}
          labelFor={cardLabel}
          backLabelFor={cardBackLabel}
          side={tableSide}
          turnSeat={state.phase === 'announce' ? HUMAN : state.turn}
          opponentsFaceDown
          testID="doppelkopf-table"
        />
      </Entrance>

      <View style={styles.handArea}>
        {humanCards.length > 0 ? (
          <CardHand
            cards={sortedHand}
            selectedId={selected}
            playableIds={isHumanTurn ? legalIds : []}
            illegalIds={illegalIds}
            geometry={hand}
            labelFor={cardLabel}
            onCardPress={handleCardPress}
            testIDPrefix="doppelkopf"
          />
        ) : null}
      </View>

      <View style={styles.controls}>
        {humanCards.length > 0
          ? sortButton(
              'trump',
              t('kids_game_doppelkopf_sort_trump'),
              t('kids_game_doppelkopf_sort_trump_a11y'),
              'doppelkopf-sort-trump',
            )
          : null}
        {humanCards.length > 0
          ? sortButton(
              'suit',
              t('kids_game_doppelkopf_sort_suit'),
              t('kids_game_doppelkopf_sort_suit_a11y'),
              'doppelkopf-sort-suit',
            )
          : null}
        {selected !== null ? (
          <Pressable
            onPress={() => setPeekId(selected)}
            style={styles.control}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_card_enlarge')}
            testID="doppelkopf-peek-open"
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
            testID="doppelkopf-action"
          >
            <Text style={styles.controlLabel}>{action.label}</Text>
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: CONTROL_GAP,
    marginBottom: SPACING.section,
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
  controlOn: {
    backgroundColor: withAlpha(ACCENTS.doppelkopf, 0.14),
  },
  chipOn: {
    backgroundColor: withAlpha(ACCENTS.doppelkopf, 0.14),
  },
});
