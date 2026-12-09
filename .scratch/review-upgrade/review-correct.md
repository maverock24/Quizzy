# Correctness review: 5798df6..ad5a559 (review grades, confidence, self-check)

Bugs only. Everything is a claim about a line in this range; nothing was fixed or committed.

## Findings, worst first

### 1. MAJOR: a declared miss is scored as a hit if the text is edited after the confirmation appears
`components/Question.tsx:777-780`, `components/Question.tsx:814-824`, `components/Question.tsx:939`

Trigger, in text input mode on a prose item:
1. Type a near miss, e.g. `pariss` for `Paris`, tap Submit. `needsSelfCheck` is true, so the branch returns at line 779 with `textInputSubmitted` still `false`.
2. The field stays editable, because `editable={!textInputSubmitted}` (line 939).
3. Edit the field to `Paris`.
4. Tap "No, I was wrong".

`handleSelfCheck(false)` dispatches `textInputValue` (line 824), which is now the edited string, not the one the judge refused. The screen re-judges it (`app/(tabs)/index.tsx:259`) and gets `correct: true`.

Consequence: the answer is scored correct, XP is awarded, the review is recorded as grade 5 (`index.tsx:289`), and no wrong-answer todo is created, while the user said they were wrong. The comment at lines 811-813 ("saying wrong cannot be flipped to right up the screen") is false once the field is editable.

Smallest fix: freeze the string being confirmed when the prompt opens (`const [pendingAnswer, setPendingAnswer] = useState('')`, set at line 778, dispatched at line 824), or make the field `editable={!textInputSubmitted && !selfCheckPending}`.

### 2. MAJOR: `confidence` survives a round that ends on the clock, so the next round's first miss opens the panel unasked
`app/(tabs)/index.tsx:65`, `app/(tabs)/index.tsx:220-221`, `app/(tabs)/index.tsx:395-424`, exit path `services/quizSession.ts:288-306`

Trigger, with `showExplanation` off:
1. Miss a question in a timed round (or a count round with the global timer on).
2. Tap "Sure". `setConfidence(3)` runs, `opensExplanation(false, false, 3)` is true, so the panel opens and no advance happens (`index.tsx:303-311`).
3. The deadline fires. `tick` finishes from the reviewing phase (`quizSession.ts:288-301`), so the panel unmounts with `confidence` still `3`.
4. Retry the wrong answers, or start another quiz. `handleRetryWrongAnswers` (line 395) resets nothing; `startQuiz` clears `lastAnswerCorrect` only (line 220), not `confidence`.
5. Miss the first question of the new round.

Consequence: `opensExplanation(false, false, 3)` is true, so the explanation panel opens before any rating, the miss is treated as a confident miss, and no confidence is written for it (the pick never happens). The user sees a panel the setting turned off.

Smallest fix: add `setConfidence(undefined)` and `lastReviewedRef.current = null` next to line 220 and inside `handleRetryWrongAnswers`.

### 3. MINOR: no once-guard on the confidence prompt, so one review can take two ratings
`app/(tabs)/index.tsx:303-313`, `components/ConfidencePrompt.tsx:36-42`

Trigger: miss, tap "Sure" (panel opens, the prompt stays mounted under it per `index.tsx:530-539`), then tap "Guessed".

Consequence: `handleConfidencePick` runs a second time. It writes a second confidence onto the same review (`index.tsx:307`), overwriting the first, and because `opensExplanation(false, false, 1)` is false it also advances. Two writes, one review. The warmup guards the same interaction with a ref; the screen does not.

Smallest fix: a `useRef(false)` flipped at the top of `handleConfidencePick`, as `gradeRecorded` does in `SRSDailyWarmup.tsx:130`.

### 4. MINOR: the warmup's answer buttons are not guarded by the ref the change added
`components/learning/SRSDailyWarmup.tsx:99-103`

Trigger: two taps on the same answer button inside one frame. `if (showResult) return` (line 100) reads state, so the second tap still passes and reaches `recordAnswer` (line 120 or 137).

Consequence: two reviews for one answer. A doubled Good runs the SM-2 success branch twice (`SRSManager.ts:369-376`), taking a fresh card from interval 1 straight to 6, and a doubled Again takes the ease down twice (`SRSManager.ts:380-382`). This predates the change, but the diff adds `gradeRecorded` and comments at `SRSDailyWarmup.tsx:64-66` that claim this is guarded, and it is not on this path.

Smallest fix: flip a ref on the first answer and check it at line 100 (`if (showResult || answeredRef.current) return;`), since `gradeRecorded` is still false for a correct answer at that point and cannot serve as the guard.

