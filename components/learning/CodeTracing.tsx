import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  Quiz,
  QuizQuestion,
  Answer,
  CodeTracingQuestion as BankCodeTracingQuestion,
} from '../types';
import { judgeAnswer } from '../../services/answerMode';

/**
 * The bank items carry a `category` (D7) so the menu's chips keep narrowing
 * this screen. The shared type in `components/types.ts` predates that field and
 * belongs to another slice, so the extra field is declared here.
 */
type CodeTracingQuestion = BankCodeTracingQuestion & { category?: string };

/**
 * A chip the bank has no item for used to leave the screen with nothing on it,
 * which a player reads as a broken screen rather than as a thin bank. So a
 * category miss returns the whole bank and reports it; a hit narrows as before.
 */
export const selectTracingQuestions = (
  bank: CodeTracingQuestion[],
  category?: string,
): { questions: CodeTracingQuestion[]; usedFallback: boolean } => {
  if (!category || category === 'all') {
    return { questions: bank, usedFallback: false };
  }
  const inCategory = bank.filter((question) => question.category === category);
  if (inCategory.length > 0) {
    return { questions: inCategory, usedFallback: false };
  }
  return { questions: bank, usedFallback: true };
};

interface CodeTracingProps {
  onBack: () => void;
  category?: string;
  quizzes?: Quiz[];
}

