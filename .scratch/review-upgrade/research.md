# Research

Effort `review-upgrade` in `/home/maverock24/gitrepos/Quizzy`, repo HEAD `5798df6` (tree carrying only untracked `.scratch/`), merged 2026-12-09 from the three stage files `research/1-record-scheduler.md`, `research/2-recall-ui.md`, `research/3-storage-confidence.md`; every claim keeps the `file:line` its source gave, and claims without one were dropped.

## Q1

What `recordAnswer` accepts today, and where the boolean to `4 : 1` mapping lives.

Signature: `recordAnswer(quizName: string, questionText: string, correctAnswer: string, grade: number)` returning `Promise<void>` (`components/learning/SRSManager.ts:590-600`). The fourth parameter is a number, and its doc comment names it `grade SM-2 score 0-5` (`components/learning/SRSManager.ts:588`).

The reason for the numeric parameter is written at the declaration site: a three-grade review UI passes 3 or 5 through the same argument (`components/learning/SRSManager.ts:24-30`).

The two grades the app can produce are exported constants: `GRADE_CORRECT = 4` (`components/learning/SRSManager.ts:29`) and `GRADE_INCORRECT = 1` (`components/learning/SRSManager.ts:30`).

The boolean to grade mapping exists at two sites, both a ternary rather than a helper:

1. `const grade = wasCorrect ? GRADE_CORRECT : GRADE_INCORRECT;` inside `recordQuizAnswer(quizName, question, wasCorrect: boolean)` (`services/quizFlowAnswer.ts:27-40`, ternary at `services/quizFlowAnswer.ts:32`), which forwards to `recordAnswer(...)` at `services/quizFlowAnswer.ts:34`.
2. `isCorrect ? GRADE_CORRECT : GRADE_INCORRECT` as the fourth argument to `recordAnswer(...)` in the daily warmup (`components/learning/SRSDailyWarmup.tsx:105-110`, ternary at `components/learning/SRSDailyWarmup.tsx:109`). `isCorrect` is computed at `components/learning/SRSDailyWarmup.tsx:98` by `judgeAnswer(currentQuestion.correctAnswer, answer)`.

The seam file states its own role: it is the one file that changes when the review UI produces three grades instead of two (`services/quizFlowAnswer.ts:7-8`).

The boolean originates in the quiz session reducer: `const { correct, ref, source } = transition.effect;` (`app/(tabs)/index.tsx:243`), produced by `const correct = judgeAnswer(current.source.answer, event.answer);` (`services/quizSession.ts:203`), carried on the effect at `services/quizSession.ts:225`, and declared `correct: boolean` at `services/quizSession.ts:90`.

## Q2

What is stored on a review record, with types and version marker, and where it is read back.

The record is `SRSQuestionData` (`components/types.ts:88-102`):

| field | type | line |
| --- | --- | --- |
| `questionId` | `string` | `components/types.ts:89` |
| `quizName` | `string` | `components/types.ts:90` |
| `nextReviewDate` | `number` (timestamp) | `components/types.ts:91` |
| `interval` | `number` (days) | `components/types.ts:92` |
| `easeFactor` | `number` | `components/types.ts:93` |
| `repetitions` | `number` | `components/types.ts:94` |
| `v` | `number` (1 migrated, 2 graded scheduler) | `components/types.ts:95` |
| `grade` | `number` (SM-2 0-5) | `components/types.ts:96` |
| `gradeSource?` | `'legacy-binary'` | `components/types.ts:97` |
| `firstCorrectAt?` | `number` (timestamp) | `components/types.ts:98` |
| `probeDueAt?` | `number \| null` (null means both probes answered) | `components/types.ts:99` |
| `probeStage?` | `1 \| 2` | `components/types.ts:100` |
| `probeResults?` | `SRSProbeResult[]`, oldest first, capped at 10 | `components/types.ts:101` |

`SRSProbeResult` is `{ stage: 1 | 2; correct: boolean; answeredAt: number }` (`components/types.ts:82-86`), and the cap of 10 is applied at `services/recallProbe.ts:37`.

The version marker is per row, never on the blob: `v` and `grade` live on every row because the blob is one key holding a map, so a crash between writes or a merge has to leave each card recognisable (`components/types.ts:72-76`). Adding the `probe*` fields did not bump `v`: every row written before stays valid and the `v >= 2` migration carries unknown keys forward (`components/types.ts:77-79`).

Values written for `v`: `v: 1` plus `gradeSource: 'legacy-binary'` when a pre-D2 row is converted (`components/learning/SRSManager.ts:219-221`), `v: 2` from `calculateNextReview` on every graded write (`components/learning/SRSManager.ts:389`), and `v: 2` with `grade: 0` on a freshly created card from `getQuestionSRSData` (`components/learning/SRSManager.ts:320-329`, write at `components/learning/SRSManager.ts:327`).

Storage is one AsyncStorage key holding a map: `const SRS_STORAGE_KEY = '@quizzy_srs_data';` (`components/learning/SRSManager.ts:16`), read with `AsyncStorage.getItem` (`components/learning/SRSManager.ts:268`), written with `JSON.stringify(data)` at `AsyncStorage.setItem` (`components/learning/SRSManager.ts:291-294`), through `@react-native-async-storage/async-storage` (`components/learning/SRSManager.ts:5`).

Read-back path: every reader goes through `loadSRSData`, which parses and migrates on load (`components/learning/SRSManager.ts:263-285`, parse at `components/learning/SRSManager.ts:267-276`, migration call at `components/learning/SRSManager.ts:278`, one warning when anything was converted or dropped at `components/learning/SRSManager.ts:279-283`). The consumers are `migrateSRSRecord` (`components/learning/SRSManager.ts:171-223`), `migrateSRSMap` (`components/learning/SRSManager.ts:230-257`), `findSRSRecord` (`components/learning/SRSManager.ts:108-133`), `getQuestionSRSData` (`components/learning/SRSManager.ts:303-330`), `getDueQuestions` (`components/learning/SRSManager.ts:400-405`), `getDueProbes` (`components/learning/SRSManager.ts:494-499`), `getSRSStats` (`components/learning/SRSManager.ts:663-680`), `doRecordAnswer` (`components/learning/SRSManager.ts:544`) and `doRecordProbeAnswer` (`components/learning/SRSManager.ts:620`). UI consumers: `components/learning/SRSDailyWarmup.tsx:81-82` and `app/(tabs)/learn.tsx:25`.

