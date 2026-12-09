# Three grades, typed recall, one-tap confidence

- **Slug**: `review-upgrade`
- **Branch**: `master` at `5798df6`, clean tree (only untracked `.scratch/`). The ticket names `master` and the
  owner released this effort on 2026-12-09, so no `qrspi/review-upgrade` branch is cut. One commit per slice,
  every one carrying the trailer `QRSPI: review-upgrade`.
- **Stage**: Plan. Implement follows.
- **Spec**: `.scratch/review-upgrade/tree.md`, decisions D1 to D12, all settled and binding; `.scratch/review-upgrade/ticket.md` for scope and DoD.
- **Critical**: yes. The stored review record and the seam that feeds the scheduler both change.
- **Written for**: an implementer with no context. Every path below exists today or is created by the slice
  that names it, and every `file:line` was read in this session at `5798df6`.

## 0. Readings before the first commit

Places where this plan read a decision against the code rather than copying it. Measure each before
disagreeing; the number that forced the reading is quoted.

**R1. The migration's inferred grade keeps its own name, and stays 4.** `components/learning/SRSManager.ts:207`
reuses `GRADE_CORRECT` to infer the grade of a pre-D2 row that survived with an interval, and
`components/learning/__tests__/srsManager.test.js:364` asserts that inferred row reads `grade 4`. D6 deletes
`GRADE_CORRECT`, so the inference needs a name of its own: `LEGACY_SURVIVED_GRADE = 4`, next to the existing
`LEGACY_LAPSE_GRADE = 2` at `components/learning/SRSManager.ts:22`. The value does not move to 5. No live answer
produces 4 any more, which is exactly what `gradeSource: 'legacy-binary'` already says on the row
(`components/types.ts:97`), and D7 keeps migration semantics untouched.

**R2. Ease is compared with `toBeCloseTo`, not `toBe`.** Measured in node at the constants in
`components/learning/SRSManager.ts:17-19`: grade 2 gives `2.1799999999999997`, grade 3 gives exactly `2.36`,
grade 5 gives exactly `2.6`. So the grade-2 case fails a `toBe(2.18)` while its two siblings pass, which reads
as a real bug. Every ease assertion in this plan is `toBeCloseTo(x, 10)`.

**R3. The confidence row needs a home that renders with the panel off.** `app/(tabs)/index.tsx:473-487` is the
only block that renders during `phase === 'reviewing'`, and it is gated on `showExplanation`. With the setting
off, `handleAnswerSelection` advances immediately (`app/(tabs)/index.tsx:270-274`), so the reviewing phase is
skipped entirely. D12 suppresses that advance for a wrong answer, which leaves the phase rendering nothing.
The row is therefore a new sibling in that same phase, and its tap is the only way forward besides Back.

**R4. The warmup writes a correct answer's review on the grade tap, not on the answer.** The grade is the
answer's difficulty, so it does not exist at answer time. The wrong answer is still written the moment it lands
(Again is not a choice, D1). To keep "one answer, one review" honest the Next control is disabled until a grade
is picked, rather than writing Good optimistically and then re-scheduling on a Hard tap, which would count one
answer as two reviews and increment `repetitions` twice (`components/learning/SRSManager.ts:363`).

**R5. Confidence is asked in the quiz round only.** D3's gate is the quiz round's `showExplanation`
(`app/(tabs)/index.tsx:473-476`) and D12 names the quiz screen's reviewing phase as the mounting point. The
warmup's explanation card is inline and unconditional (`components/learning/SRSDailyWarmup.tsx:275-297`), so a
confident miss has no panel to open there and the surface only stores nothing. The warmup records no confidence;
if a reviewer wants it there, it is a later slice with no gate to justify it.

**R6. `needsSelfCheck` sits beside `isTypedAnswer`; `judgeAnswer` is not edited.** D8 forbids widening
`judgeAnswer`'s return value, and `services/answerMode.ts:33-48` stays byte-identical. The composition
`!isTypedAnswer(correctAnswer) && !judgeAnswer(correctAnswer, input)` goes in the same module as a sibling
export, because that module already owns "how a typed answer is judged" (`services/answerMode.ts:2-9`) and a
sibling is testable where a call site inside a screen is not.

**R7. Screens are pinned by text scans, not renders.** There is no `@testing-library/react-native` in
`package.json`, and `components/learning/__tests__/srsManager.test.js:591-592` says so in a comment. The
precedent for testing screen policy is an exported pure predicate plus a source scan, `canAcceptAnswer`
(`components/learning/RecallCheck.tsx:102-107`, tested at `components/learning/__tests__/recallCheck.test.js`).
Every screen change below carries a pure helper that the gate can actually exercise, and a text scan for the
wiring.

**R8. New locale keys need three files and three different values.** `components/locales/__tests__/localeParity.test.js:136`
requires the same key set in `en`, `de`, `fi`, and `:146` fails a de/fi value that equals the English value
unless it is allow-listed at `components/locales/__tests__/localeParity.test.js:26`. The keys this plan adds
all translate differently, so no allow-list change is needed.

**R9. The ticket says "one commit on master".** The plan keeps one commit per slice, which is what makes each
slice reviewable on its own; the ticket's sentence is satisfied by every commit carrying the trailer. Squashing
at the end is a decision for the owner, not for Implement.

## 1. Gate, commands, standing constraints

