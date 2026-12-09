# Research 3: review-record storage (Q9) and the explanation panel (Q10)

Scope: ticket questions 9 and 10 only. Facts carry `file:line`. No recommendation, no design.

## Q9

### Which layer backs the review record

- The review record is stored by AsyncStorage, imported at `components/learning/SRSManager.ts:6`. The dependency is `"@react-native-async-storage/async-storage": "1.23.1"` (`package.json:63`). No SQLite or MMKV dependency is declared for it.
- One key holds the whole map: `const SRS_STORAGE_KEY = '@quizzy_srs_data'` (`components/learning/SRSManager.ts:16`). Read at `components/learning/SRSManager.ts:268`, written at `components/learning/SRSManager.ts:294` (`JSON.stringify(data)`).
- The value is one JSON object whose values are records: `Record<string, SRSQuestionData>` (`components/learning/SRSManager.ts:291`, `components/learning/SRSManager.ts:263-265`).
- `expo-file-system` is a dependency (`package.json:72`) but is used for the quiz bank and the APK download, not the review record: `components/Quizprovider.tsx:582-586` writes `quizzes.json`, `services/androidUpdate.ts:88-95` downloads a release.
- The key is removed by the progress reset: `'@quizzy_srs_data'` sits in `PROGRESS_STORAGE_KEYS` (`services/progressReset.ts:70`), removed via `AsyncStorage.multiRemove` (`services/progressReset.ts:94`). Tests pin the literal at `components/__tests__/settingsDefaults.test.js:122` and `services/__tests__/progressReset.test.js:100,106`.

### Record shape

`SRSQuestionData` (`components/types.ts:88-102`):

- `questionId: string` (`components/types.ts:89`)
- `quizName: string` (`components/types.ts:90`)
- `nextReviewDate: number` timestamp (`components/types.ts:91`)
- `interval: number` days (`components/types.ts:92`)
- `easeFactor: number` (`components/types.ts:93`)
- `repetitions: number` (`components/types.ts:94`)
- `v: number` (`components/types.ts:95`)
- `grade: number` 0 to 5 (`components/types.ts:96`)
- `gradeSource?: 'legacy-binary'` (`components/types.ts:97`)
- `firstCorrectAt?: number` (`components/types.ts:98`)
- `probeDueAt?: number | null` (`components/types.ts:99`)
- `probeStage?: 1 | 2` (`components/types.ts:100`)
- `probeResults?: SRSProbeResult[]`, capped at 10 (`components/types.ts:101`, cap at `services/recallProbe.ts:37`)

The probe result shape is `{ stage; correct; answeredAt }` (`components/types.ts:82-86`).

### Version and schema marker

- The version lives per row, not on the blob: `v` 1 means migrated, 2 means the graded scheduler wrote it (`components/types.ts:72-75`, `components/types.ts:95`). No blob-level version key exists.
- Values written by the scheduler: `v: 1` with `gradeSource: 'legacy-binary'` for a converted row (`components/learning/SRSManager.ts:219-221`), `v: 2` for a new card (`components/learning/SRSManager.ts:327`) and `v: 2` from every scheduled review (`components/learning/SRSManager.ts:389`).
- There is no other schema marker in the app's other persisted providers: a grep for `version|schemaVersion|schema` over `hooks/useGameProgress.ts`, `components/gamification/GamificationProvider.tsx`, `components/LearningTodosProvider.tsx`, `components/Quizprovider.tsx` returns no match.
- The record comment states the rule that keeps `v` at 2 while fields are added: optional keys are legal, and the `v >= 2` branch carries unknown keys forward (`components/types.ts:77-79`).

### How a record written under old code is read by new code

Load path: `loadSRSData` (`components/learning/SRSManager.ts:263-285`) reads the key, `JSON.parse` inside a try (`components/learning/SRSManager.ts:267-276`), then runs `migrateSRSMap` (`components/learning/SRSManager.ts:278`) and logs one warning when anything was converted or dropped (`components/learning/SRSManager.ts:279-283`).

