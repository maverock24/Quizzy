import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BoardGrid } from '@/components/games/BoardGrid';
import { DieButton } from '@/components/games/DieButton';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  BoardState,
  PlayerId,
  applyMove,
  botChoice,
  createBoard,
  legalMoves,
  rollDie,
} from '@/services/games/boardRules';

/** How long the bot thinks, so a child can see its own move land first. */
const BOT_DELAY_MS = 900;

/**
 * How long a roll that leaves nobody able to move stays on the die. The same
 * order as the memory board's turn-back, so the two games beat alike.
 */
const NO_MOVE_BEAT_MS = 700;

/** This device's side, and the one the board plays against. */
const HUMAN: PlayerId = 0;
const BOT: PlayerId = 1;

/** The turn handed to the other player, with the die and the extra turn gone. */
function passed(state: BoardState): BoardState {
  return {
    ...state,
    roll: null,
    extraTurn: false,
    turn: state.turn === HUMAN ? BOT : HUMAN,
  };
}

/**
 * A board with the die showing. The face stays even when the roll leaves the
 * player no move at all: the screen hands the turn on after a beat, so the
 * child sees the number instead of a die that never changed.
 */
function withRoll(state: BoardState, roll: number): BoardState {
  return { ...state, roll, extraTurn: false };
}

