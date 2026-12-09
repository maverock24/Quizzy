# Research 2: answer rendering, judging and typed input

Ticket questions 6 to 8. Facts only, every claim carries `file:line`. HEAD read: `5798df6` checkout at
`/home/maverock24/gitrepos/Quizzy`.

## Q6

Question: how does the review card render today, and what decides whether an item is typeable?

### Which component is the review card

Two components write a review record, and both are right/wrong today:

- `components/learning/SRSDailyWarmup.tsx:105-110` calls `recordAnswer(..., isCorrect ? GRADE_CORRECT :
  GRADE_INCORRECT)`.
- `components/Question.tsx:723` and `:781` hand the answer up, and `app/(tabs)/index.tsx:269` calls
  `recordQuizAnswer(ref.quizName, source, correct)`, which maps the boolean at
  `services/quizFlowAnswer.ts:32-34`.

The learn hub reaches the first as mode `daily-warmup` (`app/(tabs)/learn.tsx:33`, `:114-116`, `:192-193`)
and the second review reader as `RecallCheck` (`app/(tabs)/learn.tsx:196`). `recordAnswer` itself takes a
number: `components/learning/SRSManager.ts:590-595`, argument `grade: number`.

### What the warmup review card renders

Single component, no child card component: `components/learning/SRSDailyWarmup.tsx:191-300`.

- Header with back button, title `learn_mode_warmup_title`, counter `currentIndex + 1 / questions.length`:
  `:193-201`.
- Progress bar width from the same counter: `:203-210`.
- Question card inside a `ScrollView`, animated fade and slide: `:212-227`. Quiz name `:225`, question text
  `:226`.
- Answer buttons from `shuffledAnswers`, mapped in order: `:229-273`. Button `onPress` is
  `handleAnswerSelect(ans.answer)` `:260`, `disabled={showResult}` `:261`. Correct and incorrect styling is
  applied only while `showResult` is true `:240-254`.
- The shuffle is `shuffleArray(currentQuestion.answers)`, memoised on `currentIndex` and `currentQuestion`:
  `:51-54`.
- Explanation card, rendered only when `showResult` is true: `:275-297`. It holds the verdict title, the
  explanation text, and the Next button `:288-295`.
- The verdict title calls `judgeAnswer(currentQuestion.correctAnswer, selectedAnswer ?? '')` a second time
  `:281-283`, and a text-scan test pins exactly that string: `components/learning/__tests__/srsManager.test.js:596-608`.

The component imports no `TextInput`. `grep -c TextInput components/learning/SRSDailyWarmup.tsx` is 0.
`components/learning/RecallCheck.tsx` is also 0.

### What decides whether an item is typeable

One predicate, one consumer.

- `services/answerMode.ts:11-15`: `isTypedAnswer(answer) => /^-?\d+$/.test(answer.trim())`. A plain integer,
  optionally negative, optionally padded by whitespace.
- Whole repo consumers of `isTypedAnswer`: `components/Question.tsx:26` (import), `components/Question.tsx:266`
  (only production call), `services/answerMode.ts:45` (inside `judgeAnswer`). `grep -rn isTypedAnswer` returns
  nothing else outside `node_modules`.
- `components/Question.tsx:266-267`:
  `const typedAnswer = isTypedAnswer(correctAnswer);` then
  `const useTextInput = textInputAnswerMode || forceTextInput || typedAnswer;`

So typeability today means "the stored correct answer is a plain integer", and it is consulted only by the
quiz card, never by the warmup card or the recall check.

The other two inputs to `useTextInput`:

- `textInputAnswerMode` is a persisted settings flag: `components/Quizprovider.tsx:70`, `:144`, `:171`
  (default `false`), `:222`, `:251-254` (written to AsyncStorage under key `textInputAnswerMode`), and the
  toggle at `app/(tabs)/settings.tsx:321`.
- `forceTextInput` is a prop: declared `components/Question.tsx:39-41`, defaulted `false` at `:262`, passed
  from `app/(tabs)/index.tsx:530` as `session.quiz.inputMode === 'text'`.

### What renders when the item is not typeable

Buttons, not an input: `components/Question.tsx:887` is the `useTextInput ? ... : ...`, so `:943-1010` is the
multiple choice branch, with `testID={`quiz-answer-${index}`}` at `:987`.

### How many bank items are typeable

Counted from `assets/quizzes_en.json`, `assets/quizzes_de.json`, `assets/quizzes_fi.json` (loaded at
`components/Quizprovider.tsx:90-94`). Each file is a top-level array of quizzes with question keys
`question,answers,answer,explanation`.

| bank | questions | integer `answer` (typeable) |
| --- | --- | --- |
| en | 2166 | 20 |
| de | 1486 | 183 |
| fi | 558 | 17 |
| total | 4210 | 220 |

