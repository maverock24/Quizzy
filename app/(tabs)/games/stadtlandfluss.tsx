import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import { QuizTimer } from '@/components/QuizTimer';
import {
  CARD_CONTROL_STYLES,
  CONTROL_HEIGHT,
} from '@/components/games/cards/cardScreen';
import {
  ACCENTS,
  CONTROL_BORDER,
  OVERLAY_PANEL,
  RADIUS,
  SECONDARY_TEXT,
  SPACING,
  SURFACE,
  TYPE,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  SLF_CATEGORIES,
  SLF_ROUND_MS,
  drawLetter,
  emptyAnswers,
  prefillReview,
  scoreSlf,
  slfDeadline,
} from '@/services/games/stadtLandFlussRules';
import type {
  SlfAnswers,
  SlfCategory,
  SlfReview,
} from '@/services/games/stadtLandFlussRules';

/** The three states one round passes through. */
type Phase = 'fill' | 'review' | 'done';

/** The label keys for the six categories, in rules order. */
const CATEGORY_KEYS: Record<SlfCategory, string> = {
  city: 'kids_game_stadtlandfluss_cat_city',
  country: 'kids_game_stadtlandfluss_cat_country',
  river: 'kids_game_stadtlandfluss_cat_river',
  animal: 'kids_game_stadtlandfluss_cat_animal',
  plant: 'kids_game_stadtlandfluss_cat_plant',
  job: 'kids_game_stadtlandfluss_cat_job',
};

/** The 90-second round as the minutes `QuizTimer` takes. */
const ROUND_MINUTES = SLF_ROUND_MS / 60000;

/** The gap between two answer fields. */
const FIELD_GAP = 6;

/** Deadline mode owns the clock, so the component's own callback is a no-op. */
const ignoreTimeUp = () => undefined;

/**
 * Stadt Land Fluss, one solo 90-second round over six categories: a letter is
 * drawn through the app random source, the child types six answers, then marks
 * each one valid or invalid before the score is saved against the local best.
 *
 * The timer runs in `QuizTimer`'s deadline mode, so one timeout owns the end of
 * the round; the pure `stadtLandFlussRules` owns the letter, the prefill and the
 * ten points per valid non-empty answer. The app does not check spellings (D3).
 */
