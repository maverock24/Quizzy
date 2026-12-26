import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Entrance } from '@/components/Entrance';
import { Dice } from '@/components/games/Dice';
import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { MenschBoard } from '@/components/games/MenschBoard';
import type { MenschBoardLabels } from '@/components/games/MenschBoard';
import {
  CARD_CONTROL_STYLES,
  CONTROL_HEIGHT,
} from '@/components/games/cards/cardScreen';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  BEST_TEXT,
  OVERLAY_PANEL,
  SECONDARY_TEXT,
  SPACING,
  TYPE,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  HUMAN,
  applyMove,
  botMove,
  legalMoves,
  newMensch,
  rollMensch,
  skipTurn,
} from '@/services/games/menschRules';
import type {
  MenschMove,
  MenschSeat,
  MenschState,
} from '@/services/games/menschRules';

/** How long a bot thinks, so a child sees their own move land first. */
const BOT_DELAY_MS = 700;

/** The die's side: a static face, kept at the control floor. */
const DIE_SIZE = 44;

/** The rules line: two 18 px lines and the gap under them. */
const RULES_HEIGHT = 18 * 2 + SPACING.section;
/** The HUD row: its held 20 px line and the gap under it. */
const HUD_ROW_HEIGHT = 20 + SPACING.hud;
/** The hint line: its held 20 px and the gap under it. */
const HINT_HEIGHT = 20 + SPACING.section;
/** The die and roll row: the 44 pt control floor and the gap under it. */
const CONTROL_ROW_HEIGHT = CONTROL_HEIGHT + SPACING.section;

/**
 * What the board does not get: the shell's back row, then this screen's own
 * rules, HUD, hint and control row. `MenschBoard` fits the board to what is
 * left, so the cross ends above the tab bar at every supported window.
 */
export const MENSCH_CHROME =
  BACK_ROW_HEIGHT +
  RULES_HEIGHT +
  HUD_ROW_HEIGHT +
  HINT_HEIGHT +
  CONTROL_ROW_HEIGHT;

/**
 * Mensch ärgere dich nicht: one child in seat 0 against three bots, rolling a
 * drawn die and tapping a lit piece to bring it out, run it round the ring and
 * home. Every state change goes through the pure rules in `menschRules`; the
 * bots are only another caller of the same `legalMoves` and `botMove`, and a
 * game the child wins is recorded and paid out exactly once.
 */