The gate is `npm run check`, which is `typecheck && lint && test:ci`
(`package.json:11-15`): `tsc --noEmit` under `"strict": true` (`tsconfig.json:4`), `eslint .` with
`prettier/prettier` as an error (`.eslintrc.js:25`), then `jest --ci` over 43 suite files (counted with
`find . -path ./node_modules -prune -o -name '*.test.js' -print | wc -l`). Record the suite and test totals from
the first green run of S1 and hold every later slice to `previous + the cases the slice adds`.

Run every command as `maverock24`, per `.scratch/review-upgrade/state.md`: this session runs as root and a
root-owned `node_modules` or `.scratch` file breaks the gate for the owner. Format first, because a formatting
diff is an eslint error rather than a warning.

| Slice | Command | Expect |
| --- | --- | --- |
| S1 | `sudo -u maverock24 npx jest --ci components/__tests__/questionCard.test.js` | 1 suite, 1 to 2 cases, green |
| S2 | `sudo -u maverock24 npx jest --ci components/learning/__tests__/srsManager.test.js services/__tests__/quizFlowAnswer.test.js` | 2 suites green, the per-grade cases present |
| S3 | `sudo -u maverock24 npx jest --ci services/__tests__/quizFlowAnswer.test.js components/learning/__tests__/srsManager.test.js` | 2 suites green |
| S4 | `sudo -u maverock24 npx jest --ci components/learning/__tests__/srsManager.test.js -t "delayed recall probe"` | the Hard case listed and green |
| S5 | `sudo -u maverock24 npx jest --ci components/learning/__tests__/srsManager.test.js services/__tests__/quizFlowAnswer.test.js` | 2 suites green |
| S6 | `sudo -u maverock24 npx jest --ci services/__tests__/reviewConfidence.test.js components/locales/__tests__/localeParity.test.js` | 2 suites green |
| S7 | `sudo -u maverock24 npx jest --ci services/__tests__/answerMode.test.js components/__tests__/questionCard.test.js` | 2 suites green |
| every slice | `sudo -u maverock24 npx tsc --noEmit` | no output |
| every slice | `sudo -u maverock24 npx eslint <changed paths>` | no output |
| every slice | `sudo -u maverock24 npx prettier --write <changed paths>` | rewrites formatting only |

Standing constraints, each checkable:

1. No production file names `GRADE_CORRECT` or `GRADE_INCORRECT` after S2. Enforced by the scan case in
   `services/__tests__/quizFlowAnswer.test.js`.
2. `recordQuizAnswer`'s third parameter is `grade: ReviewGrade`, never a boolean. Enforced by
   `tsc --noEmit` at `app/(tabs)/index.tsx:269` and by the signature scan in S2.
3. `judgeAnswer` at `services/answerMode.ts:33-48` is unchanged. Enforced by reading the diff of that hunk.
4. The probe gate is `grade >= 3`, unchanged at `components/learning/SRSManager.ts:562`. The Hard case in S4
   fails if it becomes `> 3`.
5. `calculateNextReview` keeps one definition and one call, pinned as source text at
   `components/learning/__tests__/srsManager.test.js:875-888`. The confidence write must not call it.
6. `v` stays 2. Nothing in this plan writes a `v`.
7. Every new `t('key')` exists in `en`, `de` and `fi` with de/fi values that differ from English (R8).
8. No new screen, no grade control outside `components/learning/SRSDailyWarmup.tsx` (D2), no confidence on a
   correct answer (D3).

## 2. The slices at a glance

| Slice | What it is | Needs |
| --- | --- | --- |
| S1 | Prefactor: testIDs on the typed input and its submit button, nothing else | nothing |
| S2 | The grade vocabulary (2, 3, 5) and a quiz seam that takes a grade, not a boolean | S1 (for the scan file) |
| S3 | The daily warmup offers Hard or Good on a correct answer, Again is automatic | S2 |
| S4 | The probe gate's Hard (3) case, test only | S2 |
| S5 | Confidence on the record: type, queued patch, seam wrapper, no UI | S2 |
| S6 | The confidence control and the explanation gate in the quiz round | S5, S1 (scan file) |
| S7 | The typed self-check for a non-typeable item | S1 (scan file, naming) |

Order is binding in one place: S2 after S1, and S6 last. S3, S4, S5 and S7 touch disjoint files once S2 has
landed, so they are genuinely worktree-parallel; S6 depends on S5's export existing and on D3's gate.

## 3. Slice S1. The typed card gets handles

**Goal.** A browser can address the typed input and its submit button without matching placeholder text, and
nothing about the app's behaviour changes.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/Question.tsx` | edit | `testID="quiz-typed-input"` on the `TextInput` at `:889`; `testID="quiz-typed-submit"` on the submit `TouchableOpacity` at `:908` |
| `components/__tests__/questionCard.test.js` | create | a source scan pinning both handles |

### Rules and shapes

- Naming follows the file's own convention, `quiz-question` at `components/Question.tsx:861` and
  `quiz-answer-${index}` at `:987`. No other prop, style or handler on those two elements moves.
- Do not touch the multiple choice branch. Its handles already exist.

### Jest cases

1. `the typed input and its submit button carry testIDs a spec can address` - the file contains
   `testID="quiz-typed-input"` and `testID="quiz-typed-submit"`.

### Checks

- **Automated**: the S1 row of the command table; the case fails on the tree as it stands.
- **Human, by reading**: `git diff` shows two added lines and the new test file, and no other line changed.

