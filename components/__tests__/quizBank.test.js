import quizzesEn from '../../assets/quizzes_en.json';
import quizzesDe from '../../assets/quizzes_de.json';
import quizzesFi from '../../assets/quizzes_fi.json';

// Guardrail for the three quiz banks: a malformed question must fail
// `npm run check` here, not crash the quiz screen at runtime.
//
// The shape encoded below is components/types.ts:17-22 (QuizQuestion:
// `question`, `answers: [{ answer }]`, `answer`, `explanation`). A quiz's name
// may arrive under the legacy alias `nimi`, see components/Quizprovider.tsx:92-93.
//
// Deliberately NOT asserted: that every question carries an `explanation`. The
// Finnish bank ships 60 questions without one (quiz index 14 and others), so
// requiring it would fail on content this guardrail does not own. Add that
// assertion once those explanations are backfilled, not before.

const BANKS = [
  { file: 'assets/quizzes_en.json', quizzes: quizzesEn },
  { file: 'assets/quizzes_de.json', quizzes: quizzesDe },
  { file: 'assets/quizzes_fi.json', quizzes: quizzesFi },
];

const quizName = (quiz) => {
  const name = quiz && (quiz.name || quiz.nimi);
  return typeof name === 'string' ? name.trim() : '';
};

// Every message names the bank, the quiz, the question index and the invariant
// that broke, so a failure points at the entry without a debugger.
const where = (file, quiz, quizIndex, questionIndex) => {
  const name = quizName(quiz);
  const quizRef = name
    ? `quiz "${name}" (index ${quizIndex})`
    : `quiz index ${quizIndex}`;
  const location = `${file}: ${quizRef}`;
  return questionIndex === undefined
    ? location
    : `${location}, question ${questionIndex}`;
};

// Collects every violation rather than stopping at the first, so one run lists
// everything wrong with a bank.
const collectViolations = (file, quizzes) => {
  if (!Array.isArray(quizzes)) {
    return [`${file}: the bank is not an array`];
  }
  if (quizzes.length === 0) {
    return [`${file}: the bank is an empty array`];
  }

  const violations = [];

  quizzes.forEach((quiz, quizIndex) => {
    if (quizName(quiz) === '') {
      violations.push(
        `${where(file, quiz, quizIndex)}: no non-empty "name" or "nimi"`,
      );
    }

    const questions = quiz && quiz.questions;
    if (!Array.isArray(questions) || questions.length === 0) {
      violations.push(`${where(file, quiz, quizIndex)}: has no questions`);
      return;
    }

    questions.forEach((question, questionIndex) => {
      const at = where(file, quiz, quizIndex, questionIndex);

      if (!question || typeof question !== 'object') {
        violations.push(`${at}: not an object`);
        return;
      }

      if (
        typeof question.question !== 'string' ||
        question.question.trim() === ''
      ) {
        violations.push(`${at}: "question" is not a non-empty string`);
      }

      const options = Array.isArray(question.answers) ? question.answers : [];
      if (options.length < 2) {
        violations.push(`${at}: ${options.length} option(s), needs at least 2`);
        return;
      }

      const texts = [];
      options.forEach((option, optionIndex) => {
        const text = option && option.answer;
        if (typeof text !== 'string' || text.trim() === '') {
          violations.push(
            `${at}: option ${optionIndex} is not an { answer: string } with text`,
          );
          return;
        }
        texts.push(text);
      });

      const duplicates = [
        ...new Set(texts.filter((text, i) => texts.indexOf(text) !== i)),
      ];
      if (duplicates.length > 0) {
        violations.push(
          `${at}: duplicate option text ${JSON.stringify(duplicates)}`,
        );
      }

      if (typeof question.answer !== 'string') {
        violations.push(`${at}: "answer" is not a string`);
      } else if (!texts.includes(question.answer)) {
        violations.push(
          `${at}: "answer" ${JSON.stringify(
            question.answer,
          )} is not one of its option texts`,
        );
      }
    });
  });

  return violations;
};

BANKS.forEach(({ file, quizzes }) => {
  describe(file, () => {
    it('is a non-empty array of quizzes', () => {
      expect(Array.isArray(quizzes)).toBe(true);
      expect(quizzes.length).toBeGreaterThan(0);
    });

    it('has no quiz or question that breaks a bank invariant', () => {
      expect(collectViolations(file, quizzes)).toEqual([]);
    });
  });
});
