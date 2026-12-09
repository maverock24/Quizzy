# Research 1: record, scheduler, probe

Scope: ticket questions 1 to 5. Facts only, each with `file:line`. No design, no opinion.
Read at HEAD `5798df6`, tree carrying only untracked `.scratch/` directories.

## Q1

**What `recordAnswer` accepts today.**

`recordAnswer(quizName: string, questionText: string, correctAnswer: string, grade: number)`
returns `Promise<void>` (`components/learning/SRSManager.ts:590-600`). The fourth parameter is
already a number, not a boolean, and its doc comment names it `grade SM-2 score 0-5`
(`components/learning/SRSManager.ts:588`).

The reason for the signature change is written at the declaration site: "The only two grades the
app can produce today: an answered question is right or wrong. A three-grade review UI passes 3 or
5 through the same argument, which is why `recordAnswer` takes a number instead of a boolean."
(`components/learning/SRSManager.ts:24-30`).

Two exported constants name today's only two grades:

- `GRADE_CORRECT = 4` (`components/learning/SRSManager.ts:29`)
- `GRADE_INCORRECT = 1` (`components/learning/SRSManager.ts:30`)

**Where the boolean to `4 : 1` mapping lives.** There are two mapping sites, both a ternary on a
boolean, not a helper:

1. `services/quizFlowAnswer.ts:32`: `const grade = wasCorrect ? GRADE_CORRECT : GRADE_INCORRECT;`
   inside `recordQuizAnswer(quizName, question, wasCorrect: boolean)`
   (`services/quizFlowAnswer.ts:27-40`). It forwards to `recordAnswer(...)` at
   `services/quizFlowAnswer.ts:34`.
2. `components/learning/SRSDailyWarmup.tsx:109`: `isCorrect ? GRADE_CORRECT : GRADE_INCORRECT`
   passed as the fourth argument to `recordAnswer(...)` at
   `components/learning/SRSDailyWarmup.tsx:105-110`. `isCorrect` is computed at
   `components/learning/SRSDailyWarmup.tsx:98` by `judgeAnswer(currentQuestion.correctAnswer, answer)`.

The file header of the seam states the intent explicitly: "It is also the one file that changes
when the review UI starts producing three grades instead of two, and the one seam a test can drive."
(`services/quizFlowAnswer.ts:7-8`).

**Where the boolean originates.** The quiz screen gets it from the session reducer's answered
effect, `const { correct, ref, source } = transition.effect;`
(`app/(tabs)/index.tsx:243`), produced by `const correct = judgeAnswer(current.source.answer, event.answer);`
(`services/quizSession.ts:203`) and carried on the effect at `services/quizSession.ts:225`.
The effect's shape is declared `correct: boolean` at `services/quizSession.ts:90`.

## Q2

**Exact stored fields and types.** The record is `SRSQuestionData`
(`components/types.ts:88-102`):

| field | type | line |
| --- | --- | --- |
| `questionId` | `string` | `components/types.ts:89` |
| `quizName` | `string` | `components/types.ts:90` |
| `nextReviewDate` | `number` (timestamp) | `components/types.ts:91` |
| `interval` | `number` (days) | `components/types.ts:92` |
| `easeFactor` | `number` | `components/types.ts:93` |
| `repetitions` | `number` | `components/types.ts:94` |
| `v` | `number` (1 = migrated, 2 = graded scheduler) | `components/types.ts:95` |
| `grade` | `number` (SM-2 0-5 that produced the schedule) | `components/types.ts:96` |
| `gradeSource?` | `'legacy-binary'` | `components/types.ts:97` |
| `firstCorrectAt?` | `number` (timestamp) | `components/types.ts:98` |
| `probeDueAt?` | `number \| null` (null = both probes answered) | `components/types.ts:99` |
| `probeStage?` | `1 \| 2` | `components/types.ts:100` |
| `probeResults?` | `SRSProbeResult[]`, oldest first, capped at 10 | `components/types.ts:101` |

`SRSProbeResult` is `{ stage: 1 | 2; correct: boolean; answeredAt: number }`
(`components/types.ts:82-86`).