### Commit message

```
test(question): give the typed input and its submit button stable handles

The card's only browser handle was the placeholder text. Two testIDs sit on
the element that already exists, following the quiz-answer-<index> convention.
No behaviour change; `npm run check` green.
```

## 4. Slice S2. Three grades reach the scheduler

**Goal.** A review answer carries Again (2), Hard (3) or Good (5), the quiz round sends Good or Again without a
boolean anywhere in the path, and each grade has a case that says what it stores.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/learning/SRSManager.ts` | edit | `:24-30` becomes `GRADE_AGAIN = 2`, `GRADE_HARD = 3`, `GRADE_GOOD = 5` plus `export type ReviewGrade = 2 \| 3 \| 5`; a private `LEGACY_SURVIVED_GRADE = 4` beside `LEGACY_LAPSE_GRADE` at `:22`; `:207` uses it |
| `services/quizFlowAnswer.ts` | edit | `recordQuizAnswer(quizName, question, grade: ReviewGrade)`; the ternary at `:32` becomes `gradeForQuizAnswer(correct: boolean): ReviewGrade`; imports updated |
| `app/(tabs)/index.tsx` | edit | `:269` becomes `void recordQuizAnswer(ref.quizName, source, gradeForQuizAnswer(correct));`, import updated at `:38` |
| `components/learning/SRSDailyWarmup.tsx` | edit | mechanical: imports at `:14-21` and the ternary at `:109` move to `GRADE_GOOD` / `GRADE_AGAIN`. S3 changes the behaviour |
| `components/learning/__tests__/srsManager.test.js` | edit | imports at `:22-24`, the 15 call sites listed in research Q5, and the expected grades; four new cases |
| `services/__tests__/quizFlowAnswer.test.js` | edit | call sites at `:69`, `:85`, `:87`, `:98`, `:100`, `:119`, `:130`, `:142`, `:177`, `:202`; describe titles that name grade 1 or 4; three new cases |
| `services/recallProbe` tests | unchanged | `services/__tests__/recallProbe.test.js` carries no grade |

### Rules and shapes

- Signatures, spelled out:

```ts
// components/learning/SRSManager.ts
export const GRADE_AGAIN = 2;
export const GRADE_HARD = 3;
export const GRADE_GOOD = 5;
export type ReviewGrade = typeof GRADE_AGAIN | typeof GRADE_HARD | typeof GRADE_GOOD;

// services/quizFlowAnswer.ts
export function gradeForQuizAnswer(correct: boolean): ReviewGrade;
export async function recordQuizAnswer(
  quizName: string,
  question: QuizQuestion,
  grade: ReviewGrade,
): Promise<void>;
```

- `recordAnswer`'s own fourth parameter stays `grade: number` (`components/learning/SRSManager.ts:594`). The
  migration and the probe suites pass plain numbers, and narrowing it would move the type error into tests that
  have nothing to do with the seam. The union lives on the seam, which is where a boolean used to be accepted.
- The ease drift D10 accepts is visible in the new cases and must not be "fixed": a correct quiz answer now
  stores ease 2.60 rather than 2.50, a wrong one 2.18 rather than 1.96.
- `components/learning/SRSManager.ts:207` reads `repetitions > 0 && interval > 0 ? LEGACY_SURVIVED_GRADE : LEGACY_LAPSE_GRADE`
  and the comment above it keeps saying the grade is inferred, not measured.
- Keep the doc comment at `components/learning/SRSManager.ts:24-28` in step: it currently promises "the only
  two grades" and "a three-grade review UI passes 3 or 5", which stops being true here.
- After this slice `components/learning/SRSDailyWarmup.tsx` still derives its grade from `isCorrect`
  (`:98`, `:109`). That is the interim shape, and it is correct: a correct warmup answer sends Good, which is
  what S3 replaces with a choice.

### Jest cases

1. `a grade 2 stores a lapse: interval 0, repetitions 0, ease 2.18, back in ten minutes`
2. `a grade 3 stores a success: interval 1, repetitions 1, ease 2.36`
3. `a grade 5 stores a success: interval 1, repetitions 1, ease 2.60`
4. `from an earned interval, 3 and 5 differ only in ease` - seed interval 6, repetitions 2, ease 2.5; both store
   interval 15, one stores ease 2.36 and the other 2.60
5. `a correct quiz answer is scheduled as Good` (`services/__tests__/quizFlowAnswer.test.js`)
6. `a wrong quiz answer is scheduled as Again` (same file, replacing `records a wrong answer as grade 1` at `:68`)
7. `gradeForQuizAnswer maps a correct answer to 5 and a wrong one to 2`
8. `no production source still names the boolean grades` - walks `app`, `components`, `services` and asserts no
   file outside `__tests__` contains `GRADE_CORRECT` or `GRADE_INCORRECT`
9. `recordQuizAnswer takes a grade, not a boolean` - the seam's source contains `grade: ReviewGrade` and not
   `wasCorrect`

### Checks

- **Automated**: the S2 row of the command table, plus `tsc --noEmit`. Case 9 fails on the tree as it stands.
- **Human, by reading**: the diff of `components/learning/SRSManager.ts:24-30` and `:207` shows three exported
  grades and one private legacy grade, and the migration case at
  `components/learning/__tests__/srsManager.test.js:364` still asserts 4 without having been edited.

### Commit message

```
feat(srs): carry Again, Hard and Good as grades 2, 3 and 5

