/**
 * SRSManager - Spaced Repetition System using SM-2 algorithm
 * Tracks question performance and schedules reviews based on forgetting curve
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SRSConfidence, SRSQuestionData, QuizQuestion } from '../types';
import {
  anchorProbeToLastReview,
  answerProbe,
  isProbeDue,
  probeFields,
  scheduleFirstProbe,
} from '../../services/recallProbe';

const SRS_STORAGE_KEY = '@quizzy_srs_data';
const DEFAULT_EASE_FACTOR = 2.5;
const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 5;
const RETRY_SUFFIX = ' (Retry)';
const LEGACY_GRADE_SOURCE = 'legacy-binary';
const LEGACY_LAPSE_GRADE = 2;
// The migration's own inferred success. It is not one of the grades below
// because it was never measured, and keeping the old value means no stored row
// changes meaning when the vocabulary moves.
const LEGACY_SURVIVED_GRADE = 4;

/**
 * The three grades a measured review can carry: Again, Hard and Good. A wrong
 * answer is Again, and a correct one asks how hard the recall was. The
 * `ReviewGrade` union sits on the quiz seam rather than on `recordAnswer`,
 * because the migration passes its own inferred grade and the probe suites pass
 * plain numbers.
 */
export const GRADE_AGAIN = 2;
export const GRADE_HARD = 3;
export const GRADE_GOOD = 5;
export type ReviewGrade =
  | typeof GRADE_AGAIN
  | typeof GRADE_HARD
  | typeof GRADE_GOOD;

export interface SRSReviewQuestion {
  questionId: string;
  quizName: string;
  question: string;
  answers: { answer: string }[];
  correctAnswer: string;
  explanation: string;
  srsData: SRSQuestionData;
}

/** A lookup hit, plus the key the row was stored under if it predates D2. */
export interface SRSRecordLookup {
  record: SRSQuestionData;
  legacyKey?: string;
}

/** A due probe, marked with the stage its eyebrow names. */
export interface RecallProbeQuestion extends SRSReviewQuestion {
  stage: 1 | 2;
}

/** 32-bit hash of a string, in the shape the app has always used. */
const hashId = (normalized: string): string => {
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return `q_${Math.abs(hash).toString(36)}`;
};

/**
 * A retry round names its quiz `"<name> (Retry)"` and is built from the
 * previous retry while retrying a retry, so the suffix has to come off as many
 * times as it went on: a retry has to update the base card, not fork it.
 */
export const stripRetrySuffix = (quizName: string): string => {
  let name = quizName;
  while (name.endsWith(RETRY_SUFFIX)) {
    name = name.slice(0, -RETRY_SUFFIX.length);
  }
  return name;
};

/**
 * A card is the whole item, not its first 50 characters: hashing the truncated
 * question forked the card whenever an author finished a sentence, which
 * silently restarted the schedule of a question nobody had changed.
 */
export const generateQuestionId = (
  quizName: string,
  questionText: string,
  correctAnswer: string,
): string =>
  hashId(
    `${stripRetrySuffix(
      quizName,
    ).trim()}::${questionText.trim()}::${correctAnswer.trim()}`,
  );

/**
 * The pre-D2 id, kept so a row written before this effort is still found and
 * adopted rather than counted as an orphan that never comes due again.
 */
export const generateLegacyQuestionId = (
  quizName: string,
  questionText: string,
): string => hashId(`${quizName}::${questionText.substring(0, 50)}`);

/**
 * Resolve a live question to its row. The new id is tried first; then the old
 * hash of the base name and of the raw name, because a retry round wrote the
 * suffixed hash. A legacy hit is reported with the id it should now carry so
 * the caller can re-key it instead of leaving a duplicate behind.
 */
export const findSRSRecord = (
  allSRSData: Record<string, SRSQuestionData>,
  quizName: string,
  questionText: string,
  correctAnswer: string,
): SRSRecordLookup | null => {
  const questionId = generateQuestionId(quizName, questionText, correctAnswer);
  if (allSRSData[questionId]) {
    return { record: allSRSData[questionId] };
  }

  const legacyKeys = [
    generateLegacyQuestionId(stripRetrySuffix(quizName), questionText),
    generateLegacyQuestionId(quizName, questionText),
  ];
  for (const legacyKey of legacyKeys) {
    const row = allSRSData[legacyKey];
    if (row) {
      return { record: { ...row, questionId }, legacyKey };
    }
  }
  return null;
};

