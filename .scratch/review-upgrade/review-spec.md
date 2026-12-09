# Spec review: review-upgrade

Range: `5798df6..ad5a559` (7 commits). Reviewer: adversarial spec axis. Nothing fixed, nothing committed, gate not run.

## Verdict at a glance

| # | Item | Verdict |
| --- | --- | --- |
| DoD 1 | Grades 2, 3, 5 reach the scheduler, test per grade, no boolean call site | MET |
| DoD 2 | Typed recall via `judgeAnswer`, non-typeable falls back to self-check | MET in shape, one MAJOR hole in the self-check (F1) |
| DoD 3 | Confidence stored, survives the migration, opens the panel on a confident miss | MET |
| DoD 4 | Probe anchoring holds, plus a Hard case | MET |
| DoD 5 | `npm run check` green, one commit carrying the trailer | PARTIAL: gate not verified, 7 commits not 1 (F8) |

## Note on tool output

Two reads in this session contradicted the commit under review: `services/quizFlowAnswer.ts:51` came back as `GRADE_HARD` (it is `GRADE_AGAIN`), and `components/learning/SRSManager.ts` came back as dirty with an `interval + 1` line (it is clean). Re-verified with `git hash-object components/learning/SRSManager.ts` = `git rev-parse ad5a559:components/learning/SRSManager.ts` = `4f33e93`, `git diff --numstat` empty, `git status --porcelain --untracked-files=no` empty. Every line number below was taken from `git show ad5a559:<path>`.

## Definition of done

| DoD line | Verdict | Evidence |
| --- | --- | --- |
| Three grades reach the scheduler as 2, 3 and 5 | MET | `components/learning/SRSManager.ts:35-37`; warmup writes `GRADE_AGAIN` at `components/learning/SRSDailyWarmup.tsx:117`, `GRADE_HARD` at `:335`, `GRADE_GOOD` at `:354` |
| A test per grade | MET | `components/learning/__tests__/srsManager.test.js`, the three `a grade 2/3/5 stores ...` cases, literals 2, 3, 5 |
| A test that no call site can still send a boolean | MET | `services/__tests__/quizFlowAnswer.test.js`, `no production source still names the boolean grades` plus `recordQuizAnswer takes a grade, not a boolean`; and `recordAnswer`'s fourth parameter is still `grade: number`, so `true` is a type error |
| Typed recall judged by `judgeAnswer`, never a fourth comparison | MET | `components/Question.tsx` contains exactly two `judgeAnswer(` calls, both pre-existing; `services/answerMode.ts:33-48` byte-identical, only `:64` added |
| A typed review of a non-typeable item falls back to the self-check | MET in shape, hole at F1 | `services/answerMode.ts:64` (`!isTypedAnswer && !judgeAnswer`); `components/Question.tsx:777-780`. Reachable because `useTextInput = textInputAnswerMode \|\| forceTextInput \|\| typedAnswer` at `:271` |
| Confidence is stored | MET | `components/types.ts:108`; `components/learning/SRSManager.ts:697` |
| Survives the migration | MET | `components/learning/SRSManager.ts:203-210`: the `v >= 2` branch spreads the stored row, so `confidence` carries. Tested by `confidence survives a reload` |
| Opens the panel for a confident miss | MET | `services/reviewConfidence.ts:26`; wired at `app/(tabs)/index.tsx:514`, row gated at `:538` |
| Probe anchoring still holds, plus a Hard case | MET | gate unchanged at `components/learning/SRSManager.ts:575`; two cases added in the `delayed recall probe` describe |
| `npm run check` green as maverock24 | NOT VERIFIED | Not run, per the review brief |
| One commit on master carrying `QRSPI: review-upgrade` | PARTIAL | 7 commits, every one carries the trailer (F8) |

## Decisions D1 to D12

