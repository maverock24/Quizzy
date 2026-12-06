# Design tree

## End state

The Grammar game deals 10 sentences a round at both levels, never repeating a grammar point within a
round, from a bank of 20 points and 120 sentences. Under every sentence, right or wrong, it prints a
sentence about that item and a paragraph stating the rule, both in the language chosen in settings and
merely scrollable when the window is too short. The sentence and its three options stay English,
because the English is what is being taught.

## Out of scope

- The `prompt` and the three `options`: English content in every language, unchanged by design
  (`services/games/grammarItems.ts:41-58`).
- `whyWrong`: stays an English audit trail, never rendered. The owner chose the item-sentence plus
  rule-paragraph shape, not a per-distractor explanation.
- The other six games' content, their round lengths and their locales.
- New audio, new photos, XP or progress mechanics, the `GameId` list, and `useGameProgress`.
- Translating the quiz, essay or glossary data.
- `pickRound`'s algorithm. Research proved it needs no change (decision D15).

## Decisions

### D1. How long is a round?

- **Status**: settled
- **Blocked by**: none
- **Decision**: 10 sentences on both levels, one `ROUND_QUESTIONS` for both, up from 6
  (`services/games/grammarRules.ts:43`).

### D2. Does a round repeat a grammar point?

- **Status**: settled
- **Blocked by**: none
- **Decision**: No. The bank grows until each level holds 10 points, so the existing one-item-per-point
  rule (`services/games/grammarRules.ts:1222-1233`) still deals a whole round: 2 new A2 points and 4
  new B1 points, 6 sentences each, 120 items, 20 points, 60 per level.

### D3. What does the explanation say?

- **Status**: settled
- **Blocked by**: none
- **Decision**: Two parts, drawn under the sentence once the answer is revealed: a sentence about this
  item, then the detailed rule paragraph for the item's point, written once per point rather than once
  per sentence.

### D4. Who writes the German and Finnish?

- **Status**: settled
- **Blocked by**: none
- **Decision**: This window drafts the German and Finnish for every new key and the effort ships green
  (the parity test refuses a missing key and refuses a de/fi value identical to the English). The owner
  corrects the wording afterwards, so the effort must hand over a worksheet listing every key with its
  English and its draft, in `~/gdrive-mount/notes/` per the notes convention, and `review.md` says the
  drafts await the owner's read.

### D5. Which six grammar points are added, and in what order?

- **Status**: settled
- **Blocked by**: none
- **Decision**: from `research/1-new-points.md` §4, the six with a closed test where exactly one of
  three options is grammatical:

  | point | level | cue | reference |
  |---|---|---|---|
  | `pastContinuous` | A2 | `was`/`were` + `-ing`, agreeing with the subject, past anchor | `.../past-continuous-i-was-working` |
  | `verbPatterns` | A2 | the selecting verb before the gap decides `to` + base or `-ing` | `.../verb-patterns-verb-infinitive-or-verb-ing` |
  | `questionTags` | B1 | the main clause decides the tag's auxiliary, pronoun and polarity | `.../question-tags` |
  | `pastWhQuestion` | B1 | question word + `did` + subject + base, past anchor | `.../questions-yes-no-questions` |
  | `perfectContinuous` | B1 | `has`/`have` + `been` + `-ing`, agreement, duration cue | `.../present-perfect-continuous-i-have-been-working` |
  | `modalPerfect` | B1 | modal + `have` + third form, past anchor | `.../should`, `.../must-have` |

  Working order, 20 points, matching the neighbour pairs proved in `research/1-new-points.md` §5 and
  keeping `prepTime` beside `prepPlace` (a hand-built fixture at
  `services/__tests__/gamesGrammarRules.test.js:256-275` asserts that pair):

  1 `plural` · 2 `article` · 3 `quant` · 4 `prepTime` · 5 `prepPlace` · 6 `pastSimple` ·
  7 `pastContinuous` · 8 `compare` · 9 `perfectMarkers` · 10 `verbPatterns` · 11 `passive` ·
  12 `perfectVsPast` · 13 `pastPerfect` · 14 `cond2` · 15 `reported` · 16 `questionTags` ·
  17 `pastWhQuestion` · 18 `perfectContinuous` · 19 `modalPerfect` · 20 `connector`

  `pastContinuous` is tagged A2 on the inventory's A2 row, the way `compare` already follows its lower
  row. Inserting points **weakens** the adjacency proof for pairs that stop being neighbours, so the
  implementation re-derives the adjacency result for all 120 items against this final order, not only
  for the new items.