A settings reset clears the key: it sits in `PROGRESS_STORAGE_KEYS` (`services/progressReset.ts:70`), removed via `AsyncStorage.multiRemove` (`services/progressReset.ts:94`).

The stored `grade` is never read in production. Grepping `.grade` and `grade:` outside tests returns only the write sites and the declaration, `components/learning/SRSManager.ts:328`, `components/learning/SRSManager.ts:390`, `components/learning/SRSManager.ts:542`, `components/learning/SRSManager.ts:594`, `components/types.ts:96`; the only grade-shaped read is `row.gradeSource` in the migration (`components/learning/SRSManager.ts:192`). Nothing surfaces `grade` in UI, stats or scheduling.

## Q3

How the 0 to 5 grade reaches the arithmetic, and which tests pin it.

`calculateNextReview(srsData, quality, now = Date.now())` (`components/learning/SRSManager.ts:340-393`), reached by `recordAnswer` (`components/learning/SRSManager.ts:590`) to `doRecordAnswer` (`components/learning/SRSManager.ts:538`) to `calculateNextReview(srsData, grade, now)` (`components/learning/SRSManager.ts:559`).

Body, in order: clamp `quality = Math.max(0, Math.min(5, quality));` (`components/learning/SRSManager.ts:348`); branch on `quality < 3` (`components/learning/SRSManager.ts:350`), where below 3 sets `repetitions = 0; interval = 0;` (`components/learning/SRSManager.ts:352-353`) and 3 or above sets `interval = 1` at `repetitions === 0` (`components/learning/SRSManager.ts:357`), `interval = 6` at `repetitions === 1` (`components/learning/SRSManager.ts:359`), else `interval = Math.round(interval * easeFactor)` (`components/learning/SRSManager.ts:361`), then `repetitions += 1` (`components/learning/SRSManager.ts:363`); ease update `easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));` (`components/learning/SRSManager.ts:367-368`), floored by `Math.max(MIN_EASE_FACTOR, easeFactor)` (`components/learning/SRSManager.ts:369`), and it runs outside the branch, so a lapse updates ease too; `nextReviewDate` is `now + 10 * 60 * 1000` when `quality < 3`, else `now + interval * 24 * 60 * 60 * 1000` (`components/learning/SRSManager.ts:372-375`); the returned row carries `grade: quality` and `v: 2` (`components/learning/SRSManager.ts:389-390`).

Constants: `DEFAULT_EASE_FACTOR = 2.5` (`components/learning/SRSManager.ts:17`), `MIN_EASE_FACTOR = 1.3` (`components/learning/SRSManager.ts:18`), `MAX_EASE_FACTOR = 5` (`components/learning/SRSManager.ts:19`). `MAX_EASE_FACTOR` is applied only by `repairSchedule` on load (`components/learning/SRSManager.ts:137-162`, clamp at `components/learning/SRSManager.ts:152-160`), not by `calculateNextReview`.

What each grade computes, derived from `components/learning/SRSManager.ts:348-375` with the constants above. Fresh card (`components/learning/SRSManager.ts:320-329`):

| grade | branch | interval | repetitions | nextReviewDate | easeFactor |
| --- | --- | --- | --- | --- | --- |
| 2 | `quality < 3` | 0 | 0 | now + 10 min | 2.18 |
| 3 | success | 1 day | 1 | now + 1 day | 2.36 |
| 5 | success | 1 day | 1 | now + 1 day | 2.60 |
| 4 (today) | success | 1 day | 1 | now + 1 day | 2.50 |

From `interval 6`, `repetitions 2`, `easeFactor 2.5`:

| grade | interval | easeFactor |
| --- | --- | --- |
| 2 | 0 (10 min) | 2.18 |
| 3 | `Math.round(6 * 2.5) = 15` | 2.36 |
| 5 | 15 | 2.60 |
| 4 (today) | 15 | 2.50 |

So on any single review, 3 and 5 produce the same `interval` and `nextReviewDate` and differ only in `easeFactor`, which sets the interval of the review after next; 2 differs in every field.

Tests: no test calls `calculateNextReview` with 2 or 3. Direct grade assertions are grade 4 storing `grade 4`, `v 2`, `interval 1`, `repetitions 1`, no `gradeSource` (`components/learning/__tests__/srsManager.test.js:369-379`); grade 1 storing `grade 1`, `v 2`, `repetitions 0` (`components/learning/__tests__/srsManager.test.js:381-390`); the only non-constant grade, `recordAnswer(QUIZ, QUESTION, ANSWER, 5)` asserting `row.grade === 5` and nothing else (`components/learning/__tests__/srsManager.test.js:406-412`); a legacy row at `interval 6`, `repetitions 2` answered grade 4 ending at `interval 15` (`components/learning/__tests__/srsManager.test.js:416-437`, assertion at `:435`), which is the only test pinning `interval * easeFactor` (`components/learning/SRSManager.ts:361`); grade 1 putting `nextReviewDate` at `now + 10 * 60 * 1000` (`components/learning/__tests__/srsManager.test.js:683-699`, assertions at `:692-694`), pinning the lapse branch (`components/learning/SRSManager.ts:374`); a fresh card as `interval 0`, `easeFactor 2.5` (`components/learning/__tests__/srsManager.test.js:492-500`).

`calculateNextReview` is called directly in only two cases, both about probe carry-through rather than the interval (`components/learning/__tests__/srsManager.test.js:614-622`, `components/learning/__tests__/srsManager.test.js:624-641`).

No test asserts the post-review `easeFactor`; every `easeFactor` assertion is a migration or fresh-card case (`components/learning/__tests__/srsManager.test.js:186`, `:199`, `:274`, `:279-283`, `:498`, `:542`, `:557`, `:582`).

A source-text test pins that `calculateNextReview` is defined once and called once, so a second caller fails the suite (`components/learning/__tests__/srsManager.test.js:875-888`).

## Q4

Where the pending-probe anchoring lives, and which tests pin it.

Three places, all in the review path of `doRecordAnswer` (`components/learning/SRSManager.ts:538-576`):

