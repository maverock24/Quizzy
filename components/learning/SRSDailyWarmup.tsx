import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useQuiz } from '../Quizprovider';
import {
  getDueQuestions,
  recordAnswer,
  getSRSStats,
  GRADE_AGAIN,
  GRADE_GOOD,
  GRADE_HARD,
  SRSReviewQuestion,
} from './SRSManager';
import type { ReviewGrade } from './SRSManager';
import { judgeAnswer } from '@/services/answerMode';
import { warmupGradeStep } from '@/services/quizFlowAnswer';
import { shuffleArray } from '@/services/random';

interface SRSDailyWarmupProps {
  onBack: () => void;
}

/**
 * The label each offered grade shows. The grades themselves come from
 * `warmupGradeStep`, so that list exists in one place; this adds the copy.
 */
const GRADE_LABEL_KEYS: Record<number, string> = {
  [GRADE_HARD]: 'review_grade_hard',
  [GRADE_GOOD]: 'review_grade_good',
};

export const SRSDailyWarmup: React.FC<SRSDailyWarmupProps> = ({ onBack }) => {
  const { t } = useTranslation();
  const { quizzes } = useQuiz();

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<SRSReviewQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [answerWasCorrect, setAnswerWasCorrect] = useState(false);
  const [recordedGrade, setRecordedGrade] = useState<ReviewGrade | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [stats, setStats] = useState({
    totalTracked: 0,
    dueToday: 0,
    masteredCount: 0,
  });

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  // A ref and not state: a second tap inside one frame arrives before a
  // re-render, and it must not write a second review for the same answer.
  const gradeRecorded = useRef(false);
  // The answer buttons' guard, which `showResult` cannot be: it is state, so two
  // taps in one frame both read it as false, and a correct answer records no
  // grade here until the user picks one, so `gradeRecorded` is no guard either.
  const answeredRef = useRef(false);

  // Must be called before any early returns to satisfy Rules of Hooks
  const currentQuestion = questions[currentIndex];
  const shuffledAnswers = React.useMemo(
    () => (currentQuestion ? shuffleArray(currentQuestion.answers) : []),
    [currentIndex, currentQuestion],
  );
  // What this answer still owes the schedule. Read at render as well as in the
  // handler, so the buttons offered are the grades the step names.
  const gradeStep = warmupGradeStep(answerWasCorrect);

  useEffect(() => {
    loadQuestions();
  }, [quizzes]);

  useEffect(() => {
    // Animate in when question changes
    fadeAnim.setValue(0);
    slideAnim.setValue(30);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [currentIndex]);

  const loadQuestions = async () => {
    setLoading(true);
    try {
      const dueQuestions = await getDueQuestions(quizzes, 10);
      const srsStats = await getSRSStats();
      setQuestions(dueQuestions);
      setStats(srsStats);
    } catch (error) {
      console.error('Failed to load SRS questions:', error);
    }
    setLoading(false);
  };

  const handleAnswerSelect = async (answer: string) => {
    if (showResult || answeredRef.current) return;
    answeredRef.current = true;

    setSelectedAnswer(answer);
    setShowResult(true);

    const currentQuestion = questions[currentIndex];
    const isCorrect = judgeAnswer(currentQuestion.correctAnswer, answer);
    const step = warmupGradeStep(isCorrect);

    setAnswerWasCorrect(isCorrect);

    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
    }

    // A wrong answer has one grade and no tap: the step names Again, and
    // writing it now is what keeps Next live the moment the card appears.
    if (step.kind === 'record-now' && step.grade === GRADE_AGAIN) {
      gradeRecorded.current = true;
      setRecordedGrade(step.grade);
      await recordAnswer(
        currentQuestion.quizName,
        currentQuestion.question,
        currentQuestion.correctAnswer,
        step.grade,
      );
    }
  };

  const handleGradeSelect = async (grade: ReviewGrade) => {
    if (gradeRecorded.current) return;
    gradeRecorded.current = true;
    setRecordedGrade(grade);

    const currentQuestion = questions[currentIndex];
    if (!currentQuestion) return;

    await recordAnswer(
      currentQuestion.quizName,
      currentQuestion.question,
      currentQuestion.correctAnswer,
      grade,
    );
  };

  const handleNext = () => {
    gradeRecorded.current = false;
    answeredRef.current = false;
    setRecordedGrade(null);
    setAnswerWasCorrect(false);

    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowResult(false);
    } else {
      setCompleted(true);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#4FC3F7" />
        <Text style={styles.loadingText}>{t('warmup_loading')}</Text>
      </View>
    );
  }

  if (questions.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="checkmark-circle" size={80} color="#4CAF50" />
          <Text style={styles.emptyTitle}>{`${t('warmup_caught_up')} 🎉`}</Text>
          <Text style={styles.emptySubtitle}>{t('warmup_nothing_due')}</Text>
          <Text style={styles.statsText}>
            {`📊 `}
            {t('warmup_stats', {
              tracked: stats.totalTracked,
              mastered: stats.masteredCount,
            })}
          </Text>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Ionicons name="arrow-back" size={20} color="white" />
            <Text style={styles.backButtonText}>{t('warmup_back')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (completed) {
    const percentage = Math.round((correctCount / questions.length) * 100);
    return (
      <View style={styles.container}>
        <View style={styles.completedState}>
          <Ionicons
            name={percentage >= 70 ? 'trophy' : 'fitness'}
            size={80}
            color={percentage >= 70 ? '#FFD700' : '#4FC3F7'}
          />
          <Text style={styles.completedTitle}>{t('warmup_complete')}</Text>
          <Text style={styles.scoreText}>
            {t('learning_score_line', {
              correct: correctCount,
              total: questions.length,
              percent: percentage,
            })}
          </Text>
          <Text style={styles.encouragementText}>
            {percentage >= 90
              ? `${t('warmup_praise_90')} 🌟`
              : percentage >= 70
              ? `${t('warmup_praise_70')} 👏`
              : percentage >= 50
              ? `${t('warmup_praise_50')} 💪`
              : `${t('warmup_praise_else')} 📚`}
          </Text>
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
        <Text style={styles.headerTitle}>{t('learn_mode_warmup_title')}</Text>
        <Text style={styles.progressText}>
          {currentIndex + 1} / {questions.length}
        </Text>
      </View>

      <View style={styles.progressBar}>
        <View
          style={[
            styles.progressFill,
            { width: `${((currentIndex + 1) / questions.length) * 100}%` },
          ]}
        />
      </View>

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
      >
        <Animated.View
          style={[
            styles.questionCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Text style={styles.quizName}>{currentQuestion.quizName}</Text>
          <Text style={styles.questionText}>{currentQuestion.question}</Text>
        </Animated.View>

        <View style={styles.answersContainer}>
          {shuffledAnswers.map((ans, index) => {
            const isSelected = selectedAnswer === ans.answer;
            const isCorrect = judgeAnswer(
              currentQuestion.correctAnswer,
              ans.answer,
            );

            let buttonStyle = styles.answerButton;
            let textStyle = styles.answerText;

            if (showResult) {
              if (isCorrect) {
                buttonStyle = {
                  ...styles.answerButton,
                  ...styles.correctButton,
                };
                textStyle = { ...styles.answerText, ...styles.correctText };
              } else if (isSelected && !isCorrect) {
                buttonStyle = {
                  ...styles.answerButton,
                  ...styles.incorrectButton,
                };
                textStyle = { ...styles.answerText, ...styles.incorrectText };
              }
            }

            return (
              <TouchableOpacity
                key={index}
                style={buttonStyle}
                onPress={() => handleAnswerSelect(ans.answer)}
                disabled={showResult}
              >
                <Text style={textStyle}>{ans.answer}</Text>
                {showResult && isCorrect && (
                  <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                )}
                {showResult && isSelected && !isCorrect && (
                  <Ionicons name="close-circle" size={24} color="#f44336" />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {showResult && (
          <View style={styles.explanationCard}>
            <Text style={styles.explanationTitle}>
              {/* The same verdict that moved the score above, so a differently
                  cased answer or `007` for `7` cannot be scored right and
                  titled wrong. */}
              {judgeAnswer(currentQuestion.correctAnswer, selectedAnswer ?? '')
                ? `✅ ${t('warmup_correct')}`
                : `❌ ${t('warmup_wrong')}`}
            </Text>
            <Text style={styles.explanationText}>
              {currentQuestion.explanation}
            </Text>
            {gradeStep.kind === 'ask' && (
              <View style={styles.gradeBlock}>
                <Text style={styles.gradePrompt}>{t('warmup_how_hard')}</Text>
                <View style={styles.gradeButtons}>
                  {/* The offered grades are the step's: Again is the only one
                      the step withholds, and this block cannot offer it. */}
                  {gradeStep.grades.map((grade) => (
                    <TouchableOpacity
                      key={grade}
                      testID={`warmup-grade-${grade}`}
                      style={[
                        styles.answerButton,
                        styles.gradeButton,
                        recordedGrade === grade && styles.correctButton,
                      ]}
                      onPress={() => handleGradeSelect(grade)}
                      disabled={recordedGrade !== null}
                    >
                      <Text
                        style={[
                          styles.answerText,
                          recordedGrade === grade && styles.correctText,
                        ]}
                      >
                        {t(GRADE_LABEL_KEYS[grade])}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            <TouchableOpacity
              style={styles.nextButton}
              onPress={handleNext}
              disabled={answerWasCorrect && recordedGrade === null}
            >
              <Text style={styles.nextButtonText}>
                {currentIndex < questions.length - 1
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
    marginBottom: 12,
  },
  explanationText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.9)',
    lineHeight: 22,
    marginBottom: 16,
  },
  gradeBlock: {
    marginBottom: 16,
  },
  gradePrompt: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.9)',
    marginBottom: 10,
  },
  gradeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  gradeButton: {
    flex: 1,
    justifyContent: 'center',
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
  loadingText: {
    color: 'white',
    marginTop: 16,
    fontSize: 16,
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
  },
  emptySubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginBottom: 16,
  },
  statsText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 32,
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
  },
  scoreText: {
    fontSize: 20,
    color: 'white',
    fontWeight: '600',
    marginBottom: 8,
  },
  encouragementText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 32,
  },
});

export default SRSDailyWarmup;