Every item carries an `answers` array: 4209 of 4210 have four options, one has two. There is no item with zero
options.

## Q7

Question: what does `judgeAnswer` do, where does it live, and what inputs does it already handle? What happens
to a typed answer for an item it cannot judge?

### Location and body

`services/answerMode.ts:33-48`. Reached by 13 production calls at 11 sites (`grep -rn judgeAnswer`, listed in Q8).
The file header states it is the single correctness rule `:8-9`.

Order of checks:

1. Type guard: `if (typeof correctAnswer !== 'string' || typeof input !== 'string') return false;`
   `:34-36`.
2. Trim both sides `:37-38`.
3. Empty on either side returns false, including two blanks `:39-41`. The comment at `:24-27` records that
   two normalised empty strings used to compare equal.
4. Both sides integer shaped: numeric comparison, `Number(trimmedCorrect) === Number(trimmedInput)` `:45-47`.
5. Otherwise: `normalizeAnswer(correctAnswer) === normalizeAnswer(input)` `:48`.

`normalizeAnswer` is trim then lowercase only: `services/answerMode.ts:20-22`.

### What inputs it handles, and what it does not

Handles, with the tests that pin each (`services/__tests__/answerMode.test.js`):

- exact match `:66-68`; case `:70-72`; surrounding space `:74-81`; blank either side `:83-100`.
- non-string on either side returns false `:102-107`.
- diacritics stay significant: `judgeAnswer('München', 'Munchen')` is false, `:109-111`; identical accented
  input is true `:113-115`.
- internal whitespace is not folded: `'New  York'` versus `'New York'` is false `:117-119`.
- punctuation is not ignored: `'Paris.'` versus `'Paris'` is false `:121-123`.
- integers compared numerically, `007` equals `7`, `-0` equals `0` `:125-129`; a fraction and a thousands
  separator are not treated as numbers `:131-136`.
- agreement with `normalizeAnswer` over a 14 pair matrix, including `\u00a0`, combining diacritics and a
  Unicode minus `:138-160`.

Not handled anywhere in the function: fuzzy or edit-distance matching, synonyms, plural folding, unit
stripping, accent folding. The body has exactly the five steps above and no other branch. `isTypedAnswer`
rejects a decimal, a thousands separator, a unit, a clock time, a fraction and a word
(`services/__tests__/answerMode.test.js:16-62`).

### What happens for an item it cannot judge

`judgeAnswer` has no "cannot judge" return. Its signature is `(correctAnswer: string, input: string) =>
boolean` `services/answerMode.ts:33`, and every path returns a boolean. For a prose stored answer, a typed
answer that differs in wording is judged `false` by step 5, because only trim and case are folded
(`:48`, `:20-22`). The only inputs that short-circuit are a non-string `:34-36` and a blank side `:39-41`.

Consequence along the quiz card path, as shipped:

- A wrong typed answer shows the correct answer hint: `components/Question.tsx:934-941`, using the
  `correct_answer_is` key (`components/locales/en.json:45`).
- The card dispatches `isCorrect ? correctAnswer : textInputValue` upward `components/Question.tsx:781`.
- The session judges again with the same rule: `services/quizSession.ts:203`.
- The parent records the review with the resulting boolean `app/(tabs)/index.tsx:269` ->
  `services/quizFlowAnswer.ts:32-34` -> grade 1.

So a typed review of a prose item would reach the scheduler as `GRADE_INCORRECT`
(`components/learning/SRSManager.ts:30`) unless the typed text matched the stored answer after trim and case
fold.

## Q8

Question: is there any existing typed-input answer path in the app to reuse, and how does the current
right/wrong screen decide what to show next?

### The one typed-answer path that goes through `judgeAnswer`

`components/Question.tsx`, gated by `useTextInput` `:267`.

- State: `textInputValue` `:309`, `textInputSubmitted` `:310`, both reset on a new question `:375-376`.
- Handler: `handleTextInputSubmit` `:756-788`. Guards: already submitted or empty `:757`, already dispatched
  `:758`. Judges `:766`. Plays the sound after 400 ms `:768-777`. Dispatches after 1200 ms `:779-787`.
- Input element `:889-907`: `value={textInputValue}` `:897`, `onChangeText` `:898`, placeholder
  `t('type_your_answer')` `:899`, `editable={!textInputSubmitted}` `:901`, `onSubmitEditing` `:902`,
  `returnKeyType="done"` `:903`, `keyboardType={typedAnswer ? 'numeric' : 'default'}` `:904`,
  `autoCapitalize="none"` `:905`, `autoCorrect={false}` `:906`.