/**
 * The three numeric fields in the shape the scheduler can use. Shared by both
 * branches of `migrateSRSRecord` because a stored NaN is written to disk as
 * `null`, which leaves a stamped row as unreadable as a legacy one.
 */
const repairSchedule = (row: Record<string, unknown>) => {
  const storedEase = row.easeFactor;
  return {
    interval:
      typeof row.interval === 'number' &&
      Number.isFinite(row.interval) &&
      row.interval >= 0
        ? row.interval
        : 0,
    repetitions:
      typeof row.repetitions === 'number' &&
      Number.isInteger(row.repetitions) &&
      row.repetitions >= 0
        ? row.repetitions
        : 0,
    easeFactor: Math.min(
      MAX_EASE_FACTOR,
      Math.max(
        MIN_EASE_FACTOR,
        typeof storedEase === 'number' && Number.isFinite(storedEase)
          ? storedEase
          : DEFAULT_EASE_FACTOR,
      ),
    ),
  };
};

/**
 * Convert one stored row to the versioned shape.
 *
 * A row with no usable due date is the only thing dropped, because there is no
 * honest schedule to invent for it; every other field is repaired, since losing
 * an interval the user earned is worse than a slightly conservative guess.
 */
export const migrateSRSRecord = (
  key: string,
  value: unknown,
): SRSQuestionData | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const row = value as Record<string, unknown>;
  const { nextReviewDate } = row;
  if (
    typeof nextReviewDate !== 'number' ||
    !Number.isFinite(nextReviewDate) ||
    nextReviewDate <= 0
  ) {
    return null;
  }

  const { interval, repetitions, easeFactor } = repairSchedule(row);

  if (
    typeof row.v === 'number' &&
    (row.v >= 2 || row.gradeSource === LEGACY_GRADE_SOURCE)
  ) {
    // The numbers are repaired here too, not only while converting a legacy
    // row: `JSON.stringify` writes a NaN as `null`, so a row the graded
    // scheduler stamped can arrive with an interval no arithmetic can use, and
    // `v: 2` then kept it out of the repair for good. Every repaired value is
    // already in its repaired form, so a second run returns the same row.
    return { ...(row as SRSQuestionData), interval, repetitions, easeFactor };
  }

  // The old writer only knew right from wrong, so the exact grade is not
  // recoverable: a surviving interval is the only evidence of recall, and
  // everything else is treated as a lapse that comes back soon. `gradeSource`
  // says the value is inferred, so a report never presents it as measured.
  const grade =
    repetitions > 0 && interval > 0
      ? LEGACY_SURVIVED_GRADE
      : LEGACY_LAPSE_GRADE;

  return {
    questionId:
      typeof row.questionId === 'string' && row.questionId
        ? row.questionId
        : key,
    quizName: typeof row.quizName === 'string' ? row.quizName : '',
    nextReviewDate,
    interval,
    easeFactor,
    repetitions,
    v: 1,
    grade,
    gradeSource: LEGACY_GRADE_SOURCE,
  };
};

/**
 * Migrate a whole parsed blob. A blob that is not a plain object (`null`, an
 * array, a number) is refused before any field read, because indexing into it
 * used to throw outside the loader's try block and reject `recordAnswer`.
 */
export const migrateSRSMap = (
  raw: unknown,
): {
  data: Record<string, SRSQuestionData>;
  migrated: number;
  dropped: number;
} => {
  const data: Record<string, SRSQuestionData> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { data, migrated: 0, dropped: 0 };
  }

  let migrated = 0;
  let dropped = 0;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const record = migrateSRSRecord(key, value);
    if (!record) {
      dropped += 1;
      continue;
    }
    data[key] = record;
    // A row that carried no `v` was stamped by this pass; the old writer could
    // not emit the field, so its absence is what identifies a converted row.
    if (typeof (value as { v?: unknown }).v !== 'number') {
      migrated += 1;
    }
  }
  return { data, migrated, dropped };
};

/**
 * Load all SRS data from storage, in the versioned shape.
 */
export const loadSRSData = async (): Promise<
  Record<string, SRSQuestionData>
> => {
  let raw: unknown;
  try {
    const stored = await AsyncStorage.getItem(SRS_STORAGE_KEY);
    if (!stored) {
      return {};
    }
    raw = JSON.parse(stored);
  } catch (error) {
    console.error('Failed to load SRS data:', error);
    return {};
  }

  const { data, migrated, dropped } = migrateSRSMap(raw);
  if (migrated + dropped > 0) {
    // One line per load, so a device log can tell "nothing stored" from
    // "everything was garbage" without a line per card.
    console.warn(`SRS data migrated: ${migrated} stamped, ${dropped} dropped`);
  }
  return data;
};