The scheduler already took a 0 to 5 score, but the app could only send 4 or 1
because the seam mapped a boolean. The three grades replace the boolean pair,
gradeForQuizAnswer maps a verdict at the seam, and recordQuizAnswer now takes a
grade, so a boolean at that call is a type error. The migration's inferred grade
keeps its own name, so no stored row changes. Accepted: ease drifts to 2.60 on a
correct quiz answer. `npm run check` green.
```

## 5. Slice S3. The daily warmup offers Hard or Good

**Goal.** A wrong warmup answer is Again with no tap, and a correct one asks how hard it was before it
advances.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/quizFlowAnswer.ts` | edit | new `warmupGradeStep(correct)` returning `{ kind: 'record-now'; grade }` or `{ kind: 'ask'; grades }` |
| `components/learning/SRSDailyWarmup.tsx` | edit | `handleAnswerSelect` at `:91-111` switches on the step; new grade buttons and a grade-taken guard in the result card at `:275-297`; Next disabled until a grade is picked |
| `components/locales/en.json`, `de.json`, `fi.json` | edit | `review_grade_hard`, `review_grade_good`, `review_grade_again`, `warmup_how_hard` |
| `services/__tests__/quizFlowAnswer.test.js` | edit | the `warmupGradeStep` cases |

### Rules and shapes

```ts
// services/quizFlowAnswer.ts
export type WarmupGradeStep =
  | { kind: 'record-now'; grade: ReviewGrade }
  | { kind: 'ask'; grades: ReviewGrade[] };

export function warmupGradeStep(correct: boolean): WarmupGradeStep {
  return correct
    ? { kind: 'ask', grades: [GRADE_HARD, GRADE_GOOD] }
    : { kind: 'record-now', grade: GRADE_AGAIN };
}
```

- `Again` is in the vocabulary but never offered as a choice (D1). The step for a wrong answer names it as the
  grade to record, which is how the case proves "a wrong answer is always Again".
- The warmup keeps calling `recordAnswer` directly (`components/learning/SRSDailyWarmup.tsx:105-110`); it does
  not go through the quiz seam, and this slice does not change that.
- New state in the warmup: `answerWasCorrect` (set in `handleAnswerSelect` where `isCorrect` is computed at
  `:98`, reset in `handleNext` at `:113-121`) and `gradeRecorded` (a ref, flipped synchronously, because a
  second tap inside one frame is the failure mode the quiz card already guards with `answerDispatchedRef` at
  `components/Question.tsx:316`).
- The result card's Next control at `components/learning/SRSDailyWarmup.tsx:288` gets
  `disabled={answerWasCorrect && !gradeRecorded.current}`. A wrong answer records before the card renders, so
  Next is live at once; a correct one waits for the pick (R4).
- Keep the verdict title's own `judgeAnswer` call at `:281-283`. It is pinned as source text
  (`components/learning/__tests__/srsManager.test.js:596-608`) and the grade must not become a second verdict.
- Either grade button is a `TouchableOpacity` with `testID={`warmup-grade-${grade}`}`, and the pressed one is
  styled by the existing button styles; no new style system.
- Locale values: en `Hard`, `Good`, `Again`, `How hard was that?`; de `Schwer`, `Gut`, `Nochmal`,
  `Wie schwer war das?`; fi `Vaikea`, `Hyvä`, `Uudelleen`, `Kuinka vaikeaa se oli?`. All differ from English,
  so `localeParity.test.js:146` passes without an allow-list entry.

### Jest cases

1. `a correct warmup answer asks for Hard or Good` - the step is `ask` with `[3, 5]`
2. `a wrong warmup answer records Again without asking` - the step is `record-now` with grade 2
3. `Again is never offered as a choice` - the offered list of a correct answer contains neither 2 nor any other
   grade
4. `the warmup takes one grade per answer` - source scan: `SRSDailyWarmup.tsx` contains `gradeRecorded` and
   `GRADE_AGAIN`

### Checks

- **Automated**: the S3 row of the command table plus the parity suite; case 2 fails if the wrong branch ever
  offers a choice.
- **Human, by reading**: `components/learning/SRSDailyWarmup.tsx:275-297` shows the explanation card, the two
  grade buttons and a Next control that cannot advance a correct answer until one is pressed.

### Commit message

```
feat(warmup): ask how hard the recall was, and record Again without asking

Only the daily warmup offers a grade, which the owner settled on the surface
that is a review. A wrong answer is Again and is written at once; a correct one
offers Hard or Good and its Next waits for the pick, so one answer is still one
review. `npm run check` green.
```

## 6. Slice S4. The probe gate's Hard case