**Version marker.** `v` is per row, never on the blob. The comment at the type says so: "`v` and
`grade` live on every row rather than on the stored blob because the blob is one key holding a
map: a crash between two writes, or a merge, has to leave each card recognisable on its own."
(`components/types.ts:72-76`). It also records that adding the `probe*` fields did not bump `v`:
"All optional, so every row written before it existed stays valid, and `v` stays 2 because no
stored field changed shape: the `v >= 2` migration already carries unknown keys forward."
(`components/types.ts:77-79`).

Values written for `v`:

- `v: 1` plus `gradeSource: 'legacy-binary'` when a pre-D2 row is converted
  (`components/learning/SRSManager.ts:219-221`).
- `v: 2` from `calculateNextReview` on every graded write (`components/learning/SRSManager.ts:389`).
- `v: 2` and `grade: 0` on a freshly created card from `getQuestionSRSData`
  (`components/learning/SRSManager.ts:320-329`).

**Storage layer and key.** One AsyncStorage key holding a map of records:
`const SRS_STORAGE_KEY = '@quizzy_srs_data';` (`components/learning/SRSManager.ts:16`), read with
`AsyncStorage.getItem` at `components/learning/SRSManager.ts:268` and written with
`AsyncStorage.setItem` at `components/learning/SRSManager.ts:294`. Both go through
`@react-native-async-storage/async-storage` (`components/learning/SRSManager.ts:5`).

**Where it is read back.** Every reader goes through `loadSRSData`, which parses and then runs the
migration on every load (`components/learning/SRSManager.ts:263-285`, migration call at
`components/learning/SRSManager.ts:278`). The readers are:

- `migrateSRSRecord(key, value)` decides per row whether it is already versioned
  (`components/learning/SRSManager.ts:171-223`), with the `v >= 2` or `gradeSource` short circuit
  at `components/learning/SRSManager.ts:190-193`.
- `migrateSRSMap(raw)` walks the blob and counts stamped and dropped rows
  (`components/learning/SRSManager.ts:230-257`).
- `findSRSRecord(allSRSData, quizName, questionText, correctAnswer)` resolves a live question to a
  row, new id first then the two legacy keys (`components/learning/SRSManager.ts:108-133`).
- `getQuestionSRSData` returns the found record or builds a fresh card
  (`components/learning/SRSManager.ts:303-330`).
- `getDueQuestions` (`components/learning/SRSManager.ts:400`), `getDueProbes`
  (`components/learning/SRSManager.ts:494`), `getSRSStats` (`components/learning/SRSManager.ts:663`).

A settings reset clears the key: `'@quizzy_srs_data'` is one entry of the cleared-key list at
`services/progressReset.ts:70`.

**Is the stored `grade` read anywhere in production?** No. Grepping `.grade` and `grade:` across
`*.ts`/`*.tsx` outside tests returns only the four write sites and the type declaration:
`components/learning/SRSManager.ts:328`, `components/learning/SRSManager.ts:390`,
`components/learning/SRSManager.ts:542`, `components/learning/SRSManager.ts:594`,
`components/types.ts:96`. The only read of a grade-shaped field is `row.gradeSource` in the
migration (`components/learning/SRSManager.ts:192`). Nothing surfaces `grade` in UI, stats or
scheduling.

## Q3

**How the grade reaches the arithmetic.** `calculateNextReview(srsData, quality, now = Date.now())`
(`components/learning/SRSManager.ts:340-393`). The call chain is
`recordAnswer` (`components/learning/SRSManager.ts:590`) -> `doRecordAnswer`
(`components/learning/SRSManager.ts:538`) -> `calculateNextReview(srsData, grade, now)`
(`components/learning/SRSManager.ts:559`).

The function body, in order:

- `quality = Math.max(0, Math.min(5, quality));` (`components/learning/SRSManager.ts:348`).
- Branch on `quality < 3` (`components/learning/SRSManager.ts:350`).
  - Below 3: `repetitions = 0; interval = 0;` (`components/learning/SRSManager.ts:352-353`).
  - 3 and above: `interval = 1` when `repetitions === 0` (`components/learning/SRSManager.ts:357`),
    `interval = 6` when `repetitions === 1` (`components/learning/SRSManager.ts:359`), else
    `interval = Math.round(interval * easeFactor)` (`components/learning/SRSManager.ts:361`);
    then `repetitions += 1` (`components/learning/SRSManager.ts:363`).
