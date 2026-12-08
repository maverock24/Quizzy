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
});