export default function MenschScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record } = useGameProgress();
  const { tap, roll } = useFeedback();

  const [state, setState] = useState<MenschState>(newMensch);
  /** Set when the child taps a piece that has no legal move this turn. */
  const [hint, setHint] = useState<'blocked' | null>(null);

  /** The one pending bot step, so a re-render cannot schedule a second. */
  const botTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished game the child won pays out once, however many renders follow. */
  const settled = useRef(false);

  const clearBotTimer = useCallback(() => {
    if (botTimer.current !== null) {
      clearTimeout(botTimer.current);
      botTimer.current = null;
    }
  }, []);

  // One bot step at a time: a bot with no die rolls, a bot with a die plays its
  // `botMove` or skips a turn it cannot use. The updater recomputes the acting
  // seat from the state it is handed, so a stale timer can never play a seat
  // that has already acted.
  useEffect(() => {
    if (state.winner !== null || state.turn === HUMAN) {
      return;
    }
    if (botTimer.current !== null) {
      return;
    }
    botTimer.current = setTimeout(() => {
      botTimer.current = null;
      setState((current) => {
        if (current.winner !== null || current.turn === HUMAN) {
          return current;
        }
        if (current.die === null) {
          return rollMensch(current);
        }
        const move = botMove(current, current.turn);
        return move === null ? skipTurn(current) : applyMove(current, move);
      });
    }, BOT_DELAY_MS);
  }, [state]);

  // Leaving the screen drops a pending turn.
  useEffect(() => {
    return () => {
      clearBotTimer();
    };
  }, [clearBotTimer]);

  // One finished game the child won: one recorded result, one payout, once. The
  // rolls are the moves metric. A bot win is not a result the child can beat,
  // so it records nothing.
  useEffect(() => {
    if (state.winner !== HUMAN || settled.current) {
      return;
    }
    settled.current = true;
    clearBotTimer();
    const improved = record('mensch', { moves: state.rolls });
    awardGameXp(rewardFor(improved));
  }, [state.winner, state.rolls, record, awardGameXp, clearBotTimer]);

  /** The child's legal moves with the die showing; nothing on a bot turn. */
  const legal =
    state.turn === HUMAN && state.winner === null ? legalMoves(state) : [];
  const movablePieceIds = legal.map((move) => move.pieceId);

  const handleRoll = () => {
    if (state.turn !== HUMAN || state.winner !== null) {
      return;
    }
    if (state.die === null) {
      const next = rollMensch(state);
      if (next === state) {
        return;
      }
      setHint(null);
      setState(next);
      roll();
      return;
    }
    // A die showing with no legal move: the button is the Continue control.
    if (legal.length === 0) {
      const next = skipTurn(state);
      if (next === state) {
        return;
      }
      setHint(null);
      setState(next);
      tap();
    }
  };

  const handleMove = (move: MenschMove) => {
    const next = applyMove(state, move);
    if (next === state) {
      return;
    }
    setHint(null);
    setState(next);
    tap();
  };

  const handlePiece = (pieceId: number) => {
    if (state.turn !== HUMAN || state.winner !== null) {
      return;
    }
    const move = legal.find((entry) => entry.pieceId === pieceId);
    if (move === undefined) {
      // A piece that cannot move explains itself on the hint line instead of
      // swallowing the tap. With no die showing or no legal move at all the
      // hint line already says what to do, so only a blocked piece among
      // movable ones sets this. No miss sound: the child did nothing wrong.
      if (state.die !== null && legal.length > 0) {
        setHint('blocked');
      }
      return;
    }
    handleMove(move);
  };

  const newGame = () => {
    clearBotTimer();
    settled.current = false;
    setHint(null);
    setState(newMensch());
  };

  const seatName = (seat: MenschSeat): string =>
    seat === HUMAN
      ? t('kids_game_mensch_seat_you')
      : t('kids_game_mensch_seat_bot', { seat });

  const labels: MenschBoardLabels = {
    seats: [seatName(0), seatName(1), seatName(2), seatName(3)],
    piece: (n) => t('kids_game_mensch_piece_a11y', { n }),
    moveHere: t('kids_game_mensch_move_here'),
  };

  const winner = state.winner;
  const canRoll =
    winner === null &&
    state.turn === HUMAN &&
    (state.die === null || legal.length === 0);
  const continueTurn = state.die !== null && legal.length === 0;
  const rollLabel = continueTurn
    ? t('kids_game_mensch_continue')
    : t('kids_game_mensch_roll');

  const turnText =
    winner !== null
      ? winner === HUMAN
        ? t('kids_game_mensch_result_win')
        : t('kids_game_mensch_result_lose')
      : state.turn === HUMAN
      ? t('kids_game_mensch_turn_you')
      : t('kids_game_mensch_turn_bot', { seat: seatName(state.turn) });

  const hintText =
    winner !== null
      ? ''
      : state.turn !== HUMAN
      ? t('kids_game_mensch_hint_wait')
      : state.die === null
      ? t('kids_game_mensch_hint_roll_first')
      : legal.length === 0
      ? t('kids_game_mensch_hint_no_move')
      : hint === 'blocked'
      ? t('kids_game_mensch_hint_blocked')
      : '';

  const resultLines: GameResultLine[] = [
    { text: t('kids_game_mensch_result_rolls', { moves: state.rolls }) },
  ];

  const resultPanel =
    winner !== null ? (
      <GameResultPanel
        title={
          winner === HUMAN
            ? t('kids_game_mensch_result_win')
            : t('kids_game_mensch_result_lose')
        }
        lines={resultLines}
        actionLabel={t('kids_game_new_game')}
        accent={ACCENTS.mensch}
        testID="mensch-result"
        actionTestID="mensch-new-game"
        style={OVERLAY_PANEL}
        onAction={newGame}
      />
    ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <Text style={styles.rules}>{t('kids_game_mensch_rules')}</Text>

      <View style={styles.hud}>
        <Text style={styles.turn} testID="mensch-turn">
          {turnText}
        </Text>
        <Text style={styles.hudLabel} testID="mensch-rolls">
          {t('kids_game_mensch_rolls', { moves: state.rolls })}
        </Text>
      </View>

      <Text style={styles.hint} testID="mensch-hint">
        {hintText}
      </Text>

      <View style={styles.controlRow}>
        <Dice
          value={state.die ?? 1}
          size={DIE_SIZE}
          label={t('kids_game_mensch_die_a11y', { value: state.die ?? 1 })}
          testID={`mensch-die-${state.die ?? 0}`}
        />
        <Pressable
          onPress={handleRoll}
          disabled={!canRoll}
          style={[styles.control, canRoll ? null : styles.off]}
          accessibilityRole="button"
          accessibilityLabel={rollLabel}
          testID="mensch-roll"
        >
          <Text style={styles.controlLabel}>{rollLabel}</Text>
        </Pressable>
      </View>

      <Entrance index={4}>
        <MenschBoard
          state={state}
          movablePieceIds={movablePieceIds}
          destinations={legal}
          labels={labels}
          chrome={MENSCH_CHROME}
          testID="mensch-board"
          onPiecePress={handlePiece}
          onDestinationPress={handleMove}
        />
      </Entrance>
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
    marginBottom: SPACING.hud,
  },
  turn: {
    ...TYPE.label,
    lineHeight: 20,
  },
  hudLabel: {
    ...TYPE.hud,
    lineHeight: 20,
  },
  // The hint keeps its line whether or not it says anything, so the board does
  // not jump up under a child's finger when the line fills.
  hint: {
    minHeight: 20,
    marginBottom: SPACING.section,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '700',
    color: BEST_TEXT,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.section,
    marginBottom: SPACING.section,
  },
  ...CARD_CONTROL_STYLES,
  off: {
    opacity: 0.55,
  },
});
