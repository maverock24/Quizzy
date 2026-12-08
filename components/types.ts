export type Quiz = {
  name: string;
  category?: string;
  image?: string;
  questions: QuizQuestion[];
  noShuffle?: boolean; // If true, questions will be shown in order (useful for tutorials/experiments)
  // When set, the quiz's questions are generated fresh every time it starts.
  generator?: 'multiplication';
  // Force typed answers instead of the multiple-choice buttons.
  inputMode?: 'choice' | 'text';
};

export type Answer = {
  answer: string;
};

export type QuizQuestion = {
  question: string;
  answers: Answer[];
  answer: string;
  explanation: string;
};

// ======== Enhanced Learning Types ========

// Parsons Problems - drag & drop code ordering
export type ParsonsLine = { id: string; code: string; indent: number };
export type ParsonsProblem = {
  id: string;
  title: string;
  description: string;
  scrambledLines: ParsonsLine[];
  correctOrder: string[]; // array of line IDs in correct sequence
};

// Code Tracing - "What will this output?"
export type CodeTracingQuestion = {
  id: string;
  code: string;
  question: string;
  correctAnswer: string;
  options: string[];
  explanation: string;
};

// Faded Worked Examples - progressive scaffolding
export type FadedExampleStage = {
  description: string;
  code: string;
  blanks: { lineIndex: number; answer: string }[];
};
export type FadedExample = {
  id: string;
  title: string;
  description: string;
  stages: FadedExampleStage[];
};

// Debugging Exercises - find the bug
export type DebuggingExercise = {
  id: string;
  title: string;
  description: string;
  code: string;
  buggyLineIndex: number;
  explanation: string;
  fixedCode: string;
};

// Spaced Repetition System (SRS) data
//
// `v` and `grade` live on every row rather than on the stored blob because the
// blob is one key holding a map: a crash between two writes, or a merge, has to
// leave each card recognisable on its own. `v` 1 means migrated, 2 means the
// graded scheduler wrote it. `gradeSource` is present while a row's grade was
// inferred by the migration and cannot be presented as a recorded answer.
// The `probe*` fields are the delayed recall check. All optional, so every row
// written before it existed stays valid, and `v` stays 2 because no stored field
// changed shape: the `v >= 2` migration already carries unknown keys forward.
// `probeDueAt` is `null` once both probes are answered, never absent, because a
// returned object literal cannot lose a key without a rest-destructure.
// `confidence` is the tap a wrong answer asks for, written after the review and
// optional for the same reason as the probe fields: no stored field changed
// shape, so `v` stays 2.
export type SRSProbeResult = {
  stage: 1 | 2;
  correct: boolean;
  answeredAt: number; // timestamp
};

/** How sure the user was that the answer they gave was right. */
export type SRSConfidence = 1 | 2 | 3;

export type SRSQuestionData = {
  questionId: string;
  quizName: string;
  nextReviewDate: number; // timestamp
  interval: number; // days
  easeFactor: number;
  repetitions: number;
  v: number; // 1 = migrated from the boolean grader, 2 = written by the graded scheduler
  grade: number; // SM-2 score 0-5 that produced the schedule
  gradeSource?: 'legacy-binary';
  firstCorrectAt?: number; // timestamp of the first correct review answer
  probeDueAt?: number | null; // null = both probes answered
  probeStage?: 1 | 2; // 1 = the 7-day probe, 2 = the 30-day one
  probeResults?: SRSProbeResult[]; // oldest first, capped at the last 10
  confidence?: SRSConfidence; // 1 = guessed, 2 = unsure, 3 = sure
};

// Category Essays — educational reading material per quiz category
export type EssaySection = {
  heading: string;
  content: string;
  image?: string; // optional illustration filename from assets/essay_images/
};

export type CategoryEssay = {
  category: string;
  title: string;
  sections: EssaySection[];
};