**Goal.** The `grade >= 3` boundary at `components/learning/SRSManager.ts:562` is proven with a 3, not only with
a 5 and a 2.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/learning/__tests__/srsManager.test.js` | edit | two cases in the `delayed recall probe` describe at `:611` |

### Rules and shapes

- Test only. No production line moves: `components/learning/SRSManager.ts:562` already admits a 3, and the
  ticket's DoD asks for the proof, not for new behaviour.
- The first case uses a fresh card, whose grade-3 branch is a success (`interval 1`, `repetitions 1`), so a
  failure would show either a lapse or a missing anchor.
- The second case seeds `probeRow({ probeDueAt: PROBE_T })` the way
  `components/learning/__tests__/srsManager.test.js:666-681` does, then answers Hard and asserts the probe moved
  a week past that review.
- Tolerance is the file's own one-second window, `expect(Math.abs(x - (Date.now() + 7 * DAY))).toBeLessThan(1000)`,
  because `doRecordAnswer` reads the clock itself (`components/learning/SRSManager.ts:558`).

### Jest cases

1. `a Hard first answer anchors a probe a week out, like any success` - grade 3, fresh card: `firstCorrectAt` is
   a number, `probeDueAt` is now plus seven days within a second, `probeStage` is 1
2. `a Hard review moves a pending probe a week past that review` - seeded pending probe, grade 3,
   `probeDueAt` moves and `firstCorrectAt` stays `PROBE_T`

### Checks

- **Automated**: the S4 row of the command table; changing `grade >= 3` to `grade > 3` must turn case 1 red.
- **Human, by reading**: the two new cases sit inside the existing describe, next to the grade-1 and grade-5
  ones, and no assertion in that describe still names a boolean grade.

### Commit message

```
test(srs): prove the probe anchor admits a Hard answer

The first probe is anchored on grade >= 3, and every existing case used 5 or 2,
so the boundary itself was untested. Two cases put a 3 on either side of it.
`npm run check` green.
```

## 7. Slice S5. Confidence reaches the record

**Goal.** A confidence rating can be written onto a review that already exists, it survives a reload, and it
never touches the schedule.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `components/types.ts` | edit | `export type SRSConfidence = 1 \| 2 \| 3;` before `SRSQuestionData` at `:88`; `confidence?: SRSConfidence` among the optional probe fields at `:98-101` |
| `components/learning/SRSManager.ts` | edit | `doRecordConfidence` and `recordConfidence`, both queued on `writeQueue` at `:581` |
| `services/quizFlowAnswer.ts` | edit | `recordQuizConfidence(quizName, question, confidence)` swallowing its error like `recordQuizAnswer` at `:32-39` |
| `components/learning/__tests__/srsManager.test.js` | edit | the storage cases |
| `services/__tests__/quizFlowAnswer.test.js` | edit | the seam cases |

### Rules and shapes

```ts
// components/learning/SRSManager.ts
const doRecordConfidence = async (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  confidence: SRSConfidence,
): Promise<void> => {
  const allSRSData = await loadSRSData();
  const found = findSRSRecord(allSRSData, quizName, questionText, correctAnswer);
  if (!found) return;
  allSRSData[found.record.questionId] = { ...found.record, confidence };
  if (found.legacyKey && found.legacyKey !== found.record.questionId) {
    delete allSRSData[found.legacyKey];
  }
  await saveSRSData(allSRSData);
};

export const recordConfidence = (
  quizName: string,
  questionText: string,
  correctAnswer: string,
  confidence: SRSConfidence,
): Promise<void> => {
  const run = () => doRecordConfidence(quizName, questionText, correctAnswer, confidence);
  writeQueue = writeQueue.then(run, run);
  return writeQueue;
};
```

- A spread of the row it found, never a rebuild. `calculateNextReview` is not called and no schedule field is
  named, which is the whole point (D11): the review already ran.
- `v` is not written. The row it found is `v: 2` because every review write is
  (`components/learning/SRSManager.ts:389`), and a record that is absent means a settings reset removed it, so
  the write returns rather than re-creating a card from a question nobody is being reviewed on. That mirrors
  `components/learning/SRSManager.ts:627`.
- The re-key/delete pair is copied from `components/learning/SRSManager.ts:567-573` so a confidence tap can
  never leave a duplicate row behind if the review write itself lost to a full disk.
- The seam wrapper exists for the reason `services/quizFlowAnswer.ts:4-9` gives: the screen must not have to
  handle a rejection. It logs with `console.error` and resolves.
- No UI in this slice, so nothing can ask for a confidence that is not yet storable.

### Jest cases

1. `a confidence tap leaves the schedule exactly as the review wrote it` - answer grade 5, capture the row,
   `recordConfidence(..., 1)`, assert `nextReviewDate`, `interval`, `easeFactor`, `repetitions`, `grade` and `v`
   are unchanged and `confidence` is 1
2. `confidence survives a reload` - `loadSRSData()` returns the row with `confidence: 3`
3. `a confidence tap on a card a reset removed writes nothing` - empty storage, call it, the map stays empty
4. `two confidence taps for one answer keep the last one` - 3 then 1, the row reads 1, the schedule is the same
   as case 1
5. `the confidence write is queued with the review write` - a review and a confidence call started in that
   order leave one row carrying both the grade and the confidence
6. `a confidence write that fails does not reject` (`services/__tests__/quizFlowAnswer.test.js`, the shape at
   `:113-122`)

### Checks

- **Automated**: the S5 row of the command table; case 1 fails if the patch touches any schedule field.
- **Human, by reading**: `git diff components/types.ts` shows one new type and one optional field, with the
  comment block at `components/types.ts:71-81` still explaining why `v` stays 2.

### Commit message

```
feat(srs): store a confidence rating on the review it belongs to

