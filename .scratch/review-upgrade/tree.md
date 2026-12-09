# Design tree

## End state

A review answer carries a real grade: Again (2), Hard (3) or Good (5) reach `recordAnswer` from the daily warmup,
with one mapping tested once per grade, and no call site hands the scheduler a boolean. The quiz round sends the
same vocabulary automatically (Good on correct, Again on wrong). A typed answer the judge cannot fairly settle
falls back to a self-check instead of a false. A one-tap confidence rating is stored on the review record and
opens the explanation for a confident miss. The pending-probe anchoring is unchanged and gains a Hard case.

## Out of scope

- Moving to FSRS, mixed review, the daily puzzle, puzzle scoring.
- Any confidence-driven interval change; the record stores the signal only.
- Changing `judgeAnswer`'s signature or its normalisation rules.
- Expanding which bank items are typeable (220 of 4210 today). Typeability stays `isTypedAnswer`.
- The delayed-recall check (`RecallCheck`): it records a probe, not a review.
- A new screen, and a grade control anywhere outside the daily warmup.
- Confidence on a correct answer.

## Decisions

### D1. Where the three grades come from

- **Status**: settled
- **Decision**: Correctness gates the grade. A wrong answer is Again (2) with no choice offered; a correct answer
  offers Hard (3) or Good (5). This is what keeps the schedule truthful: `calculateNextReview` treats `quality < 3`
  as a lapse and `>= 3` as success (`components/learning/SRSManager.ts:350-363`), so a free choice would let a wrong
  answer be scheduled as a success and increment `repetitions`.

### D2. Which answers offer the grade control

- **Status**: settled
- **Decision**: Only the daily warmup, which is the app's only review surface (`app/(tabs)/learn.tsx:192`,
  `components/learning/SRSDailyWarmup.tsx:105-110`). The quiz round, timed rounds and kids mode keep an automatic
  grade (D10). This avoids an extra tap on every quiz question and a slower timed round, given the quiz screen
  advances itself on a 2800 ms kids / 1400 ms timer (`components/Question.tsx:719`).

### D3. When confidence is asked, and what it gates

- **Status**: settled
- **Decision**: Only after a wrong answer. Three taps: Guessed (1), Unsure (2), Sure (3), stored on the record.
  A confident miss (`confidence === 3`) opens `components/Explanation.tsx` even when the `showExplanation` setting
  is off (`app/(tabs)/index.tsx:473-476`), which is the hypercorrection case the ticket cites. Any other
  confidence leaves the panel exactly as the setting has it. A correct answer is never asked.

### D4. Again and the pending probe

- **Status**: settled
- **Decision**: Keep the code. The first probe is anchored only on `grade >= 3`
  (`components/learning/SRSManager.ts:562`), so Again (2) anchors nothing, exactly as today's wrong answer (grade 1)
  does, pinned by `components/learning/__tests__/srsManager.test.js:657-664`. An already pending probe keeps
  moving on every review (`components/learning/SRSManager.ts:566`). The ticket's "whatever grade" sentence is
  narrowed to match, and the DoD's Hard case is added to the tests.

### D5. Typed recall reach

- **Status**: settled
- **Decision**: Keep the typed input the quiz card already has (`components/Question.tsx:266-267`, `:889-907`) and
  add a self-check where `judgeAnswer` cannot settle the answer. "Cannot settle" means the item is not typeable
  by `isTypedAnswer` (`services/answerMode.ts:11-15`) and the typed path was reached anyway through
  `textInputAnswerMode` or `forceTextInput`. Then the card shows the stored answer and asks the user to confirm,
  instead of scoring a wording difference as wrong at `services/answerMode.ts:48`.

### D6. Grade constants live in one place, and the boolean constants go

