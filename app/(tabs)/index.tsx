import { Explanation } from '@/components/Explanation';
import { ConfidencePrompt } from '@/components/ConfidencePrompt';
import FlashcardCarousel from '@/components/Flashcards';
import { Question } from '@/components/Question';
import { Reader } from '@/components/Reader';
import { EssayReader } from '@/components/EssayReader';
import { useQuiz } from '@/components/Quizprovider';
import { QuizSelection } from '@/components/QuizSelection';
import { SafeAreaLinearGradient } from '@/components/SafeAreaGradient';
import { Entrance } from '@/components/Entrance';
import { Score } from '@/components/Score';
import { QuizTimer } from '@/components/QuizTimer';
import { useGlossary } from '@/components/GlossaryProvider';
import { CategoryEssay, Quiz, QuizQuestion } from '@/components/types';
import type { SRSConfidence } from '@/components/types';
import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useReadAloud } from '@/components/useReadAloud';
import { StreakPet } from '@/components/kids/StreakPet';
import { MultiplicationRangeSheet } from '@/components/kids/MultiplicationRangeSheet';
import {
  useGamification,
  StreakDisplay,
  XPProgress,
} from '@/components/gamification';
import { useLearningTodos } from '@/components/LearningTodosProvider';
import {
  generateMultiplicationQuestions,
  MULTIPLICATION_GENERATOR,
  MultiplicationRange,
} from '@/services/multiplicationProblems';
import {
  answeredCount,
  DEFAULT_ROUND_MINUTES,
  roundDeadline as computeDeadline,
} from '@/services/timedRound';
import type { RoundMode } from '@/services/timedRound';
import {
  gradeForQuizAnswer,
  recordQuizAnswer,
  recordQuizConfidence,
} from '@/services/quizFlowAnswer';
import {
  opensExplanation,
  showsConfidencePrompt,
} from '@/services/reviewConfidence';
import {
  dealAnswers,
  dealQuestions,
  retryQuiz,
  sessionQuestions,
} from '@/services/quizSession';
import type { FinishedEffect } from '@/services/quizSession';
import { useQuizSession } from '@/hooks/useQuizSession';