The review is recorded the moment the answer lands, so the confidence tap
patches the row it found instead of delaying the schedule into a UI handler. A
second queued write over the same promise chain, changing one field, never
calling the scheduler, and writing nothing when a reset removed the card.
`npm run check` green.
```

## 8. Slice S6. The confidence control and the explanation gate

**Goal.** A wrong answer asks Guessed, Unsure or Sure; a Sure miss opens the explanation even when the setting is
off; nothing else about advancing changes.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/reviewConfidence.ts` | create | `asksConfidence(correct)` and `opensExplanation(showExplanation, correct, confidence)` |
| `components/ConfidencePrompt.tsx` | create | the three buttons, `testID={`confidence-${confidence}`}` |
| `app/(tabs)/index.tsx` | edit | `confidence` state, `lastReviewedRef`, `handleConfidencePick`, the panel condition at `:473-476`, the row, and the auto-advance at `:270-274` |
| `components/locales/en.json`, `de.json`, `fi.json` | edit | `confidence_guessed`, `confidence_unsure`, `confidence_sure`, `confidence_question` |
| `services/__tests__/reviewConfidence.test.js` | create | the gate cases |
| `components/__tests__/questionCard.test.js` | edit | the source scan for the screen wiring |

### Rules and shapes

```ts
// services/reviewConfidence.ts
export function asksConfidence(correct: boolean): boolean {
  return !correct;
}

export function opensExplanation(
  showExplanation: boolean,
  correct: boolean,
  confidence: SRSConfidence | undefined,
): boolean {
  return showExplanation || (!correct && confidence === 3);
}
```

- One rule drives two things: whether the panel renders, and whether the tap advances. If the panel is not
  open after the tap, advance; if it is, its own Next control advances
  (`components/Explanation.tsx:38-41`). That is what keeps D12's suppression from becoming a dead end.
- `app/(tabs)/index.tsx:270-274` becomes `if (!showExplanation && correct) { handleNext(); }`. A correct answer
  behaves exactly as today; a wrong answer waits for the tap.
- The row renders in a new sibling block in the reviewing phase, gated on `asksConfidence(lastAnswerCorrect)` and
  `phase === 'reviewing'`, so it is present whether or not the panel is. Order it after the panel in the JSX,
  inside a view with its own bottom padding; the container at `app/(tabs)/index.tsx` is a column
  (`container` style, `flexDirection: 'column'`), so a sibling stacks under it.
- `lastReviewedRef` holds `{ quizName, question }` from the answered effect (`const { correct, ref, source }`
  at `app/(tabs)/index.tsx:243`) and is cleared in `handleNext` and `handleBack`. The confidence write needs the
  card identity, and a second `setState` round trip to recover it is a race the ref does not have.
- `handleConfidencePick` order: `setConfidence(picked)`, then the fire-and-forget seed call
  (`void recordQuizConfidence(...)`), then `if (!opensExplanation(...)) handleNext()`. `handleNext` clears the
  confidence back to `undefined`, so the next wrong answer starts unasked.
- The three buttons come from a module-scope list so the labels resolve through `t` by variable and the parity
  scan sees them:

```tsx
const CONFIDENCE_OPTIONS: { confidence: SRSConfidence; key: string }[] = [
  { confidence: 1, key: 'confidence_guessed' },
  { confidence: 2, key: 'confidence_unsure' },
  { confidence: 3, key: 'confidence_sure' },
];
```

- Locale values: en `Guessed`, `Unsure`, `Sure`, `How sure were you?`; de `Geraten`, `Unsicher`, `Sicher`,
  `Wie sicher warst du?`; fi `Arvasin`, `Epävarma`, `Varma`, `Kuinka varma olit?`. All differ from English.
- `components/ConfidencePrompt.tsx` takes `{ onPick: (confidence: SRSConfidence) => void }` and nothing else, so
  it holds no state and no timer. It is not rendered outside the quiz reviewing phase.

### Jest cases

1. `a wrong answer is asked for a confidence, a correct one is not` - `asksConfidence`
2. `the setting decides the panel when nothing else does` - `opensExplanation(true, false, undefined)` true,
   `opensExplanation(false, false, undefined)` false
3. `a confident miss opens the panel with the setting off` - `opensExplanation(false, false, 3)` true
4. `a guessed or unsure miss leaves the panel as the setting has it` - `opensExplanation(false, false, 1)` and
   `(false, false, 2)` false
5. `the quiz screen asks for a confidence only after a wrong answer and advances when no panel opens` - source
   scan for `asksConfidence(lastAnswerCorrect)`, `opensExplanation(`, `void recordQuizConfidence(` and the
   `if (!showExplanation && correct)` advance

The type of `SRSConfidence` needs no runtime case: `tsc --noEmit` is the check, since a `4` at the prompt is a
compile error rather than a failing assertion.

### Checks

- **Automated**: the S6 row of the command table plus the parity suite; case 3 fails if the `confidence === 3`
  clause is dropped, case 5 fails if the advance stays unconditional.
- **Human, by reading**: `app/(tabs)/index.tsx` renders the panel and the row in one reviewing block, and
  `handleAnswerSelection` advances only on a correct answer when the setting is off. There is no second place in
  the app that offers a confidence.

### Commit message

```
feat(quiz): one tap of confidence after a miss, and a Sure miss opens the why

The signal decides where explanation effort goes, which is the hypercorrection
case: asked only after a wrong answer, stored on the record by the slice before
this one, and a Sure miss opens the panel even with the setting off. The
auto-advance waits for the tap, so nothing is skipped while it is asked.
`npm run check` green.
```

## 9. Slice S7. A typed answer the judge cannot settle asks the user