- `easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));`
  (`components/learning/SRSManager.ts:367-368`), then `Math.max(MIN_EASE_FACTOR, easeFactor)`
  (`components/learning/SRSManager.ts:369`). Note the ease update runs on a lapse too, outside the
  branch.
- `nextReviewDate` is `now + 10 * 60 * 1000` when `quality < 3`, else
  `now + interval * 24 * 60 * 60 * 1000` (`components/learning/SRSManager.ts:372-375`).
- The returned row carries `grade: quality` and `v: 2` (`components/learning/SRSManager.ts:389-390`).

Constants: `DEFAULT_EASE_FACTOR = 2.5` (`components/learning/SRSManager.ts:17`),
`MIN_EASE_FACTOR = 1.3` (`components/learning/SRSManager.ts:18`),
`MAX_EASE_FACTOR = 5` (`components/learning/SRSManager.ts:19`). `MAX_EASE_FACTOR` is applied only
by `repairSchedule` on load (`components/learning/SRSManager.ts:137-162`, clamp at lines 152-160),
not by `calculateNextReview`.

**What each grade computes.** Derived by substituting the constants above into
`components/learning/SRSManager.ts:348-375`, verified by evaluating the same expression:

From a fresh card (`interval 0`, `easeFactor 2.5`, `repetitions 0`, as built at
`components/learning/SRSManager.ts:320-329`):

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

So on any single review, 3 and 5 produce the same `interval` and `nextReviewDate` and differ only
in `easeFactor`, which affects the interval of the review after next. 2 differs in every field.

**Tests that pin the arithmetic.** No test calls `calculateNextReview` with 2 or 3. Grepping the
three relevant suites for grades returns only `GRADE_CORRECT` (4), `GRADE_INCORRECT` (1) and one
literal `5`.

Direct grade assertions:

- `components/learning/__tests__/srsManager.test.js:369-379`: grade 4 stores `grade 4`, `v 2`,
  `interval 1`, `repetitions 1`, and no `gradeSource` key.
- `components/learning/__tests__/srsManager.test.js:381-390`: grade 1 stores `grade 1`, `v 2`,
  `repetitions 0`, and `nextReviewDate` greater than now.
- `components/learning/__tests__/srsManager.test.js:406-412`: the only non-constant grade,
  `recordAnswer(QUIZ, QUESTION, ANSWER, 5)` asserts `row.grade === 5`. Nothing else about 5 is
  asserted.
- `components/learning/__tests__/srsManager.test.js:416-437`: a legacy row with `interval 6`,
  `repetitions 2` answered with grade 4 must end at `interval 15` (assertion at line 435), which
  is the only test pinning `interval * easeFactor` (`components/learning/SRSManager.ts:361`).
- `components/learning/__tests__/srsManager.test.js:683-699`: grade 1 puts `nextReviewDate` at
  `now + 10 * 60 * 1000` (assertion at lines 692-694), pinning the lapse branch at
  `components/learning/SRSManager.ts:374`.
- `components/learning/__tests__/srsManager.test.js:492-500`: a fresh card is `interval 0`,
  `easeFactor 2.5`.

`calculateNextReview` is called directly in only two cases, both about probe carry-through and not
about the interval: `components/learning/__tests__/srsManager.test.js:614-622` and
`components/learning/__tests__/srsManager.test.js:624-641`.

No test asserts the post-review `easeFactor` value. All `easeFactor` assertions in the suite are
migration or fresh-card cases: `components/learning/__tests__/srsManager.test.js:186`, `:199`,
`:274`, `:279-283`, `:498`, `:542`, `:557`, `:582`.

`components/learning/__tests__/srsManager.test.js:875-888` pins that `calculateNextReview` is
defined once and called once by reading the source text, so a second caller fails the suite.

## Q4

**Where the pending-probe anchoring lives.** Three places, all in the review path of
`doRecordAnswer` (`components/learning/SRSManager.ts:538-576`):

