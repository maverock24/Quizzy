import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Entrance } from '@/components/Entrance';
import { DameBoard } from '@/components/games/DameBoard';
import type { DameBoardLabels } from '@/components/games/DameBoard';
import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  BEST_TEXT,
  CONTROL_BORDER,
  OVERLAY_PANEL,
  RADIUS,
  SECONDARY_TEXT,
  SPACING,
  SURFACE,
  TYPE,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  DameState,
  Move,
  PlayerId,
  botChoice,
  createBoard,
  legalMoves,
  movablePieceIds,
  moved,
} from '@/services/games/dameRules';

/** How long the bot thinks, so a child sees its own move land first. */
const BOT_DELAY_MS = 700;

/** This device's side, which is the bottom one and moves first. */
const HUMAN: PlayerId = 0;
const BOT: PlayerId = 1;

/** One turn of the child's, kept so Undo can put the position back. */
type Snapshot = { state: DameState; moves: number };

/**
 * The rules line at its worst in a supported window: two 18 px lines and the
 * 16 px under them. Measured at 375 px wide, the narrowest this section is
 * asked to fit; a narrower window wraps it to a third line the budget has not
 * counted.
 */
const RULES_HEIGHT = 18 * 2 + 16;
/** The HUD row: the 39 px Undo button and the 14 px under it. */
const HUD_ROW_HEIGHT = 39 + SPACING.hud;
/** The hint line: its 20 px, held whether or not it says anything, and the gap. */
const HINT_HEIGHT = 20 + SPACING.section;

/**
 * What the board does not get: the shell's back row, then this screen's own
 * three lines above it.
 *
 * Sized from the width alone the board was 510 px at 1280 x 720, where the
 * screen was 42 px over with a 510 px board: the board and the tab bar ran into
 * each other. The screen declares this and `DameBoard` fits the board to what
 * is left.
 */
const DAME_CHROME =
  BACK_ROW_HEIGHT + RULES_HEIGHT + HUD_ROW_HEIGHT + HINT_HEIGHT;

/**
 * Deutsche Dame against the bot: pick a piece up, see where it can go, take
 * what the rules require, and undo a turn that went wrong.
 *
 * Every move goes through the pure rules in `dameRules`, the bot is only
 * another caller of the same `legalMoves` and `moved`, and a game the child
 * wins is recorded and paid out exactly once. The clock the old board carried
 * is gone: this game has no time pressure.
 */