**Goal.** Typing a paraphrase of a prose answer shows the stored answer and asks the user to confirm, instead of
scoring a wording difference wrong, and an integer item behaves exactly as today.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/answerMode.ts` | edit | new sibling `needsSelfCheck(correctAnswer, input)`; `judgeAnswer` untouched |
| `components/Question.tsx` | edit | `selfCheckPending` state and `selfCheckTakenRef`; the branch in `handleTextInputSubmit` at `:756-788`; `setSelfCheckPending(false)` in the reset effect at `:358-378`; the self-check block inside the text-input branch at `:889-941` |
| `components/locales/en.json`, `de.json`, `fi.json` | edit | `self_check_question`, `self_check_yes`, `self_check_no` |
| `services/__tests__/answerMode.test.js` | edit | the predicate cases |
| `components/__tests__/questionCard.test.js` | edit | the wiring scan |

### Rules and shapes

```ts
// services/answerMode.ts
export function needsSelfCheck(correctAnswer: string, input: string): boolean {
  return !isTypedAnswer(correctAnswer) && !judgeAnswer(correctAnswer, input);
}
```

- The invariant that makes the confirmation honest: the self-check appears only when `judgeAnswer` has already
  returned false. So "I was wrong" passes `textInputValue` upward and the parent's own `judgeAnswer` at
  `services/quizSession.ts:203` cannot flip it to correct; "I was right" passes `correctAnswer`, which
  `judgeAnswer(correctAnswer, correctAnswer)` accepts. State this in the code comment: the card is not
  overturning the judge, it is filling the only blank the judge leaves.
- The substitution is the shape the card already uses on its own correct branch,
  `handleAnswerSelection(isCorrect ? correctAnswer : textInputValue)` at `components/Question.tsx:781`, pinned as
  source text by `services/__tests__/quizFlowAnswer.test.js:208-214`. Nothing in `services/quizSession.ts`
  changes.
- `handleTextInputSubmit` keeps its guards at `:757-758` and its `answerDispatchedRef` flip, then branches: if
  `needsSelfCheck(correctAnswer, textInputValue)` set the self-check and return, otherwise run exactly the code
  it runs today. `answerDispatchedRef` stays true while the confirmation is pending, which is what stops the
  multiple choice buttons and a second submit.
- `handleSelfCheck(right: boolean)` guards on `selfCheckTakenRef.current` flipped synchronously (the reason at
  `components/Question.tsx:311-316`), clears the pending state, resets `answerDispatchedRef` and the text input,
  and calls `handleAnswerSelection(right ? correctAnswer : textInputValue)`. Resets happen before the dispatch,
  so a re-render the dispatch causes cannot leave the card in the self-check state.
- The block renders the stored answer with the existing `correct_answer_is` key
  (`components/locales/en.json:45`) plus the three new keys, and hides `submit_answer`'s check and times icons
  because neither verdict is known yet.
- Locale values: en `Did you get it right?`, `Yes, I was right`, `No, I was wrong`; de `Hast du es richtig
  gehabt?`, `Ja, ich hatte recht`, `Nein, ich lag falsch`; fi `Menikö oikein?`, `Kyllä, olin oikeassa`,
  `Ei, olin väärässä`.
- Numbers the self-check can never reach: `isTypedAnswer` rejects a decimal, a unit and a fraction
  (`services/answerMode.ts:11-13`), so an item answered `1.000` takes the self-check as well. That is the
  intended reading of D5, not a gap, and the case below says so out loud.

### Jest cases

1. `a paraphrase of a prose answer asks for a self-check` - `needsSelfCheck('Paris', 'pariss')` true and
   `judgeAnswer('Paris', 'pariss')` false in the same case
2. `a matching prose answer needs no self-check` - `needsSelfCheck('Paris', ' Paris ')` false
3. `an integer item never asks` - `needsSelfCheck('7', '8')` false
4. `an answer that is not a plain integer asks, because the card cannot type it` -
   `needsSelfCheck('3/4', '0.75')` true
5. `the card asks before it tells, and the answer it hands up is the one the judge accepts` - source scan:
   `Question.tsx` contains `needsSelfCheck(correctAnswer, textInputValue)`,
   `handleAnswerSelection(right ? correctAnswer : textInputValue)` and `testID="quiz-self-check"`, and does not
   contain a fourth comparison of its own
6. `judgeAnswer is unchanged` - the parity case already in `services/__tests__/answerMode.test.js` keeps
   passing, and `git diff services/answerMode.ts` shows one added function

### Checks

- **Automated**: the S7 row of the command table plus the parity suite; case 1 fails if `needsSelfCheck` returns
  false, case 5 fails if the card judges instead of asking.
- **Human, by reading**: `components/Question.tsx:889-941` shows the input, the submit button, the self-check
  block with the stored answer, and no path where a non-typeable answer is scored without the user's
  confirmation.

### Commit message

```
feat(question): ask the user instead of scoring a wording difference wrong