1. `const anchored = grade >= 3 ? scheduleFirstProbe(reviewed, now) : reviewed;`
   (`components/learning/SRSManager.ts:562`). The gate is the grade, so a 3 already anchors a first
   probe today. The comment above it states a lapse is not newly probed
   (`components/learning/SRSManager.ts:560-561`).
2. `const updatedSRSData = anchorProbeToLastReview(anchored, now);`
   (`components/learning/SRSManager.ts:566`). Unconditional, so every review including a lapse
   moves a pending probe, with the reason at `components/learning/SRSManager.ts:563-565`.
3. The stored row is written at `components/learning/SRSManager.ts:567` and persisted at
   `components/learning/SRSManager.ts:575`.

The two functions live in `services/recallProbe.ts`:

- `scheduleFirstProbe(record, now)` (`services/recallProbe.ts:62-75`). Idempotent on
  `firstCorrectAt` (`services/recallProbe.ts:66-68`), otherwise sets `firstCorrectAt: now`,
  `probeDueAt: now + PROBE_WEEK_MS`, `probeStage: 1` (`services/recallProbe.ts:69-74`).
- `anchorProbeToLastReview(record, now)` (`services/recallProbe.ts:86-98`). Returns the record
  untouched when `probeDueAt` is not a number, which covers both a finished check (`null`) and an
  unanchored card (`services/recallProbe.ts:90-92`). Otherwise sets
  `probeDueAt = now + PROBE_WEEK_MS` and never moves a date earlier
  (`services/recallProbe.ts:93-97`).
- `PROBE_WEEK_MS = 7 * 24 * 60 * 60 * 1000` (`services/recallProbe.ts:28`),
  `PROBE_MONTH_MS = 30 * 24 * 60 * 60 * 1000` (`services/recallProbe.ts:31`).

The rule the commit establishes is restated at the module header: "A probe is a gap since the last
time the user saw the answer, not since the card was first learned... the delay is therefore
counted from whichever came last, the exposure or the probe result."
(`services/recallProbe.ts:13-17`).

`recordProbeAnswer` never reaches the scheduler on purpose: "Deliberately not routed through
`calculateNextReview`: a probe answer is an observation of the card, so this spreads the row it
found and changes only the probe fields." (`components/learning/SRSManager.ts:605-608`), code at
`components/learning/SRSManager.ts:614-639`, with the probe write at
`components/learning/SRSManager.ts:629`.

**Tests that pin it.** Two suites, twelve cases:

`components/learning/__tests__/srsManager.test.js`, describe block at `:611`:

- `:643-655` a correct review anchors a probe a week out, grade 4.
- `:657-664` a wrong review anchors nothing, grade 1: no `probeDueAt`, no `firstCorrectAt` key.
- `:666-681` a second review moves the probe a week past that review, not past the anchor, grade 4.
- `:683-699` a lapse pushes the probe a week past the lapse too, grade 1.
- `:701-713` not due an hour after the review that re-exposed it, grade 4.
- `:715-737` and `:739-760` a probe answer never touches the review schedule.

`services/__tests__/recallProbe.test.js`:

- `:41-48` anchors at the answer and comes due a week later.
- `:50-59` a second correct answer does not move the anchor or the date.
- `:65-71` a review on day 6 pushes the probe to day 13.
- `:73-78` a review a minute after the anchor moves the date a week past that review.
- `:80-87` never due an hour after the review that re-exposed it.
- `:89-95` does not pull the 30-day probe nearer than the probe result set it.
- `:97-103` leaves a finished check and an unanchored card alone.
- `:105-110` moves an overdue probe a week past the review.
- `:112-126` never touches the review schedule.

**Grade coverage of these tests.** Every anchoring case uses `GRADE_CORRECT` (4) or
`GRADE_INCORRECT` (1) at the call sites `components/learning/__tests__/srsManager.test.js:644`,
`:658`, `:673`, `:687`, `:702`. No case exercises the `grade >= 3` boundary at
`components/learning/SRSManager.ts:562` with a 3. The `recallProbe.test.js` cases call
`scheduleFirstProbe` and `anchorProbeToLastReview` directly and carry no grade at all; their
fixture row has `grade: 4` (`services/__tests__/recallProbe.test.js:34`).

## Q5