Guards and defaults, in order of application:

1. A non-object value returns `null`, i.e. the row is dropped: `components/learning/SRSManager.ts:175-177`.
2. A row with no usable `nextReviewDate` (not a finite number, or `<= 0`) is dropped: `components/learning/SRSManager.ts:180-186`. This is the only drop reason (`components/learning/SRSManager.ts:167-169`).
3. `interval` defaults to 0 when not a finite non-negative number, `repetitions` to 0 when not a non-negative integer, `easeFactor` is clamped to 1.3 to 5 with default 2.5 (`components/learning/SRSManager.ts:137-162`).
4. A row already carrying `v >= 2`, or carrying `gradeSource: 'legacy-binary'`, is returned as `{ ...row, interval, repetitions, easeFactor }`, so unknown keys survive: `components/learning/SRSManager.ts:190-200`.
5. Any other row is rebuilt field by field with `v: 1` and an inferred grade: grade 4 when `repetitions > 0 && interval > 0`, otherwise 2, plus `gradeSource: 'legacy-binary'` (`components/learning/SRSManager.ts:202-222`). Unknown keys are not carried forward on this branch.
6. `migrateSRSMap` refuses a blob that is not a plain object and counts what it stamped and dropped (`components/learning/SRSManager.ts:230-258`).
7. A missing record is created fresh as `v: 2, grade: 0`, due immediately (`components/learning/SRSManager.ts:319-329`).

Tests pinning those behaviours: `components/learning/__tests__/srsManager.test.js:224-237` (a v2 row comes back untouched), `components/learning/__tests__/srsManager.test.js:239-253` (migration is idempotent, second pass reports 0 stamped), `components/learning/__tests__/srsManager.test.js:255-266` (only the unusable `nextReviewDate` rows drop), `components/learning/__tests__/srsManager.test.js:307-326` (an unknown extra field on a legacy row is not carried forward), `components/learning/__tests__/srsManager.test.js:855-873` (a v2 row without probe fields keeps exactly its own keys), `components/learning/__tests__/srsManager.test.js:516-588` (a stamped row is repaired on every load).

### Write path

- `recordAnswer` serialises every write through one promise chain (`components/learning/SRSManager.ts:581`, `components/learning/SRSManager.ts:596-599`).
- The write is read-modify-write of the whole map: load at `components/learning/SRSManager.ts:544`, assign the updated record at `components/learning/SRSManager.ts:567`, delete the superseded legacy key at `components/learning/SRSManager.ts:571-573`, save the whole map at `components/learning/SRSManager.ts:575`.
- `saveSRSData` swallows a storage error with `console.error` (`components/learning/SRSManager.ts:293-297`).

### Where the record is read back

- `getDueQuestions` (`components/learning/SRSManager.ts:400-405`), `getDueProbes` (`components/learning/SRSManager.ts:494-499`), `doRecordAnswer` (`components/learning/SRSManager.ts:544`), `doRecordProbeAnswer` (`components/learning/SRSManager.ts:620`), `getSRSStats` (`components/learning/SRSManager.ts:663-680`).
- Consumer in UI: `components/learning/SRSDailyWarmup.tsx:81-82` calls `getDueQuestions` and `getSRSStats`; `app/(tabs)/learn.tsx:25` imports `getDueProbes`.

### Precedent migration in this repo

