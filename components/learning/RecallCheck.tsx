/**
 * The recall check: the delayed probe, asked one item at a time.
 *
 * A run is a retention measurement rather than a practice session, so it asks
 * every due item it can in one sitting and reports the outcome only at the end.
 * A running tally would turn "what do I still know" into a score to chase, and
 * the end screen is the one place the ticket asks for a number.
 *
 * The answers are drawn in authored order. The warmup shuffles because a
 * repeated session should not be memorised by position; here the order is not
 * what is being measured, so a shuffle would only add a draw site.
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useQuiz } from '../Quizprovider';
import {
  RecallProbeQuestion,
  getDueProbes,
  recordProbeAnswer,
} from './SRSManager';
import { judgeAnswer } from '@/services/answerMode';

/** Items one run asks. A longer backlog waits for the next visit. */
export const PROBES_PER_RUN = 10;

/**
 * What the hub card counts with. The card used to count the whole backlog and
 * promise 23 while the run asked 10, so it now counts with the run's own cap:
 * a number the run cannot honour is a number the user will notice.
 *
 * The name is the one the hub imports (`app/(tabs)/learn.tsx:22`); the value is
 * the cap, not infinity.
 */
export const ALL_PROBES = PROBES_PER_RUN;

/**
 * What the hub card has to say: nothing until the store has answered, then
 * whether this visit has anything to ask. `loading` is a state rather than a
 * default of `none` so the card cannot claim "no checks due" before it knows.
 */
export type RecallCardState = 'loading' | 'due' | 'none';

export function recallCardState(dueCount: number | null): RecallCardState {
  if (dueCount === null) return 'loading';
  return dueCount > 0 ? 'due' : 'none';
}

/** The eyebrow that names which horizon the item is being checked against. */
export function recallHorizonKey(stage: 1 | 2) {
  return stage === 2 ? 'recall_horizon_30' : 'recall_horizon_7';
}

/**
 * What the end screen counts, from this run's own verdicts in ask order.
 *
 * `stuck` is recall after a delay, not an answer given seconds ago, which is
 * the only number the ticket asks the UI to report.
 */
export type RecallRunSummary = { stuck: number; total: number };

export function summariseRecallRun(answers: boolean[]): RecallRunSummary {
  return {
    stuck: answers.filter((answer) => answer).length,
    total: answers.length,
  };
}

/**
 * Which of the four screens is showing, in the order the render asks: a load
 * that has not answered outranks an empty backlog, and an empty backlog
 * outranks a finished run.
 */
export type RecallPhase = 'loading' | 'empty' | 'summary' | 'asking';

export function recallPhase(
  loading: boolean,
  probeCount: number,
  completed: boolean,
): RecallPhase {
  if (loading) return 'loading';
  if (probeCount === 0) return 'empty';
  return completed ? 'summary' : 'asking';
}

/**
 * Whether a tap may record an answer. A run is one measurement per probe, so a
 * second tap after the verdict is showing is a mis-tap and must not write a
 * second probe result; so must a tap with no probe loaded.
 *
 * A type predicate so the caller's guard also narrows the probe away from
 * `undefined`.
 */
export function canAcceptAnswer<T>(
  showResult: boolean,
  probe: T | null | undefined,
): probe is T {
  return !showResult && probe !== null && probe !== undefined;
}

/** One line of the end screen's schedule card. */
export type RecallScheduleRow = {
  verdictKey: 'warmup_wrong' | 'warmup_correct';
  horizonKey: string;
  count: number;
};

/**
 * The end screen's two rows, in the order they are shown.
 *
 * Two rows, because the schedule is the point: a miss comes back for the weekly
 * check, a recall for the monthly one. A zero is printed rather than hidden so
 * the pair reads as a schedule and not as a result of one row. The misses are
 * derived from the summary, so a row cannot disagree with the headline count.
 */
export function recallScheduleRows(answers: boolean[]): RecallScheduleRow[] {
  const summary = summariseRecallRun(answers);
  return [
    {
      verdictKey: 'warmup_wrong',
      horizonKey: recallHorizonKey(1),
      count: summary.total - summary.stuck,
    },
    {
      verdictKey: 'warmup_correct',
      horizonKey: recallHorizonKey(2),
      count: summary.stuck,
    },
  ];
}