- **Status**: settled
- **Decision**: Replace `GRADE_CORRECT = 4` and `GRADE_INCORRECT = 1` (`components/learning/SRSManager.ts:29-30`)
  with `GRADE_AGAIN = 2`, `GRADE_HARD = 3`, `GRADE_GOOD = 5` in the same module and delete the old names. One
  declaration holds the mapping, each grade has a test, and `recordQuizAnswer`'s parameter becomes `grade: number`
  (`services/quizFlowAnswer.ts:30`), so a boolean at that seam is a type error.

### D7. Confidence is an optional field, `v` stays 2, attached where the probe is attached

- **Status**: settled
- **Decision**: `confidence?: 1 | 2 | 3` on `SRSQuestionData` (`components/types.ts:88-102`). `v` stays 2 because
  no stored field changes shape and the `v >= 2` path already carries unknown keys forward
  (`components/types.ts:77-79`, `components/learning/SRSManager.ts:190-200`). Attached in `doRecordAnswer` after
  `calculateNextReview`, the way the probe fields are (`components/learning/SRSManager.ts:562-567`), so
  `calculateNextReview` keeps its one definition and one call
  (`components/learning/__tests__/srsManager.test.js:875-888`). No `v 1` row can carry it: every review write is
  `v: 2` (`components/learning/SRSManager.ts:389`) and a fresh card is `v: 2` (`components/learning/SRSManager.ts:327`).

### D8. `judgeAnswer` is not widened; typeability is consulted before it

- **Status**: settled
- **Decision**: The self-check is chosen by `isTypedAnswer(correctAnswer)` at the call site, not by a new return
  value from `judgeAnswer`. Typeability is already one predicate with one consumer
  (`services/answerMode.ts:11-15`, `components/Question.tsx:266`), and widening a pure boolean rule would change
  13 production call sites to serve one of them.

### D9. The typed input gets a `testID`

- **Status**: settled
- **Decision**: Add one to the input and one to its submit button (`components/Question.tsx:889-933`), which carry
  none today, so the flow can be proven by a permanent Playwright spec instead of by placeholder text
  (`components/locales/en.json:50`).

### D10. An ordinary quiz answer sends the same vocabulary

- **Status**: settled
- **Decision**: `gradeForQuizAnswer(correct)` returns Good (5) on a correct answer and Again (2) on a wrong one, and
  the quiz screen passes that to `recordQuizAnswer` (`app/(tabs)/index.tsx:269`). One vocabulary, and no boolean
  reaches the scheduler. Accepted side effect: ease becomes 2.60 rather than 2.50 on a correct quiz answer, and
  2.18 rather than 1.96 on a wrong one, so later intervals drift slightly. The single review's interval does not
  change (1 day for a success, 10 minutes for a lapse).

### D11. Confidence is a second, queued write that never touches the schedule

- **Status**: settled
- **Decision**: The review is still recorded the moment the answer lands ("one answer, one review",
  `app/(tabs)/index.tsx:267-269`), and a new export patches only the `confidence` field afterwards, run through
  the same promise chain as every other write (`components/learning/SRSManager.ts:581`, `:596-599`). Delaying the
  review until the confidence tap would lose the review if the app closes, and it would move scheduling into a UI
  handler.

### D12. The confidence control lives with the explanation, not in a new screen

- **Status**: settled
- **Decision**: The three buttons render in the reviewing phase of the quiz screen, inside the same block that
  mounts `components/Explanation.tsx` (`app/(tabs)/index.tsx:473-487`), so they are present whether or not the
  panel is showing. Nothing pins the panel's contents
  (`components/Explanation.tsx` has no test), so adding a control there constrains nothing. When the setting is on
  the panel is already visible and the tap only records; when it is off a Sure tap is what opens the panel.
  Because the screen auto-advances when `showExplanation` is false (`app/(tabs)/index.tsx:270-274`), the
  auto-advance is suppressed for a wrong answer until the confidence tap lands.

## Frontier

Empty. Every decision is settled, and the owner answered the five open ones plus D10.
