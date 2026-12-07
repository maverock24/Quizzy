import fs from 'fs';
import path from 'path';
import parsonsBank from '../../../assets/parsons_data.json';
import tracingBank from '../../../assets/code_tracing.json';
import debuggingBank from '../../../assets/debugging_exercises.json';
import englishQuizzes from '../../../assets/quizzes_en.json';
import {
  isParsonsOrderCorrect,
  selectParsonsProblems,
} from '../ParsonsProblems';
import { selectTracingQuestions } from '../CodeTracing';
import { selectDebuggingExercises } from '../DebuggingExercise';

/**
 * Guardrail for the exercise banks that three learning screens load instead of
 * generating items from the quiz bank, plus the bank that was deleted.
 *
 * The category list is read from `assets/quizzes_en.json` rather than repeated
 * here: the menu filter compares the raw string including its emoji
 * (`app/(tabs)/learn.tsx:65`), so a bank item whose category is not one of
 * those exact strings would leave the chip selectable with nothing behind it.
 *
 * The Parsons case is the one a drop-in could break. The old generated problems
 * set `correctOrder` to the identity order of `scrambledLines`, so a check that
 * compared place to position passed. The bank may carry a real permutation, so
 * grading has to read `correctOrder`; the synthetic case below is the only place
 * where reading position instead would give a different answer, because every
 * shipped `correctOrder` is still the identity order.
 *
 * The debugging bank is where the screen used to be unable to be wrong: the
 * deleted generator chose the buggy line as `Math.min(1, lines - 1)` over
 * sentences split out of a quiz explanation, so the answer was line 2 of prose
 * that had no bug in it. `the fix actually changes the line it points at` is the
 * assertion that a fixed index cannot satisfy by accident.
 */
const allowedCategories = [
  ...new Set(englishQuizzes.map((quiz) => quiz.category)),
];

const reverse = (lines) => [...lines].reverse();

/**
 * A category the bank has no item for. Computed from the data rather than
 * written out, so a bank edit that fills the chosen category cannot turn the
 * fallback cases into tautologies.
 */
const categoryMissingFrom = (bank) => {
  const present = new Set(bank.map((item) => item.category));
  const missing = allowedCategories.find((category) => !present.has(category));

  expect(missing).toBeDefined();
  return missing;
};

describe('the parsons bank', () => {
  it('loads five problems', () => {
    expect(Array.isArray(parsonsBank)).toBe(true);
    expect(parsonsBank.length).toBe(5);
  });

  it('gives every problem a non-empty id and title', () => {
    parsonsBank.forEach((problem) => {
      expect(typeof problem.id).toBe('string');
      expect(problem.id.trim()).not.toBe('');
      expect(typeof problem.title).toBe('string');
      expect(problem.title.trim()).not.toBe('');
    });
  });

  it('gives every problem a category from the quiz bank list', () => {
    expect(allowedCategories.length).toBe(20);

    parsonsBank.forEach((problem) => {
      expect(allowedCategories).toContain(problem.category);
    });
  });

  it('makes every correctOrder a permutation of its own line ids', () => {
    parsonsBank.forEach((problem) => {
      const lineIds = problem.scrambledLines.map((line) => line.id);
      const order = problem.correctOrder;

      expect(order.length).toBe(lineIds.length);
      expect(new Set(order).size).toBe(order.length);
      expect([...order].sort()).toEqual([...lineIds].sort());
    });
  });

  it('grades a shuffled board by correctOrder, not by line position', () => {
    // The synthetic problem carries a real permutation, which is what the
    // `correctOrder` field exists for. Placed in file order it must fail; in
    // correctOrder it must pass. Swapping the two readings flips both results.
    const synthetic = {
      scrambledLines: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      correctOrder: ['c', 'a', 'b'],
    };
    const fileOrder = synthetic.scrambledLines.map((line) => line.id);

    expect(isParsonsOrderCorrect(fileOrder, synthetic.correctOrder)).toBe(
      false,
    );
    expect(
      isParsonsOrderCorrect(synthetic.correctOrder, synthetic.correctOrder),
    ).toBe(true);
  });

  it('rejects the shuffled order and accepts correctOrder for every bank problem', () => {
    parsonsBank.forEach((problem) => {
      const shuffled = reverse(problem.scrambledLines).map((line) => line.id);

      expect(
        isParsonsOrderCorrect(problem.correctOrder, problem.correctOrder),
      ).toBe(true);
      expect(isParsonsOrderCorrect(shuffled, problem.correctOrder)).toBe(false);
      expect(
        isParsonsOrderCorrect(
          problem.correctOrder.slice(0, -1),
          problem.correctOrder,
        ),
      ).toBe(false);
    });
  });
});