export default function DameScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();
  const { tap } = useFeedback();

  const [state, setState] = useState<DameState>(createBoard);
  /** The piece the child picked up, or `null` while nothing is selected. */
  const [selected, setSelected] = useState<number | null>(null);
  /**
   * One entry per child's turn, holding the position and the count before it,
   * so one press of Undo takes back the turn and the bot's answer to it.
   */
  const [history, setHistory] = useState<Snapshot[]>([]);
  /** The child's turns, not the jumps inside one: a bot move never counts. */
  const [moves, setMoves] = useState(0);
  /** The reason a tapped piece cannot move, or `null` while the line is empty. */
  const [hint, setHint] = useState<'capture' | 'blocked' | null>(null);

  /** The one pending bot step, so a re-render cannot schedule a second. */
  const botTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished game pays out once, however many renders follow it. */
  const settled = useRef(false);

  const clearBotTimer = useCallback(() => {
    if (botTimer.current !== null) {
      clearTimeout(botTimer.current);
      botTimer.current = null;
    }
  }, []);

  // The bot is given one step at a time and only while it holds the turn, which
  // is also what carries a multi-jump: the turn stays the bot's, so the next
  // step is the next jump. The updater refuses a board that has moved on since
  // the timer was set, so an undo cannot be played over by a stale step.
  useEffect(() => {
    if (state.turn !== BOT || state.winner !== null) {
      return;
    }
    if (botTimer.current !== null) {
      return;
    }
    botTimer.current = setTimeout(() => {
      botTimer.current = null;
      setState((current) => {
        if (current.turn !== BOT || current.winner !== null) {
          return current;
        }
        const choice = botChoice(current);
        return choice === null ? current : moved(current, choice);
      });
    }, BOT_DELAY_MS);
  }, [state]);

  // Leaving the screen drops a pending turn.
  useEffect(() => {
    return () => {
      clearBotTimer();
    };
  }, [clearBotTimer]);

  // One finished game the child won: one recorded result, one payout, once. A
  // bot win is not a result the child can beat, so it records nothing.
  useEffect(() => {
    if (state.winner !== HUMAN || settled.current) {
      return;
    }
    settled.current = true;
    clearBotTimer();
    const improved = record('dame', { moves });
    awardGameXp(rewardFor(improved));
  }, [state.winner, moves, record, awardGameXp, clearBotTimer]);

  const legal = state.turn === HUMAN ? legalMoves(state) : [];
  const movable = new Set(movablePieceIds(state));
  const picked = state.pieces.find((piece) => piece.id === selected);
  const destinations =
    selected === null ? [] : legal.filter((move) => move.pieceId === selected);

  const handlePiece = (pieceId: number) => {
    if (state.turn !== HUMAN || state.winner !== null) {
      return;
    }
    if (movable.has(pieceId)) {
      setSelected(pieceId);
      setHint(null);
      tap();
      return;
    }
    // A piece that may not move explains itself instead of swallowing the tap,
    // and there is no miss sound: the child did nothing wrong. There are two
    // reasons on this board, and the wrong one was printed for both: a capture
    // the rules require somewhere else, or a piece walled in by its own row.
    setSelected(null);
    setHint(
      legal.some((move) => move.captures.length > 0) ? 'capture' : 'blocked',
    );
  };

  const handleDestination = (move: Move) => {
    const next = moved(state, move);
    if (next === state) {
      return;
    }
    // One entry and one move per turn of the child's, however many jumps the
    // rules made them take.
    if (state.chain === null) {
      setHistory((entries) => [...entries, { state, moves }]);
      setMoves((count) => count + 1);
    }
    setState(next);
    setSelected(next.chain === null ? null : next.chain.pieceId);
    setHint(null);
    tap();
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (last === undefined) {
      return;
    }
    clearBotTimer();
    setHistory((entries) => entries.slice(0, -1));
    setState(last.state);
    setMoves(last.moves);
    setSelected(null);
    setHint(null);
  };

  const newGame = () => {
    clearBotTimer();
    settled.current = false;
    setState(createBoard());
    setSelected(null);
    setHistory([]);
    setMoves(0);
    setHint(null);
  };

  const labels: DameBoardLabels = {
    owners: [t('kids_game_your_token'), t('kids_game_bot_token')],
    crowned: t('kids_game_dame_crowned'),
    // A piece that cannot move is frozen for one of two reasons, and the
    // spoken suffix names the state rather than the reason; the hint line
    // explains which one it is when the piece is pressed.
    frozen: t('kids_game_dame_frozen'),
    moveHere: t('kids_game_dame_move_here'),
    takeHere: t('kids_game_dame_take_here'),
  };

  const winner = state.winner;
  const bestMoves = progress.dame.bestMoves;
  const canUndo = history.length > 0;

  /** The hint line's text: which reason, in the child's language. */
  const hintText =
    hint === 'capture'
      ? t('kids_game_dame_hint_capture')
      : hint === 'blocked'
      ? t('kids_game_dame_hint_blocked')
      : '';

  /** What the finished game earned, the best in the accent. */
  const resultLines: GameResultLine[] = [
    { text: `${t('kids_game_moves')}: ${moves}` },
  ];
  if (bestMoves !== undefined) {
    resultLines.push({
      text: t('kids_game_best_moves', { moves: bestMoves }),
      accent: true,
    });
  }

  /** The win notice, or the bot's: over the board, so it cannot land below it. */
  const resultPanel =
    winner !== null ? (
      <GameResultPanel
        title={winner === HUMAN ? t('kids_game_win') : t('kids_game_bot_wins')}
        lines={resultLines}
        actionLabel={t('kids_game_new_game')}
        accent={ACCENTS.dame}
        testID="dame-result"
        actionTestID="dame-new-game"
        style={OVERLAY_PANEL}
        onAction={newGame}
      />
    ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <Text style={styles.rules}>{t('kids_game_dame_rules')}</Text>

      <View style={styles.hud}>
        <Text style={styles.turn} testID="dame-turn">
          {state.turn === HUMAN
            ? t('kids_game_turn_you')
            : t('kids_game_turn_bot')}
        </Text>
        <Text style={styles.hudLabel} testID="dame-moves">
          {t('kids_game_moves')}: {moves}
        </Text>
        <Pressable
          onPress={undo}
          disabled={!canUndo}
          style={[styles.undo, canUndo ? styles.undoOn : styles.undoOff]}
          accessibilityRole="button"
          accessibilityLabel={t('kids_game_undo')}
          testID="dame-undo"
        >
          <Text
            style={[styles.undoLabel, canUndo ? null : styles.undoLabelOff]}
          >
            {t('kids_game_undo')}
          </Text>
        </Pressable>
      </View>

      <Text style={styles.hint} testID="dame-hint">
        {hintText}
      </Text>

      <Entrance index={4}>
        <DameBoard
          state={state}
          selected={picked === undefined ? null : picked.id}
          destinations={destinations}
          labels={labels}
          chrome={DAME_CHROME}
          onPiecePress={handlePiece}
          onDestinationPress={handleDestination}
        />
      </Entrance>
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
    gap: SPACING.section,
    marginBottom: SPACING.hud,
  },
  /**
   * Whose turn it is, in white rather than the board's accent. The accent
   * measured 4.35:1 against the top of the gradient, under the 4.5:1 a 15 px
   * line needs, and this is the one line that says whether the child may touch
   * the board at all.
   */
  turn: {
    ...TYPE.label,
  },
  hudLabel: {
    ...TYPE.hud,
  },
  // The hint keeps its line whether or not it says anything, so the board does
  // not jump up under a child's finger when the line fills.
  hint: {
    minHeight: 20,
    marginBottom: SPACING.section,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '700',
    // The supporting neutral, not the accent: this line explains why the board
    // said no, and accent text at 13 px does not clear 4.5:1 on the gradient.
    color: BEST_TEXT,
  },
  undo: {
    marginLeft: 'auto',
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
  },
  /**
   * The live undo: the control neutral for its edge, like every other control
   * here. The raised-surface neutral measured 1.58:1 against the gradient, so
   * the one control in the HUD row was the one a child could not find.
   */
  undoOn: {
    backgroundColor: SURFACE,
    borderColor: CONTROL_BORDER,
  },
  /** The dead undo: no fill, a ghost edge, and dimmed under 0.7 as well. */
  undoOff: {
    backgroundColor: 'transparent',
    borderColor: 'rgba(255,255,255,0.08)',
    opacity: 0.6,
  },
  undoLabel: TYPE.label,
  undoLabelOff: {
    color: SECONDARY_TEXT,
  },
});