| D | What it said | Hunk that carries it | Verdict |
| --- | --- | --- | --- |
| D1 | Correctness gates the grade; Again automatic on a miss | `services/quizFlowAnswer.ts:51` (`record-now`, `GRADE_AGAIN`); `SRSDailyWarmup.tsx:117` compares `step.grade === GRADE_AGAIN` | MET |
| D2 | Only the daily warmup offers a grade | `GRADE_HARD`/`GRADE_GOOD` appear in production only in `SRSDailyWarmup.tsx`; the quiz round maps automatically at `app/(tabs)/index.tsx:289` | MET |
| D3 | Asked only after a miss; `confidence === 3` opens the panel with the setting off; never on a correct answer | `services/reviewConfidence.ts:22-26`; `app/(tabs)/index.tsx:538` | MET |
| D4 | Keep the probe code; the DoD's Hard case is the deliverable | `SRSManager.ts:575` untouched; two new cases | MET |
| D5 | Typed path kept, self-check where the judge cannot settle | `services/answerMode.ts:64`; `components/Question.tsx:777, 984` | MET, invariant broken at F1 |
| D6 | `GRADE_AGAIN/HARD/GOOD`, old names gone, one mapping, boolean is a type error | `SRSManager.ts:35-41`; scan case passes | MET. Divergence: the tree says the parameter becomes `grade: number`, shipped `grade: ReviewGrade` (`services/quizFlowAnswer.ts:57`), which is stronger and recorded in plan S2 |
| D7 | `confidence?: 1\|2\|3`, `v` stays 2, attached after `calculateNextReview` | `components/types.ts:92,108`; no `v` written | MET, with the `v: 1` edge at F6. Divergence: "attached in `doRecordAnswer`" is superseded by D11's separate queued write |
| D8 | `judgeAnswer` not widened; typeability consulted at the call site | `services/answerMode.ts` diff is one appended function; `Question.tsx:777` | MET. The composition lives in `needsSelfCheck` rather than literally at the call site, which plan R6 pre-recorded |
| D9 | A `testID` on the input and its submit button | `components/Question.tsx:927, 947` | MET |
| D10 | Quiz round sends the same vocabulary, ease drift accepted | `services/quizFlowAnswer.ts:31-33`; `app/(tabs)/index.tsx:289`; ease 2.6 / 2.18 asserted in `quizFlowAnswer.test.js` | MET |
| D11 | Second queued write, one field, never touches the schedule | `SRSManager.ts:697` (one field), `:723` (same `writeQueue`) | MET |
| D12 | Buttons in the reviewing phase, auto-advance suppressed for a miss | `app/(tabs)/index.tsx:290, 538-541` | MET. Divergence: shipped as a sibling block, not "inside the same block", which plan R3 justified because that block is gated on `showExplanation` |

No decision landed against its wording without the plan recording why.

## Section 13 items, judged

| Flag | Verdict |
| --- | --- |
| 1. `review_grade_again` in three locale files, rendered nowhere | MINOR, not a defect against ticket or tree. Plan S3 named the key; neither the ticket nor the tree asks for an `Again` label. Dead copy, gate unaffected (F5) |
| 2. A later correct review rewrites the row without `confidence` | Not a defect; the flag misdescribes it. `calculateNextReview` spells out its return literal (`SRSManager.ts:395-405`) and does not carry `confidence`, so the field is deleted, not left stale. Dropping is the right semantic: a new answer cannot inherit the old rating. Fix the plan's wording (F7) |
| 3. Typed input stays editable while the self-check is pending | DEFECT, MAJOR. `editable={!textInputSubmitted}` (`Question.tsx:939`) and the self-check path returns at `:780` before `setTextInputSubmitted(true)`, so `handleSelfCheck(false)` at `:824` hands up the live `textInputValue`. The comment at `:810-813` claims the opposite (F1) |
| 4. `handleConfidencePick` has no double-tap guard | MINOR defect, worse than described. Off-setting Sure tap opens the panel, the row stays rendered (`index.tsx:538`), a second tap on Guessed makes `opensExplanation` false and advances past the panel just opened (F3) |

## Findings, worst first

### F1 MAJOR: the self-check can score a declared-wrong answer as correct

`components/Question.tsx:824`, with `:939` and the false comment at `:810-813`.

`handleSelfCheck` passes `textInputValue` for the "No, I was wrong" branch. `textInputValue` is the current render's value, and the input is still editable while the check is pending: `editable={!textInputSubmitted}` and `:777-780` returns before `setTextInputSubmitted(true)`. Type `pariss`, submit, see `Paris`, edit the field to `Paris`, tap "No, I was wrong": the parent judges `correctAnswer` against `Paris`, scores it correct, and `app/(tabs)/index.tsx:289` records Good (5) for an answer the user declared wrong. This is the invariant D5 and plan S7 build the feature on, and the comment states it as a guarantee.

Smallest fix: `editable={!textInputSubmitted && !selfCheckPending}`. One attribute, no state.

### F2 MINOR: the confidence row stalls a timed round past its deadline

`app/(tabs)/index.tsx:290`, with `:145-146` and `:354`.