1. `const anchored = grade >= 3 ? scheduleFirstProbe(reviewed, now) : reviewed;` (`components/learning/SRSManager.ts:562`), so a 3 already anchors a first probe today, and a lapse is not newly probed (`components/learning/SRSManager.ts:560-561`).
2. `const updatedSRSData = anchorProbeToLastReview(anchored, now);` (`components/learning/SRSManager.ts:566`), unconditional, so every review including a lapse moves a pending probe (`components/learning/SRSManager.ts:563-565`).
3. The row is written at `components/learning/SRSManager.ts:567` and persisted at `components/learning/SRSManager.ts:575`.

Both functions live in `services/recallProbe.ts`: `scheduleFirstProbe(record, now)` (`services/recallProbe.ts:62-75`), idempotent on `firstCorrectAt` (`services/recallProbe.ts:66-68`), otherwise setting `firstCorrectAt: now`, `probeDueAt: now + PROBE_WEEK_MS`, `probeStage: 1` (`services/recallProbe.ts:69-74`); and `anchorProbeToLastReview(record, now)` (`services/recallProbe.ts:86-98`), which returns the record untouched when `probeDueAt` is not a number, covering both a finished check and an unanchored card (`services/recallProbe.ts:90-92`), and otherwise sets `probeDueAt = now + PROBE_WEEK_MS` without ever moving a date earlier (`services/recallProbe.ts:93-97`). `PROBE_WEEK_MS = 7 * 24 * 60 * 60 * 1000` (`services/recallProbe.ts:28`), `PROBE_MONTH_MS = 30 * 24 * 60 * 60 * 1000` (`services/recallProbe.ts:31`).

The module header states the rule: a probe is a gap since the user last saw the answer, so the delay counts from whichever came last, the exposure or the probe result (`services/recallProbe.ts:13-17`).

`recordProbeAnswer` never reaches the scheduler, deliberately, because a probe answer only observes the card and changes only the probe fields (`components/learning/SRSManager.ts:605-608`, code at `components/learning/SRSManager.ts:614-639`, probe write at `components/learning/SRSManager.ts:629`).

Tests, twelve cases across two suites. `components/learning/__tests__/srsManager.test.js`, describe block at `:611`: a correct review anchors a probe a week out with grade 4 (`:643-655`); a wrong review anchors nothing with grade 1, no `probeDueAt` and no `firstCorrectAt` key (`:657-664`); a second review moves the probe a week past that review, not past the anchor, grade 4 (`:666-681`); a lapse pushes the probe a week past the lapse, grade 1 (`:683-699`); not due an hour after the review that re-exposed it, grade 4 (`:701-713`); and a probe answer never touches the review schedule (`:715-737`, `:739-760`).

`services/__tests__/recallProbe.test.js`: anchors at the answer and comes due a week later (`:41-48`); a second correct answer does not move anchor or date (`:50-59`); a review on day 6 pushes the probe to day 13 (`:65-71`); a review a minute after the anchor moves the date a week past that review (`:73-78`); never due an hour after the review that re-exposed it (`:80-87`); does not pull the 30-day probe nearer than the probe result set it (`:89-95`); leaves a finished check and an unanchored card alone (`:97-103`); moves an overdue probe a week past the review (`:105-110`); never touches the review schedule (`:112-126`).

Every anchoring case in `srsManager.test.js` uses `GRADE_CORRECT` (4) or `GRADE_INCORRECT` (1) at the call sites `components/learning/__tests__/srsManager.test.js:644`, `:658`, `:673`, `:687`, `:702`, and no case exercises the `grade >= 3` boundary at `components/learning/SRSManager.ts:562` with a 3. The `recallProbe.test.js` cases call the two functions directly and carry no grade; their fixture row has `grade: 4` (`services/__tests__/recallProbe.test.js:34`).

## Q5

Every call site that constructs a review answer, split production and test.

Production:

| file:line | what it does | grade it can send today |
| --- | --- | --- |
| `app/(tabs)/index.tsx:269` | `void recordQuizAnswer(ref.quizName, source, correct);`, one call per tap | boolean `correct`, mapped downstream |
| `app/(tabs)/index.tsx:38` | imports `recordQuizAnswer` from `@/services/quizFlowAnswer` | n/a |
| `services/quizFlowAnswer.ts:27-40` | `recordQuizAnswer(quizName, question, wasCorrect: boolean)` | maps the boolean at `:32` |
| `services/quizFlowAnswer.ts:34` | `await recordAnswer(...)` inside the try | 4 or 1 |
| `components/learning/SRSDailyWarmup.tsx:105-110` | `await recordAnswer(...)`, the daily warmup | 4 or 1, chosen at `:109` |
| `components/learning/SRSDailyWarmup.tsx:14-21` | imports `recordAnswer`, `GRADE_CORRECT`, `GRADE_INCORRECT` | n/a |
| `components/learning/SRSManager.ts:597` | `doRecordAnswer(...)` inside the queue wrapper | whatever `recordAnswer` was given |
| `components/learning/SRSManager.ts:590-600` | the `recordAnswer` definition | number |

There is no fifth production entry point. `recordProbeAnswer` (`components/learning/SRSManager.ts:648`) is a probe answer, not a review answer, called only from `components/learning/RecallCheck.tsx:188`, with the boolean judged upstream (`components/learning/RecallCheck.tsx:28` imports it, `components/learning/RecallCheck.tsx:182` judges, `components/learning/RecallCheck.tsx:188-193` records).

The two production paths disagree in shape: the quiz screen sends a boolean through `recordQuizAnswer`, the warmup sends a numeric constant to `recordAnswer` directly, and both collapse to 4 or 1.

Test call sites against `recordAnswer`, all in `components/learning/__tests__/srsManager.test.js`: `:370`, `:382`, `:396`, `:407`, `:426`, `:471`, `:472`, `:505`, `:506`, `:644`, `:658`, `:673`, `:687`, `:702`. Grades used: `GRADE_CORRECT` at `:370`, `:396`, `:426`, `:471`, `:472`, `:505`, `:506`, `:644`, `:673`, `:702`; `GRADE_INCORRECT` at `:382`, `:658`, `:687`; literal `5` at `:407`. Two cases call `calculateNextReview` directly with `GRADE_CORRECT` (`:616`, `:627`).