/**
 * Save SRS data to storage
 */
export const saveSRSData = async (
  data: Record<string, SRSQuestionData>,
): Promise<void> => {
  try {
    await AsyncStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('Failed to save SRS data:', error);
  }
};

/**
 * Get or create SRS data for a question
 */
export const getQuestionSRSData = (
  allSRSData: Record<string, SRSQuestionData>,
  quizName: string,
  questionText: string,
  correctAnswer: string,
): SRSQuestionData => {
  const found = findSRSRecord(
    allSRSData,
    quizName,
    questionText,
    correctAnswer,
  );
  if (found) {
    return found.record;
  }

  // Create new SRS data - question is due immediately for first review
  return {
    questionId: generateQuestionId(quizName, questionText, correctAnswer),
    quizName,
    nextReviewDate: Date.now(),
    interval: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    repetitions: 0,
    v: 2,
    grade: 0,
  };
};

/**
 * SM-2 Algorithm: Calculate next review interval based on performance
 * @param srsData Current SRS data for the question
 * @param quality Score 0-5 (0-2 = incorrect/forgot, 3 = correct with difficulty, 4-5 = easy)
 * @param now The clock reading, defaulted so every existing caller and test is
 * unchanged; `doRecordAnswer` passes the one read it already took so the
 * schedule and the probe count from the same instant.
 */