export const CodeTracing: React.FC<CodeTracingProps> = ({
  onBack,
  category,
  quizzes = [],
}) => {
  const { t } = useTranslation();

  // State hooks must come first
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Helper function defined before useMemo
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  // The old generator, kept only as the fallback for a bank that yields nothing
  // (D4). Its content is real quiz text, not invented.
  const buildFromQuizzes = (source: Quiz[]): CodeTracingQuestion[] => {
    const tracingQuestions: CodeTracingQuestion[] = [];

    source.forEach((quiz: Quiz) => {
      if (quiz.questions) {
        quiz.questions.forEach((q: QuizQuestion, idx: number) => {
          // Use the question and answers to create a code tracing exercise
          const options = q.answers?.map((a: Answer) => a.answer) || [];
          if (options.length >= 2) {
            tracingQuestions.push({
              id: `${quiz.name}-${idx}`,
              code: q.explanation || q.question, // Use explanation as "code" context
              question: q.question,
              options: options.slice(0, 4), // Limit to 4 options
              correctAnswer: q.answer,
              explanation: q.explanation,
              category: quiz.category,
            });
          }
        });
      }
    });

    // Shuffle and limit
    return shuffleArray(tracingQuestions).slice(0, 10);
  };

  // The bank is the real exercise set. `all` means no narrowing, and a category
  // the bank has no item for shows the whole bank behind a notice, so the chip
  // is never a dead end. `quizzes` already arrives narrowed by the same
  // category, and only a bank file with no items at all reaches the generator.
  const { questions, usedFallback } = useMemo(() => {
    const bank: CodeTracingQuestion[] = require('../../assets/code_tracing.json');
    const selection = selectTracingQuestions(bank, category);

    if (selection.questions.length > 0) return selection;
    return { questions: buildFromQuizzes(quizzes), usedFallback: false };
  }, [quizzes, category]);

  useEffect(() => {
    fadeAnim.setValue(0);

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [currentIndex]);

  const handleAnswerSelect = (answer: string) => {
    if (showResult) return;

    setSelectedAnswer(answer);
    setShowResult(true);

    // The shared rule, so this screen cannot mark an option right that the host
    // would score wrong. Trim, case and numeric comparison all come from there.
    if (judgeAnswer(questions[currentIndex].correctAnswer, answer)) {
      setCorrectCount((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowResult(false);
    } else {
      setCompleted(true);
    }
  };

  const resetQuiz = () => {
    setCurrentIndex(0);
    setSelectedAnswer(null);
    setShowResult(false);
    setCorrectCount(0);
    setCompleted(false);
  };

  if (completed) {
    const percentage = Math.round((correctCount / questions.length) * 100);
    return (
      <View style={styles.container}>
        <View style={styles.completedState}>
          <Ionicons
            name={percentage >= 70 ? 'bulb' : 'code-slash'}
            size={80}
            color={percentage >= 70 ? '#FFD700' : '#4FC3F7'}
          />
          <Text style={styles.completedTitle}>{t('tracing_complete')}</Text>
          <Text style={styles.scoreText}>
            {t('learning_score_line', {
              correct: correctCount,
              total: questions.length,
              percent: percentage,
            })}
          </Text>
          <Text style={styles.encouragementText}>
            {percentage >= 90
              ? `${t('tracing_praise_90')} 🧠`
              : percentage >= 70
              ? `${t('tracing_praise_70')} 🎯`
              : percentage >= 50
              ? `${t('tracing_praise_50')} 💪`
              : `${t('tracing_praise_else')} 🔧`}
          </Text>
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.secondaryButton} onPress={onBack}>
              <Ionicons name="arrow-back" size={20} color="white" />
              <Text style={styles.buttonText}>{t('learning_back')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryButton} onPress={resetQuiz}>
              <Ionicons name="refresh" size={20} color="white" />
              <Text style={styles.buttonText}>{t('learning_try_again')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const currentQuestion = questions[currentIndex];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {`🧠 `}
          {t('learn_mode_compiler_title')}
        </Text>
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

      {usedFallback && (
        <Text style={styles.fallbackNotice}>
          {t('learning_category_fallback')}
        </Text>
      )}

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
      >
        <Animated.View style={[styles.codeCard, { opacity: fadeAnim }]}>
          <View style={styles.codeHeader}>
            <View style={styles.codeHeaderDot} />
            <View
              style={[styles.codeHeaderDot, { backgroundColor: '#FFBD2E' }]}
            />
            <View
              style={[styles.codeHeaderDot, { backgroundColor: '#27C93F' }]}
            />
            <Text style={styles.codeHeaderTitle}>script.js</Text>
          </View>
          <ScrollView
            style={styles.codeContent}
            nestedScrollEnabled={true}
            showsVerticalScrollIndicator={true}
          >
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <Text style={styles.codeText}>{currentQuestion.code}</Text>
            </ScrollView>
          </ScrollView>
        </Animated.View>

        <View style={styles.questionCard}>
          <Ionicons
            name="help-circle"
            size={24}
            color="#4FC3F7"
            style={styles.questionIcon}
          />
          <Text style={styles.questionText}>{currentQuestion.question}</Text>
        </View>

        <View style={styles.answersContainer}>
          {currentQuestion.options.map((option, index) => {
            const isSelected = selectedAnswer === option;
            // Marking uses the same rule as scoring; two rules would let the
            // button shown as correct disagree with the counted answer.
            const isCorrect = judgeAnswer(
              currentQuestion.correctAnswer,
              option,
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
                onPress={() => handleAnswerSelect(option)}
                disabled={showResult}
              >
                <Text style={styles.optionLabel}>
                  {String.fromCharCode(65 + index)}.
                </Text>
                <Text style={[textStyle, styles.optionText]}>{option}</Text>
                {showResult && isCorrect && (
                  <Ionicons name="checkmark-circle" size={22} color="#4CAF50" />
                )}
                {showResult && isSelected && !isCorrect && (
                  <Ionicons name="close-circle" size={22} color="#f44336" />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {showResult && (
          <View style={styles.explanationCard}>
            <Text style={styles.explanationTitle}>
              {selectedAnswer !== null &&
              judgeAnswer(currentQuestion.correctAnswer, selectedAnswer)
                ? `✅ ${t('tracing_correct')}`
                : `❌ ${t('tracing_wrong')}`}
            </Text>
            <Text style={styles.explanationText}>
              {currentQuestion.explanation || t('tracing_default_explanation')}
            </Text>
            <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
              <Text style={styles.nextButtonText}>
                {currentIndex < questions.length - 1
                  ? t('tracing_next')
                  : t('learning_see_results')}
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
    fontSize: 18,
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
    backgroundColor: '#9C27B0',
    borderRadius: 2,
  },
  fallbackNotice: {
    marginHorizontal: 16,
    marginTop: 12,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.85)',
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  codeCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#323232',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  codeHeaderDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF5F56',
  },
  codeHeaderTitle: {
    marginLeft: 10,
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '500',
  },
  codeContent: {
    padding: 16,
    maxHeight: 300,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 14,
    color: '#E0E0E0',
    lineHeight: 22,
  },
  questionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(156, 39, 176, 0.15)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(156, 39, 176, 0.3)',
  },
  questionIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  questionText: {
    flex: 1,
    fontSize: 17,
    color: 'white',
    fontWeight: '600',
    lineHeight: 24,
  },
  answersContainer: {
    gap: 10,
  },
  answerButton: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  optionLabel: {
    color: '#9C27B0',
    fontSize: 16,
    fontWeight: '700',
    marginRight: 12,
    width: 24,
  },
  answerText: {
    fontSize: 15,
    color: 'white',
  },
  optionText: {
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
    backgroundColor: 'rgba(156, 39, 176, 0.1)',
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'rgba(156, 39, 176, 0.3)',
  },
  explanationTitle: {
    fontSize: 17,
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
  nextButton: {
    backgroundColor: '#9C27B0',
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
  completedState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  completedTitle: {
    fontSize: 26,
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
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryButton: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryButton: {
    backgroundColor: '#9C27B0',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default CodeTracing;