### D6. Where do the localized texts live?

- **Status**: settled
- **Blocked by**: none
- **Decision**: `components/locales/{en,de,fi}.json`, keyed from the data, from
  `research/2-i18n.md` §1-§3:

  - item sentence: `grammar_explanation_<item id with `-` replaced by `_`>`, e.g.
    `grammar_explanation_plural_01`, `grammar_explanation_prepPlace_06`;
  - rule paragraph: `grammar_rule_<point verbatim>`, e.g. `grammar_rule_prepTime`,
    `grammar_rule_pastContinuous`.

  Dashes become underscores because the sweep's raw-key detector
  (`e2e/i18n-coverage.spec.ts:99`) has no dash in its class: a dashed key that went missing would
  render raw and be reported as nothing. 140 keys per locale.

  One helper in `services/games/grammarRules.ts` builds both keys and is the only place the transform
  exists, so the screen, the parity test and the sweep cannot drift.

### D7. What does `GrammarItem` lose?

- **Status**: settled
- **Blocked by**: D6
- **Decision**: `explanation` leaves `GrammarItem` and leaves `grammarItems.ts` entirely, so English
  has one source. `whyWrong`, `prompt`, `options`, `answer`, `rule`, `id`, `point` and `level` stay.
  `GrammarRule.statement` **stays**: it is the English rule a reviewer reads beside its two references
  and its declared test, and the paragraph in `en.json` must agree with it.

### D8. What does the screen render?

- **Status**: settled
- **Blocked by**: D6
- **Decision**: two `Text` blocks inside the existing surface `View` (`styles.explanation`, the
  `SURFACE` fill that makes white text 9.16:1), both through `explanationRuns` so the quoted runs keep
  their style:

  - `testID="grammar-explanation"` keeps the item sentence, unchanged position and unchanged testID,
    because `e2e/games.spec.ts:365-368` asserts that element's whole text and
    `e2e/games-a11y.spec.ts:226-230` measures its contrast;
  - `testID="grammar-rule"` carries the paragraph, in its own style.

  No aria role, no live region, no `accessibilityLabel` on the surface: the block is plain text in
  reading order, and flattening the children would hide the leaf nodes the a11y spec measures. Both
  parts show on a right answer as well as a miss (D11).

### D9. How do the parity test and the i18n sweep follow?

- **Status**: settled
- **Blocked by**: D6
- **Decision**: from `research/2-i18n.md` §2 and §4:

  - `components/locales/__tests__/localeParity.test.js` gains one case in the shape of its
    achievement/level walk (`:155-174`): build the 140 derived keys by walking `GRAMMAR_ITEMS` and
    `GRAMMAR_POINTS`, pin the count with the test's own literal `120 + 20`, then require every locale
    to have each key.
  - `e2e/i18n-coverage.spec.ts`'s `stripGrammarContent` (`:232-252`) takes the `language` of the sweep
    and strips the item sentence **and** the rule paragraph as that language draws them, the way
    `stripContent(text, language)` already strips the de or fi quiz file (`:139-146`). It keeps
    stripping the English prompt halves and options, which stay English.
  - The content invariants that used to read `item.explanation` move to a new
    `components/locales/__tests__/grammarExplanations.test.js`: every one of the 420 values is
    non-empty, has at least one backticked run, has an **even** number of backticks, keeps its word
    budget, and names no grammar term (D13). `explanationRuns` decides quoting by `index % 2`, so an
    odd count silently drops the highlight and nothing else fails; that is why the even-count case
    exists.
  - `e2e/games.spec.ts`'s `expectRenderedExplanation` (`:359-372`) compares against the English locale
    value, not the bank string, and asserts the paragraph separately by its own testID.

### D10. What happens when the explanation does not fit?