interface RecallCheckProps {
  onBack: () => void;
}

export const RecallCheck: React.FC<RecallCheckProps> = ({ onBack }) => {
  const { t } = useTranslation();
  const { quizzes } = useQuiz();

  const [loading, setLoading] = useState(true);
  const [probes, setProbes] = useState<RecallProbeQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(false);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    // A run started before the quiz list settled would grade against a stale
    // list, so `live` drops the answer of a load that the next one replaced.
    let live = true;
    const load = async () => {
      setLoading(true);
      try {
        const due = await getDueProbes(quizzes, Date.now(), PROBES_PER_RUN);
        if (live) setProbes(due);
      } catch (error) {
        console.error('Failed to load recall probes:', error);
      }
      if (live) setLoading(false);
    };
    load();
    return () => {
      live = false;
    };
  }, [quizzes]);

  const currentProbe = probes[currentIndex];

  const handleAnswerSelect = async (answer: string) => {
    if (!canAcceptAnswer(showResult, currentProbe)) return;

    const correct = judgeAnswer(currentProbe.correctAnswer, answer);
    setSelectedAnswer(answer);
    setWasCorrect(correct);
    setShowResult(true);
    setAnswers((prev) => [...prev, correct]);

    await recordProbeAnswer(
      currentProbe.quizName,
      currentProbe.question,
      currentProbe.correctAnswer,
      correct,
    );
  };

  const handleNext = () => {
    if (currentIndex < probes.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowResult(false);
    } else {
      setCompleted(true);
    }
  };

  // Every screen the component can show, decided by a function the tests can
  // call without a render tree (see `recallPhase`).
  const phase = recallPhase(loading, probes.length, completed);

  if (phase === 'loading') {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#4FC3F7" />
        <Text style={styles.loadingText}>{t('warmup_loading')}</Text>
      </View>
    );
  }

  if (phase === 'empty') {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="checkmark-circle" size={80} color="#4CAF50" />
          <Text style={styles.emptyTitle}>{t('recall_none_due')}</Text>
          <Text style={styles.emptySubtitle}>{t('recall_empty_hint')}</Text>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Ionicons name="arrow-back" size={20} color="white" />
            <Text style={styles.backButtonText}>{t('warmup_back')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (phase === 'summary') {
    const summary = summariseRecallRun(answers);
    const rows = recallScheduleRows(answers);
    return (
      <View style={styles.container}>
        <View style={styles.completedState}>
          <Ionicons name="sparkles" size={80} color="#4FC3F7" />
          <Text style={styles.completedTitle}>
            {t('recall_complete_title')}
          </Text>
          <Text style={styles.scoreText}>
            {t('recall_result_line', {
              stuck: summary.stuck,
              total: summary.total,
            })}
          </Text>
          <View style={styles.scheduleCard}>
            {rows.map((row) => (
              <View style={styles.scheduleRow} key={row.horizonKey}>
                <Ionicons
                  name={
                    row.verdictKey === 'warmup_wrong'
                      ? 'close-circle'
                      : 'checkmark-circle'
                  }
                  size={20}
                  color={
                    row.verdictKey === 'warmup_wrong' ? '#f44336' : '#4CAF50'
                  }
                />
                <Text style={styles.scheduleVerdict}>{t(row.verdictKey)}</Text>
                <Ionicons
                  name="arrow-forward"
                  size={16}
                  color="rgba(255,255,255,0.5)"
                />
                <Text style={styles.scheduleHorizon}>{t(row.horizonKey)}</Text>
                <Text style={styles.scheduleCount}>{row.count}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Ionicons name="arrow-back" size={20} color="white" />
            <Text style={styles.backButtonText}>{t('warmup_back')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('learn_mode_recall_title')}</Text>
        <Text style={styles.progressText}>
          {currentIndex + 1} / {probes.length}
        </Text>
      </View>

      <View style={styles.progressBar}>
        <View
          style={[
            styles.progressFill,
            { width: `${((currentIndex + 1) / probes.length) * 100}%` },
          ]}
        />
      </View>

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.questionCard}>
          <Text style={styles.quizName}>
            {t(recallHorizonKey(currentProbe.stage))}
          </Text>
          <Text style={styles.questionText}>{currentProbe.question}</Text>
        </View>

        <View style={styles.answersContainer}>
          {currentProbe.answers.map((ans) => {
            const isSelected = selectedAnswer === ans.answer;
            const isCorrect = judgeAnswer(
              currentProbe.correctAnswer,
              ans.answer,
            );
            return (
              <TouchableOpacity
                key={ans.answer}
                style={[
                  styles.answerButton,
                  showResult && isCorrect && styles.correctButton,
                  showResult &&
                    isSelected &&
                    !wasCorrect &&
                    styles.incorrectButton,
                ]}
                onPress={() => handleAnswerSelect(ans.answer)}
                disabled={showResult}
              >
                <Text
                  style={[
                    styles.answerText,
                    showResult && isCorrect && styles.correctText,
                    showResult &&
                      isSelected &&
                      !wasCorrect &&
                      styles.incorrectText,
                  ]}
                >
                  {ans.answer}
                </Text>
                {showResult && isCorrect && (
                  <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                )}
                {showResult && isSelected && !wasCorrect && (
                  <Ionicons name="close-circle" size={24} color="#f44336" />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {showResult && (
          <View style={styles.explanationCard}>
            <Text style={styles.explanationTitle}>
              {wasCorrect
                ? `✅ ${t('warmup_correct')}`
                : `❌ ${t('warmup_wrong')}`}
            </Text>
            <Text style={styles.explanationText}>
              {currentProbe.explanation}
            </Text>
            <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
              <Text style={styles.nextButtonText}>
                {currentIndex < probes.length - 1
                  ? t('warmup_next')
                  : t('learning_finish')}
              </Text>
              <Ionicons name="arrow-forward" size={20} color="white" />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingText: {
    color: 'white',
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerBack: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: 'white',
  },
  progressText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '600',
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 16,
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4FC3F7',
    borderRadius: 2,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  questionCard: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  quizName: {
    fontSize: 12,
    color: '#4FC3F7',
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  questionText: {
    fontSize: 18,
    color: 'white',
    lineHeight: 26,
    fontWeight: '500',
  },
  answersContainer: {
    gap: 12,
  },
  answerButton: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  answerText: {
    fontSize: 16,
    color: 'white',
    flex: 1,
    marginRight: 8,
  },
  correctButton: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderColor: '#4CAF50',
  },
  correctText: {
    color: '#4CAF50',
    fontWeight: '600',
  },
  incorrectButton: {
    backgroundColor: 'rgba(244, 67, 54, 0.2)',
    borderColor: '#f44336',
  },
  incorrectText: {
    color: '#f44336',
    fontWeight: '600',
  },
  explanationCard: {
    backgroundColor: 'rgba(79, 195, 247, 0.1)',
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'rgba(79, 195, 247, 0.3)',
  },
  explanationTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
    marginBottom: 8,
  },
  explanationText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 22,
    marginBottom: 16,
  },
  nextButton: {
    backgroundColor: '#4FC3F7',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nextButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: 'white',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginBottom: 32,
  },
  completedState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  completedTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: 'white',
    marginTop: 16,
    marginBottom: 12,
    textAlign: 'center',
  },
  scoreText: {
    fontSize: 20,
    color: 'white',
    fontWeight: '600',
    marginBottom: 24,
  },
  scheduleCard: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginBottom: 32,
    gap: 8,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scheduleVerdict: {
    fontSize: 15,
    color: 'white',
    fontWeight: '600',
  },
  scheduleHorizon: {
    flex: 1,
    fontSize: 15,
    color: 'rgba(255,255,255,0.75)',
  },
  scheduleCount: {
    fontSize: 16,
    color: 'white',
    fontWeight: '700',
  },
  backButton: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default RecallCheck;