Test call sites against `recordQuizAnswer` with a boolean, all in `services/__tests__/quizFlowAnswer.test.js`: `:54` `true`, `:69` `false`, `:85` `true`, `:87` `true`, `:98` `true`, `:100` `false`, `:119` `true`, `:130` `true`, `:142` `true`, `:177` `effect.correct`, `:202` `isCorrect` from `judgeAnswer('7', '007')` at `:199`.

Probe answers, not review answers: `recordProbeAnswer(QUIZ, QUESTION, ANSWER, <boolean>)` at `components/learning/__tests__/srsManager.test.js:719`, `:743`, `:763`, `:833`.

What already makes "no call site can still send a boolean" checkable, two mechanisms. One is type-level: `recordAnswer`'s fourth parameter is `grade: number` (`components/learning/SRSManager.ts:594`), while `recordQuizAnswer`'s third parameter is still `wasCorrect: boolean` (`services/quizFlowAnswer.ts:30`). The other is a source-text guard: `components/learning/__tests__/srsManager.test.js:875-888` reads `SRSManager.ts` as text and asserts one definition and one call of `calculateNextReview`, the existing precedent for a text-level assertion about the scheduler module.

No existing test asserts anything about the shape of a call site in `app/(tabs)/index.tsx` or `components/learning/SRSDailyWarmup.tsx`; the nearest is `services/__tests__/quizFlowAnswer.test.js:154-182`, which comment-records that it used to read `app/(tabs)/index.tsx` as text and now checks the answered effect value.

## Q6

How the review card renders today, and what decides whether an item is typeable.

Two components write a review record, and both are right/wrong today: `components/learning/SRSDailyWarmup.tsx:105-110` and, through the quiz card, `components/Question.tsx:723`, `components/Question.tsx:781` and `app/(tabs)/index.tsx:269` with the mapping at `services/quizFlowAnswer.ts:32-34`. The learn hub reaches the first as mode `daily-warmup` (`app/(tabs)/learn.tsx:33`, `:114-116`, `:192-193`) and the second review reader as `RecallCheck` (`app/(tabs)/learn.tsx:196`). `recordAnswer` itself takes a number (`components/learning/SRSManager.ts:590-595`).

The warmup card is a single component with no child card (`components/learning/SRSDailyWarmup.tsx:191-300`): header with back button, title `learn_mode_warmup_title` and counter `currentIndex + 1 / questions.length` (`:193-201`); progress bar from the same counter (`:203-210`); question card in a `ScrollView` with animated fade and slide (`:212-227`), quiz name at `:225`, question text at `:226`; answer buttons from `shuffledAnswers` in order (`:229-273`), with `onPress` `handleAnswerSelect(ans.answer)` at `:260`, `disabled={showResult}` at `:261`, and correct and incorrect styling applied only while `showResult` is true (`:240-254`); the shuffle `shuffleArray(currentQuestion.answers)` memoised on `currentIndex` and `currentQuestion` (`:51-54`); and the explanation card rendered only when `showResult` is true (`:275-297`), holding the verdict title, explanation text and Next button (`:288-295`). The verdict title calls `judgeAnswer(currentQuestion.correctAnswer, selectedAnswer ?? '')` a second time (`:281-283`), pinned by a text-scan test (`components/learning/__tests__/srsManager.test.js:596-608`).

Typeability is one predicate with one consumer: `isTypedAnswer(answer)` is `/^-?\d+$/.test(answer.trim())` (`services/answerMode.ts:11-15`), a plain integer, optionally negative, optionally whitespace padded. Consumers: import at `components/Question.tsx:26`, the only production call at `components/Question.tsx:266`, and use inside `judgeAnswer` at `services/answerMode.ts:45`. `components/Question.tsx:266-267` is `const typedAnswer = isTypedAnswer(correctAnswer);` then `const useTextInput = textInputAnswerMode || forceTextInput || typedAnswer;`.

So typeability today means "the stored correct answer is a plain integer", and it is consulted only by the quiz card, never by the warmup card or the recall check.

The other two inputs to `useTextInput`: `textInputAnswerMode`, a persisted settings flag (`components/Quizprovider.tsx:70`, `:144`, `:171` default `false`, `:222`, `:251-254` written under key `textInputAnswerMode`, toggle at `app/(tabs)/settings.tsx:321`); and `forceTextInput`, a prop declared at `components/Question.tsx:39-41`, defaulted `false` at `:262`, passed from `app/(tabs)/index.tsx:530` as `session.quiz.inputMode === 'text'`.

A non-typeable item renders buttons, not an input: `components/Question.tsx:887` is the `useTextInput ? ... : ...`, so the multiple choice branch is `components/Question.tsx:943-1010` with `testID={`quiz-answer-${index}`}` at `:987`.

How many bank items are typeable, counted from `assets/quizzes_en.json`, `assets/quizzes_de.json`, `assets/quizzes_fi.json` (loaded at `components/Quizprovider.tsx:90-94`), each a top-level array with question keys `question,answers,answer,explanation`:

| bank | questions | integer `answer` (typeable) |
| --- | --- | --- |
| en | 2166 | 20 |
| de | 1486 | 183 |
| fi | 558 | 17 |
| total | 4210 | 220 |

Every item carries an `answers` array: 4209 of 4210 have four options, one has two, and none has zero.

## Q7

What `judgeAnswer` does, where it lives, what it handles, and what happens to a typed answer it cannot judge.

`services/answerMode.ts:33-48`, reached by 13 production calls at 11 sites listed under Q8, and the file header states it is the single correctness rule (`services/answerMode.ts:8-9`).

Order of checks: type guard returning false unless both sides are strings (`services/answerMode.ts:34-36`); trim both sides (`services/answerMode.ts:37-38`); empty on either side returns false, including two blanks (`services/answerMode.ts:39-41`), with the comment that two normalised empty strings used to compare equal (`services/answerMode.ts:24-27`); both sides integer shaped means numeric comparison `Number(trimmedCorrect) === Number(trimmedInput)` (`services/answerMode.ts:45-47`); otherwise `normalizeAnswer(correctAnswer) === normalizeAnswer(input)` (`services/answerMode.ts:48`). `normalizeAnswer` is trim then lowercase only (`services/answerMode.ts:20-22`).