/** `m:ss`, padded so the clock does not jump as it counts. */
function clock(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Mensch ärgere dich nicht against the bot: roll, tap a token, race four of them
 * home. Every turn goes through the pure rules in `boardRules`, the bot is only
 * another caller of the same `legalMoves` and `applyMove`, and a game the child
 * wins is recorded and paid out exactly once.
 */
export default function BoardScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record } = useGameProgress();
  const { tap } = useFeedback();

  const [state, setState] = useState<BoardState>(createBoard);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  /** The board as last committed, so a bot step never reads a stale render. */
  const latest = useRef<BoardState>(state);
  /** The one pending bot step, so a re-render cannot schedule a second. */
  const botTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The one pending hand-over of a roll nobody can use. */
  const passTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished game pays out once, however many renders follow it. */
  const settled = useRef(false);

  const clearBotTimer = useCallback(() => {
    if (botTimer.current !== null) {
      clearTimeout(botTimer.current);
      botTimer.current = null;
    }
  }, []);

  const clearPassTimer = useCallback(() => {
    if (passTimer.current !== null) {
      clearTimeout(passTimer.current);
      passTimer.current = null;
    }
  }, []);

  useEffect(() => {
    latest.current = state;
  }, [state]);

  /**
   * One applied move: the board, the click and, when the child is the one
   * moving, the move it cost. The bot's own moves are not the child's score, so
   * they leave the counter alone.
   */
  const commit = (current: BoardState, next: BoardState, counts: boolean) => {
    if (next === current) {
      return;
    }
    setState(next);
    if (counts) {
      setMoves((count) => count + 1);
    }
    tap();
  };

  /**
   * One step of the bot's turn: roll while the die is empty, move once it
   * shows. Two steps rather than one so a child sees the bot's face before its
   * token moves, and every step re-reads the committed board, so the bot can
   * only ever act on its own turn.
   */
  const takeBotStep = () => {
    const current = latest.current;
    if (current.turn !== BOT || current.winner !== null) {
      return;
    }
    if (current.roll === null) {
      setState(withRoll(current, rollDie()));
      return;
    }
    const choice = botChoice(current);
    commit(
      current,
      choice === null ? passed(current) : applyMove(current, choice),
      false,
    );
  };

  // The bot is given one step at a time and only while it holds the turn, which
  // is also what chains a six: the turn stays the bot's, so the next step is a
  // fresh roll. No other render reschedules, because a step is already pending.
  useEffect(() => {
    if (state.turn !== BOT || state.winner !== null) {
      return;
    }
    if (botTimer.current !== null) {
      return;
    }
    botTimer.current = setTimeout(() => {
      botTimer.current = null;
      takeBotStep();
    }, BOT_DELAY_MS);
  }, [state]);

  // A roll the player on turn cannot use is handed over from here, one beat
  // after the face landed, so the child reads the number first. One timer at a
  // time, and it only ever moves a board that still holds that same roll, so a
  // re-render cannot hand the turn over twice.
  useEffect(() => {
    if (state.roll === null || state.winner !== null) {
      return;
    }
    if (legalMoves(state).length > 0) {
      return;
    }
    if (passTimer.current !== null) {
      return;
    }
    const rolled = state;
    passTimer.current = setTimeout(() => {
      passTimer.current = null;
      setState((current) =>
        current.roll === rolled.roll && current.turn === rolled.turn
          ? passed(current)
          : current,
      );
    }, NO_MOVE_BEAT_MS);
  }, [state]);

  // Leaving the screen drops a pending turn.
  useEffect(() => {
    return () => {
      clearBotTimer();
      clearPassTimer();
    };
  }, [clearBotTimer, clearPassTimer]);

  // The clock runs until somebody wins.
  useEffect(() => {
    if (state.winner !== null) {
      return;
    }
    const timer = setInterval(() => setElapsed((ms) => ms + 1000), 1000);
    return () => clearInterval(timer);
  }, [state.winner]);

  // One finished game the child won: one recorded result, one payout, once. A
  // bot win is not a result the child can beat, so it records nothing.
  useEffect(() => {
    if (state.winner !== HUMAN || settled.current) {
      return;
    }
    settled.current = true;
    clearBotTimer();
    clearPassTimer();
    const improved = record('board', { moves, timeMs: elapsed });
    awardGameXp(rewardFor(improved));
  }, [
    state.winner,
    moves,
    elapsed,
    record,
    awardGameXp,
    clearBotTimer,
    clearPassTimer,
  ]);

  const handleRoll = () => {
    if (state.turn !== HUMAN || state.winner !== null || state.roll !== null) {
      return;
    }
    setState(withRoll(state, rollDie()));
  };

  const handleToken = (tokenId: number) => {
    if (state.turn !== HUMAN || state.winner !== null) {
      return;
    }
    commit(state, applyMove(state, { tokenId }), true);
  };

  const newGame = () => {
    clearBotTimer();
    clearPassTimer();
    settled.current = false;
    setState(createBoard());
    setMoves(0);
    setElapsed(0);
  };

  const movable =
    state.turn === HUMAN ? legalMoves(state).map((move) => move.tokenId) : [];
  const winner = state.winner;

  return (
    <GamesScreenShell title={t('kids_game_board_title')} entranceBase={2}>
      <Text style={styles.rules}>
        {t('kids_game_rules')}
        {'\n'}
        {t('kids_game_rules_capture')}
      </Text>

      <View style={styles.hud}>
        <Text style={styles.turn} testID="board-turn">
          {state.turn === HUMAN
            ? t('kids_game_turn_you')
            : t('kids_game_turn_bot')}
        </Text>
        <Text style={styles.hudLabel}>
          {t('kids_game_moves')}: {moves}
        </Text>
        <Text style={styles.hudLabel}>
          {t('kids_game_time')}: {clock(elapsed)}
        </Text>
      </View>

      <BoardGrid
        state={state}
        movable={movable}
        tokenLabels={[t('kids_game_your_token'), t('kids_game_bot_token')]}
        onTokenPress={handleToken}
      />

      <View style={styles.rollRow}>
        <DieButton
          value={state.roll}
          label={t('kids_game_roll')}
          accessibilityLabel={
            state.roll === null
              ? t('kids_game_roll')
              : t('kids_game_die_face', { value: state.roll })
          }
          disabled={
            state.turn !== HUMAN || winner !== null || state.roll !== null
          }
          onPress={handleRoll}
        />
      </View>

      {winner !== null ? (
        <View style={styles.result} testID="board-result">
          <Text style={styles.resultTitle}>
            {winner === HUMAN ? t('kids_game_win') : t('kids_game_bot_wins')}
          </Text>
          <Text style={styles.resultLine}>
            {t('kids_game_moves')}: {moves}
          </Text>
          <Text style={styles.resultLine}>
            {t('kids_game_time')}: {clock(elapsed)}
          </Text>
          <Pressable
            onPress={newGame}
            style={styles.newGame}
            testID="board-new-game"
          >
            <Text style={styles.newGameLabel}>{t('kids_game_new_game')}</Text>
          </Pressable>
        </View>
      ) : null}
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  rules: {
    marginBottom: 16,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.70)',
  },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 14,
  },
  turn: {
    fontSize: 15,
    fontWeight: '800',
    color: '#81C784',
  },
  hudLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.65)',
  },
  rollRow: {
    marginTop: 18,
    alignItems: 'center',
  },
  result: {
    marginTop: 22,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(129,199,132,0.40)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: 'white',
    marginBottom: 8,
  },
  resultLine: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.75)',
    marginBottom: 4,
  },
  newGame: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: 'rgba(129,199,132,0.20)',
  },
  newGameLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: 'white',
  },
});