**Production call sites that construct a review answer.** Two, plus the seam and the definition.

| file:line | what it does | grade it can send today |
| --- | --- | --- |
| `app/(tabs)/index.tsx:269` | `void recordQuizAnswer(ref.quizName, source, correct);` the quiz screen, one call per tap | boolean `correct`, mapped downstream |
| `app/(tabs)/index.tsx:38` | imports `recordQuizAnswer` from `@/services/quizFlowAnswer` | n/a |
| `services/quizFlowAnswer.ts:27-40` | `recordQuizAnswer(quizName, question, wasCorrect: boolean)` | maps boolean at `:32` |
| `services/quizFlowAnswer.ts:34` | `await recordAnswer(...)` inside the try | 4 or 1 |
| `components/learning/SRSDailyWarmup.tsx:105-110` | `await recordAnswer(...)` the daily warmup | 4 or 1, chosen at `:109` |
| `components/learning/SRSDailyWarmup.tsx:14-21` | imports `recordAnswer`, `GRADE_CORRECT`, `GRADE_INCORRECT` | n/a |
| `components/learning/SRSManager.ts:597` | `doRecordAnswer(...)` inside the queue wrapper | whatever `recordAnswer` was given |
| `components/learning/SRSManager.ts:590-600` | the `recordAnswer` definition itself | number |

There is no fifth production entry point. `recordProbeAnswer`
(`components/learning/SRSManager.ts:648`) is a probe answer, not a review answer, and is called
only from `components/learning/RecallCheck.tsx:188` with a boolean judged upstream
(`components/learning/RecallCheck.tsx:28` imports it).

The two production paths disagree in shape today: the quiz screen sends a boolean through
`recordQuizAnswer`, the warmup sends a numeric constant through `recordAnswer` directly. Both
collapse to 4 or 1.

**Test call sites.**

`components/learning/__tests__/srsManager.test.js`, all against `recordAnswer`:

- `:370`, `:382`, `:396`, `:407`, `:426`, `:471`, `:472`, `:505`, `:506`, `:644`, `:658`, `:673`,
  `:687`, `:702`.
- Grades used: `GRADE_CORRECT` at `:370`, `:396`, `:426`, `:471`, `:472`, `:505`, `:506`, `:644`,
  `:673`, `:702`; `GRADE_INCORRECT` at `:382`, `:658`, `:687`; literal `5` at `:407`.
- `:616` and `:627` call `calculateNextReview` directly, with `GRADE_CORRECT`.

`services/__tests__/quizFlowAnswer.test.js`, all against `recordQuizAnswer` with a boolean:

- `:54` `true`, `:69` `false`, `:85` `true`, `:87` `true`, `:98` `true`, `:100` `false`,
  `:119` `true`, `:130` `true`, `:142` `true`, `:177` `effect.correct` (the session verdict),
  `:202` `isCorrect` (from `judgeAnswer('7', '007')` at `:199`).

`components/learning/__tests__/srsManager.test.js:719`, `:743`, `:763`, `:833` call
`recordProbeAnswer(QUIZ, QUESTION, ANSWER, <boolean>)`, a probe answer rather than a review answer.

**What already makes "no call site can still send a boolean" checkable.** Two mechanisms exist:

- A type-level fact: `recordAnswer`'s fourth parameter is `grade: number`
  (`components/learning/SRSManager.ts:594`), so a boolean at those sites is a type error under
  `tsc`. `recordQuizAnswer`'s third parameter is still `wasCorrect: boolean`
  (`services/quizFlowAnswer.ts:30`), so the boolean is legal at the seam today.
- A source-text guard: `components/learning/__tests__/srsManager.test.js:875-888` reads
  `SRSManager.ts` as text and asserts `calculateNextReview` has exactly one definition and one
  call, with the exact two-line declaration string. That is the existing precedent for a
  text-level assertion about the scheduler module.

No existing test asserts anything about the shape of a call site in `app/(tabs)/index.tsx` or
`components/learning/SRSDailyWarmup.tsx`. The nearest is
`services/__tests__/quizFlowAnswer.test.js:154-182`, which comment-records that it used to read
`app/(tabs)/index.tsx` as text and now checks the answered effect value instead.