- One precedent, in this same file and key: commit `aa84566` ("Make the app's learning record true, and stop inventing exercises") added `migrateSRSRecord` (found with `git log -S"migrateSRSRecord" -- components/learning/SRSManager.ts`, earliest hit `aa84566`).
- What it touched, per its own message: the stored record gained `v`, `grade` and `gradeSource: 'legacy-binary'`; the migration infers grade 4 for a row with repetitions and 2 for a lapse, keeps existing intervals, short-circuits on the stamp it wrote, and drops malformed blobs to empty instead of throwing (commit message of `aa84566`).
- `components/learning/SRSManager.ts:96-99` names that effort as the pre-D2 id, and the " (Retry)" suffix rule it introduced is still there at `components/learning/SRSManager.ts:20` and `components/learning/SRSManager.ts:69-77`.
- A later commit, `5798df6`, added the probe anchoring and changed the record shape again without bumping `v` (found with `git log -S"anchorProbeToLastReview" -- services/recallProbe.ts`; `components/learning/SRSManager.ts:562-566`).
- No other migration exists in the repo: a grep for `migrat` across `*.ts`/`*.tsx` outside `node_modules` and `e2e` returns hits only in `components/learning/SRSManager.ts:134,171,226,230-282`, `components/types.ts:74,76,79`, and the doc comments at `components/learning/SRSManager.ts:164-170`.

### Q9 items that are unresolved

- Whether a confidence field on a v1 row survives the load: `unresolved` as a question about the future field, but the mechanism is pinned. A legacy row (no `v`) is rebuilt field by field (`components/learning/SRSManager.ts:209-222`), and `components/learning/__tests__/srsManager.test.js:307-326` asserts an unknown key on such a row is dropped; a row already at `v >= 2` keeps unknown keys (`components/learning/SRSManager.ts:199`).
- Whether any stored blob exists with a `v` other than 1 or 2: `unresolved`, no code path writes one (`components/learning/SRSManager.ts:219`, `:327`, `:389` are the only three writers).

## Q10

### Which component owns the explanation panel

Two separate explanation surfaces exist, and neither is shared with the other.

1. Quiz round: `components/Explanation.tsx` (`export const Explanation` at `components/Explanation.tsx:21`), props `answerIsCorrect, explanation, currentQuestionIndex, selectedQuizAnswersAmount, handleNext, showTotal` (`components/Explanation.tsx:10-17`). It renders the correct/wrong verdict from `answerIsCorrect` (`components/Explanation.tsx:32`) and the explanation body at `components/Explanation.tsx:91`. It is mounted by the quiz screen at `app/(tabs)/index.tsx:473-487`.
2. Warmup review: `components/learning/SRSDailyWarmup.tsx`, an inline card at `components/learning/SRSDailyWarmup.tsx:275-297` with the verdict at `:281-283` and `currentQuestion.explanation` at `:286`.
3. Delayed-recall check: `components/learning/RecallCheck.tsx`, an inline card at `components/learning/RecallCheck.tsx:361-380`, verdict at `:364-366`, `currentProbe.explanation` at `:369`.

`components/Explanation.tsx` has no `testID` (grep for `testID` in that file returns nothing).

### What condition decides it opens

Quiz round (`components/Explanation.tsx` mount):

- The panel is rendered when `showExplanation && session !== null && session.phase === 'reviewing' && !showReader` (`app/(tabs)/index.tsx:473-476`).
- `showExplanation` is a persisted AsyncStorage boolean, key `'showExplanation'`, default `false` (`components/Quizprovider.tsx:705`, `components/Quizprovider.tsx:165`), toggled in settings (`app/(tabs)/settings.tsx:277`) and cleared by the reset (`services/progressReset.ts:61`).
- `phase === 'reviewing'` is set by the answer transition of the session reducer (`services/quizSession.ts:219`); the phase type is `'answering' | 'reviewing' | 'finished'` (`services/quizSession.ts:38-39`).
- The same flag decides the auto-advance: when `showExplanation` is false the screen advances immediately after recording the answer (`app/(tabs)/index.tsx:270-274`).

Warmup review (`components/learning/SRSDailyWarmup.tsx`):

- The card is gated only by local `showResult`, set true at the top of `handleAnswerSelect` (`components/learning/SRSDailyWarmup.tsx:95`), which returns early on a repeat tap (`components/learning/SRSDailyWarmup.tsx:92`), and reset on Next (`components/learning/SRSDailyWarmup.tsx:117`).

Delayed-recall check (`components/learning/RecallCheck.tsx`):