Handled, each pinned in `services/__tests__/answerMode.test.js`: exact match (`:66-68`); case (`:70-72`); surrounding space (`:74-81`); blank on either side (`:83-100`); non-string on either side returns false (`:102-107`); diacritics stay significant, `judgeAnswer('München', 'Munchen')` false (`:109-111`) and identical accented input true (`:113-115`); internal whitespace not folded, `'New  York'` versus `'New York'` false (`:117-119`); punctuation not ignored, `'Paris.'` versus `'Paris'` false (`:121-123`); integers compared numerically, `007` equals `7` and `-0` equals `0` (`:125-129`), with a fraction and a thousands separator not treated as numbers (`:131-136`); and agreement with `normalizeAnswer` over a 14 pair matrix including `\u00a0`, combining diacritics and a Unicode minus (`:138-160`).

Not handled anywhere in the function: fuzzy or edit-distance matching, synonyms, plural folding, unit stripping, accent folding. The body is the five steps above with no other branch, and `isTypedAnswer` rejects a decimal, thousands separator, unit, clock time, fraction and word (`services/__tests__/answerMode.test.js:16-62`).

For an item it cannot judge there is no "cannot judge" return: the signature is `(correctAnswer: string, input: string) => boolean` (`services/answerMode.ts:33`) and every path returns a boolean. A prose stored answer compared with differently worded typed text is judged false at `services/answerMode.ts:48`, because only trim and case fold (`services/answerMode.ts:20-22`). The only short-circuits are a non-string (`services/answerMode.ts:34-36`) and a blank side (`services/answerMode.ts:39-41`).

Consequence on the quiz card path as shipped: a wrong typed answer shows the correct answer hint (`components/Question.tsx:934-941`, key `correct_answer_is` at `components/locales/en.json:45`); the card dispatches `isCorrect ? correctAnswer : textInputValue` upward (`components/Question.tsx:781`); the session judges again with the same rule (`services/quizSession.ts:203`); the parent records the review with the resulting boolean (`app/(tabs)/index.tsx:269` to `services/quizFlowAnswer.ts:32-34`) as grade 1. So a typed review of a prose item reaches the scheduler as `GRADE_INCORRECT` (`components/learning/SRSManager.ts:30`) unless the typed text matched after trim and case fold.

## Q8

Existing typed-input answer path, and how the right/wrong screen decides what to show next.

The one typed-answer path through `judgeAnswer` is `components/Question.tsx`, gated by `useTextInput` at `components/Question.tsx:267`. State `textInputValue` (`:309`) and `textInputSubmitted` (`:310`), both reset on a new question (`:375-376`). Handler `handleTextInputSubmit` (`:756-788`): guards for already submitted or empty at `:757` and already dispatched at `:758`, judges at `:766`, plays the sound after 400 ms (`:768-777`), dispatches after 1200 ms (`:779-787`).

The input element is `components/Question.tsx:889-907`: `value` at `:897`, `onChangeText` at `:898`, placeholder `t('type_your_answer')` at `:899`, `editable={!textInputSubmitted}` at `:901`, `onSubmitEditing` at `:902`, `returnKeyType="done"` at `:903`, `keyboardType={typedAnswer ? 'numeric' : 'default'}` at `:904`, `autoCapitalize="none"` at `:905`, `autoCorrect={false}` at `:906`. The submit button is `components/Question.tsx:908-933`, disabled while submitted at `:914`, check and times icons at `:917-932`.

The input and submit button carry no `testID`; the only `testID`s in the file are `quiz-question` (`components/Question.tsx:861`) and `quiz-answer-${index}` (`components/Question.tsx:987`), so a browser spec can address the typed input only by placeholder text, `"Type your answer..."` (`components/locales/en.json:50`).

Other `TextInput` uses, none of which answer a quiz item: name entry (`app/multiplayer/index.tsx:302-312`, `app/multiplayer/[code].tsx:625-636`, `components/Onboarding.tsx:115`); glossary search (`components/GlossaryModal.tsx:220`); settings JSON editor (`app/(tabs)/settings.tsx:619`); code blanks in a learning exercise (`components/learning/FadedExamples.tsx:194-209`), which compares itself at `components/learning/FadedExamples.tsx:184` and `:187` rather than calling `judgeAnswer`.

Production `judgeAnswer` call sites: `components/Question.tsx:704` and `:766`; `components/learning/SRSDailyWarmup.tsx:98`, `:232`, `:281`; `components/learning/RecallCheck.tsx:182`, `:320`; `components/learning/CodeTracing.tsx:127`, `:265`, `:315`; `app/multiplayer/[code].tsx:375`; `services/multiplayerRules.ts:175`; `services/quizSession.ts:203`. `components/learning/SRSManager.ts:646` mentions it in a doc comment only. One comparison outside that list sits on a game rule, `services/games/grammarRules.ts:543`.

How the screen decides what comes next: the quiz card advances itself on a timer and the parent decides only whether the explanation panel holds the round. `handleAnswer` is `components/Question.tsx:669-741`, with a single-answer guard via `answerDispatchedRef` at `:674-675`, sound and animation after 300 ms at `:701-716`, a switch delay of 2800 ms in kids mode else 1400 ms at `:719`, and a stored dispatch timeout at `:721-740` cancelled on question change at `:361` and on unmount at `:334-338`. The typed branch dispatches after 1200 ms (`:779-787`). Both branches call `handleAnswerSelection` (`:723`, `:781`), the prop declared at `:37`.

`app/(tabs)/index.tsx:238-275` dispatches the answer at `:240`, then score, XP and totals at `:243-266`, then `recordQuizAnswer` at `:269`, then `if (!showExplanation) handleNext()` at `:270-274`; `showExplanation` comes from the quiz context at `:67`. The reducer sets `phase: 'reviewing'` on an accepted answer and pushes a wrong item onto `session.wrong` (`services/quizSession.ts:203-226`), refusing an answer while `finished` (`services/quizSession.ts:197`) and while `reviewing` (`services/quizSession.ts:200`). The explanation panel is rendered by the parent when `showExplanation` is set (`app/(tabs)/index.tsx:473`).

The warmup card uses no timer: `showResult` is state (`components/learning/SRSDailyWarmup.tsx:37`), set true inside `handleAnswerSelect` (`:95`), gating the verdict card (`:275`), and `handleNext` (`:113-121`) increments `currentIndex` and clears `selectedAnswer` and `showResult` (`:115-117`) or sets `completed` (`:119`).

