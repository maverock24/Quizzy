import { FontAwesome } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { LevelPicker } from '@/components/games/LevelPicker';
import {
  ACCENTS,
  CONTROL_BORDER,
  OVERLAY_PANEL,
  RADIUS,
  SECONDARY_TEXT,
  SPACING,
  SURFACE,
  TYPE,
  withAlpha,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import type { GameLevel } from '@/services/games/gameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import { judge, pickRound, splitGap } from '@/services/games/grammarRules';
import type { GrammarItem, GrammarLevel } from '@/services/games/grammarRules';

/**
 * The smallest a choice may be: Apple's 44 pt, which Android's 48 dp clears.
 * A child pressing a word gets at least this much.
 */
const CHOICE_MIN_HEIGHT = 48;

/**
 * The empty slot's width: four figure spaces, which hold the slot open at the
 * size of a short answer so the sentence does not reflow when the word arrives.
 */
const BLANK = '\u2007\u2007\u2007\u2007';

/**
 * How long a struck-through choice stays alone before the correct one is drawn
 * into the gap. Short enough that the child is not left guessing, long enough
 * that the strike and its shake are seen as a refusal rather than a flicker.
 */
const REVEAL_MS = 700;

/**
 * The bank's level for a screen level: easy is A2, hard is B1. The two speak
 * different scales because the bank was written against the CEFR and the picker
 * against ages.
 */
function grammarLevelFor(level: GameLevel): GrammarLevel {
  return level === 'hard' ? 'b1' : 'a2';
}

type ChoiceButtonProps = {
  index: number;
  label: string;
  /** This choice was tapped and is not the key: struck through, then shaken. */
  crossed: boolean;
  /** The item is over and this is the key: ringed, as listening rings its card. */
  isAnswer: boolean;
  /** Every choice stops accepting taps once one of them has been answered. */
  answered: boolean;
  /** Bumped by the screen on every wrong tap, so a second wrong shakes again. */
  shakeToken: number;
  reduceMotion: boolean;
  onPress: (index: number) => void;
};

/**
 * One of the three choices. It carries the label, the strike a wrong tap earns
 * and the shake that goes with it, and nothing else: the sentence, the gap and
 * the explanation are the screen's. The shake is skipped under reduce motion,
 * because a child who asked for no animation asked for none of this either.
 */
function ChoiceButton({
  index,
  label,
  crossed,
  isAnswer,
  answered,
  shakeToken,
  reduceMotion,
  onPress,
}: ChoiceButtonProps) {
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (shakeToken === 0 || reduceMotion) {
      // A token of 0 is a button at rest: another choice's refusal must not
      // leave this one mid-shake.
      shake.setValue(0);
      return;
    }
    shake.setValue(0);
    const animation = Animated.timing(shake, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      // Stopping is not enough: the value stays where the timing had reached.
      animation.stop();
      shake.setValue(0);
    };
  }, [shakeToken, reduceMotion, shake]);

  const offset = shake.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, -8, 8, -4, 0],
  });

  return (
    <Animated.View style={{ transform: [{ translateX: offset }] }}>
      <Pressable
        onPress={() => onPress(index)}
        disabled={answered}
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-selected={isAnswer}
        style={[
          styles.choice,
          {
            backgroundColor: withAlpha(ACCENTS.grammar, 0.12),
            // The boundary is the neutral, not the accent: an accent edge
            // cannot reach the 3:1 a control boundary needs against both its
            // own fill and the page.
            borderColor: CONTROL_BORDER,
          },
          isAnswer && styles.choiceAnswer,
        ]}
        testID={`grammar-choice-${index}`}
      >
        <Text style={[styles.choiceLabel, crossed && styles.choiceLabelCross]}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Grammar: one sentence with one gap, and three words to put in it.
 *
 * The gap only ever holds a grammatical sentence. A wrong tap strikes its
 * choice through, shakes it and sounds the miss, and after a short beat the
 * **correct** option is drawn into the gap beside a one-line explanation; the
 * round then moves on the child's own tap, never a timer, so nothing is read at
 * speed. There is no second try: a guess between three words teaches nothing on
 * the second attempt, unlike a letter the child can check against the word.
 *
 * A miss is counted, never a block: a child who misses all six still finishes,
 * and the round records the smaller-is-better count the hub prints.
 */
export default function GrammarScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record, progress, levels, setLevel } = useGameProgress();
  const { match, miss } = useFeedback();

  const level = levels.grammar;
  const [items, setItems] = useState<readonly GrammarItem[]>(() =>
    pickRound({ level: grammarLevelFor(level) }),
  );
  const [index, setIndex] = useState(0);
  /** Items this round missed: the smaller-is-better count it records. */
  const [misses, setMisses] = useState(0);
  /** The choice the child tapped, or nothing before the first tap on an item. */
  const [tapped, setTapped] = useState<number | null>(null);
  /** True once the gap may be drawn filled, which is only ever with the key. */
  const [gapFilled, setGapFilled] = useState(false);
  /** A counter, not a flag, so the same choice shakes again on a later item. */
  const [shakeToken, setShakeToken] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished round pays out once, however many renders follow it. */
  const settled = useRef(false);
  /** The ids of the round last played, which the next deal never repeats. */
  const previousIds = useRef<readonly string[]>([]);
  /** The level the round on screen was dealt at, so a change can re-deal it. */
  const dealtLevel = useRef<GameLevel>(level);

  const item = items[index];
  const finished = index >= items.length;
  const answered = tapped !== null;
  const bestTries = progress.grammar.bestTries;
  const context = item ? splitGap(item.prompt) : null;
  const gapText = item ? item.options[item.answer] : '';

  const clearRevealTimer = useCallback(() => {
    if (revealTimer.current !== null) {
      clearTimeout(revealTimer.current);
      revealTimer.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!cancelled) {
          setReduceMotion(reduced);
        }
      })
      .catch(() => {
        // No answer means motion is fine.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Leaving the screen drops whatever was still counting down.
  useEffect(() => {
    return () => {
      clearRevealTimer();
    };
  }, [clearRevealTimer]);

  // One finished round: the previous round to exclude, one recorded result,
  // one payout, once.
  useEffect(() => {
    if (!finished || settled.current) {
      return;
    }
    settled.current = true;
    previousIds.current = items.map((played) => played.id);
    const improved = record('grammar', { tries: misses });
    awardGameXp(rewardFor(improved));
  }, [finished, items, misses, record, awardGameXp]);

  /** A fresh round at `nextLevel`, from the same entry point every restart takes. */
  const beginRound = useCallback(
    (nextLevel: GameLevel) => {
      clearRevealTimer();
      settled.current = false;
      setMisses(0);
      setIndex(0);
      setTapped(null);
      setGapFilled(false);
      setShakeToken(0);
      setItems(
        pickRound({
          level: grammarLevelFor(nextLevel),
          exclude: previousIds.current,
        }),
      );
    },
    [clearRevealTimer],
  );

  // A stored level arrives after the first render, because storage is read
  // asynchronously: the A2 round dealt first is replaced by one at the level the
  // child actually left behind.
  useEffect(() => {
    if (dealtLevel.current === level) {
      return;
    }
    dealtLevel.current = level;
    beginRound(level);
  }, [beginRound, level]);

  const handlePick = (choice: number) => {
    if (!item || answered) {
      return;
    }
    const outcome = judge(item, choice);
    // An out-of-range index and any tap after the item is over are ignored:
    // nothing sounds and nothing changes.
    if (outcome === 'ignored') {
      return;
    }

    setTapped(choice);

    if (outcome === 'right') {
      match();
      setGapFilled(true);
      return;
    }

    miss();
    setMisses((total) => total + 1);
    setShakeToken((token) => token + 1);
    clearRevealTimer();
    revealTimer.current = setTimeout(() => {
      revealTimer.current = null;
      setGapFilled(true);
    }, REVEAL_MS);
  };

  /** The round moves on the child's tap, so nothing is read on a timer. */
  const nextSentence = () => {
    clearRevealTimer();
    setIndex((at) => at + 1);
    setTapped(null);
    setGapFilled(false);
  };

  const newGame = () => {
    beginRound(level);
  };

  const resultLines: GameResultLine[] = [
    { text: t('kids_game_grammar_line', { misses }) },
  ];
  if (bestTries !== undefined) {
    resultLines.push({
      text: t('kids_game_best_misses', { misses: bestTries }),
      accent: true,
    });
  }

  /** The win notice: over the board, so it cannot land below the fold. */
  const resultPanel = finished ? (
    <GameResultPanel
      title={t('kids_game_win')}
      lines={resultLines}
      actionLabel={t('kids_game_new_game')}
      accent={ACCENTS.grammar}
      testID="grammar-result"
      actionTestID="grammar-new-game"
      style={OVERLAY_PANEL}
      onAction={newGame}
    />
  ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <LevelPicker
        level={level}
        easyLabel={t('kids_game_level_easy')}
        hardLabel={t('kids_game_level_hard')}
        accent={ACCENTS.grammar}
        onChange={(next) => setLevel('grammar', next)}
      />
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="grammar-progress">
          {t('kids_game_sentence_progress', {
            n: Math.min(index + 1, items.length),
            total: items.length,
          })}
        </Text>
      </View>

      {item && !finished ? (
        <View style={styles.board} testID="grammar-board">
          <Text style={styles.prompt} testID="grammar-prompt">
            {context ? context.before : item.prompt}
            {context ? (
              <Text
                style={[styles.slot, gapFilled && styles.slotFilled]}
                testID="grammar-gap"
              >
                {gapFilled ? gapText : BLANK}
              </Text>
            ) : null}
            {context ? context.after : null}
          </Text>

          <View style={styles.choices}>
            {item.options.map((option, optionIndex) => {
              const crossed =
                answered &&
                optionIndex === tapped &&
                optionIndex !== item.answer;
              return (
                <ChoiceButton
                  key={`choice-${optionIndex}`}
                  index={optionIndex}
                  label={option}
                  crossed={crossed}
                  isAnswer={answered && optionIndex === item.answer}
                  answered={answered}
                  // Only a struck choice shakes, and only while it is struck.
                  shakeToken={crossed ? shakeToken : 0}
                  reduceMotion={reduceMotion}
                  onPress={handlePick}
                />
              );
            })}
          </View>

          {/* The one line that says why, shown for a right answer as well: the
              rule is the thing being learned, not the tap. */}
          {answered && gapFilled ? (
            <View style={styles.explanation}>
              <Text style={styles.explanationText} testID="grammar-explanation">
                {item.explanation}
              </Text>
            </View>
          ) : null}

          {answered && gapFilled ? (
            <Pressable
              onPress={nextSentence}
              accessibilityRole="button"
              accessibilityLabel={t('kids_game_next')}
              aria-selected={false}
              style={styles.next}
              testID="grammar-next"
            >
              <Text style={styles.nextLabel}>{t('kids_game_next')}</Text>
              <FontAwesome
                name="arrow-right"
                size={16}
                color={ACCENTS.grammar}
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.hud,
  },
  hudLabel: {
    ...TYPE.hud,
  },
  board: {
    gap: SPACING.section,
  },
  /**
   * The sentence. Set in the section size rather than the body one: it is the
   * thing being read, and it carries the gap as a nested run.
   */
  prompt: {
    ...TYPE.section,
    lineHeight: 28,
  },
  /**
   * The gap: a slot a child can see rather than a word they have to supply. It
   * is drawn as a tinted box with an accent rule under the word, so the filled
   * sentence still reads as one sentence.
   */
  slot: {
    color: 'white',
    paddingHorizontal: 8,
    backgroundColor: withAlpha(ACCENTS.grammar, 0.2),
    borderBottomWidth: 2,
    borderBottomColor: ACCENTS.grammar,
  },
  slotFilled: {
    backgroundColor: withAlpha(ACCENTS.grammar, 0.32),
  },
  choices: {
    gap: SPACING.section,
  },
  /** One choice: a full-width row, so a two-word answer has room to sit. */
  choice: {
    minHeight: CHOICE_MIN_HEIGHT,
    justifyContent: 'center',
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
  },
  /** The key, once the item is over: a wider ring, not a different colour. */
  choiceAnswer: {
    borderWidth: 3,
    borderColor: ACCENTS.grammar,
  },
  choiceLabel: {
    ...TYPE.label,
  },
  /** A struck choice: the strike says refused, the dim says out of play. */
  choiceLabelCross: {
    color: SECONDARY_TEXT,
    textDecorationLine: 'line-through',
  },
  /**
   * The explanation sits on a surface of its own so its white text is measured
   * against a known dark fill rather than against wherever the gradient runs:
   * 13.8:1 at 390 px, where `SECONDARY_TEXT` on the bare gradient measures
   * 4.4:1 to 4.7:1 and would be too close to the 4.5:1 a body line needs.
   */
  explanation: {
    padding: SPACING.section,
    borderRadius: RADIUS.card,
    borderLeftWidth: 3,
    borderLeftColor: ACCENTS.grammar,
    backgroundColor: SURFACE,
  },
  explanationText: {
    ...TYPE.body,
    color: 'white',
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: withAlpha(ACCENTS.grammar, 0.16),
  },
  nextLabel: {
    ...TYPE.label,
  },
});