describe('the code tracing bank', () => {
  it('loads ten questions', () => {
    expect(Array.isArray(tracingBank)).toBe(true);
    expect(tracingBank.length).toBe(10);
  });

  it('gives every question a non-empty id and question', () => {
    tracingBank.forEach((question) => {
      expect(typeof question.id).toBe('string');
      expect(question.id.trim()).not.toBe('');
      expect(typeof question.question).toBe('string');
      expect(question.question.trim()).not.toBe('');
    });
  });

  it('gives every question a category from the quiz bank list', () => {
    tracingBank.forEach((question) => {
      expect(allowedCategories).toContain(question.category);
    });
  });

  it('offers at least two options per question', () => {
    tracingBank.forEach((question) => {
      expect(question.options.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('has its correct answer among its own options', () => {
    // A correct answer that matches no button is unanswerable: the screen marks
    // the tapped option against `correctAnswer`, so the score could never move.
    tracingBank.forEach((question) => {
      expect(question.options).toContain(question.correctAnswer);
    });
  });
});

describe('the debugging bank', () => {
  it('loads six exercises', () => {
    expect(Array.isArray(debuggingBank)).toBe(true);
    expect(debuggingBank.length).toBe(6);
  });

  it('gives every exercise a non-empty id and title', () => {
    debuggingBank.forEach((exercise) => {
      expect(typeof exercise.id).toBe('string');
      expect(exercise.id.trim()).not.toBe('');
      expect(typeof exercise.title).toBe('string');
      expect(exercise.title.trim()).not.toBe('');
    });
  });

  it('gives every exercise a category from the quiz bank list', () => {
    debuggingBank.forEach((exercise) => {
      expect(allowedCategories).toContain(exercise.category);
    });
  });

  it('points every buggyLineIndex at a real line of its own code', () => {
    debuggingBank.forEach((exercise) => {
      const lineCount = exercise.code.split('\n').length;

      expect(Number.isInteger(exercise.buggyLineIndex)).toBe(true);
      expect(exercise.buggyLineIndex).toBeGreaterThanOrEqual(0);
      expect(exercise.buggyLineIndex).toBeLessThan(lineCount);
    });
  });

  it('points every buggyLineIndex at a line the fix actually changes', () => {
    // Ground truth per exercise: the fixed code differs from the buggy code on
    // the line the player is asked to tap. The deleted generator indexed
    // sentences of a quiz explanation instead, so its index pointed at a line
    // that was identical in both versions and the exercise could not be
    // answered wrong. A reintroduced constant index fails here for five of the
    // six exercises and is what this case exists to catch.
    debuggingBank.forEach((exercise) => {
      const buggyLine = exercise.code.split('\n')[exercise.buggyLineIndex];
      const fixedLine = exercise.fixedCode.split('\n')[exercise.buggyLineIndex];

      expect(buggyLine).not.toBe(fixedLine);
    });
  });

  it('does not use one fixed line index for every exercise', () => {
    // `Math.min(1, lines - 1)` gave every generated exercise the same answer.
    // More than one distinct index means the value comes from the content.
    const indices = debuggingBank.map((exercise) => exercise.buggyLineIndex);

    expect(new Set(indices).size).toBeGreaterThan(1);
  });

  it('gives every exercise a fixedCode that differs from its code', () => {
    debuggingBank.forEach((exercise) => {
      expect(exercise.fixedCode).not.toBe(exercise.code);
    });
  });
});

describe('the category filter on the three learning screens', () => {
  it('shows the whole parsons bank and flags it when the category has nothing', () => {
    const missing = categoryMissingFrom(parsonsBank);
    const { problems, usedFallback } = selectParsonsProblems(
      parsonsBank,
      missing,
    );

    expect(usedFallback).toBe(true);
    expect(problems).toEqual(parsonsBank);
    expect(problems.length).toBeGreaterThan(0);
  });

  it('narrows the parsons bank to the chosen category and does not flag it', () => {
    const category = parsonsBank[0].category;
    const expected = parsonsBank.filter((p) => p.category === category);
    const { problems, usedFallback } = selectParsonsProblems(
      parsonsBank,
      category,
    );

    expect(expected.length).toBeGreaterThan(0);
    expect(usedFallback).toBe(false);
    expect(problems).toEqual(expected);

    // The real banks carry one or two categories, so a selector that ignored
    // the filter could still match the real bank. A synthetic two-category bank
    // is the case where returning everything is distinguishable.
    const synthetic = [
      { id: 'a', category: 'X' },
      { id: 'b', category: 'Y' },
      { id: 'c', category: 'X' },
    ];

    expect(selectParsonsProblems(synthetic, 'X').problems).toEqual([
      synthetic[0],
      synthetic[2],
    ]);
  });

  it('shows the whole tracing bank and flags it when the category has nothing', () => {
    const missing = categoryMissingFrom(tracingBank);
    const { questions, usedFallback } = selectTracingQuestions(
      tracingBank,
      missing,
    );

    expect(usedFallback).toBe(true);
    expect(questions).toEqual(tracingBank);
    expect(questions.length).toBeGreaterThan(0);
  });

  it('narrows the tracing bank to the chosen category and does not flag it', () => {
    const category = tracingBank[0].category;
    const expected = tracingBank.filter((q) => q.category === category);
    const { questions, usedFallback } = selectTracingQuestions(
      tracingBank,
      category,
    );

    expect(expected.length).toBeGreaterThan(0);
    expect(usedFallback).toBe(false);
    expect(questions).toEqual(expected);

    const synthetic = [
      { id: 'a', category: 'X' },
      { id: 'b', category: 'Y' },
      { id: 'c', category: 'X' },
    ];

    expect(selectTracingQuestions(synthetic, 'X').questions).toEqual([
      synthetic[0],
      synthetic[2],
    ]);
  });

  it('shows the whole debugging bank and flags it when the category has nothing', () => {
    const missing = categoryMissingFrom(debuggingBank);
    const { exercises, usedFallback } = selectDebuggingExercises(
      debuggingBank,
      missing,
    );

    expect(usedFallback).toBe(true);
    expect(exercises).toEqual(debuggingBank);
    expect(exercises.length).toBeGreaterThan(0);
  });

  it('narrows the debugging bank to the chosen category and does not flag it', () => {
    const category = debuggingBank[0].category;
    const expected = debuggingBank.filter((e) => e.category === category);
    const { exercises, usedFallback } = selectDebuggingExercises(
      debuggingBank,
      category,
    );

    expect(expected.length).toBeGreaterThan(0);
    expect(usedFallback).toBe(false);
    expect(exercises).toEqual(expected);

    const synthetic = [
      { id: 'a', category: 'X' },
      { id: 'b', category: 'Y' },
      { id: 'c', category: 'X' },
    ];

    expect(selectDebuggingExercises(synthetic, 'X').exercises).toEqual([
      synthetic[0],
      synthetic[2],
    ]);
  });

  it('treats `all` and no category as no narrowing on every screen', () => {
    [undefined, 'all', ''].forEach((category) => {
      expect(selectParsonsProblems(parsonsBank, category)).toEqual({
        problems: parsonsBank,
        usedFallback: false,
      });
      expect(selectTracingQuestions(tracingBank, category)).toEqual({
        questions: tracingBank,
        usedFallback: false,
      });
      expect(selectDebuggingExercises(debuggingBank, category)).toEqual({
        exercises: debuggingBank,
        usedFallback: false,
      });
    });
  });
});

describe('the deleted faded bank', () => {
  it('has no faded_examples.json in the repo root', () => {
    // Deleted by D6 of the phase 2 effort: its items carry literal English
    // `description` text and per-blank answers, while FadedExamples.tsx reads
    // i18n keys, so loading it would have needed 12 to 15 new keys in three
    // locales. The generated examples stay, and this case keeps the file from
    // coming back without that translation work.
    const rootFile = path.resolve(__dirname, '../../..', 'faded_examples.json');

    expect(fs.existsSync(rootFile)).toBe(false);
  });
});