export const calculateNextReview = (
  srsData: SRSQuestionData,
  quality: number, // 0-5 scale
  now: number = Date.now(),
): SRSQuestionData => {
  let { interval, easeFactor, repetitions } = srsData;

  // Clamp quality to 0-5
  quality = Math.max(0, Math.min(5, quality));

  if (quality < 3) {
    // Failed - reset to beginning
    repetitions = 0;
    interval = 0; // Review in 10 minutes, applied to nextReviewDate below
  } else {
    // Success - apply SM-2
    if (repetitions === 0) {
      interval = 1; // 1 day
    } else if (repetitions === 1) {
      interval = 6; // 6 days
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  }

  // Update ease factor
  easeFactor =
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Math.max(MIN_EASE_FACTOR, easeFactor);

  // Calculate next review date
  const nextReviewDate =
    quality < 3
      ? now + 10 * 60 * 1000 // 10 minutes for failed
      : now + interval * 24 * 60 * 60 * 1000; // interval in days

  // Spelled out rather than a spread of `srsData`: `gradeSource` must not
  // survive here, or an inferred legacy grade would be reported as one the user
  // just produced. The probe fields go through `probeFields` instead, because an
  // absent probe field has to stay absent rather than arrive as `undefined` and
  // put a probe key on every card in the app.
  return {
    questionId: srsData.questionId,
    quizName: srsData.quizName,
    nextReviewDate,
    interval,
    easeFactor,
    repetitions,
    v: 2,
    grade: quality,
    ...probeFields(srsData),
  };
};

/**
 * Get questions due for review (for daily warmup)
 * @param quizzes All available quizzes
 * @param maxQuestions Maximum number of questions to return
 */
export const getDueQuestions = async (
  quizzes: { name: string; questions: QuizQuestion[] }[],
  maxQuestions: number = 10,
): Promise<SRSReviewQuestion[]> => {
  const now = Date.now();
  const allSRSData = await loadSRSData();
  const dueQuestions: SRSReviewQuestion[] = [];

  // First, collect all questions that have SRS data and are due
  for (const quiz of quizzes) {
    for (const question of quiz.questions) {
      // Resolved through the lookup, not the bare id: a row written before the
      // id changed still has to be visible to the warmup.
      const found = findSRSRecord(
        allSRSData,
        quiz.name,
        question.question,
        question.answer,
      );

      if (found && found.record.nextReviewDate <= now) {
        dueQuestions.push({
          questionId: found.record.questionId,
          quizName: quiz.name,
          question: question.question,
          answers: question.answers,
          correctAnswer: question.answer,
          explanation: question.explanation,
          srsData: found.record,
        });
      }
    }
  }

  // If we don't have enough due questions, add some new ones
  if (dueQuestions.length < maxQuestions) {
    const existingIds = new Set(dueQuestions.map((q) => q.questionId));

    // Add questions that haven't been seen yet
    for (const quiz of quizzes) {
      if (dueQuestions.length >= maxQuestions) break;

      for (const question of quiz.questions) {
        if (dueQuestions.length >= maxQuestions) break;

        const questionId = generateQuestionId(
          quiz.name,
          question.question,
          question.answer,
        );
        const stored = findSRSRecord(
          allSRSData,
          quiz.name,
          question.question,
          question.answer,
        );

        if (!stored && !existingIds.has(questionId)) {
          const newSRSData = getQuestionSRSData(
            {},
            quiz.name,
            question.question,
            question.answer,
          );
          dueQuestions.push({
            questionId,
            quizName: quiz.name,
            question: question.question,
            answers: question.answers,
            correctAnswer: question.answer,
            explanation: question.explanation,
            srsData: newSRSData,
          });
          existingIds.add(questionId);
        }
      }
    }
  }

  // Sort by urgency (most overdue first) and limit
  dueQuestions.sort(
    (a, b) => a.srsData.nextReviewDate - b.srsData.nextReviewDate,
  );

  return dueQuestions.slice(0, maxQuestions);
};

/**
 * Probe-due items a live quiz still carries, at most `max`.
 *
 * A probe whose quiz or question was deleted has no live item, so it cannot
 * enter a run, and it does not enter the run's count either: the count is this
 * list's own length.
 */
export const getDueProbes = async (
  quizzes: { name: string; questions: QuizQuestion[] }[],
  now: number = Date.now(),
  max: number = 10,
): Promise<RecallProbeQuestion[]> => {
  const allSRSData = await loadSRSData();
  const dueProbes: RecallProbeQuestion[] = [];
  // Two identical questions in one quiz resolve to one card, and asking both
  // would spend both probe stages on a single question. First occurrence wins,
  // which is also the order the quiz itself presents.
  const seen = new Set<string>();

  for (const quiz of quizzes) {
    for (const question of quiz.questions) {
      const found = findSRSRecord(
        allSRSData,
        quiz.name,
        question.question,
        question.answer,
      );
      if (!found || !isProbeDue(found.record, now)) continue;
      if (seen.has(found.record.questionId)) continue;
      seen.add(found.record.questionId);

      dueProbes.push({
        questionId: found.record.questionId,
        quizName: quiz.name,
        question: question.question,
        answers: question.answers,
        correctAnswer: question.answer,
        explanation: question.explanation,
        srsData: found.record,
        stage: found.record.probeStage === 2 ? 2 : 1,
      });
    }
  }

  // Most overdue first, so a run of `max` items is the oldest half of a backlog.
  dueProbes.sort(
    (a, b) => (a.srsData.probeDueAt ?? 0) - (b.srsData.probeDueAt ?? 0),
  );
  return dueProbes.slice(0, max);
};

const doRecordAnswer = async (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  grade: number,
): Promise<void> => {
  const allSRSData = await loadSRSData();
  const found = findSRSRecord(
    allSRSData,
    quizName,
    questionText,
    correctAnswer,
  );
  const srsData = getQuestionSRSData(
    allSRSData,
    quizName,
    questionText,
    correctAnswer,
  );

  const now = Date.now();
  const reviewed = calculateNextReview(srsData, grade, now);
  // A probe is anchored by the first correct answer, so a card a user has just
  // failed is not newly probed: there is nothing retained to check yet.
  const anchored = grade >= 3 ? scheduleFirstProbe(reviewed, now) : reviewed;
  // Every review, lapse included, shows the answer, so a pending probe moves a
  // week past it. Without this the day-7 warmup and the day-7 probe landed on
  // the same instant and the check measured seconds rather than a week.
  const updatedSRSData = anchorProbeToLastReview(anchored, now);
  allSRSData[updatedSRSData.questionId] = updatedSRSData;

  // The new id carries the schedule now, so the old key has to go or the same
  // card is counted twice and the stale row never comes due again.
  if (found?.legacyKey && found.legacyKey !== updatedSRSData.questionId) {
    delete allSRSData[found.legacyKey];
  }

  await saveSRSData(allSRSData);
};

// Two overlapping answers used to load the same map and let the second write
// drop the first. Chaining the writes keeps every answer, and the chain keeps
// running after a failure so one rejected write cannot block the rest.
let writeQueue: Promise<void> = Promise.resolve();

/**
 * Record an answer and update SRS data
 * @param quizName Name of the quiz
 * @param questionText The question text
 * @param correctAnswer The correct answer, part of the card's identity
 * @param grade SM-2 score 0-5 the answer earns
 */
export const recordAnswer = (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  grade: number,
): Promise<void> => {
  const run = () =>
    doRecordAnswer(quizName, questionText, correctAnswer, grade);
  writeQueue = writeQueue.then(run, run);
  return writeQueue;
};

/**
 * Answer one probe and store it.
 *
 * Deliberately not routed through `calculateNextReview`: a probe answer is an
 * observation of the card, so this spreads the row it found and changes only
 * the probe fields. Routing it through the scheduler would let a missed probe
 * reset an interval the user earned, which is the coupling D4 rejects.
 *
 * A record that a settings reset removed mid-run leaves nothing to write, so it
 * returns rather than re-creating a card from a question the user is no longer
 * being reviewed on.
 */
const doRecordProbeAnswer = async (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  correct: boolean,
): Promise<void> => {
  const allSRSData = await loadSRSData();
  const found = findSRSRecord(
    allSRSData,
    quizName,
    questionText,
    correctAnswer,
  );
  if (!found) return;

  const updatedSRSData = answerProbe(found.record, correct, Date.now());
  allSRSData[updatedSRSData.questionId] = updatedSRSData;

  // Same adoption as a review answer: the row now lives under the new id, and
  // leaving the old key behind would count the card twice.
  if (found.legacyKey && found.legacyKey !== updatedSRSData.questionId) {
    delete allSRSData[found.legacyKey];
  }

  await saveSRSData(allSRSData);
};

/**
 * Record one probe answer. Never reschedules the card.
 * @param quizName Name of the quiz
 * @param questionText The question text
 * @param correctAnswer The correct answer, part of the card's identity
 * @param correct Whether the probe was answered right, judged by `judgeAnswer`
 */
export const recordProbeAnswer = (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  correct: boolean,
): Promise<void> => {
  const run = () =>
    doRecordProbeAnswer(quizName, questionText, correctAnswer, correct);
  writeQueue = writeQueue.then(run, run);
  return writeQueue;
};

/**
 * Write how sure the user was onto the review that already exists.
 *
 * Deliberately not routed through `calculateNextReview`: the review ran when the
 * answer landed, so this spreads the row it found and changes one field. A
 * record that a settings reset removed mid-round leaves nothing to write, so it
 * returns rather than re-creating a card from a question nobody is being
 * reviewed on.
 */
const doRecordConfidence = async (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  confidence: SRSConfidence,
): Promise<void> => {
  const allSRSData = await loadSRSData();
  const found = findSRSRecord(
    allSRSData,
    quizName,
    questionText,
    correctAnswer,
  );
  if (!found) return;

  // `v: 2` for the same reason the review write stamps it: if the review write
  // before this one was lost and a row written before the graded scheduler is
  // still stored, spreading it would save `v: 1` with a confidence on it, and
  // the loader keeps that shape for good. The schedule itself is untouched.
  allSRSData[found.record.questionId] = {
    ...found.record,
    v: 2,
    confidence,
  };

  // Same adoption as a review answer, so a confidence tap on a row written
  // before D2 cannot leave a duplicate behind.
  if (found.legacyKey && found.legacyKey !== found.record.questionId) {
    delete allSRSData[found.legacyKey];
  }

  await saveSRSData(allSRSData);
};

/**
 * Record one confidence rating. Never reschedules the card.
 * @param quizName Name of the quiz
 * @param questionText The question text
 * @param correctAnswer The correct answer, part of the card's identity
 * @param confidence 1 = guessed, 2 = unsure, 3 = sure
 */
export const recordConfidence = (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  confidence: SRSConfidence,
): Promise<void> => {
  const run = () =>
    doRecordConfidence(quizName, questionText, correctAnswer, confidence);
  writeQueue = writeQueue.then(run, run);
  return writeQueue;
};

/**
 * Get statistics about SRS progress
 */
export const getSRSStats = async (): Promise<{
  totalTracked: number;
  dueToday: number;
  masteredCount: number;
}> => {
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const allSRSData = await loadSRSData();
  const values = Object.values(allSRSData);

  return {
    totalTracked: values.length,
    dueToday: values.filter((q) => q.nextReviewDate <= endOfDay.getTime())
      .length,
    masteredCount: values.filter((q) => q.interval >= 21).length, // 21+ days interval = "mastered"
  };
};