export default function TabOneScreen() {
  // The round is a value: the screen renders it and dispatches events at it,
  // and decides nothing about what the next question is or what an answer did.
  const { session, dispatch, reset } = useQuizSession();
  // The verdict of the answer just recorded. It is the one fact the explanation
  // panel shows that the session does not hold: the effect of a single answer,
  // cleared when the round advances.
  const [lastAnswerCorrect, setLastAnswerCorrect] = useState<boolean>(false);
  // The confidence the user tapped for the miss just made. Cleared with the
  // verdict, so the next miss starts unasked and the panel gate reads one value.
  const [confidence, setConfidence] = useState<SRSConfidence | undefined>(
    undefined,
  );
  // The card the miss belongs to. The confidence write needs the question's
  // identity and the review it patches was written a tap earlier, so this is
  // held rather than recovered from the session after a re-render.
  const lastReviewedRef = useRef<{
    quizName: string;
    question: QuizQuestion;
  } | null>(null);
  // A ref and not state: a second tap on the confidence row lands inside one
  // frame, before the re-render that would hide the row, and it must not write
  // a second rating for the miss or advance past the panel the first tap just
  // opened. The next answer clears it, so it guards one miss.
  const confidencePickedRef = useRef(false);
  // The once-guard on the advance below: a review gets one, and a re-render of
  // that review cannot ask for a second.
  const advanceRequestedRef = useRef(false);

  const { stopTTS } = useReadAloud();
  const {
    setModalVisible: setGlossaryVisible,
    setSelectedTerm,
    setSearchQuery,
  } = useGlossary();

  // Get quizzes from context
  const {
    setSelectedQuizName,
    showExplanation,
    flashcardsEnabled,
    readerModeEnabled,
    quizzes,
    totalCorrectAnswers,
    setTotalCorrectAnswers,
    totalWrongAnswers,
    setTotalWrongAnswers,
    totalWonGames,
    setTotalWonGames,
    totalLostGames,
    setTotalLostGames,
    timerEnabled,
    timerDuration,
    kidsMode,
    essays,
    getEssayByCategory,
  } = useQuiz();
  const { t } = useTranslation();
  const [showReader, setShowReader] = useState<boolean>(false);

  // Gamification integration
  const { onQuizComplete, onCorrectAnswer } = useGamification();
  const { addWrongAnswer, recordCorrectAnswer, getTodoByQuestion } =
    useLearningTodos();
  const quizStartTime = useRef<number>(Date.now());
  const onQuizCompleteRef = useRef(onQuizComplete);
  const totalWonGamesRef = useRef<number>(totalWonGames);
  // Latest-value refs: the deadline interval must stay mount-stable, and the
  // gamification callbacks change identity on every answer.
  onQuizCompleteRef.current = onQuizComplete;
  totalWonGamesRef.current = totalWonGames;
  const [, setIsRetryMode] = useState<boolean>(false);
  // Track the last quiz name for retry functionality (persists after quiz ends)
  const [lastPlayedQuizName, setLastPlayedQuizName] = useState<string | null>(
    null,
  );
  // Factors used to regenerate the multiplication quiz, and the list entry
  // whose play is waiting on the range sheet.
  const [multiplicationRange, setMultiplicationRange] =
    useState<MultiplicationRange>({ from: 1, to: 10 });
  const [rangeSheetQuiz, setRangeSheetQuiz] = useState<Quiz | null>(null);

  // Essay state
  const [selectedEssay, setSelectedEssay] = useState<CategoryEssay | null>(
    null,
  );

  // Derive which categories have essays (for showing the Read button)
  const categoriesWithEssays = useMemo(
    () => new Set(essays.map((e) => e.category)),
    [essays],
  );

  const roundDeadline = session?.roundDeadline ?? null;
  const roundMinutes = session?.roundMinutes ?? DEFAULT_ROUND_MINUTES;
  // A deadline stays on the session as the record of when it ran out, so the
  // clock stops on the phase rather than on the deadline the screen used to
  // null out.
  const timedRoundRunning =
    roundDeadline !== null && session?.phase !== 'finished';
  // The score screen's denominator: the quiz length in count mode, the questions
  // actually answered in a timed round, which is what `answeredCount` is for.
  const answersAmount =
    session === null
      ? 0
      : session.roundMode === 'timed'
      ? answeredCount(session.score, session.wrong.length)
      : session.questions.length;

  // What a finished round hands the app: the counters, the XP and the score
  // screen. One place for the four ways a round can end, so their records
  // cannot drift apart. The two counters arrive from the caller's closure, so
  // each caller adds to what it read at the moment it dispatched, as before.
  const recordFinished = useCallback(
    (
      effect: FinishedEffect,
      elapsedSeconds: number,
      wonBefore: number,
      lostBefore: number,
    ) => {
      // The flashcard carousel only raises the score screen: no win, no loss,
      // no XP, which is why this reason has no branch.
      if (effect.reason === 'flashcards') return;
      if (effect.reason === 'count-timer') {
        setTotalLostGames(lostBefore + 1);
        setSelectedQuizName(null);
        return;
      }
      if (effect.reason === 'timed-round-end') {
        // An empty round is not a finished round: no XP, no streak, no win, so
        // a child who starts a timer and walks away gains nothing.
        if (effect.attempts > 0) {
          setTotalWonGames(wonBefore + 1);
          onQuizCompleteRef.current(effect.score, effect.total, elapsedSeconds);
        }
        setSelectedQuizName(null);
        return;
      }
      onQuizCompleteRef.current(effect.score, effect.total, elapsedSeconds);
      if (effect.won) {
        setTotalWonGames(wonBefore + 1);
      } else {
        setTotalLostGames(lostBefore + 1);
      }
      setSelectedQuizName(null);
    },
    [setSelectedQuizName, setTotalLostGames, setTotalWonGames],
  );

  const startQuiz = (
    quiz: Quiz,
    range: MultiplicationRange = multiplicationRange,
    round: { mode: RoundMode; minutes: number } = {
      mode: 'count',
      minutes: DEFAULT_ROUND_MINUTES,
    },
  ) => {
    const match = quizzes.find((q: Quiz) => q.name === quiz.name);
    // Generated quizzes (e.g. multiplication tables) get a fresh set of
    // problems on every play instead of reusing the list's placeholder set.
    const selectedQuiz =
      match && match.generator === MULTIPLICATION_GENERATOR
        ? {
            ...match,
            questions: generateMultiplicationQuestions({
              minFactor: range.from,
              maxFactor: range.to,
            }),
          }
        : match;

    setSelectedQuizName(quiz.name);
    setLastPlayedQuizName(quiz.name);
    setLastAnswerCorrect(false);
    setConfidence(undefined);
    lastReviewedRef.current = null;
    // If reader mode is enabled, show the reader instead of the quiz
    setShowReader(readerModeEnabled);

    if (!selectedQuiz) {
      // The list entry this round was asked for is gone, so there is nothing to
      // deal. Clearing the session is what the screen used to do by setting an
      // undefined quiz.
      reset();
      return;
    }

    dispatch({
      type: 'start',
      quiz: selectedQuiz,
      questions: dealQuestions(selectedQuiz),
      deal: (question) => dealAnswers(selectedQuiz, question),
      roundMode: round.mode,
      roundMinutes: round.minutes,
      roundDeadline:
        round.mode === 'timed'
          ? computeDeadline(round.minutes, Date.now())
          : null,
      timerEnabled,
    });
  };

  const handleQuizSelection = (quiz: Quiz) => {
    const match = quizzes.find((q: Quiz) => q.name === quiz.name);
    // Multiplication tables ask for a factor range before generating problems.
    if (match?.generator === MULTIPLICATION_GENERATOR) {
      setRangeSheetQuiz(match);
      return;
    }
    startQuiz(quiz);
  };

  const handleAnswerSelection = (answer: string) => {
    // A new miss, so the tap guard and the advance guard both start over.
    confidencePickedRef.current = false;
    advanceRequestedRef.current = false;
    if (session === null) return;
    const transition = dispatch({ type: 'answer', answer });
    if (transition.effect.kind !== 'answered') return;

    const { correct, ref, source } = transition.effect;
    setLastAnswerCorrect(correct);
    lastReviewedRef.current = { quizName: ref.quizName, question: source };
    if (correct) {
      setTotalCorrectAnswers(totalCorrectAnswers + 1);
      // Award XP for correct answer
      onCorrectAnswer();

      // Check if this was a learning todo question and record correct answer
      const todoItem = getTodoByQuestion(source.question);
      if (todoItem) {
        recordCorrectAnswer(todoItem.id);
      }
    } else {
      setTotalWrongAnswers(totalWrongAnswers + 1);

      // Add to learning todos (persistent)
      addWrongAnswer(
        source.question,
        source.answer,
        answer,
        ref.quizName,
        source.explanation,
      );
    }
    // One answer, one review. The card fires this once per tap and the call
    // never rejects, so nothing here waits for the schedule to be written.
    void recordQuizAnswer(ref.quizName, source, gradeForQuizAnswer(correct));
  };

  // A miss was rated. The rating is written onto the review that answer
  // already recorded, and the panel gate decides what happens next: no panel
  // means nothing is left to read, so the advance effect moves on.
  const handleConfidencePick = (picked: SRSConfidence) => {
    // One tap, one rating. The row stays mounted under a Sure miss's panel, so
    // an unguarded second tap would land here again.
    if (confidencePickedRef.current) return;
    confidencePickedRef.current = true;
    setConfidence(picked);
    const reviewed = lastReviewedRef.current;
    if (reviewed !== null) {
      void recordQuizConfidence(reviewed.quizName, reviewed.question, picked);
    }
  };

  const handleBack = () => {
    stopTTS();

    reset();
    setSelectedQuizName(null);
    setLastAnswerCorrect(false);
    setConfidence(undefined);
    lastReviewedRef.current = null;
    setShowReader(false);
    setIsRetryMode(false);
    setSelectedEssay(null);
  };

  // Handle time up - end the quiz
  const handleTimeUp = () => {
    const transition = dispatch({ type: 'timeUp' });
    if (transition.effect.kind === 'finished') {
      recordFinished(transition.effect, 0, totalWonGames, totalLostGames);
    }
  };

  // End a timed round: a finished round, not a loss (D1). Reachable only from
  // the deadline interval below and the deadline QuizTimer.
  const handleTimedRoundEnd = useCallback(() => {
    const transition = dispatch({ type: 'tick', now: Date.now() });
    if (transition.effect.kind === 'finished') {
      recordFinished(
        transition.effect,
        // A timed round reports the length it ran for, not the seconds spent.
        roundMinutes * 60,
        totalWonGamesRef.current,
        totalLostGames,
      );
    }
  }, [dispatch, recordFinished, roundMinutes, totalLostGames]);

  // A timed round ends when its deadline passes. QuizTimer re-renders itself
  // once a second in deadline mode, so the screen only has to watch for the
  // end. Skipped while the reader is open: nobody played for that score screen.
  useEffect(() => {
    if (!timedRoundRunning || showReader) return;
    const interval = setInterval(() => {
      handleTimedRoundEnd();
    }, 1000);
    return () => clearInterval(interval);
  }, [timedRoundRunning, showReader, handleTimedRoundEnd]);

  const handleNext = () => {
    setLastAnswerCorrect(false);
    setConfidence(undefined);
    lastReviewedRef.current = null;
    if (session === null) return;
    const transition = dispatch({
      type: 'advance',
      deal: (question) => dealAnswers(session.quiz, question),
      append:
        session.roundMode === 'timed'
          ? () =>
              sessionQuestions(
                session.quiz.name,
                generateMultiplicationQuestions({
                  minFactor: multiplicationRange.from,
                  maxFactor: multiplicationRange.to,
                }),
                session.questions.length,
              )
          : undefined,
    });
    if (transition.effect.kind === 'finished') {
      recordFinished(
        transition.effect,
        Math.round((Date.now() - quizStartTime.current) / 1000),
        totalWonGames,
        totalLostGames,
      );
    }
  };

  // The one advance for a review. `handleNext` is what moves the round, and
  // this decides when it is owed: the reviewing phase is on screen, neither the
  // panel nor the confidence row has a claim on it, and this review has not
  // already asked. A correct answer with the setting off, a guessed or unsure
  // miss, and a panel unmounted from inside by turning the setting off all come
  // out here, which is why the answer handler no longer advances itself.
  //
  // Running after the commit rather than inline in the handler is still safe
  // for the score: `handleNext` dispatches at the session's own ref, so the
  // advance sees the score the answer just recorded, not the one on the last
  // render.
  useEffect(() => {
    if (session === null || session.phase !== 'reviewing') return;
    if (advanceRequestedRef.current) return;
    if (opensExplanation(showExplanation, lastAnswerCorrect, confidence)) {
      return;
    }
    if (
      showsConfidencePrompt(
        lastAnswerCorrect,
        session.roundDeadline !== null,
        confidence,
      )
    ) {
      return;
    }
    // One advance per review, and the next answer clears it, so a re-render of
    // this review cannot move the round twice.
    advanceRequestedRef.current = true;
    handleNext();
    // `handleNext` changes identity on every render, so this effect is asked
    // again on each one; the three guards above are what keep that from moving
    // the round.
  }, [session, showExplanation, lastAnswerCorrect, confidence, handleNext]);

  const handleFinishFlashcards = () => {
    dispatch({ type: 'finish' });
  };

  // Handle retry of wrong answers
  const handleRetryWrongAnswers = () => {
    if (session === null || session.wrong.length === 0) return;

    // A retry is a new round, so nothing carried from the round that just ended
    // may decide its first miss: the verdict, the rating the last round may
    // have taken on the way out, and the card that rating belongs to.
    setLastAnswerCorrect(false);
    setConfidence(undefined);
    lastReviewedRef.current = null;

    // A retry is a fixed list of missed sums from the quiz that was last played:
    // `selectedQuizName` is null by now, so the name carries the identity.
    const retried = retryQuiz(session.wrong, quizzes, lastPlayedQuizName);
    setIsRetryMode(true);

    if (!retried) {
      // The bank is gone, so there is nothing to retry. Clearing the session is
      // the half-cleared state the screen used to leave behind, which showed the
      // selection screen.
      reset();
      setSelectedQuizName(null);
      return;
    }

    dispatch({
      type: 'retry',
      quiz: retried,
      questions: dealQuestions(retried),
      deal: (question) => dealAnswers(retried, question),
    });
    setSelectedQuizName(retried.name);
  };

  const quizQuestions = (session?.questions ?? []).map((question, index) => {
    return {
      id: index.toString(),
      question: question.ref.text || '',
      answers: question.source.answers || [],
      correctAnswer: question.source.answer || '',
      explanation: question.source.explanation || '',
    };
  });

  return (
    <View style={styles.outerContainer}>
      <SafeAreaLinearGradient
        colors={['rgb(63, 82, 108)', 'rgb(29, 40, 54)']}
        style={styles.safeArea}
      >
        <View style={styles.container}>
          {session === null && !selectedEssay && (
            <>
              {/* Gamification Header - Streak and XP */}
              <View style={styles.gamificationHeader}>
                <StreakDisplay size="small" showLabel />
                <XPProgress size="compact" style={styles.xpProgressCompact} />
              </View>

              {/* Kids Mode: Streak Pet */}
              {kidsMode && <StreakPet size="medium" showLabel />}

              {/* Glossary Button */}
              <Entrance index={0} style={styles.topRow}>
                <TouchableOpacity
                  style={styles.glossaryButton}
                  onPress={() => {
                    setSearchQuery('');
                    setSelectedTerm(null);
                    setGlossaryVisible(true);
                  }}
                  accessibilityLabel={t('quiz_open_glossary')}
                >
                  <Ionicons name="book-outline" size={18} color="white" />
                  <Text style={styles.glossaryButtonText}>
                    {t('quiz_glossary')}
                  </Text>
                </TouchableOpacity>
              </Entrance>
            </>
          )}
          {session === null && !selectedEssay && (
            <QuizSelection
              quizzes={quizzes}
              handleQuizSelection={handleQuizSelection}
              // Continues the sequence: the multiplayer button, then each
              // category, slide in after the glossary button.
              entranceIndex={1}
              onReadEssay={(category) => {
                const essay = getEssayByCategory(category);
                if (essay) setSelectedEssay(essay);
              }}
              categoriesWithEssays={categoriesWithEssays}
              labelFor={(quiz) =>
                quiz.generator === MULTIPLICATION_GENERATOR
                  ? t('multiplication_quiz_label_range', {
                      from: multiplicationRange.from,
                      to: multiplicationRange.to,
                    })
                  : quiz.name
              }
            />
          )}

          {/* Show Essay Reader */}
          {selectedEssay && session === null && (
            <EssayReader
              essay={selectedEssay}
              onBack={() => setSelectedEssay(null)}
              onStartQuiz={() => {
                // Find the first quiz in this category and start it
                const firstQuiz = quizzes.find(
                  (q: Quiz) => q.category === selectedEssay.category,
                );
                setSelectedEssay(null);
                if (firstQuiz) handleQuizSelection(firstQuiz);
              }}
            />
          )}

          {/* Show Reader when reader mode is enabled and a quiz is selected */}
          {session !== null && showReader && session.phase !== 'finished' && (
            <Reader quiz={session.quiz} onBack={handleBack} />
          )}

          {opensExplanation(showExplanation, lastAnswerCorrect, confidence) &&
            session !== null &&
            session.phase === 'reviewing' &&
            !showReader && (
              <Explanation
                answerIsCorrect={lastAnswerCorrect}
                explanation={
                  session.questions[session.index].source.explanation
                }
                currentQuestionIndex={session.index}
                selectedQuizAnswersAmount={answersAmount}
                handleNext={handleNext}
                showTotal={session.roundMode !== 'timed'}
              />
            )}

          {/* How sure the miss was. Asked in the reviewing phase only, and only
              after a wrong answer, so the three ratings never reach a correct
              one. It stacks under the panel when the panel is open, which is
              the Sure miss: the rating that opened it is still visible, and
              the panel's own Next is what advances. A timed round skips it: the
              clock ends that round and must not wait for a tap. */}
          {session !== null &&
            session.phase === 'reviewing' &&
            !showReader &&
            showsConfidencePrompt(
              lastAnswerCorrect,
              session.roundDeadline !== null,
              confidence,
            ) && <ConfidencePrompt onPick={handleConfidencePick} />}

          {session !== null && session.phase !== 'reviewing' && !showReader && (
            <>
              {/* Quiz Timer: a timed round owns the clock, count mode keeps the
                  global timer. */}
              {session.roundMode === 'timed' &&
                session.roundDeadline !== null &&
                session.phase !== 'finished' && (
                  <QuizTimer
                    durationMinutes={session.roundMinutes}
                    onTimeUp={handleTimedRoundEnd}
                    isActive
                    deadline={session.roundDeadline}
                  />
                )}
              {timerEnabled && session.roundMode === 'count' && (
                <QuizTimer
                  durationMinutes={timerDuration}
                  onTimeUp={handleTimeUp}
                  isActive={session.timerActive}
                />
              )}
              {flashcardsEnabled &&
                session.quiz.inputMode !== 'text' &&
                session.phase !== 'finished' && (
                  <FlashcardCarousel
                    questions={quizQuestions}
                    handlerOnfinish={handleFinishFlashcards}
                    itemWidth={400}
                  />
                )}
              {(!flashcardsEnabled || session.quiz.inputMode === 'text') &&
                session.phase !== 'finished' && (
                  <Question
                    question={session.questions[session.index]?.ref.text || ''}
                    correctAnswer={
                      session.questions[session.index]?.source.answer || ''
                    }
                    answers={session.answers}
                    currentQuestionIndex={session.index}
                    selectedQuizAnswersAmount={answersAmount}
                    handleAnswerSelection={handleAnswerSelection}
                    forceTextInput={session.quiz.inputMode === 'text'}
                    showTotal={session.roundMode !== 'timed'}
                  />
                )}
            </>
          )}

          {session !== null && session.phase === 'finished' && (
            <Score
              score={session.score}
              selectedQuizAnswersAmount={answersAmount}
              timeExpired={session.timeExpired}
              wrongAnswerCount={session.wrong.length}
              onRetryWrongAnswers={
                session.wrong.length > 0 ? handleRetryWrongAnswers : undefined
              }
            />
          )}
        </View>
        {session !== null && !showReader && (
          <View style={styles.bottomBar}>
            <TouchableOpacity onPress={handleBack} style={{ marginLeft: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="arrow-back"
                  size={35}
                  color="white"
                  style={{ marginRight: 6 }}
                />
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.glossaryButtonSmall}
              onPress={() => {
                setSearchQuery('');
                setSelectedTerm(null);
                setGlossaryVisible(true);
              }}
              accessibilityLabel={t('quiz_open_glossary')}
            >
              <Ionicons name="book-outline" size={18} color="white" />
              <Text style={styles.glossaryButtonSmallText}>
                {t('quiz_glossary')}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaLinearGradient>
      {rangeSheetQuiz !== null && (
        <MultiplicationRangeSheet
          initialFrom={multiplicationRange.from}
          initialTo={multiplicationRange.to}
          onCancel={() => setRangeSheetQuiz(null)}
          onConfirm={({ from, to, mode, minutes }) => {
            const quiz = rangeSheetQuiz;
            setMultiplicationRange({ from, to });
            setRangeSheetQuiz(null);
            if (quiz) startQuiz(quiz, { from, to }, { mode, minutes });
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  quizTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: 'rgb(183, 183, 183)',
  },
  outerContainer: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
    overflow: 'visible',
  },
  safeArea: {
    flex: 1,
    maxWidth: 550,
    width: '100%',
    borderLeftColor: 'rgb(129, 129, 129)',
    borderRightColor: 'rgb(141, 141, 141)',
    borderTopColor: 'rgb(26, 26, 26)',
    borderBottomColor: 'rgb(26, 26, 26)',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    overflow: 'visible',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  container: {
    padding: 20,
    flex: 1,
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'transparent',
    overflow: 'visible',
  },
  button: {
    backgroundColor: 'rgb(86, 92, 99)',
    padding: 16,
    borderRadius: 8,
    marginVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  gamificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
    marginHorizontal: 8,
  },
  xpProgressCompact: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  glossaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(100, 180, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(100, 180, 255, 0.3)',
    marginRight: 8,
    marginTop: 2,
  },
  glossaryButtonText: {
    color: 'rgb(100, 200, 255)',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 90,
  },
  glossaryButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(100, 180, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(100, 180, 255, 0.3)',
    marginRight: 18,
  },
  glossaryButtonSmallText: {
    color: 'rgb(100, 200, 255)',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 5,
  },
});