- **Status**: settled
- **Blocked by**: none
- **Decision**: the page scrolls. `GamesScreenShell`'s body is already a `ScrollView` with
  `CONTENT_BOTTOM_PADDING` 90, so scrolled content clears the tab bar; no nested scroll and no capped
  box. Measured room below Next today: 311 px at 390x844, 235 at 1024x768, 187 at 1280x720, 106 at
  375x667 and **67 at 1280x600**, against roughly 230 px of drawn explanation at phone width and ~185
  at the wide ones, German about a third longer. The arrival state keeps fitting every viewport, so
  `e2e/games-a11y.spec.ts`'s five-viewport fit test keeps its meaning untouched.

  In exchange the invariant changes for the grammar screen: after a miss, at 390x844, 375x667 and
  1280x600, the body must scroll vertically, must not scroll sideways, and at maximum scroll the Next
  control must sit fully clear of the tab bar and be tappable. The existing clearance assertion for
  spelling and listening at 390x844 (`e2e/games.spec.ts:1303-1395`) stays as it is.

### D11. Does the rule paragraph show on a right answer?

- **Status**: settled
- **Blocked by**: none
- **Decision**: both parts, every time.

### D12. How long is each part?

- **Status**: settled
- **Blocked by**: none
- **Decision**: the item sentence stays under 30 words (it was 14), the rule paragraph under 60, so a
  child reads about 4 to 7 sentences. The budgets are asserted per language, and a paragraph longer
  than its budget is a failing case rather than a style note.

### D13. What may the prose name?

- **Status**: settled
- **Blocked by**: none
- **Decision**: no grammar terminology in either part, in any of the three languages: the existing rule
  (`services/__tests__/gamesGrammarRules.test.js:188-198`) is kept and extended with a German and a
  Finnish term list (`Passiv`, `Artikel`, `Präposition`, `Perfekt`, `passiivi`, `artikkeli`,
  `prepositio`, ...). A paragraph says what the forms do, not what the rule is called.

### D14. What happens to the 36 new answer keys?

- **Status**: settled
- **Blocked by**: D5
- **Decision**: the same blind second pass the existing 84 had. A sheet with neutral ids, rotated
  options and no `answer` field goes to a window that has not seen the bank, the divergences are
  recorded, and the caveat that the window could reach the repo is recorded with them. The rejected
  candidates stay recorded in `research/1-new-points.md` §6, quoted by `review.md`.

### D15. Does `pickRound` change?

- **Status**: settled
- **Blocked by**: D2
- **Decision**: no. Proven by running the module's own source against a synthetic 120-item bank: 200
  seeds × 2 levels gave no repeated point and no wrong length; consecutive rounds shared no id; the
  clamps held. The plan records the proof rather than re-deriving it.

### D16. Which assertions move?

- **Status**: settled
- **Blocked by**: none
- **Decision**: from `research/3-pins.md` §1-§2, in order:

  - `gamesGrammarRules.test.js:76-77` 84→120 items, 14→20 points; `:88-89` 48/36→60/60;
  - `:162-167` keeps the 12-word prompt budget, loses the 14-word explanation budget to D12;
  - `:188-198` keeps the term ban, now over the locale values in three languages;
  - `:200-212` moves to the new content test with three languages;
  - `:288-295` keeps its assertions unchanged once each level holds 10 points; titles say ten;
  - `:335-341` is the one outright break (`6 >= 10`): retarget its guard;
  - `:372-382` keeps its assertions, title says ten;
  - `e2e/games.spec.ts:1227` loop `<= 6` → `<= 10` and the comment at `:1243-1244` rewritten;
    `:1198` (spelling) and `:1285` (listening) are other games and stay at six;
  - `e2e/games-a11y.spec.ts:218-247` gains a `grammar-rule` row as `text`.

### D17. Is the item's hand-built fixture in the jest file typechecked?

- **Status**: settled
- **Blocked by**: none
- **Decision**: no. `tsconfig.json` includes only `**/*.ts` and `**/*.tsx` with `checkJs` unset, so
  `services/__tests__/gamesGrammarRules.test.js:256-275` fails only if a function it calls starts
  reading a new field. `survivors` reads `point`, `level`, `prompt`, `options`, `answer`.

### D18. What does the owner get to read?

- **Status**: settled
- **Blocked by**: D4
- **Decision**: a worksheet at `~/gdrive-mount/notes/grammar-explanations-de-fi.md` listing all 140 keys
  per language with the English beside each draft, written through `sudo -u maverock24`, plus a line in
  `review.md` saying the de/fi wording awaits the owner.