export default function StadtLandFlussScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record, progress } = useGameProgress();

  const [phase, setPhase] = useState<Phase>('fill');
  const [letter, setLetter] = useState<string>(() => drawLetter());
  const [deadline, setDeadline] = useState<number>(() =>
    slfDeadline(Date.now()),
  );
  const [answers, setAnswers] = useState<SlfAnswers>(emptyAnswers);
  const [review, setReview] = useState<SlfReview>(() =>
    prefillReview(emptyAnswers(), letter),
  );
  const [score, setScore] = useState(0);

  /** The end-of-round timeout, cleared on unmount, early finish and new round. */
  const roundTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A submitted round records and pays out once, however many renders follow. */
  const settled = useRef(false);
  /** Latest values, so the timeout closes over the answers typed so far. */
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const letterRef = useRef(letter);
  letterRef.current = letter;

  const clearRoundTimer = useCallback(() => {
    if (roundTimer.current !== null) {
      clearTimeout(roundTimer.current);
      roundTimer.current = null;
    }
  }, []);

  const finishRound = useCallback(() => {
    clearRoundTimer();
    setReview(prefillReview(answersRef.current, letterRef.current));
    setPhase('review');
  }, [clearRoundTimer]);

  // One timeout ends the round at the deadline. The cleanup covers unmount and
  // every phase change; early finish clears it through `finishRound` as well.
  useEffect(() => {
    if (phase !== 'fill') {
      return;
    }
    clearRoundTimer();
    const delay = Math.max(deadline - Date.now(), 0);
    roundTimer.current = setTimeout(() => {
      roundTimer.current = null;
      finishRound();
    }, delay);
    return clearRoundTimer;
  }, [phase, deadline, finishRound, clearRoundTimer]);

  const setAnswer = (category: SlfCategory, value: string) => {
    setAnswers((current) => ({ ...current, [category]: value }));
  };

  const markAnswer = (category: SlfCategory, valid: boolean) => {
    setReview((current) => ({ ...current, [category]: valid }));
  };

  const handleSubmit = () => {
    const points = scoreSlf(answers, review);
    setScore(points);
    if (!settled.current) {
      settled.current = true;
      const improved = record('stadtlandfluss', { points });
      awardGameXp(rewardFor(improved));
    }
    setPhase('done');
  };

  const newRound = () => {
    clearRoundTimer();
    settled.current = false;
    const nextLetter = drawLetter();
    const nextAnswers = emptyAnswers();
    answersRef.current = nextAnswers;
    letterRef.current = nextLetter;
    setAnswers(nextAnswers);
    setReview(prefillReview(nextAnswers, nextLetter));
    setLetter(nextLetter);
    setDeadline(slfDeadline(Date.now()));
    setScore(0);
    setPhase('fill');
  };

  const bestPoints = progress.stadtlandfluss.bestPoints;
  const resultLines: GameResultLine[] = [
    { text: t('kids_game_stadtlandfluss_result_points', { points: score }) },
    { text: t('kids_game_stadtlandfluss_result_note') },
  ];
  if (bestPoints !== undefined) {
    resultLines.push({
      text: t('kids_game_best_points', { points: bestPoints }),
      accent: true,
    });
  }

  const resultPanel =
    phase === 'done' ? (
      <GameResultPanel
        title={t('kids_game_win')}
        lines={resultLines}
        actionLabel={t('kids_game_new_game')}
        accent={ACCENTS.stadtlandfluss}
        testID="slf-result"
        actionTestID="slf-new-game"
        style={OVERLAY_PANEL}
        onAction={newRound}
      />
    ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {phase === 'fill' ? (
          <>
            <View style={styles.topRow}>
              <View
                style={styles.timer}
                testID="slf-timer"
                accessible
                accessibilityLabel={t('kids_game_stadtlandfluss_timer_a11y')}
              >
                <QuizTimer
                  durationMinutes={ROUND_MINUTES}
                  onTimeUp={ignoreTimeUp}
                  isActive={phase === 'fill'}
                  deadline={deadline}
                />
              </View>
              <Text style={styles.letter} testID="slf-letter">
                {t('kids_game_stadtlandfluss_letter', { letter })}
              </Text>
            </View>

            <Text style={styles.rules}>
              {t('kids_game_stadtlandfluss_rules')}
            </Text>

            <View style={styles.form} testID="slf-form">
              {SLF_CATEGORIES.map((category) => {
                const label = t(CATEGORY_KEYS[category]);
                return (
                  <TextInput
                    key={category}
                    testID={`slf-field-${category}`}
                    style={styles.field}
                    value={answers[category]}
                    onChangeText={(value) => setAnswer(category, value)}
                    editable={phase === 'fill'}
                    onSubmitEditing={() => Keyboard.dismiss()}
                    returnKeyType="done"
                    autoCapitalize="words"
                    autoCorrect={false}
                    placeholder={label}
                    placeholderTextColor={SECONDARY_TEXT}
                    accessibilityLabel={label}
                  />
                );
              })}
            </View>

            <Pressable
              onPress={finishRound}
              style={styles.control}
              accessibilityRole="button"
              accessibilityLabel={t('kids_game_stadtlandfluss_finish')}
              testID="slf-finish"
            >
              <Text style={styles.controlLabel}>
                {t('kids_game_stadtlandfluss_finish')}
              </Text>
            </Pressable>
          </>
        ) : null}

        {phase === 'review' ? (
          <>
            <Text style={styles.reviewTitle}>
              {t('kids_game_stadtlandfluss_review_title')}
            </Text>
            <Text style={styles.note} testID="slf-no-spelling">
              {t('kids_game_stadtlandfluss_no_spelling')}
            </Text>

            <View style={styles.review} testID="slf-review">
              {SLF_CATEGORIES.map((category) => {
                const label = t(CATEGORY_KEYS[category]);
                const answer = answers[category].trim();
                const valid = review[category];
                return (
                  <View key={category} style={styles.reviewRow}>
                    <View style={styles.reviewAnswerBox}>
                      <Text style={styles.reviewCategory}>{label}</Text>
                      <Text style={styles.reviewAnswer} numberOfLines={1}>
                        {answer || '\u2013'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => markAnswer(category, true)}
                      aria-pressed={valid}
                      style={[styles.toggle, valid ? styles.toggleOn : null]}
                      accessibilityRole="button"
                      accessibilityLabel={`${label}: ${t(
                        'kids_game_stadtlandfluss_valid',
                      )}`}
                      testID={`slf-valid-${category}`}
                    >
                      <Text style={styles.toggleLabel}>
                        {t('kids_game_stadtlandfluss_valid')}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => markAnswer(category, false)}
                      aria-pressed={!valid}
                      style={[styles.toggle, !valid ? styles.toggleOn : null]}
                      accessibilityRole="button"
                      accessibilityLabel={`${label}: ${t(
                        'kids_game_stadtlandfluss_invalid',
                      )}`}
                      testID={`slf-invalid-${category}`}
                    >
                      <Text style={styles.toggleLabel}>
                        {t('kids_game_stadtlandfluss_invalid')}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <Pressable
              onPress={handleSubmit}
              style={styles.control}
              accessibilityRole="button"
              accessibilityLabel={t('kids_game_stadtlandfluss_submit')}
              testID="slf-submit"
            >
              <Text style={styles.controlLabel}>
                {t('kids_game_stadtlandfluss_submit')}
              </Text>
            </Pressable>
          </>
        ) : null}
      </KeyboardAvoidingView>
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.section,
    marginBottom: 4,
  },
  timer: {
    flexShrink: 1,
  },
  letter: {
    fontSize: 20,
    lineHeight: 30,
    fontWeight: '800',
    color: 'white',
  },
  rules: {
    marginBottom: 8,
    fontSize: 13,
    lineHeight: 20,
    color: SECONDARY_TEXT,
  },
  form: {
    gap: FIELD_GAP,
    marginBottom: 8,
  },
  field: {
    height: CONTROL_HEIGHT,
    minHeight: CONTROL_HEIGHT,
    borderRadius: RADIUS.tile,
    borderWidth: 2,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 18,
    color: 'white',
  },
  ...CARD_CONTROL_STYLES,
  reviewTitle: {
    ...TYPE.section,
    marginBottom: 4,
  },
  note: {
    ...TYPE.body,
    color: SECONDARY_TEXT,
    marginBottom: SPACING.section,
  },
  review: {
    gap: FIELD_GAP,
    marginBottom: SPACING.section,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reviewAnswerBox: {
    flex: 1,
    minWidth: 0,
  },
  reviewCategory: {
    ...TYPE.hud,
    fontSize: 11,
    lineHeight: 14,
  },
  reviewAnswer: {
    fontSize: 15,
    lineHeight: 20,
    color: 'white',
  },
  toggle: {
    minHeight: CONTROL_HEIGHT,
    minWidth: 72,
    paddingHorizontal: 10,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleOn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  toggleLabel: {
    ...TYPE.label,
    fontSize: 13,
  },
});