With `showExplanation` off, a miss no longer advances, so every wrong answer now needs a confidence tap. `timedRoundRunning` is `roundDeadline !== null && session.phase !== 'finished'`, so the interval at `:354` keeps firing during `reviewing` and `tick` finishes the round (`services/quizSession.ts:287-311`). D2 kept the grade control out of the quiz round to protect the 1400 ms/2800 ms advance, and this adds a required tap back to every miss there, including a timed one.

Smallest fix: skip the row when `session.roundDeadline !== null`.

### F3 MINOR: a second confidence tap skips the panel the first one opened

`app/(tabs)/index.tsx:303-312`, with `:538`.

No guard, so the handler runs again on the same miss. With the setting off, Sure opens the panel and leaves the row mounted; a following Guessed makes `opensExplanation(false, false, 1)` false and calls `handleNext()`, closing the panel and moving on. Two writes also land on one review.

Smallest fix: `if (confidence !== undefined) return;` at the top of `handleConfidencePick`.

### F4 MINOR: the `ask` step's `grades` payload is dead, so the grades are declared twice

`services/quizFlowAnswer.ts:46,50`, with `components/learning/SRSDailyWarmup.tsx:335,354`.

No production code reads `.grades` or tests `kind === 'ask'` (grep over `app`, `components`, `services` returns nothing). The screen hardcodes its two buttons, so `[GRADE_HARD, GRADE_GOOD]` exists both in the step and in the JSX. Speculative generality, and the DoD's "the mapping in one place" is weaker than claimed.

Smallest fix: render the buttons from `step.grades`, or drop the payload to `{ kind: 'ask' }`.

### F5 MINOR: `review_grade_again` is user-facing copy that nothing renders

`components/locales/en.json:343`, `de.json:343`, `fi.json:343`.

Ticket and tree never ask for an Again label; D6 says Again is never offered. Plan S3 added the key, and `localeParity` does not flag unused keys, so the gate stays green around dead copy in three files.

Smallest fix: delete the three keys.

### F6 MINOR: D7's "no `v 1` row can carry it" is unproven and false on one path

`components/learning/SRSManager.ts:697`, with `:203-210`.

`doRecordConfidence` spreads whatever `findSRSRecord` returned and writes no `v`. If the review write just before it lost and a pre-migration row (`v: 1`, `gradeSource: 'legacy-binary'`) for the same card still exists, the patch saves `v: 1` with `confidence`, and the `:203` branch preserves that shape on every later load. No S5 case exercises it.

Smallest fix: write `v: 2` in the patch, `{ ...found.record, v: 2, confidence }`, and add the case.

### F7 MINOR: the implementation record misdescribes what happens to `confidence`

`.scratch/review-upgrade/plan.md`, section 13 item 2.

It says a later correct review "rewrites the row without `confidence`, so the field holds the last miss's rating". The field is not held, it is deleted: `calculateNextReview` returns an explicit literal (`SRSManager.ts:395-405`) and `probeFields` does not include `confidence`. The behaviour is right and the sentence is wrong, which is the sort of note a later reader will trust.

Smallest fix: replace with "a later review drops `confidence`, which is correct because the rating belongs to the answer it was asked about".

### F8 MINOR: seven commits where the DoD says one

`5798df6..ad5a559`: `1fc90db`, `cabedf5`, `f2b9dca`, `4180345`, `fa726f7`, `9c9f6d0`, `ad5a559`. Every subject is a proper conventional commit and every body carries `QRSPI: review-upgrade`. Plan R9 recorded the split and left squashing to the owner.

Smallest fix: squash, or amend the ticket's sentence.

### F9 MINOR: the warmup's Next reads a ref during render

`components/learning/SRSDailyWarmup.tsx:372`, with `:132`.

`disabled={answerWasCorrect && !gradeRecorded.current}` only updates because `setRecordedGrade` happens to re-render in the same handler. Remove that state later and the button stops responding to the ref. The plan prescribed this exact line, so this is a plan-level smell rather than an implementer's slip.

Smallest fix: `disabled={answerWasCorrect && recordedGrade === null}`.

## Scope creep

None beyond F5 and the unused second argument of the `ask` step. File set matches plan section 2 exactly: 17 files, no new screen, no grade control outside `SRSDailyWarmup.tsx`, no confidence on a correct answer, no confidence-driven interval change, `judgeAnswer` untouched.

## Count

1 MAJOR, 8 MINOR, 0 CRITICAL.
