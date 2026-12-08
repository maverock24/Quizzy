const fs = require('fs');
const path = require('path');

// Source scan over the card's typed-answer branch. The card's only browser
// handle used to be the placeholder text (`type_your_answer`), which is copy a
// translator can change; these two testIDs follow the `quiz-question` and
// `quiz-answer-<index>` convention already in the file.
describe('Question card handles', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '..', 'Question.tsx'),
    'utf8',
  );

  it('the typed input and its submit button carry testIDs a spec can address', () => {
    expect(source).toContain('testID="quiz-typed-input"');
    expect(source).toContain('testID="quiz-typed-submit"');
  });

  it('the card asks before it tells, and the answer it hands up is the one the judge accepts', () => {
    // The confirmation is offered only where the shared judge already said no,
    // and the verdict it hands up travels through the branch the card already
    // uses: `correctAnswer` is accepted by `judgeAnswer`, and the refused
    // string is the one captured when the prompt opened, not read back from a
    // field that is still editable under it.
    expect(source).toContain('needsSelfCheck(correctAnswer, textInputValue)');
    expect(source).toContain('testID="quiz-self-check"');
    expect(source).toContain('setSelfCheckAnswer(textInputValue)');
    expect(source).toContain(
      'handleAnswerSelection(right ? correctAnswer : selfCheckAnswer)',
    );
    // The card owns no comparison of its own: the two `judgeAnswer` calls are
    // the two branches that were already here, and no folding happens in the
    // screen.
    expect(source.match(/judgeAnswer\(/g)).toHaveLength(2);
    expect(source).not.toContain('normalizeAnswer');
    expect(source).not.toContain('toLowerCase');
  });
});

// The screen's half of the confidence control. A component test cannot reach
// it: the screen owns the session, the setting and the advance, and the tap's
// three effects are one order in one handler. So the scan pins the order and
// the gate, which is where the dead end would be.
describe('Quiz screen confidence wiring', () => {
  const screen = fs.readFileSync(
    path.join(__dirname, '..', '..', 'app', '(tabs)', 'index.tsx'),
    'utf8',
  );

  it('the quiz screen asks for a confidence only after a wrong answer and advances when no panel opens', () => {
    // Asked through the one predicate, in the same reviewing phase that renders
    // the panel, so the row and the advance cannot read two different rules.
    expect(screen).toContain('showsConfidencePrompt(');
    // The panel condition and the advance read the same rule, so a Sure miss
    // cannot open nothing and cannot be skipped.
    expect(screen).toContain('opensExplanation(');
    // The rating is written for the card that was just answered, fire and
    // forget, the way the review itself is written.
    expect(screen).toContain('void recordQuizConfidence(');
    expect(screen).toContain('lastReviewedRef.current');
  });
});

// The screen's half of the advance, and the once-guards around it. Still a
// wiring scan: the reviewer's findings are about which handler owns the move
// and whether a second tap in one frame can repeat it, and both are visible in
// the source.
describe('Quiz screen advance wiring', () => {
  const screen = fs.readFileSync(
    path.join(__dirname, '..', '..', 'app', '(tabs)', 'index.tsx'),
    'utf8',
  );

  it('every prompt gate passes the clock, so a timed round never waits for a tap', () => {
    const calls = screen.match(/showsConfidencePrompt\(/g) ?? [];
    const timedCalls =
      screen.match(
        /showsConfidencePrompt\([^)]*session\.roundDeadline !== null[^)]*\)/g,
      ) ?? [];

    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(timedCalls).toHaveLength(calls.length);
  });

  it('the answer handler no longer advances on its own', () => {
    // The inline advance is the one that left a panel unmounted by the
    // setting mid-review with nothing to press.
    expect(screen).not.toContain('if (!showExplanation && correct)');
  });

  it('one effect advances a review, and a ref keeps it to one advance', () => {
    const advance =
      /useEffect\(\(\) => \{\s*if \(session === null \|\| session\.phase !== 'reviewing'\)/.exec(
        screen,
      );

    expect(advance).not.toBeNull();
    // The guard is read, not only written: the flag alone would not stop a
    // re-render from moving the round a second time.
    expect(screen).toContain('if (advanceRequestedRef.current) return;');
    expect(screen).toContain('advanceRequestedRef.current = true');
    // The guard is cleared when the next answer arrives, so it guards one
    // review rather than the rest of the round.
    expect(screen).toContain('advanceRequestedRef.current = false');
  });

  it('the confidence tap is guarded by a ref, so one miss takes one rating', () => {
    expect(screen).toContain('if (confidencePickedRef.current) return;');
    expect(screen).toContain('confidencePickedRef.current = true');
  });

  it('every place that starts a review clears the confidence it inherited from the last one', () => {
    // A round that ends on the clock leaves `confidence` set, and the next
    // round's first miss would open the panel unasked. The three clears travel
    // together: verdict, rating, and the card the rating would be written to.
    const clears =
      screen.match(
        /setLastAnswerCorrect\(false\);\s*setConfidence\(undefined\);\s*lastReviewedRef\.current = null;/g,
      ) ?? [];

    // `startQuiz` and `handleRetryWrongAnswers` enter a round; `handleNext` and
    // `handleBack` leave one. All four clear the miss they did not make.
    expect(clears).toHaveLength(4);
  });
});