- Gated by local `showResult` (`components/learning/RecallCheck.tsx:152`, `:361`), and the repeat-tap rule is the exported predicate `canAcceptAnswer(showResult, probe)` (`components/learning/RecallCheck.tsx:102-107`), called at `components/learning/RecallCheck.tsx:180`.

### Which tests pin those conditions

- `components/Explanation.tsx` visibility is not pinned by any test. No test or spec file references the component: grep for `Explanation` in `components/__tests__/`, `e2e/` and `__tests__/` matches only `components/__tests__/settingsDefaults.test.js`, `e2e/quiz.spec.ts`, `e2e/games.spec.ts` and `e2e/i18n-coverage.spec.ts`, and those hits are the `showExplanation` setting or the unrelated grammar-game explanation.
- `e2e/quiz.spec.ts:118` seeds `'showExplanation'` into `window.localStorage` alongside the other settings, so the switch value is set up but the panel is not asserted.
- The phase that opens it is pinned: `services/__tests__/quizSession.test.js:135` asserts `answered.session.phase === 'reviewing'` after an answer, with the comment naming `app/(tabs)/index.tsx:254-283` as the consumer.
- The `showExplanation` default is pinned: `components/__tests__/settingsDefaults.test.js:74` (`showExplanation: false` inside the whole default snapshot).
- The reset key list is pinned: `components/__tests__/settingsDefaults.test.js:122` and `services/__tests__/progressReset.test.js:100,106`.
- `components/learning/SRSDailyWarmup.tsx` has no test file: grep for `SRSDailyWarmup` in `*.test.js` returns nothing.
- The delayed-recall gate is pinned: `components/learning/__tests__/recallCheck.test.js:140-156` covers `canAcceptAnswer` (first tap accepted, second refused, no probe refused).

### Where a one-tap confidence rating fits, as the flow stands

Facts about the existing flow, no design:

- One tap is already guarded to one review write: `answerDispatchedRef` in `components/Question.tsx:316` and the work in `components/Question.tsx:311-316` explain it, with a pending-dispatch cancel on a new question (`components/Question.tsx:322`).
- The quiz screen already receives the verdict and the reference from the reducer: `const { correct, ref, source } = transition.effect` (`app/(tabs)/index.tsx:243`), stores it as `lastAnswerCorrect` (`app/(tabs)/index.tsx:244`), and calls the review write at `app/(tabs)/index.tsx:269` (`void recordQuizAnswer(ref.quizName, source, correct)`).
- The seam between judging and scheduling is `recordQuizAnswer` (`services/quizFlowAnswer.ts:27-40`), which maps a boolean to `GRADE_CORRECT : GRADE_INCORRECT` at `services/quizFlowAnswer.ts:34`. Its doc comment names it as the file that changes when the review UI produces three grades (`services/quizFlowAnswer.ts:4-8`).
- The warmup writes directly, not through the seam: `components/learning/SRSDailyWarmup.tsx:105-110` calls `recordAnswer` with `isCorrect ? GRADE_CORRECT : GRADE_INCORRECT`.
- The current grade constants are 4 and 1 (`components/learning/SRSManager.ts:29-30`).
- No confidence field exists today: grep for `confidence` across `*.ts`/`*.tsx`/`*.js` outside `node_modules` returns one unrelated hit, `services/games/grammarRules.ts:6`.
- The quiz screen's review phase holds no room between the answer and the advance when `showExplanation` is false, because `handleNext()` is dispatched inside `handleAnswerSelection` (`app/(tabs)/index.tsx:270-274`).

### Q10 items that are unresolved

- Whether a confidence tap could live inside `components/Explanation.tsx` without a new screen: `unresolved`. This file records only that the panel is a component with its own Next handler (`components/Explanation.tsx:38-41`) and that no test constrains its contents.
- Which of the three explanation surfaces the effort means by "the explanation panel": `unresolved` from the ticket text alone; the ticket's DoD says "opens the explanation panel for a confident miss" (`ticket.md`, Definition of done) without naming the component, and three surfaces render an explanation (above).