### 5. MINOR: `review_grade_again` is added to three locales and read nowhere
`components/locales/en.json:343`, `components/locales/de.json:343`, `components/locales/fi.json:343`

The warmup offers Hard and Good only (`SRSDailyWarmup.tsx:326-366`); "Again" is recorded silently for a wrong answer. No `t('review_grade_again')` exists in the tree (grep over `app`, `components`, `services`). Dead key in all three files.

Smallest fix: delete the three lines, or label the wrong-answer card with it.

### 6. MINOR: the reviewing phase can lose its only way forward when the setting is flipped from inside the panel
`app/(tabs)/index.tsx:514`, `components/Explanation.tsx:51`, `components/SettingsHeader.tsx:51-61`

The condition `opensExplanation(showExplanation, lastAnswerCorrect, confidence)` is the only thing rendering a way forward while `session.phase === 'reviewing'`, because `Question` is excluded from that phase (`index.tsx:542`).

Trigger: `showExplanation` on, answer correct, so the panel opens and `asksConfidence(true)` is false (`services/reviewConfidence.ts:16-18`), leaving no prompt. The panel renders a live `showExplanation` Switch (SettingsHeader, lines 51-61). Turn it off.

Consequence: `opensExplanation(false, true, undefined)` is false, the panel unmounts, no prompt exists, and the card is not rendered. Nothing on screen advances the round; only the back arrow works.

This predates the change (the old condition was the same boolean), but the diff rewrote this exact expression, so it is the natural place for the guard.

Smallest fix: `opensExplanation(showExplanation, lastAnswerCorrect, confidence) || lastAnswerCorrect` in the panel condition, so a correct answer always has a visible Next.

## Checked and sound

- Review/confidence write ordering. Both go through the one `writeQueue` (`SRSManager.ts:594-612`, `715-726`), the answer enqueues first (`index.tsx:289`), the pick second (`index.tsx:307`), and neither is awaited in between, so the confidence patch always finds the row the review wrote. `saveSRSData` is the only writer.
- `calculateNextReview` (`SRSManager.ts:353-398`) builds a fresh object and never copies `confidence`, so a rating cannot leak onto a later review of the same card.
- `confidence` survives a load. The `v >= 2` branch spreads the row (`SRSManager.ts:207-212`), the legacy branch spreads too (`SRSManager.ts:226-239`), and no code rewrites or deletes the key.
- `v` stays 2. `doRecordConfidence` (`SRSManager.ts:697`) spreads the found record and changes one field; `types.ts:82-84` documents why the field does not bump the version. A legacy `v: 1` row reached through a confidence tap is adopted exactly like `doRecordProbeAnswer` does it (`SRSManager.ts:699-703`), so it is found under its new id on the next load and nothing is forked.
- Auto-advance still fires on the one path that needs it: correct answer with the setting off (`index.tsx:290-295`), and the miss path always lands on either the prompt or the panel (`reviewConfidence.ts:20-26`), never on neither, except finding 6.
- Stale state across questions in the screen: `handleNext` and `handleBack` both clear `lastAnswerCorrect`, `confidence` and `lastReviewedRef` (`index.tsx:319-321`, `362-364`). Only the round-entry paths miss it, which is finding 2.
- The card's per-question reset effect clears `answerDispatchedRef`, `selfCheckTakenRef` and `selfCheckPending` (`Question.tsx:388-390`), and the pending timer is cancelled on unmount (`Question.tsx:345-349`) and on a new deal (`Question.tsx:369-372`).
- The self-check cannot double dispatch: `selfCheckTakenRef` flips synchronously (`Question.tsx:816-817`), and the parent reducer refuses an answer in the reviewing phase (`quizSession.ts:200`).
- Timed rounds still end with the prompt up: `tick` has no reviewing guard (`quizSession.ts:288-291`). Kids mode only changes `switchDelay` (`Question.tsx:733`). The multi-player screen uses `judgeAnswer` only and imports nothing this change touched.
- i18n, the other ten new keys: all present in en, de and fi, all used. `confidence_unsure` and `confidence_sure` are read through `option.key` at `ConfidencePrompt.tsx:16-18` and `41`, which a plain `t('...')` grep would miss.
- The warmup cannot strand a card: a wrong answer records Again and leaves Next enabled (`SRSDailyWarmup.tsx:117-126`, `372`), a correct answer enables it as soon as a grade lands (`129-143`), and the ref survives a failed `recordAnswer` because it is set before the await.