`RecallCheck` has the same shape: `showResult` (`components/learning/RecallCheck.tsx:152`), a predicate refusing a second tap (`:102-107`), `handleAnswerSelect` which judges and records the probe (`:179-194`, judge at `:182`, probe at `:188-193`), `handleNext` (`:196-204`), and the explanation card gated on `showResult` (`:361-380`).

No component renders a 0 to 5 or Again/Hard/Good choice; the only grade constants are `GRADE_CORRECT = 4` and `GRADE_INCORRECT = 1` (`components/learning/SRSManager.ts:29-30`), used at `components/learning/SRSDailyWarmup.tsx:109` and `services/quizFlowAnswer.ts:32`.

Locale keys a typed or self-check flow could reuse already exist: `submit_answer` (`components/locales/en.json:49`), `type_your_answer` (`:50`), `correct_answer_is` (`:45`), `warmup_correct` (`:335`), `warmup_wrong` (`:336`).

## Q9

Which storage layer backs the record, how schema changes are versioned, and the precedent migration.

The layer is AsyncStorage, imported at `components/learning/SRSManager.ts:6`, dependency `"@react-native-async-storage/async-storage": "1.23.1"` (`package.json:63`), with no SQLite or MMKV dependency declared for it. One key holds the whole map (`components/learning/SRSManager.ts:16`), read at `components/learning/SRSManager.ts:268` and written at `components/learning/SRSManager.ts:294`. The value is `Record<string, SRSQuestionData>` (`components/learning/SRSManager.ts:291`, `components/learning/SRSManager.ts:263-265`).

`expo-file-system` is a dependency (`package.json:72`) but serves the quiz bank and the APK download, not the review record: `components/Quizprovider.tsx:582-586` writes `quizzes.json`, `services/androidUpdate.ts:88-95` downloads a release.

The key is removed by the progress reset (`services/progressReset.ts:70`, `components/learning/SRSManager.ts:16`), pinned as a literal by `components/__tests__/settingsDefaults.test.js:122` and `services/__tests__/progressReset.test.js:100,106`.

Record shape: the thirteen fields of `SRSQuestionData` (`components/types.ts:88-102`), listed with types under Q2, plus the probe result shape (`components/types.ts:82-86`).

Versioning: the version is per row, not on the blob, `v` 1 for migrated and 2 for the graded scheduler (`components/types.ts:72-75`, `components/types.ts:95`), and no blob-level version key exists. Writers are `v: 1` with `gradeSource: 'legacy-binary'` (`components/learning/SRSManager.ts:219-221`), `v: 2` for a new card (`components/learning/SRSManager.ts:327`), and `v: 2` from every scheduled review (`components/learning/SRSManager.ts:389`). No other schema marker exists in the app's other persisted providers: a grep for `version|schemaVersion|schema` over `hooks/useGameProgress.ts`, `components/gamification/GamificationProvider.tsx`, `components/LearningTodosProvider.tsx` and `components/Quizprovider.tsx` returns no match. The record comment states the rule that keeps `v` at 2 while optional fields are added (`components/types.ts:77-79`).

Reading an old row with new code goes through `loadSRSData` (`components/learning/SRSManager.ts:263-285`), which parses inside a try (`components/learning/SRSManager.ts:267-276`), runs `migrateSRSMap` (`components/learning/SRSManager.ts:278`) and logs one warning when anything was converted or dropped (`components/learning/SRSManager.ts:279-283`). Guards and defaults, in order:

1. A non-object value returns `null`, so the row is dropped (`components/learning/SRSManager.ts:175-177`).
2. A row with no usable `nextReviewDate`, not a finite number or `<= 0`, is dropped (`components/learning/SRSManager.ts:180-186`), the only drop reason (`components/learning/SRSManager.ts:167-169`).
3. `interval` defaults to 0 when not a finite non-negative number, `repetitions` to 0 when not a non-negative integer, `easeFactor` clamped to 1.3 to 5 with default 2.5 (`components/learning/SRSManager.ts:137-162`).
4. A row already carrying `v >= 2`, or `gradeSource: 'legacy-binary'`, is returned as `{ ...row, interval, repetitions, easeFactor }`, so unknown keys survive (`components/learning/SRSManager.ts:190-200`, spread at `components/learning/SRSManager.ts:199`).
5. Any other row is rebuilt field by field with `v: 1` and an inferred grade, 4 when `repetitions > 0 && interval > 0` otherwise 2, plus `gradeSource: 'legacy-binary'` (`components/learning/SRSManager.ts:202-222`, rebuild at `components/learning/SRSManager.ts:209-222`), and unknown keys are not carried forward on this branch.
6. `migrateSRSMap` refuses a blob that is not a plain object and counts what it stamped and dropped (`components/learning/SRSManager.ts:230-258`).
7. A missing record is created fresh as `v: 2, grade: 0`, due immediately (`components/learning/SRSManager.ts:319-329`).

Tests pinning those: a v2 row comes back untouched (`components/learning/__tests__/srsManager.test.js:224-237`); migration is idempotent with a second pass reporting 0 stamped (`components/learning/__tests__/srsManager.test.js:239-253`); only rows with an unusable `nextReviewDate` drop (`components/learning/__tests__/srsManager.test.js:255-266`); an unknown extra field on a legacy row is not carried forward (`components/learning/__tests__/srsManager.test.js:307-326`); a v2 row without probe fields keeps exactly its own keys (`components/learning/__tests__/srsManager.test.js:855-873`); a stamped row is repaired on every load (`components/learning/__tests__/srsManager.test.js:516-588`).

Write path: `recordAnswer` serialises every write through one promise chain (`components/learning/SRSManager.ts:581`, `components/learning/SRSManager.ts:596-599`). Each write is read-modify-write of the whole map, loading at `components/learning/SRSManager.ts:544`, assigning the record at `components/learning/SRSManager.ts:567`, deleting the superseded legacy key at `components/learning/SRSManager.ts:571-573`, saving the whole map at `components/learning/SRSManager.ts:575`. `saveSRSData` swallows a storage error with `console.error` (`components/learning/SRSManager.ts:293-297`).

