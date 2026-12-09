# Three grades, typed recall, one-tap confidence

- **Slug**: review-upgrade
- **Tier**: full
- **Critical**: yes (changes the stored review record and how a grade reaches the scheduler; migration is a
  sensitive path). No code writes until the release answer.
- **Branch**: master, clean tree, HEAD `5798df6`

## Why

The scheduler already accepts a 0 to 5 grade, but the app can only ever send 4 or 1, because the review screen
is right/wrong and `recordAnswer` maps a boolean to `4 : 1`. Three facts from the research make that the
biggest remaining learning win:

- A grade expresses how hard the recall was, which is the information SM-2's ease factor needs and does not
  get. `../research/learning-science-for-quiz-apps.md` rule 4 and the FSRS comparison.
- Recognition is not recall. Multiple choice reviews mostly measure familiarity, while producing the answer is
  what makes it stick (rule 7, Glover 1989 and Kang 2007).
- Confident wrong answers are the expensive ones and the ones a correction fixes best (hypercorrection,
  Butler and Metcalfe), so confidence should decide where explanation effort goes (rule 9).

## Scope

- A three-grade review answer: Again, Hard and Good, mapped to grades 2, 3 and 5, with the mapping in one
  place and tested.
- Typed recall as an option on a review card: the user types the answer, and it is judged by `judgeAnswer`
  where the item is typeable, with a self-check step where it is not. Multiple choice remains available.
- A one-tap confidence rating after an answer, stored on the record, which decides whether the explanation
  panel opens and which is available to the scheduler.
- The probe anchoring from `5798df6` keeps working: a review still pushes a pending probe a week past that
  review, whatever grade it carried.

## Out of scope

- Moving to FSRS. The research says it needs several hundred reviews per user and a fallback either way.
- Mixed review, the daily puzzle, puzzle scoring.
- Changing the interval arithmetic beyond feeding it a real grade.
- Any confidence-driven interval change: this effort records the signal, it does not yet act on it beyond the
  explanation gate. Acting on it is a later, measurable decision.

## Definition of done

- The three grades reach the scheduler as 2, 3 and 5, with a test per grade and a test that no call site can
  still send a boolean.
- Typed recall is judged by `judgeAnswer`, never a fourth comparison, and a typed review of a non-typeable
  item falls back to the self-check rather than failing.
- Confidence is stored, survives the migration, and opens the explanation panel for a confident miss.
- The probe anchoring still holds, proven against the existing tests plus one case where a review carries a
  Hard grade.
- `npm run check` green as maverock24, and one commit per slice on master, each carrying `QRSPI: review-upgrade`
  (amended 2026-12-09: the skill asks for one commit per slice, so the effort has eleven).

## Questions the code must answer before Design

Every answer carries a `file:line`. No opinion in a research file.

### Record, scheduler, probe

1. What does `recordAnswer` accept today, and where does the boolean to `4 : 1` mapping live?
   Starting points: `components/learning/SRSManager.ts:590`, `services/quizFlowAnswer.ts:34`.
2. What is stored on a review record: exact field names, types, and any version marker? Where is it read back?
3. How does the 0 to 5 grade reach the scheduler's arithmetic (ease factor, interval)? Name the functions and
   the tests that pin the arithmetic, so a 2, a 3 and a 5 can each be exercised.
4. Where does the pending-probe anchoring from `5798df6` live, and which tests pin it? A review pushes a
   pending probe a week past that review, whatever grade it carried.
5. Full list of call sites that construct a review answer, with `file:line`, split production and test.
   This is what makes "no call site can still send a boolean" checkable.

### Answering and recall

6. How does the review card render today, and what decides whether an item is typeable?
   Starting points: `components/Question.tsx`, `components/learning/RecallCheck.tsx`, `services/answerMode.ts`.
7. What does `judgeAnswer` do, where does it live, and what inputs does it already handle (numeric range,
   normalisation, casing)? What happens to a typed answer for an item it cannot judge?
8. Is there any existing typed-input answer path in the app to reuse, and how does the current right/wrong
   screen decide what to show next?

### Confidence and storage

9. Which storage layer backs the review record, and how are schema changes versioned? Is there a precedent
   migration in this repo, and what did it touch?
10. Which component owns the explanation panel, and which tests pin when it opens? Where does a one-tap
    confidence rating fit in the existing flow without adding a screen?
