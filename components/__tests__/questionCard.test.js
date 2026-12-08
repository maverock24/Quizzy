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
    // uses: `correctAnswer` is accepted by `judgeAnswer`, `textInputValue` is
    // the same string the judge refused.
    expect(source).toContain('needsSelfCheck(correctAnswer, textInputValue)');
    expect(source).toContain('testID="quiz-self-check"');
    expect(source).toContain(
      'handleAnswerSelection(right ? correctAnswer : textInputValue)',
    );
    // The card owns no comparison of its own: the two `judgeAnswer` calls are
    // the two branches that were already here, and no folding happens in the
    // screen.
    expect(source.match(/judgeAnswer\(/g)).toHaveLength(2);
    expect(source).not.toContain('normalizeAnswer');
    expect(source).not.toContain('toLowerCase');
  });
});