Precedent migration: one, in this same file and key. Commit `aa84566` added `migrateSRSRecord` (found with `git log -S"migrateSRSRecord" -- components/learning/SRSManager.ts`, earliest hit `aa84566`). Per its own message it added `v`, `grade` and `gradeSource: 'legacy-binary'`, inferred grade 4 for a row with repetitions and 2 for a lapse, kept existing intervals, short-circuited on the stamp it wrote, and dropped malformed blobs to empty instead of throwing. `components/learning/SRSManager.ts:96-99` names that effort as the pre-D2 id, and its " (Retry)" suffix rule survives at `components/learning/SRSManager.ts:20` and `components/learning/SRSManager.ts:69-77`. A later commit, `5798df6`, added probe anchoring and changed the record shape again without bumping `v` (found with `git log -S"anchorProbeToLastReview" -- services/recallProbe.ts`; `components/learning/SRSManager.ts:562-566`). No other migration exists: a grep for `migrat` across `*.ts`/`*.tsx` outside `node_modules` and `e2e` hits only `components/learning/SRSManager.ts:134,171,226,230-282`, `components/types.ts:74,76,79` and the doc comments at `components/learning/SRSManager.ts:164-170`.

`unresolved`: whether a confidence field on a `v 1` row survives the load. The mechanism is pinned: a legacy row without `v` is rebuilt field by field (`components/learning/SRSManager.ts:209-222`) and `components/learning/__tests__/srsManager.test.js:307-326` asserts an unknown key on such a row is dropped, while a row already at `v >= 2` keeps unknown keys (`components/learning/SRSManager.ts:199`).

`unresolved`: whether any stored blob exists carrying a `v` other than 1 or 2. No code path writes one; the only three writers are `components/learning/SRSManager.ts:219`, `:327` and `:389`.

## Q10

Which component owns the explanation panel, which tests pin when it opens, and where a one-tap confidence rating fits in the existing flow.

Three explanation surfaces exist and none is shared with another:

1. Quiz round: `components/Explanation.tsx` (`export const Explanation` at `components/Explanation.tsx:21`), props at `components/Explanation.tsx:10-17`, verdict from `answerIsCorrect` at `components/Explanation.tsx:32`, explanation body at `components/Explanation.tsx:91`, mounted by the quiz screen at `app/(tabs)/index.tsx:473-487`.
2. Warmup review: an inline card at `components/learning/SRSDailyWarmup.tsx:275-297`, verdict at `:281-283`, `currentQuestion.explanation` at `:286`.
3. Delayed-recall check: an inline card at `components/learning/RecallCheck.tsx:361-380`, verdict at `:364-366`, `currentProbe.explanation` at `:369`.

`components/Explanation.tsx` has its own Next handler (`components/Explanation.tsx:38-41`).

What decides it opens. Quiz round: the panel renders when `showExplanation && session !== null && session.phase === 'reviewing' && !showReader` (`app/(tabs)/index.tsx:473-476`). `showExplanation` is a persisted AsyncStorage boolean under key `'showExplanation'`, default `false` (`components/Quizprovider.tsx:705`, `components/Quizprovider.tsx:165`), toggled in settings (`app/(tabs)/settings.tsx:277`) and cleared by the reset (`services/progressReset.ts:61`). `phase === 'reviewing'` is set by the answer transition (`services/quizSession.ts:219`), the phase type being `'answering' | 'reviewing' | 'finished'` (`services/quizSession.ts:38-39`). The same flag decides auto-advance: with `showExplanation` false the screen advances immediately after recording the answer (`app/(tabs)/index.tsx:270-274`).

Warmup review: gated only by local `showResult`, set true at the top of `handleAnswerSelect` (`components/learning/SRSDailyWarmup.tsx:95`), which returns early on a repeat tap (`:92`) and resets on Next (`:117`).

Delayed-recall check: gated by local `showResult` (`components/learning/RecallCheck.tsx:152`, `:361`), with the repeat-tap rule exported as `canAcceptAnswer(showResult, probe)` (`components/learning/RecallCheck.tsx:102-107`), called at `:180`.

Tests. `components/Explanation.tsx` visibility is not pinned by any test; grep for `Explanation` in `components/__tests__/`, `e2e/` and `__tests__/` matches only `components/__tests__/settingsDefaults.test.js`, `e2e/quiz.spec.ts`, `e2e/games.spec.ts` and `e2e/i18n-coverage.spec.ts`, and those hits are the `showExplanation` setting or the unrelated grammar-game explanation. `e2e/quiz.spec.ts:118` seeds `'showExplanation'` into `window.localStorage` alongside the other settings, so the switch value is set up but the panel is not asserted. The phase that opens it is pinned: `services/__tests__/quizSession.test.js:135` asserts `answered.session.phase === 'reviewing'`, with the comment naming `app/(tabs)/index.tsx:254-283` as consumer. The `showExplanation` default is pinned inside the whole default snapshot (`components/__tests__/settingsDefaults.test.js:74`). The reset key list is pinned by `components/__tests__/settingsDefaults.test.js:122` and `services/__tests__/progressReset.test.js:100,106`. `components/learning/SRSDailyWarmup.tsx` has no test file: grep for `SRSDailyWarmup` in `*.test.js` returns nothing. The delayed-recall gate is pinned by `components/learning/__tests__/recallCheck.test.js:140-156`, covering first tap accepted, second refused and no probe refused.

Where a confidence rating fits, as the flow stands. One tap is already guarded to one review write by `answerDispatchedRef` (`components/Question.tsx:316`, with the work explained at `components/Question.tsx:311-316`) and a pending-dispatch cancel on a new question (`components/Question.tsx:322`). The quiz screen already receives verdict and reference: `const { correct, ref, source } = transition.effect` (`app/(tabs)/index.tsx:243`), stored as `lastAnswerCorrect` (`app/(tabs)/index.tsx:244`), and calls the review write at `app/(tabs)/index.tsx:269`. The seam between judging and scheduling is `recordQuizAnswer` (`services/quizFlowAnswer.ts:27-40`), mapping a boolean at `services/quizFlowAnswer.ts:34`, and its doc comment names it as the file that changes when the review UI produces three grades (`services/quizFlowAnswer.ts:4-8`). The warmup writes directly rather than through the seam (`components/learning/SRSDailyWarmup.tsx:105-110`). Grade constants are 4 and 1 (`components/learning/SRSManager.ts:29-30`). No confidence field exists today: grep for `confidence` across `*.ts`/`*.tsx`/`*.js` outside `node_modules` returns one unrelated hit, `services/games/grammarRules.ts:6`. The quiz screen's review phase holds no room between the answer and the advance when `showExplanation` is false, because `handleNext()` is dispatched inside `handleAnswerSelection` (`app/(tabs)/index.tsx:270-274`).