- Submit button `:908-933`, disabled while submitted `:914`, check and times icons `:917-932`.
- No `testID` on the input or the submit button. The only `testID`s in the file are `quiz-question` `:861`
  and `quiz-answer-${index}` `:987`. A browser spec can address the typed input only by placeholder text
  (`type_your_answer` is `"Type your answer..."` in `components/locales/en.json:50`).

### Other `TextInput` uses in the app, none of which answer a quiz item

`grep -rn "TextInput" --include=*.tsx`:

- Name entry: `app/multiplayer/index.tsx:302-312`, `app/multiplayer/[code].tsx:625-636`,
  `components/Onboarding.tsx:115`.
- Glossary search: `components/GlossaryModal.tsx:220`.
- Settings JSON editor: `app/(tabs)/settings.tsx:619`.
- Code blanks in a learning exercise: `components/learning/FadedExamples.tsx:194-209`, which does its own
  comparison rather than calling `judgeAnswer`:
  `userValue.trim().toLowerCase() === blank.answer.toLowerCase()` at `:184` and `:187`.

### Call sites of `judgeAnswer`, production

- `components/Question.tsx:704` button feedback judge, `:766` typed answer judge.
- `components/learning/SRSDailyWarmup.tsx:98` scoring, `:232` per-button styling, `:281` verdict title.
- `components/learning/RecallCheck.tsx:182` scoring, `:320` per-button styling.
- `components/learning/CodeTracing.tsx:127` scoring, `:265` and `:315` per-button styling.
- `app/multiplayer/[code].tsx:375` local feedback; `services/multiplayerRules.ts:175` host scoring;
  `services/quizSession.ts:203` round scoring.
- `components/learning/SRSManager.ts:646` mentions it in a doc comment only, no call.

One comparison outside that list sits on a game rule rather than a quiz answer:
`services/games/grammarRules.ts:543` (`option.trim().toLowerCase() === pluralOf(singular)`).

### How the right/wrong screen decides what to show next

The quiz card advances itself on a timer; the parent decides only whether the explanation panel holds the
round.

- Button branch: `handleAnswer` `components/Question.tsx:669-741`. Single-answer guard via
  `answerDispatchedRef` `:674-675`. Judged for sound and animation after 300 ms `:701-716`. Switch delay is
  2800 ms in kids mode, else 1400 ms `:719`. The dispatch is a stored timeout `:721-740`, cancelled on
  question change `:361` and on unmount `:334-338`.
- Typed branch: dispatch after 1200 ms `:779-787`.
- Both branches call `handleAnswerSelection` `:723` and `:781`, the prop declared `:37`.
- `app/(tabs)/index.tsx:238-275`: `dispatch({ type: 'answer', answer })` `:240`, then score, XP and totals
  `:243-266`, then `recordQuizAnswer` `:269`, then `if (!showExplanation) handleNext()` `:270-274`.
  `showExplanation` comes from the quiz context `:67`.
- The session reducer sets `phase: 'reviewing'` on an accepted answer and pushes a wrong item onto
  `session.wrong` `services/quizSession.ts:203-226`. It refuses an answer while `finished` `:197` and while
  `reviewing` `:200`.
- The explanation panel itself is rendered by the parent when `showExplanation` is set:
  `app/(tabs)/index.tsx:473`.

The warmup review card uses no timer. `showResult` is state (`components/learning/SRSDailyWarmup.tsx:37`),
set true inside `handleAnswerSelect` `:95`, and it gates the verdict card `:275`. `handleNext` `:113-121`
increments `currentIndex` and clears `selectedAnswer` and `showResult` `:115-117`, or sets `completed`
`:119`.

`RecallCheck` follows the same shape: `showResult` `components/learning/RecallCheck.tsx:152`, a type
predicate that refuses a second tap `:102-107`, `handleAnswerSelect` `:179-194` which judges `:182` and
records the probe `:188-193`, `handleNext` `:196-204`, and the explanation card gated on `showResult`
`:361-380`.

### Self-check UI

No self-check, reveal, or "did I know it" control exists anywhere in `components`, `app` or `services`.
Searched for `selfCheck`, `self-check`, `self_check`, `didIKnow`, `i_knew`, `showAnswer`, `revealAnswer`,
`gradeButton`, `againButton`: 0 matches each. No component renders a 0 to 5 or Again/Hard/Good choice; the
only grade constants are `GRADE_CORRECT = 4` and `GRADE_INCORRECT = 1`
(`components/learning/SRSManager.ts:29-30`), used at `:109` of the warmup card and
`services/quizFlowAnswer.ts:32`.

Locale keys that a typed or self-check flow could reuse already exist: `submit_answer`
(`components/locales/en.json:49`), `type_your_answer` `:50`, `correct_answer_is` `:45`, `warmup_correct`
`:335`, `warmup_wrong` `:336`.
