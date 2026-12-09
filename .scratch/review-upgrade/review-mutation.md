# Mutation check: the review upgrade (5798df6..ad5a559)

Run as `maverock24`, node 24.16, via
`node ~/github/pi-qrspi/scripts/mutation-check.mjs --file … --find … --replace … --check …`,
whose exit codes mean 0 caught, 1 escaped, 2 setup error.

Gate baseline: 46 suites, 819 tests, green (a bare `npx jest --ci` is the check for
mutations 13 to 16, the ones that touch a file no unit test imports).

Every file was hashed before the run and re-hashed after each mutation
(`sha256sum -c`), and the tree carries no tracked modification afterwards.

## Mutations

| # | Behaviour | file:line | find → replace | check | exit | verdict |
|---|-----------|-----------|----------------|-------|------|---------|
| 01 | Again is grade 2 | components/learning/SRSManager.ts:35 | `export const GRADE_AGAIN = 2;` → `export const GRADE_AGAIN = 1;` | `npx jest --ci components/learning/__tests__/srsManager.test.js` | 0 | caught: "a wrong answer stores grade 2" |
| 02 | Hard is grade 3 | components/learning/SRSManager.ts:36 | `export const GRADE_HARD = 3;` → `export const GRADE_HARD = 2;` | same | 0 | caught: "a grade 3 stores a success" |
| 03 | Good is grade 5 | components/learning/SRSManager.ts:37 | `export const GRADE_GOOD = 5;` → `export const GRADE_GOOD = 4;` | same | 0 | caught: "a correct answer stores grade 5 and v 2" |
| 04 | Only a success anchors the probe | components/learning/SRSManager.ts:575 | `grade >= 3` → `grade >= 4` | same | 0 | caught: "a Hard first answer anchors a probe a week out" |
| 05 | Right is Good, wrong is Again | services/quizFlowAnswer.ts:32 | `return correct ? GRADE_GOOD : GRADE_AGAIN;` → `return correct ? GRADE_HARD : GRADE_AGAIN;` | `npx jest --ci services/__tests__/quizFlowAnswer.test.js` | 0 | caught: "gradeForQuizAnswer maps a correct answer to 5" |
| 06 | A correct warmup offers Hard or Good | services/quizFlowAnswer.ts:50 | `grades: [GRADE_HARD, GRADE_GOOD]` → `grades: [GRADE_GOOD]` | same | 0 | caught: "a correct warmup answer asks for Hard or Good" |
| 07 | A wrong warmup records Again unasked | services/quizFlowAnswer.ts:51 | `grade: GRADE_AGAIN }` → `grade: GRADE_HARD }` | same | 0 | caught: "a wrong warmup answer records Again without asking" |
| 08 | Confidence is asked only after a miss | services/reviewConfidence.ts:18 | `return !correct;` → `return correct;` | `npx jest --ci services/__tests__/reviewConfidence.test.js` | 0 | caught: "a wrong answer is asked for a confidence, a correct one is not" |
| 09 | A sure miss opens the panel | services/reviewConfidence.ts:26 | `(!correct && confidence === 3)` → `(!correct && confidence === 2)` | same | 0 | caught: "a confident miss opens the panel with the setting off" |
| 10 | An integer item never self-checks | services/answerMode.ts:65 | `return !isTypedAnswer(correctAnswer) && !judgeAnswer(correctAnswer, input);` → `return !judgeAnswer(correctAnswer, input);` | `npx jest --ci services/__tests__/answerMode.test.js` | 0 | caught: "an integer item never asks" |
| 11 | A settled answer never self-checks | services/answerMode.ts:65 | same find → `return !isTypedAnswer(correctAnswer);` | same | 0 | caught: "a matching prose answer needs no self-check" |
| 12 | The confidence tap writes one field | components/learning/SRSManager.ts:697 | `{ ...found.record, confidence }` → `{ ...found.record, confidence, interval: found.record.interval + 1 }` | `npx jest --ci components/learning/__tests__/srsManager.test.js` | 0 | caught: "a confidence tap leaves the schedule exactly as the review wrote it" |
| 13 | A correct answer auto-advances with the setting off | app/(tabs)/index.tsx:290 | `if (!showExplanation && correct) {` → `if (correct) {` | `npx jest --ci` | 0 | caught, but only by a source-text assertion (#15 shows the behaviour itself is unguarded) |
| 14 | Next is disabled until a correct answer is graded | components/learning/SRSDailyWarmup.tsx:372 | `disabled={answerWasCorrect && !gradeRecorded.current}` → `disabled={false}` | `npx jest --ci` | 0 | caught, but only by a source-text assertion (#16 shows the behaviour itself is unguarded) |
| 15 | The auto-advance call itself | app/(tabs)/index.tsx:295 | the `handleNext();` inside that guard removed, guard text untouched | `npx jest --ci` | **1** | **escaped**: no test drives the screen |
| 16 | Next enabled only after the grade lands | components/learning/SRSDailyWarmup.tsx:55 | `const gradeRecorded = useRef(false);` → `const gradeRecorded = useRef(true);` | `npx jest --ci` | **1** | **escaped**: no test renders the warmup |

16 mutations, 14 caught, 2 escaped. Of the 14, twelve are caught by a behavioural
assertion and two (13, 14) by a test that greps the component source.

## Findings

### F1 (major, escaped) The quiz screen's auto-advance has no behavioural test

`app/(tabs)/index.tsx:290-296`. Deleting the `handleNext();` call from inside
`if (!showExplanation && correct) {` leaves the whole suite green (mutation 15,
mutation-check exit 1). What holds mutation 13 is not a test of the advance but
`components/__tests__/questionCard.test.js:55`:

```js
expect(screen).toContain('if (!showExplanation && correct) {');
```

That is a `fs.readFileSync` of the screen source, so it fails on a rename and
passes on a behaviour change that keeps the token, which is exactly the failure
mode it is meant to prevent. The comment above the block says why the advance
matters: a miss waits for the confidence pick, a hit must not.

Smallest fix: add one rendered test for the answered state, in the style the repo
already uses for `components/Question.tsx` (`components/__tests__/questionCard.test.js`),
that answers correctly with `showExplanation` off and asserts the round moved to
the next question, then answers wrongly and asserts it did not. Keep the source
scan if you like the ordering guard, but stop counting it as the behaviour's
test.

### F2 (major, escaped) The warmup's Next gate is pinned as text, never exercised

`components/learning/SRSDailyWarmup.tsx:372`. Flopping the ref the condition
reads (`useRef(false)` to `useRef(true)`, line 55) leaves the suite green
(mutation 16, exit 1): with that ref always settled, a correct answer's Next is
live before any grade is picked, and nothing notices. Mutation 14 is caught only
by `services/__tests__/quizFlowAnswer.test.js:233`, another `toContain` over the
file's bytes.

Smallest fix: one rendered test of `SRSDailyWarmup` that answers correctly,
asserts the Next button is disabled, presses Hard, asserts it is enabled and that
`recordAnswer` was called once with grade 3. That also retires the second
`readFileSync` block in `warmupGradeStep`'s describe.

### F3 (minor) Two behaviours are asserted twice, and one of the two is the source scan

`services/__tests__/quizFlowAnswer.test.js:225-236` bundles the real
`gradeRecorded` guard into a describe that otherwise tests `warmupGradeStep`, so a
reader sees a green suite for "one grade per answer" that proves only that a
string exists. The same applies to the confidence wiring block in
`questionCard.test.js:40-60`. Naming these `…is wired` rather than leaving them
under the behavioural describes would stop them being read as coverage; F1 and F2
are the substantive version of the same problem.