`unresolved`: whether a confidence tap can live inside `components/Explanation.tsx` without a new screen. The stage file records only that the panel is a component with its own Next handler (`components/Explanation.tsx:38-41`) and that no test constrains its contents.

`unresolved`: which of the three explanation surfaces the ticket means by "the explanation panel". The DoD says the panel "opens the explanation panel for a confident miss" (`ticket.md`, Definition of done) without naming a component, while three surfaces render an explanation (`components/Explanation.tsx:21` mounted at `app/(tabs)/index.tsx:473-487`, `components/learning/SRSDailyWarmup.tsx:275-297`, `components/learning/RecallCheck.tsx:361-380`).

## Frontiers

- Disagreement, where the boolean to grade mapping sits: file 1 places the ternary `const grade = wasCorrect ? GRADE_CORRECT : GRADE_INCORRECT;` at `services/quizFlowAnswer.ts:32` with the `recordAnswer` call at `:34`, while file 3 ascribes the mapping itself to `services/quizFlowAnswer.ts:34`.
- Disagreement with the ticket on probe anchoring: the ticket says a review pushes a pending probe a week past that review "whatever grade it carried" (`ticket.md`, Scope), but the first anchor is gated on `grade >= 3` (`components/learning/SRSManager.ts:562`), so a grade 2 review anchors nothing, while only the move of an already pending probe is unconditional (`components/learning/SRSManager.ts:566`).
- Disagreement, line range for the `v` rationale comment: file 1 gives `components/types.ts:72-76`, file 3 gives `components/types.ts:72-75`.
- Disagreement, line range for a fresh card creation: file 1 gives `components/learning/SRSManager.ts:320-329`, file 3 gives `components/learning/SRSManager.ts:319-329`.
- `unresolved` (Q9): whether a confidence field on a `v 1` row survives the load. Reason: the legacy branch rebuilds rows field by field and drops unknown keys (`components/learning/SRSManager.ts:209-222`, `components/learning/__tests__/srsManager.test.js:307-326`), while `v >= 2` rows keep them (`components/learning/SRSManager.ts:199`).
- `unresolved` (Q9): whether any stored blob carries a `v` other than 1 or 2. Reason: no code path writes one; the only writers are `components/learning/SRSManager.ts:219`, `:327`, `:389`.
- `unresolved` (Q10): whether a confidence tap can live inside `components/Explanation.tsx` without a new screen. Reason: only its Next handler (`components/Explanation.tsx:38-41`) and the absence of any test over its contents are recorded.
- `unresolved` (Q10): which of the three explanation surfaces the ticket means. Reason: the DoD names no component (`ticket.md`, Definition of done) while three surfaces render one (`app/(tabs)/index.tsx:473-487`, `components/learning/SRSDailyWarmup.tsx:275-297`, `components/learning/RecallCheck.tsx:361-380`).
- Typed recall reaches far fewer items than a review card implies: 220 of 4210 items have an integer `answer` (en 20 of 2166, de 183 of 1486, fi 17 of 558), counted from `assets/quizzes_en.json`, `assets/quizzes_de.json`, `assets/quizzes_fi.json` loaded at `components/Quizprovider.tsx:90-94`.
- Typeability is consulted at exactly one production site, `components/Question.tsx:266`, so neither the warmup card nor `RecallCheck` knows it; `isTypedAnswer` is defined at `services/answerMode.ts:11-15` and used inside `judgeAnswer` at `services/answerMode.ts:45`.
- `judgeAnswer` cannot report "cannot judge": its signature returns a boolean (`services/answerMode.ts:33`) and prose answers that differ in wording are false at `services/answerMode.ts:48`, with only trim and case folding (`services/answerMode.ts:20-22`).
- The typed input has no `testID`; the only ones in `components/Question.tsx` are `quiz-question` (`:861`) and `quiz-answer-${index}` (`:987`), so browser addressing is limited to placeholder text `"Type your answer..."` (`components/locales/en.json:50`).
- Grades 3 and 5 give the same `interval` and `nextReviewDate` on any single review and differ only in `easeFactor` (`components/learning/SRSManager.ts:348-375`), so the three grade rows described in the tables under Q3 separate 2 from the rest on one review and separate 3 from 5 only on the following one.
- Nothing reads the stored `grade` in production (`components/learning/SRSManager.ts:328`, `:390`, `:542`, `:594`, `components/types.ts:96`), and no test exercises the `grade >= 3` boundary with a 3 (`components/learning/SRSManager.ts:562`, test call sites `components/learning/__tests__/srsManager.test.js:644`, `:658`, `:673`, `:687`, `:702`).
- `MAX_EASE_FACTOR = 5` is applied only by `repairSchedule` on load (`components/learning/SRSManager.ts:137-162`, `components/learning/SRSManager.ts:19`), not by `calculateNextReview` (`components/learning/SRSManager.ts:367-369`), and it is the only test-covered ease repair (`components/learning/__tests__/srsManager.test.js:516-588`).
- A source-text test pins one definition and one call of `calculateNextReview` (`components/learning/__tests__/srsManager.test.js:875-888`), so any new caller of that function fails the suite.
- The write is read-modify-write of one whole-map key (`components/learning/SRSManager.ts:16`, `:544`, `:575`), serialised through one promise chain (`components/learning/SRSManager.ts:581`, `:596-599`), and `saveSRSData` swallows a storage error with `console.error` (`components/learning/SRSManager.ts:293-297`).
- `recordQuizAnswer` still takes `wasCorrect: boolean` (`services/quizFlowAnswer.ts:30`), so the type system does not block a boolean at that seam, while `recordAnswer` already requires a number (`components/learning/SRSManager.ts:594`).
- No confidence field exists today; the only `confidence` hit outside `node_modules` is unrelated (`services/games/grammarRules.ts:6`).
- When `showExplanation` is false the quiz screen dispatches `handleNext()` inside `handleAnswerSelection` (`app/(tabs)/index.tsx:270-274`), leaving no gap between the answer and the advance for an added control.