judgeAnswer folds case and trims, so a typed paraphrase of a prose answer is
false with no way to tell a miss from a rewording. Where the answer is not a
plain integer the card now shows the stored answer and asks; the verdict it
hands up is the one judgeAnswer already accepts, so nothing above the card
changes. `npm run check` green.
```

## 10. Mutation table

| # | Guard | The one-line revert | The test that must go red |
| --- | --- | --- | --- |
| 1 | `GRADE_GOOD = 5` (`components/learning/SRSManager.ts:24-30`) | set it to 4 | S2 case 3, `a grade 5 stores a success` |
| 2 | `gradeForQuizAnswer` maps both verdicts (`services/quizFlowAnswer.ts`) | return `GRADE_GOOD` for both | S2 case 7 |
| 3 | `warmupGradeStep` offers Hard and Good only | add `GRADE_AGAIN` to the `ask` list | S3 case 3 |
| 4 | the probe gate is `grade >= 3` (`components/learning/SRSManager.ts:562`) | make it `grade > 3` | S4 case 1 |
| 5 | the confidence patch writes one field | add `grade: confidence` to the spread | S5 case 1 |
| 6 | `opensExplanation` opens on a Sure miss | drop `&& confidence === 3` | S6 case 3 |
| 7 | `needsSelfCheck` composes typeability and the judge | return `false` | S7 case 1 |
| 8 | the card calls `needsSelfCheck` at the call site | call `judgeAnswer` twice, as today | S7 case 5 |

## 11. Risk register

| # | Risk | Mitigation |
| --- | --- | --- |
| 1 | A correct warmup answer whose grade is never picked leaves no review | Next is disabled until a grade is taken (R4); the residual window is the same one any tap has |
| 2 | With `showExplanation` off, a wrong answer no longer advances by itself, so a user who ignores the row sits still | three buttons are the only control in that phase and Back still works; D12 accepts the cost |
| 3 | The quiz round's ease drifts (2.60 / 2.18 rather than 2.50 / 1.96), so later intervals move | accepted in D10; S2's cases state the values so the drift is visible rather than discovered |
| 4 | S2 touches 15 test call sites, and a wrong rename would assert the old grade silently | the per-grade cases assert the literal numbers 2, 3 and 5, not the constants |
| 5 | `toBe(2.18)` fails on the binary value | R2: every ease assertion is `toBeCloseTo` |
| 6 | The self-check adds a tap for every prose item when `textInputAnswerMode` is on | D5 accepts it; the item count is 220 of 4210 typeable, so most reviews with that setting are self-checked |
| 7 | A root-owned artifact breaks the gate for the owner | every command runs as `maverock24`, per `state.md` |
| 8 | The confidence write lands before the review write and finds no card | it returns, and the review still lands; case 3 in S5 pins the empty case |

## 12. Definition of done

From a clean tree on `master`, in this order:

1. `sudo -u maverock24 npx prettier --write <changed paths>` - no output after the first pass.
2. `sudo -u maverock24 npx tsc --noEmit` - no output.
3. `sudo -u maverock24 npx eslint . --ext .js,.jsx,.ts,.tsx` - no output.
4. `sudo -u maverock24 npm run test:ci` - all suites green, at least the 43 suite files present today plus
   `components/__tests__/questionCard.test.js` and `services/__tests__/reviewConfidence.test.js`.
5. `sudo -u maverock24 npm run check` - green in one command, tail recorded in the review artifact.
6. `git log --oneline 5798df6..HEAD` - seven commits, each body ending `QRSPI: review-upgrade`.

The ticket's DoD, mapped: grades reach the scheduler as 2, 3 and 5 with a case per grade (S2); no call site can
send a boolean (S2 case 9 plus the union on the seam); a typed non-typeable review falls back to the self-check
(S7); confidence is stored, survives the migration and opens the panel on a confident miss (S5 and S6); the
probe anchoring holds with a Hard case (S4).

What no automated test reaches, and a human must read:

- The confidence row and the explanation panel rendering in the same phase, with the panel on and off
  (`app/(tabs)/index.tsx`). There is no renderer in the suite (R7).
- The warmup's Next being disabled until a grade is taken (`components/learning/SRSDailyWarmup.tsx`).
- The layout of the self-check block against the existing hint and submit styles.
- The absence of a browser proof: `e2e/` is excluded from `test:ci` (`package.json:23-27`) and this effort adds
  no spec. S1 exists so a spec can address the field by role instead of by placeholder text, when someone writes
  one.

## 13. Implementation record

All seven slices landed on `master`, one commit each, in plan order, with the trailer `QRSPI: review-upgrade`.

| Slice | Commit | What it left behind |
| --- | --- | --- |
| S1 | `1fc90db` | `quiz-typed-input`, `quiz-typed-submit`, and the scan file |
| S2 | `cabedf5` | grades 2/3/5, `ReviewGrade`, `gradeForQuizAnswer`, seam without a boolean |
| S3 | `f2b9dca` | warmup offers Hard or Good, Again automatic, Next waits for a grade |
| S4 | `4180345` | the Hard (3) probe cases, test only |
| S5 | `fa726f7` | `SRSConfidence`, `confidence` on the row, queued patch, seam wrapper |
| S7 | `9c9f6d0` | `needsSelfCheck`, the confirmation block, three locale keys |
| S6 | `ad5a559` | the confidence row, `opensExplanation`, the narrowed auto-advance |

Gate after the last slice, as maverock24 on node 24: `npm run check` green, 46 suites, 819 tests, 1 snapshot.

Carried to Review, flagged by the implementers and not decided in the tree:

1. `review_grade_again` is in the three locale files but nothing renders it (S3).
2. A later review drops `confidence`, which is correct because the rating belongs to the answer it was asked
   about (S5).
3. The typed input stays editable while the self-check is pending, so an edit before the tap changes the string
   the "wrong" branch hands up (S7).
4. `handleConfidencePick` has no double-tap guard, as planned (S6).
