# Ten sentences a round, a bigger bank, explanations in the child's language

- **Slug**: grammar-grow-localize
- **Branch**: `qrspi/grammar-grow-localize`, cut from `master` at `9bb5f1d`
- **Stage**: Plan. Implement follows, one child per slice, one commit each, trailer `QRSPI: grammar-grow-localize`
- **Spec**: `.scratch/grammar-grow-localize/tree.md`, decisions D1 to D18, all settled and binding.
  Evidence: `research/1-new-points.md`, `2-i18n.md`, `3-pins.md`
- **Critical**: no
- **Written for**: an implementer with no context. Every path below exists today or is created by the
  slice that names it. Every line number is at `9bb5f1d` on `master`.

Measured at `9bb5f1d` before writing this plan (nothing was changed):

```
$ timeout 240 npm run check
Test Suites: 32 passed, 32 total
Tests:       532 passed, 532 total
Snapshots:   1 passed, 1 total
$ npx playwright test --list
Total: 116 tests in 4 files
  e2e/games.spec.ts        20
  e2e/i18n-coverage.spec.ts 62
  e2e/games-a11y.spec.ts   33
```

---

## 0. Readings before the first commit

Seven places where this plan reads a decision rather than copying it. Each names the measurement.

1. **D16's "the round case keeps its assertions unchanged" cannot hold at the prefactor.** At
   `9bb5f1d` the bank has 8 points at A2 and 6 at B1 (`services/games/grammarRules.ts:127-285`), and
   `pickRound` deals at most one item per point (`services/games/grammarRules.ts:1222-1233`). With
   `ROUND_QUESTIONS = 10` (`services/games/grammarRules.ts:43`) and the bank still at 84 items, an A2
   round is 8 and a B1 round is 6, so `toHaveLength(ROUND_QUESTIONS)`
   (`services/__tests__/gamesGrammarRules.test.js:291`) is false from the prefactor until the bank
   lands. The plan routes those assertions through `pointsAt(level)` for two commits (S1, S2) and
   re-tightens them to the literal at S3, which is D16's end state.
2. **D12 gives ceilings, not floors.** The owner's second request is "longer and more detailed", so the
   plan adds a floor as well as D12's ceiling: an item sentence is 12 to 30 words, a rule paragraph 35
   to 60, asserted per language in the content test. Without a floor "detailed" is a matter of taste.
3. **D13's term lists are given as examples.** The plan fixes them exactly, in §1 constraint 6.
4. **`research/1-new-points.md` §4.1 step 2 says "a base form from `VERB_FORMS` with `ing` appended".**
   `VERB_FORMS` has `base`/`past`/`participle` only (`services/games/grammarRules.ts:762-793`), so
   there is nothing to append to and the spelling rules (`come`/`coming`, `get`/`getting`,
   `live`/`living`) would have to be implemented. The plan adds one literal table of `-ing` forms,
   `ING_FORMS`, and the two tests that need it read that set. That also removes the ambiguity §4.1
   worried about: a form not in the table simply declines.
5. **Two of research's example verbs are not in `VERB_FORMS`.** §4.6 offers `should have called` and
   §4.5 offers `has been working`; there is no `call` and no `work` in the table. The plan uses `told`
   for the modal example and adds exactly one entry to `VERB_FORMS`,
   `{ base: 'work', past: 'worked', participle: 'worked' }`, because "has been working for two hours"
   is the sentence the point is taught from. Nothing counts that table, and no existing item offers
   `worked`, so the addition moves no other point's declaration.
6. **D, E and F cannot be three separate commits, one language each.** `localeParity.test.js` takes the
   **union** of the three key sets (`components/locales/__tests__/localeParity.test.js:101-103`) and every
   locale must carry every key in it (`:130-138`). An en-only locale commit leaves de and fi missing 35
   keys and the gate red; the `KNOWN_MISSING` escape is explicitly reserved for a defect (`:15`). So the
   locale work is sliced **by point group, all three languages in the same commit**: four slices, 35
   keys each, 105 values each. This keeps D's grouping (five points) and E and F's content, and it is
   the only form in which each commit is green.
7. **The German term list is case-sensitive on purpose.** German nouns are capitalised, so a
   case-sensitive `Perfekt` catches the term and not the ordinary adjective `perfekt`. English and
   Finnish lists are case-insensitive. Without this, a good German draft would be failed for using a
   normal word.

---

## 1. Gate, commands, standing constraints

Gate, before and after this effort: `timeout 240 npm run check` (typecheck + lint + `jest --ci`).
Baseline 32 suites, 532 tests. Playwright is never part of the gate.

| Purpose | Exact command |
| --- | --- |
| Whole gate | `timeout 240 npm run check` |
| One jest file | `timeout 180 npx jest --ci --runTestsByPath <path>` |
| Grammar bank | `timeout 180 npx jest --ci --runTestsByPath services/__tests__/gamesGrammarRules.test.js` |
| Locale parity | `timeout 180 npx jest --ci --runTestsByPath components/locales/__tests__/localeParity.test.js` |
| Content invariants | `timeout 180 npx jest --ci --runTestsByPath components/locales/__tests__/grammarExplanations.test.js` |
| Games browser | `timeout 420 npx playwright test e2e/games.spec.ts --workers=1` |
| Contrast and fit | `timeout 420 npx playwright test e2e/games-a11y.spec.ts --workers=1` |
| English-text sweep | `timeout 420 npx playwright test e2e/i18n-coverage.spec.ts --workers=1` |

Standing constraints. Each is enforced by the file named, so a breach is a red gate, not a matter of
taste.

1. **`prompt` and `options` stay English in all three languages** (`services/games/grammarItems.ts:41-58`).
2. **`whyWrong` stays English, is never rendered, and is non-empty in the two non-key slots**
   (`services/__tests__/gamesGrammarRules.test.js:149-158`).
3. **Every option is at most three words** (`:117-120`). `has been working` and `should have told` are
   exactly three.
4. **Two of each answer index per point, and each index within five points of a third across the bank**
   (`:215-230`). 120 items means exactly 40/40/40.
5. **No option word in its own prompt, `plural` exempt** (`:170-186`).
6. **No grammar term in any child-facing text, in any of the three languages** (extends `:188-198`):
   - English, verbatim from `:190-191`, `\b(…)\b`, `i`:
     `passive|present perfect|past perfect|past simple|present simple|second conditional|first conditional|reported speech|comparative|superlative|tense|article|preposition|quantifier|connector`
   - German, leading `\b` and **no** trailing boundary, **case-sensitive**:
     `Passiv|Artikel|Präposition|Perfekt|Plusquamperfekt|Futur|Konditional|Komparativ|Superlativ|Tempus|Zeitform|Quantor|Konjunktion|Partizip`
   - Finnish, leading `\b`, no trailing boundary, `i`:
     `passiivi|artikkeli|prepositio|perfekti|pluskvamperfekti|futuuri|konditionaali|komparatiivi|superlatiivi|aikamuoto|tempus|kvanttori|konjunktio|partisiipi`
   - All three lists are run over the values of all three languages. Consequence the drafts must live
     with: the `perfectMarkers`, `pastPerfect` and `perfectContinuous` paragraphs describe the forms
     (`has`/`have`, `been`, `-ing`) and never say "the perfect" or "Perfekt".
7. **Backticks are the one quoting convention, in all three languages**: at least one backticked run per
   value, an even number of backticks, no `„…"` or `»…«`
   (`explanationRuns` decides quoting by `index % 2`, `services/games/grammarRules.ts:374-382`).
8. **Word budgets, all three languages**: item sentence 12 to 30 whitespace-separated words, rule
   paragraph 35 to 60.
9. **No `t('literal')` call is added for a grammar value**: the key is always built by the two helpers, so
   `collectUsedKeys` (`localeParity.test.js:56-68`) never sees it and the parity walk covers it instead.
10. **`stage`/`commit` discipline**: one commit per slice, no push, no amend, no lockfile change.

---

## 2. The slices at a glance

| Slice | What it is | Files | Needs |
| --- | --- | --- | --- |
| S1 | `ROUND_QUESTIONS` 6 → 10 and the round assertions that move for that alone | 2 | none |
| S2 | rules module: `GrammarPoint` 20, `GRAMMAR_POINTS` in D5 order, 6 declared tests, 6 rule records, 2 key helpers | 2 | S1 |
| S3 | bank: 36 items, 6 per new point, counts 84→120 and 48/36→60/60 | 3 | S2 |
| S4 | locale keys for points 1-5, en+de+fi | 3 | S3 |
| S5 | locale keys for points 6-10, en+de+fi | 3 | S4 |
| S6 | locale keys for points 11-15, en+de+fi | 3 | S5 |
| S7 | locale keys for points 16-20, en+de+fi, plus the parity derived-key case and the new content test | 5 | S6 |
| S8 | the screen: two blocks, styles, scroll, a11y row, and the sweep's language-aware strip | 4 | S7 |
| S9 | `explanation` leaves the type and the bank | 3 | S8 |
| S10 | owner handover: the de/fi worksheet and the blind second pass | 3 (2 outside the repo) | S9 |

**Order is binding and the chain is serial.** There is no fan-out in this effort, and the plan does not
pretend otherwise: every slice edits a file the next slice also edits. Two files must never be held by
two children at once:

- `services/__tests__/gamesGrammarRules.test.js` — edited by S1, S2, S3 and S9;
- `components/locales/en.json` — edited by S4, S5, S6 and S7 (and likewise `de.json` and `fi.json`,
  which move in lockstep with it inside each of those four slices).

Two more shared files, one pair each: `services/games/grammarRules.ts` (S1, S2, S9) and
`e2e/games.spec.ts` (S3, S8). If the implement stage parallelises anything, it is S10's worksheet
against nothing else, and only after S9.

The English keys the screen reads are added by **S4 to S7, the last of them in S7**; de and fi are
filled in the **same four commits**, not later ones, for the reason in §0.6. The screen cannot switch
to them before S7.

---

## 3. Slice S1. The round is ten

**Goal.** A round is ten sentences, and nothing else in the game moves.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/grammarRules.ts` | edit | `ROUND_QUESTIONS` 6 → 10 at `:43`; the doc comment at `:42` ("the same six") and the module header at `:3` ("a round of six") say ten |
| `services/__tests__/gamesGrammarRules.test.js` | edit | a `pointsAt(level)` helper plus eight assertion retargets (below) |

### Rules and shapes

```ts
/** Questions in one round, the same ten on both levels. */
export const ROUND_QUESTIONS = 10;
```

In the test file, next to `seeded` (`:22`):

```js
/**
 * Distinct points with items at this level: the ceiling a round can reach today.
 * The bank reaches ten points a level in the commit that adds the last six, and
 * that commit pins the number; until then a round is the smaller of the two.
 */
function pointsAt(level) {
  return new Set(
    GRAMMAR_ITEMS.filter((item) => item.level === level).map((item) => item.point),
  ).size;
}
function dealt(level) {
  return Math.min(ROUND_QUESTIONS, pointsAt(level));
}
```

Every use of `ROUND_QUESTIONS` in the file is one of these eight, and each is retargeted **in this
slice**:

| Line | Today | This slice |
| --- | --- | --- |
| `:291` | `toHaveLength(ROUND_QUESTIONS)` | `toHaveLength(dealt(level))` |
| `:294` | `Set(points).size === ROUND_QUESTIONS` | `=== dealt(level)` |
| `:315` | second round `toHaveLength(ROUND_QUESTIONS)` (B1) | `dealt('b1')` |
| `:329` | played-ids round `toHaveLength(ROUND_QUESTIONS)` (A2) | `dealt('a2')` |
| `:339` | `narrow.length >= ROUND_QUESTIONS` (`6 >= 10`) | `narrow.length >= 1` (D16: retarget the guard) |
| `:345` | `count: 99` → `toHaveLength(ROUND_QUESTIONS)` (B1) | `dealt('b1')` |
| `:348` | `random: () => 1` → `ROUND_QUESTIONS` (A2) | `dealt('a2')` |
| `:381` | `missCount(allWrong) === ROUND_QUESTIONS` | `=== round.length` |

`:381` is the tenth assertion D16's list does not name: `ROUND_QUESTIONS` is 10 while an A2 round is 8,
so a whole-round miss count of 8 fails against 10. `round.length` is the same assertion, worded against
the round it built, and it is what the case's own name says ("a whole round").
`:340` (`toHaveLength(1)`) and everything else in the file are untouched.

Nothing else reads `ROUND_QUESTIONS`: `grep -rn "ROUND_QUESTIONS" --include=*.ts --include=*.tsx
--include=*.js . --exclude-dir=node_modules` returns the constant, the export list of the test file
(`:8`) and the eight assertions above. The screen does not import it; its total is `items.length`
(`app/(tabs)/games/grammar.tsx:377-382`).

### Jest cases

None added. Eight existing cases change one expectation each.

### Checks

- **Automated**: `timeout 240 npm run check`. Expected: `32 passed`, and the test count is 532 both
  before and after (no case added or removed). Then
  `timeout 420 npx playwright test e2e/games.spec.ts --workers=1`, expected `20 passed`: the hard round
  in `:1220-1252` still ends after six taps, because B1 has six points at this commit.
- **Human, by reading**: `services/games/grammarRules.ts:3` and `:42` say ten, and the `dealt` helper's
  comment says in the source that the bank is still short and names the commit that fixes it. A reader
  must not have to guess whether 8 is a bug.

### Commit message

```
feat(games): deal ten grammar sentences a round

D1: ROUND_QUESTIONS 6 -> 10 for both levels. The bank still holds eight A2
points and six B1, so a round is the smaller of ten and the level's points
until the next commits; the round assertions say that, and the commit that
adds the last point of each level pins the ten.
Gate: 32 suites, 532 tests. games.spec.ts: 20 passed.
```

---

## 3. Slice S2. The rules module: twenty points, six new declarations, two keys

**Goal.** Every new point exists as a point, with a closed test a reviewer can check, a rule record with
two references, and a key helper the screen and the tests will share.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/grammarRules.ts` | edit | `GrammarPoint` union +6, `GRAMMAR_POINTS` to D5's 20-point order, `ING_FORMS`, the six declared tests, `DECLARED_TESTS` +6, `GRAMMAR_RULES` +6, `grammarExplanationKey` and `grammarRuleKey`, and the module header's "fourteen points" |
| `services/__tests__/gamesGrammarRules.test.js` | edit | `:76-81` and `:215-220` iterate the points that have items; two new unit cases for the helpers |

### Rules and shapes

**The order** (`GRAMMAR_POINTS`, `services/games/grammarRules.ts:69-84`), D5 verbatim:

```
1 plural · 2 article · 3 quant · 4 prepTime · 5 prepPlace · 6 pastSimple ·
7 pastContinuous · 8 compare · 9 perfectMarkers · 10 verbPatterns · 11 passive ·
12 perfectVsPast · 13 pastPerfect · 14 cond2 · 15 reported · 16 questionTags ·
17 pastWhQuestion · 18 perfectContinuous · 19 modalPerfect · 20 connector
```

`prepTime` stays beside `prepPlace`: the hand-built fixture at
`services/__tests__/gamesGrammarRules.test.js:256-275` asserts `adjacentPoints('prepTime')` disagrees
with exactly `[{ point: 'prepPlace', index: 2 }]`, and it must keep passing untouched. `connector` stays
last, so it keeps one neighbour.

**`ING_FORMS`**, one literal set, the 31 `-ing` forms spelled out, so no spelling rule is implemented:
`arriving, being, breaking, building, buying, coming, doing, eating, falling, finishing, getting, going,
having, knowing, leaving, living, losing, making, passing, playing, reaching, reading, ringing, seeing,
singing, speaking, starting, staying, telling, visiting, washing` plus `working` (see §0.5). Add
`{ base: 'work', past: 'worked', participle: 'worked' }` to `VERB_FORMS`
(`services/games/grammarRules.ts:762-793`) in the same edit, spelling its participle explicitly (do not
derive it: the table is literal for the same reason).

**The six tests.** Each is a `DeclaredTest` (`:1127`), total, and returns `false` rather than throwing
on any input: an empty option, a context with no subject, an unknown word, an option of nine words.
Procedures are `research/1-new-points.md` §4.1-§4.6 verbatim, with these amendments:

- `pastContinuousTest`: option is exactly two words; word one `was`/`were`; word two in `ING_FORMS`. The
  subject is `previousToken(before)`; `were` only when that word is `i|you|we|they` or in
  `PLURAL_SUBJECTS` (`:921-937`), `was` otherwise, and never both. A past anchor is required:
  `FINISHED_TIME` on `before`+`after`, or `hasPastForm` of either (`:801-812`).
- `verbPatternsTest`: `previousToken(before)` must be in `TO_VERBS = want, hope, need, decide, plan,
  promise, agree, refuse` or `ING_VERBS = enjoy, finish, avoid, mind, practise, suggest, keep`; `like`,
  `love`, `hate`, `prefer` are deliberately absent. A `TO_VERBS` cue takes exactly `to` + a `BASE_FORMS`
  word; an `ING_VERBS` cue takes exactly one word in `ING_FORMS`.
- `questionTagsTest`: the prompt must end with `?` and `before.trimEnd()` with `,`; the main clause is
  everything before the comma. Its finite auxiliary is the first token in `BE_FORMS` (`:911-918`),
  `has|have|had`, or `TAG_MODALS = can, could, will, would, should, must, might, shall`; with none, the tag
  takes `did` when the clause holds a past form or a finished time, `does` for a third-person-singular
  subject in the present, `do` otherwise. The option is exactly two words: word two must be the main
  subject's pronoun (a `TAG_PRONOUNS` noun→pronoun table; a printed pronoun is used as printed; an
  unknown subject declines), word one the tag verb, negated through a `NEGATED` map when the main clause
  holds no `not`, `n't` or `never`. `NEGATED` must spell the irregulars literally: `am → aren't`,
  `will → won't`, `shall → shan't`, `can → can't`, plus `isn't, aren't, wasn't, weren't, don't, doesn't,
  didn't, hasn't, haven't, hadn't, couldn't, wouldn't, shouldn't, mustn't, mightn't`. `amn't` is in no
  branch. This is the most intricate of the six; it is also the one whose six items are likeliest to
  need a second pass in S3.
- `pastWhQuestionTest`: the prompt's first token in `what, where, when, who, why, how, which`; the prompt
  ends with `?`; `tokens(after)[0]` is a subject pronoun and `tokens(after)[1]` is in `BASE_FORMS`; a past
  anchor as in `pastContinuousTest`; the option is exactly `did`.
- `perfectContinuousTest`: three words; word one `has`/`have` agreeing with `previousToken(before)` as in
  `pastContinuousTest`, word two `been`, word three in `ING_FORMS`; a duration cue is required
  (`for` + a length of time, `since` + a point in time, or `How long` opening the prompt).
- `modalPerfectTest`: three words; word one in `should, might, must, could`, word two `have`, word three
  in `PARTICIPLES` (`:798`); a past anchor; and `/\bif\b/i` anywhere in the prompt declines, so the point
  never competes with `cond2`.

**`GRAMMAR_RULES` +6.** Each record is `{ point, level, statement, references: [cambridge(…), inventory(…)], test }`
(`:97-108`), levels and Cambridge paths from D5's table, and the `statement` is the "rule for a child"
sentence from §4.1-§4.6. The `test` string is one sentence in the shape of the existing fourteen
(`:129-286`), naming the cue and what declines.

**The two key helpers**, exported, the only place the transform exists (D6):

```ts
/** The locale key of an item's sentence: `grammar_explanation_<id, dashes as underscores>`. */
export function grammarExplanationKey(item: Pick<GrammarItem, 'id'>): string {
  return `grammar_explanation_${item.id.replace(/-/g, '_')}`;
}
/** The locale key of a point's rule paragraph: `grammar_rule_<point verbatim>`. */
export function grammarRuleKey(point: GrammarPoint): string {
  return `grammar_rule_${point}`;
}
```

Both are total: no dash and no id at all still produce a key (`grammar_explanation_`). Dashes become
underscores because the sweep's raw-key detector has no dash in its class
(`e2e/i18n-coverage.spec.ts:99`).

### Jest cases

1. `': 'builds the item key from the id, with the dash as an underscore'` — `grammarExplanationKey({ id:
   'prepPlace-06' })` is `'grammar_explanation_prepPlace_06'`, `grammarExplanationKey({ id: 'plural01' })`
   is `'grammar_explanation_plural01'`, and `grammarExplanationKey({ id: '' })` is the literal
   `'grammar_explanation_'`.
2. `': 'builds the point key from the point, unchanged'` — `grammarRuleKey('prepTime')` is
   `'grammar_rule_prepTime'`, `grammarRuleKey('pastContinuous')` is `'grammar_rule_pastContinuous'`, and no
   key built from any of the 20 points contains a dash.
3. `': 'declines rather than throwing on any input'` — for each new point's test: called with an empty
   option, with a 200-character option, with `{ before: '', after: '' }` and with the three options of an
   item of a different point, every call returns a boolean and none throws.

Existing cases that **fail after this slice and are retargeted inside it**:

| Line | Why it fails | Retarget |
| --- | --- | --- |
| `:77` | `GRAMMAR_POINTS` is 20 | `toHaveLength(20)`; title says "twenty points" |
| `:78-80` | the six new points have no items yet | iterate `POINTS_WITH_ITEMS` (§below) |
| `:215-220` | two of each answer index per point: 0 ≠ 2 for the new points | iterate `POINTS_WITH_ITEMS` |
| `:243-253` | not a fail: it **re-derives** adjacency for all 84 existing items against the new order, which is D5's requirement. If it goes red, the new test that speaks about an existing item is wrong and is fixed in this commit |

`POINTS_WITH_ITEMS`, next to `ruleFor` (`:34`):

```js
/** Points whose items have landed. The last six arrive in the next commit. */
const POINTS_WITH_ITEMS = GRAMMAR_POINTS.filter((point) =>
  GRAMMAR_ITEMS.some((item) => item.point === point),
);
```

S3 adds `expect(POINTS_WITH_ITEMS).toHaveLength(GRAMMAR_POINTS.length)` so the filtered loop can never
quietly shrink again.

### Checks

- **Automated**: `timeout 240 npm run check`, expected `32 passed / 532 + 3 = 535 tests`, and the two
  cases at `services/__tests__/gamesGrammarRules.test.js:243-253` and `:230-241` green over 84 items.
- **Human, by reading**: for each of the six new `GRAMMAR_RULES` records, read the `test` sentence beside
  its six items-to-be and confirm it is a closed string test (the words either side of the gap plus the
  option decide it) and that both references exist: the Cambridge path in D5's table and the Core
  Inventory row. Then read the `prepTime`/`prepPlace` fixture at `:256-275` and confirm it was not
  retargeted.

### Commit message

```
feat(games): six closed grammar points, twenty in working order

D5's order, D3's per-point record, and D6's two key helpers. Each new point
carries a declared test that reads the words either side of the gap and one
candidate option, declines rather than throwing, and is re-derived against
every existing item's neighbours here, not later: inserting a point removes
an adjacency pair, so the proof for all 84 existing items is re-run against
the final order in this commit.
Gate: 32 suites, 535 tests.
```

---

## 3. Slice S3. The bank: thirty-six items

**Goal.** Twenty points, six items each, ten points a level, so a ten-question round never repeats a point.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/grammarItems.ts` | edit | 36 new items appended in working order; the header's "eighty-four items" and "the eight A2 points … then the six B1" |
| `services/__tests__/gamesGrammarRules.test.js` | edit | counts 84→120, 14→20 dropped, 48/36→60/60, the `pointsAt` pin, the ten-single-point fixture, `:291`-family re-tightened |
| `e2e/games.spec.ts` | edit | `:1227` loop `<= 6` → `<= 10` and the comment at `:1243-1244` rewritten |

### Rules and shapes

- **Six items per new point**, ids `<point>-01` … `<point>-06`, grouped by point, in `GRAMMAR_POINTS`
  order, appended after the existing banks so `GRAMMAR_ITEMS.slice(0, 5)`
  (`services/__tests__/gamesGrammarRules.test.js:322`) stays the five `plural` items and
  `GRAMMAR_ITEMS[0]` stays `plural-01` with `answer: 0` (`:277-284`).
- **Written by filling in the declared test**, never by writing a sentence and choosing an answer. For
  each item: the declared test returns true for exactly one option, and `survivors` returns
  `[item.answer]`.
- **The neighbour rule**: each item's two neighbours' tests (`adjacentPoints`) must either decline on all
  three options or agree with the key. `research/1-new-points.md` §5 proves this pair by pair; §5's
  claims are the specification for which item shapes are legal.
- **Answer indexes**: two of each per point (`:215-219`).
- **At most three words per option** (`:117-120`); `has been working`, `should have told`, `doesn't she`
  are all exactly three or two.
- **No option word in its own prompt** (`:170-186`). `verbPatterns` items are the ones at risk: the
  selecting verb must not be one of the options, and the option's base form must not appear in the
  prompt.
- **Prompts ≤ 12 words** (`:164`), one `__`, and the key fills into a clean sentence (`:125-141`).
- **Unique prompt keys** across all 120 (`:144-147`), compared after lowercasing and space-squashing.
- **`whyWrong`**: three entries, empty in the key's slot, a real reason in the other two (`:149-158`).
- **`explanation`**: the 36 new items carry a short English line of **at most 14 words** so
  `:165-166` stays green until S9 deletes the field. It is a caretaker line, not the final sentence; the
  final 12-30 word sentence is written into `en.json` in S4-S7.
- **Item shapes that must appear** (one example each, from research §4):
  - `pastContinuous`: `At eight o'clock last night my brothers __ their homework.` — `were doing / was
    doing / are doing`
  - `verbPatterns`: `She wants __ a new bike.` — `to buy / buying / buy`
  - `questionTags`: `She plays the piano, __?` — `doesn't she / isn't she / does she`
  - `pastWhQuestion`: `Where __ she go last summer?` — `did / does / do`
  - `perfectContinuous`: `She __ in the garden for two hours.` — `has been working / have been working /
    has being working`
  - `modalPerfect`: `I __ you, but my phone was dead.` — `should have told / should has told / should
    have tell`

  Every verb form comes from `VERB_FORMS`, `PAST_FORMS`, `PARTICIPLES` or `ING_FORMS`; a form that is not
  in a table is an item that cannot be proved.

### Jest cases

One added: `': 'deals ten questions from ten points at either level, with a single-point fixture'` — a
synthetic `items` array of 10 one-item points at one level, `pickRound({ items: synthetic, random:
seeded(1) })` has length 10 with 10 distinct points. This is research §1c's suggested replacement for the
`narrow` guard that D16 retargets, and it is the case that would catch an eleventh question.

Existing cases that fail after this slice, retargeted inside it:

| Line | Why it fails | Retarget |
| --- | --- | --- |
| `:76` | `toHaveLength(84)` | `toHaveLength(120)`; title "one hundred and twenty items" |
| `:80` | per-point six, now over 20 points | unchanged (iterates `POINTS_WITH_ITEMS`) plus `expect(POINTS_WITH_ITEMS).toHaveLength(GRAMMAR_POINTS.length)` |
| `:88-89` | 48/36 | 60/60; the two `every` level assertions stay and are the pin that the six new points are filed at the right level |
| `:291`, `:294`, `:315`, `:345`, `:348` | `dealt(level)` is now `min(10, 10) = 10` | replace `dealt(level)` with the literal `ROUND_QUESTIONS` and add `expect(pointsAt(level)).toBe(10)` in the round case; keep the `pointsAt` helper, drop `dealt` |
| `:339` | `narrow.length >= 1` still true | unchanged; the new case above carries the real proof |
| `:372-382` | `round.length` is now 10 | title says ten, assertion unchanged |
| `e2e/games.spec.ts:1227` | a hard round is 10, so the loop of 6 never reaches the panel and `:1250` fails | `index <= 10`, comment rewritten: the tenth is what draws the panel |
| `:144-147`, `:170-186`, `:215-230` | 120 items, 40/40/40 | no edit; green if the 36 items are right |

`:1198` (spelling, `index <= 6`), `:1211` (`Set(words).size === 6`) and `:1285` (listening) are other
games and are **not** touched.

### Checks

- **Automated**: `timeout 240 npm run check` (expected `32 passed`, `535 + 1 = 536 tests`) then
  `timeout 420 npx playwright test e2e/games.spec.ts --workers=1`, expected `20 passed`, the hard-round
  spec now playing ten sentences.
- **Human, by reading**: read all 36 items as a teacher. For each: is the key the only grammatical option,
  in the frame the prompt builds? Does the prompt give the answer away by naming the option? Is the
  `whyWrong` line for each distractor a grammatical reason rather than "it sounds wrong"? And check the
  six `perfectContinuous` items never offer `has worked` and the six `modalPerfect` items never offer
  `should call`, the two limits research discloses.

### Commit message

```
feat(games): thirty-six items, ten points a level

D2: two A2 points (pastContinuous, verbPatterns) and four B1 points
(questionTags, pastWhQuestion, perfectContinuous, modalPerfect), six items
each, written by filling in each point's declared test. The bank is 120 items
and 60 a level, so the ten-question round deals ten distinct points, and the
round assertions go back to the literal ROUND_QUESTIONS with the level's point
count pinned beside them.
Gate: 32 suites, 536 tests. games.spec.ts: 20 passed.
```

---

## 3. Slices S4 to S7. The locale content, five points at a time

Four slices with one shape. Each adds **35 keys to each of the three locale files**: 30 item sentences
(`grammar_explanation_<point>_01` … `_06`, five points) and 5 rule paragraphs
(`grammar_rule_<point>`, five points). 105 values per slice.

| Slice | Points | Item keys | Paragraphs |
| --- | --- | --- | --- |
| S4 | `plural, article, quant, prepTime, prepPlace` | 30 | 5 |
| S5 | `pastSimple, pastContinuous, compare, perfectMarkers, verbPatterns` | 30 | 5 |
| S6 | `passive, perfectVsPast, pastPerfect, cond2, reported` | 30 | 5 |
| S7 | `questionTags, pastWhQuestion, perfectContinuous, modalPerfect, connector` | 30 | 5 |

**Goal of each.** The child reads, under the sentence, one sentence about that sentence and a paragraph
stating the rule, in whichever of the three languages settings holds.

### Files (S4, S5, S6)

| Path | Action | What changes |
| --- | --- | --- |
| `components/locales/en.json` | edit | +35 keys, in the alphabetical block near the other `kids_game_*` keys |
| `components/locales/de.json` | edit | the same 35 keys, German |
| `components/locales/fi.json` | edit | the same 35 keys, Finnish |

### Files (S7)

| Path | Action | What changes |
| --- | --- | --- |
| `components/locales/en.json` | edit | the last 35 keys |
| `components/locales/de.json` | edit | the same |
| `components/locales/fi.json` | edit | the same |
| `components/locales/__tests__/localeParity.test.js` | edit | the derived-key case (D9) |
| `components/locales/__tests__/grammarExplanations.test.js` | create | the content invariants (D9, D12, D13) |

### Rules and shapes

- **Key spelling**: `grammar_explanation_<id with `-` as `_`>`, `grammar_rule_<point verbatim>`. No
  dashes, no dots, no nesting: the files are flat maps read by `Object.keys`/`hasOwnProperty`
  (`localeParity.test.js:33-35`) and `i18n.ts` sets no `keySeparator` (`components/i18n.ts:33-45`).
- **Item sentence**: 12 to 30 words, one sentence, ends with a full stop, at least one backticked run,
  even backticks, never names a grammar term, never contains `__`, never repeats a whole option of its
  own item, and **is newly written rather than a copy of the bank's `explanation`** — that is what makes
  S8's retargeted browser assertion prove the locale file is the source instead of accidentally agreeing
  with the bank.
- **Rule paragraph**: 35 to 60 words, written from the point's `GRAMMAR_RULES.statement` and its `test`,
  at least one backticked run, even backticks, no grammar term, and it must not mention the item (it is
  one paragraph per point, shared by six items).
- **English is the reference**: the German and Finnish values are written from the English value, keep
  its backticked words as the English words (`was`, `were`, `has been`, `doesn't she`) because those are
  the forms being taught, and must differ from it as a whole string, or `localeParity.test.js:140-152`
  fails.
- **German and Finnish are drafts.** D4: this window drafts them, the owner corrects the wording, and the
  effort ships green. Write idiomatic school German and school Finnish, not a word-for-word gloss.
- **All three files in one commit.** Adding keys to `en.json` alone leaves de and fi missing the union
  and the gate red (§0.6).

### Jest cases

S4-S6 add none; `localeParity.test.js` already covers key presence and the de/fi-differs rule. S7 adds
two:

1. `': 'has a value for every key derived from the grammar bank and the point list'` in
   `localeParity.test.js`, in the shape of its `:156-174`: walk `GRAMMAR_ITEMS` and `GRAMMAR_POINTS`, push
   `grammarExplanationKey(item)` and `grammarRuleKey(point)`, `expect(derived.length).toBe(120 + 20)`,
   then for each locale `derived.filter((name) => !hasKey(LOCALES[language], name))` is `[]`.
2. The new file `components/locales/__tests__/grammarExplanations.test.js`, five cases over all 420
   values: every key present in every locale and non-empty; at least one backticked run per value; an
   **even** number of backticks per value (an odd count silently drops the highlight, nothing else
   fails); the word budgets (12-30 for a sentence, 35-60 for a paragraph); and no grammar term from any
   of §1's three lists in any value.

### Checks

Each of S4-S7, same two commands with that slice's group:

- **Automated**, a deterministic closed content check that prints a number (run from the repo root; the
  `group` array is the slice's five points):

  ```
  node -e '
  const pts=["plural","article","quant","prepTime","prepPlace"];
  const en=require("./components/locales/en.json"),de=require("./components/locales/de.json"),fi=require("./components/locales/fi.json");
  const L={en,de,fi},keys=[];
  for(const p of pts){for(let n=1;n<=6;n++)keys.push("grammar_explanation_"+p+"_0"+n);keys.push("grammar_rule_"+p);}
  const bad=[];
  for(const k of keys){for(const [lang,loc] of Object.entries(L)){const v=loc[k];
  if(typeof v!=="string"){bad.push(lang+" missing "+k);continue;}
  const ticks=(v.match(/`/g)||[]).length,w=v.trim().split(/\s+/).filter(Boolean).length;
  const cap=k.startsWith("grammar_rule_")?[35,60]:[12,30];
  if(!v.trim())bad.push(lang+" empty "+k);
  if(ticks<2||ticks%2)bad.push(lang+" ticks "+ticks+" "+k);
  if(w<cap[0]||w>cap[1])bad.push(lang+" words "+w+" "+k);}}
  console.log("checked",keys.length,"keys x3, problems",bad.length,bad.slice(0,5));'
  ```

  Expected after S4: `checked 35 keys x3, problems 0`, and again 35 for S5 and S6 (each slice's own
  group). At S7 it is the last group. Then `timeout 240 npm run check` (expected `32 passed`, and
  `536 + 2 = 538 tests` at S7) and
  `timeout 180 npx jest --ci --runTestsByPath components/locales/__tests__/localeParity.test.js`.
- **Human, by reading**: S4-S6, read the German and the Finnish of that group as a native speaker
  would: does each sentence teach the same thing as its English, is the register a school's, and does
  the paragraph read as prose rather than as a list? S7, additionally read the six `questionTags`
  sentences and confirm they describe a tag without the word "tag" in any language.

### Commit message (S4; S5-S7 differ only in the group)

```
feat(locales): grammar explanations and rules for the first five points

D6's keys, D12's budgets, D13's term ban. One sentence per item and one
paragraph per point, in en, de and fi, because locale parity compares the
union of the three key sets and a single-language commit cannot be green.
The de and fi wording is this window's draft; the owner's read is the last
slice.
Gate: 32 suites, 536 tests. Content check: 35 keys x3, problems 0.
```

---

## 3. Slice S8. The screen draws both parts, in the chosen language

**Goal.** Under the sentence, in the language settings hold, a sentence about this item and the rule
paragraph, scrollable when the window is short, with nothing leaking English.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `app/(tabs)/games/grammar.tsx` | edit | `:224` reads the two locale values through `t()`; `:430-448` becomes two `Text` blocks in the same surface; `styles.ruleText` added; the doc comments at `:171` and `:428-431` say two parts |
| `e2e/games.spec.ts` | edit | `expectRenderedExplanation` reads en.json and asserts the paragraph by its own testID; the clearance test's grammar clause scrolls first (`:1378-1390`); a new reachability case at 390x844, 375x667 and 1280x600 |
| `e2e/games-a11y.spec.ts` | edit | one new `ROWS` entry, `grammar-rule` as `kind: 'text'` |
| `e2e/i18n-coverage.spec.ts` | edit | `stripGrammarContent(text, language)` strips that language's 140 values; the `games-grammar` sweep answers one item so the explanation is on the page |

### Rules and shapes

- **Two `Text` blocks inside the one existing surface `View`** (`app/(tabs)/games/grammar.tsx:432`),
  item sentence first. The paragraph must stay inside that `View`: outside it, text sits on the gradient
  where the measured contrast is 4.4-4.7:1 (`:559-563`), under the 4.5 the a11y spec enforces.
- `testID="grammar-explanation"` stays on the item line, unchanged position: `toHaveText` on that element
  (`e2e/games.spec.ts:365-368`) and the pixel contrast probe
  (`e2e/games-a11y.spec.ts:226-230`) both depend on it being one string. The paragraph gets
  `testID="grammar-rule"`.
- Both run through `explanationRuns`, so `styles.quoted` applies to both.
- Language selection is `t()` alone: `useTranslation()` is already called (`grammar.tsx:180`), so the
  screen re-renders on `i18n.changeLanguage`, and `fallbackLng: 'en'` (`components/i18n.ts:35`) answers a
  missing key. No `i18n.language` read, no new dependency.

```tsx
const explanation = item ? explanationRuns(t(grammarExplanationKey(item))) : [];
const rule = item ? explanationRuns(t(grammarRuleKey(item.point))) : [];
```

- **No `accessibilityRole`, no `accessible={true}`, no `accessibilityLabel` on the surface** (D8): a
  flattening would hide the leaf texts the contrast probe measures. No live region.
- **New style**, beside `explanationText` (`:571-574`):

  ```ts
  /** The rule paragraph: the same white on the same surface, set apart by a gap. */
  ruleText: { ...TYPE.body, color: 'white', marginTop: SPACING.section },
  ```

  Same size as the item line on purpose: `TYPE` has no smaller white face, and a smaller or dimmed one
  would have to be measured again. White on `SURFACE` is the 9.16:1 already recorded at `:559-563`.
- **Scrolling, not a cap (D10).** `GamesScreenShell`'s body is already a `ScrollView` with
  `CONTENT_BOTTOM_PADDING` 90 (`components/games/GamesScreenShell.tsx:63-66`,
  `components/games/theme.ts:97`), so scrolled content clears the 70 px bar. Nothing is added: no
  nested scroll, no `maxHeight`, no reserved box in the arrival layout. The arrival state is untouched,
  which is why `e2e/games-a11y.spec.ts`'s five-viewport fit test keeps its meaning without an edit.
- **The clearance test's grammar clause** (`e2e/games.spec.ts:1378-1390`) currently reads every control's
  bottom after a miss at 390x844 with the page unscrolled. It is kept, not deleted: scroll the body to
  its end first, then read. The spelling and listening clauses (`:1333-1365`) are untouched.
- **The new reachability case** (D10), in `e2e/games.spec.ts` beside it, one `test` with three viewports:
  for 390x844, 375x667 and 1280x600 — open `/games/grammar`, answer one item wrong, then assert
  (a) `scrollHeight > clientHeight` in the shell's scroll body (it scrolls vertically at 1280x600; at
  390x844 it may not, so this is asserted only where the drawn explanation does not fit, which is exactly
  1280x600 — state that in the test), (b) `scrollWidth <= clientWidth + 1` (never sideways), (c) set
  `scrollTop = scrollHeight`, then `grammar-next`'s bottom is `<=` the tab bar's top and a click on it
  advances to the next sentence.
- **`stripGrammarContent` gains the language** (D9) and stops reading `item.explanation` (it is deleted a
  commit later). It strips **every** value of that language whose key starts `grammar_explanation_` or
  `grammar_rule_`, longest first, the way `stripContent` strips the quiz file
  (`e2e/i18n-coverage.spec.ts:139-146`). Stripping all 140 is what the sweep can do without knowing which
  item is on screen, and it is the same rule: remove the content in the language the page is in. The
  prompt halves and the options are still stripped as English, because they are.
- **The sweep answers one item** (`e2e/i18n-coverage.spec.ts:319`): give the `games-grammar` screen an
  `enter` that clicks `grammar-choice-0` and waits for `grammar-rule` to be visible, so the de and fi
  pages actually carry the explanation the owner asked for. Without it the language-aware strip is
  defensive code that never runs.

### Jest cases

None. The screen has no unit test today (`grep -rln grammar --include=*.test.js app components services
hooks` returns only the two services files), and this slice does not add one; the browser specs are the
screen's test.

### Checks

- **Automated**: `timeout 240 npm run check` (expected `32 passed / 538`), then
  `timeout 420 npx playwright test e2e/games.spec.ts --workers=1` (expected `21 passed`: 20 today plus the
  new reachability case), `timeout 420 npx playwright test e2e/games-a11y.spec.ts --workers=1` (expected
  `33 passed`, with the new `grammar-rule` row measured), and
  `timeout 420 npx playwright test e2e/i18n-coverage.spec.ts --workers=1` (expected `62 passed`).
- **Human, by reading**: open the grammar game, miss one sentence, and read the block: a sentence about
  that sentence, then a paragraph about the rule, then Next. Switch settings to Deutsch, then Suomi, and
  watch both blocks change without a reload. Shrink the window to 1280x600 and confirm the page scrolls
  and Next is reachable and tappable rather than sitting under the tab bar.

Optional measurement, ~3 minutes with the dev server up: `node .scratch/probe-grammar-room2.mjs` prints
one JSON row per language and viewport with `nextBottom`, `barTop`, `room` and the scroll box's heights.
It needs `npx expo start --web` already serving `http://localhost:8081`.

### Commit message

```
feat(games): the explanation is the sentence and the rule, in the child's language

D8: two blocks inside the existing surface, the sentence keeping its testID
and the paragraph taking grammar-rule, both through explanationRuns. D10: the
shell already scrolls, so the paragraph is not capped; the grammar clearance
clause scrolls before it reads, and a new case holds the three viewports D10
names. The sweep now strips that language's values and answers one item, so a
German explanation is measured rather than assumed.
Gate: 32 suites, 538 tests. games 21, a11y 33, i18n 62.
```

---

## 3. Slice S9. English has one source: the field leaves the bank

**Goal.** `GrammarItem` has no `explanation`, `grammarItems.ts` has no English prose about items, and
the locale file is the only place a child-facing explanation lives.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `services/games/grammarRules.ts` | edit | `explanation: string` leaves `GrammarItem` (`:312-314`); `explanationRuns`'s doc no longer says "the bank writes" (`:365-373`) |
| `services/games/grammarItems.ts` | edit | 120 `explanation:` lines deleted; header `:47-48` ("the prompts and the explanations are English content") corrected to prompts only |
| `services/__tests__/gamesGrammarRules.test.js` | edit | the explanation half of `:162-167`, the term case `:188-198`, the backtick case `:200-212` and the fixture's `explanation` line `:267` removed |

### Rules and shapes

- **Deletion, proved unreferenced first.** Before deleting, run exactly this and paste it in the commit
  body: `grep -rnw "explanation" --include=*.ts --include=*.tsx --include=*.js app services components
  e2e | grep -v "explanationRuns\|styles.explanation\|explanationText\|explanation:\s*question\|essay"`.
  At `9bb5f1d` the grammar consumers are `app/(tabs)/games/grammar.tsx:224` (gone in S8),
  `e2e/games.spec.ts:1058`, `:1085`, `:1242` (gone in S8), `e2e/i18n-coverage.spec.ts:239` (gone in S8)
  and the jest lines above. Anything still in that list after S8 is a missed consumer: fix it, do not
  delete the field.
- `whyWrong` stays: it is the audit trail for the two distractors and is never rendered.
- The three jest cases are **deleted, not retargeted**, because their subject is gone and their content is
  already asserted over the locale values by `components/locales/__tests__/grammarExplanations.test.js`
  (S7). Say so in the commit body, so a reviewer sees a moved test rather than a dropped one.
- `:164` (prompt ≤ 12 words) and `:166` (non-empty) survive inside the shrunk case; only the `explanation`
  lines leave.
- The hand-built fixture at `:256-275` drops its `explanation` line. It is a `.js` file outside
  `tsconfig.json`'s `include` with `checkJs` unset (D17), so this is tidiness, not a typecheck need.

### Jest cases

None added; three removed, their coverage named.

### Checks

- **Automated**: `timeout 240 npm run check`. Expected `32 passed` and `538 - 3 = 535 tests` (the three
  deleted cases), typecheck green, and `timeout 180 npx jest --ci --runTestsByPath
  components/locales/__tests__/grammarExplanations.test.js` still green, which is the proof the coverage
  moved rather than died. Re-run `timeout 420 npx playwright test e2e/games.spec.ts --workers=1`
  (expected `21 passed`) because the rendered string's source is now unambiguous.
- **Human, by reading**: `grep -c "explanation:" services/games/grammarItems.ts` is `0`, the file's header
  says the prompts are English by design and says nothing about explanations, and every one of the 120
  items still carries three `whyWrong` entries. Then read `GrammarItem`
  (`services/games/grammarRules.ts:298-317`) and confirm the field is gone rather than optional.

### Commit message

```
refactor(games): the explanation leaves the bank

D7: the sentence and the rule live in the locale files keyed from the item id
and the point, so a second English copy in the bank is a source of drift and of
the backtick defect the old test blessed. Three cases move to
grammarExplanations.test.js, which now covers 420 values in three languages;
none is dropped. whyWrong stays: it is the audit trail, never rendered.
Gate: 32 suites, 535 tests.
```

---

## 3. Slice S10. The owner's read

**Goal.** The owner has a worksheet to correct, and the 36 new answer keys have had the blind second pass
the existing 84 had.

### Files

| Path | Action | What changes |
| --- | --- | --- |
| `/home/maverock24/gdrive-mount/notes/grammar-explanations-de-fi.md` | create (outside the repo) | 140 keys × (English, German, Finnish), grouped by point, with a header saying what to correct |
| `.scratch/grammar-grow-localize/review.md` | create | the handover line (D4, D18) and the blind-pass record (D14) |
| `~/.pi/agent/projects-memory/Quizzy/MEMORY.md` | edit (outside the repo) | one rule: child-facing game text lives in the locale files, keyed from the data, and the bank carries no prose |

### Rules and shapes

- **The worksheet** is written through the owner's account, because the mount is not readable by this one:
  `sudo -u maverock24 tee /home/maverock24/gdrive-mount/notes/grammar-explanations-de-fi.md`. One table row
  per key: `| key | en | de | fi |`, with the key, both drafts and the English. A header line: "Correct
  the German and Finnish wording. The English is the reference. Keep any word in backticks: the screen
  draws those as highlighted words."
- **The blind second pass** (D14): a sheet of the 36 new items with neutral ids, rotated options and no
  `answer` field, handed to a window that has not read the bank, one line per item answering which option
  is the only grammatical one. Record every divergence, and record with them the caveat that the window
  could reach the repo. Do not edit an item to match the second reader without saying so.
- `review.md` says in one line that the de/fi wording is a draft awaiting the owner's read (D4), and quotes
  the rejected candidates from `research/1-new-points.md` §6.

### Checks

- **Automated**: `sudo -u maverock24 test -s /home/maverock24/gdrive-mount/notes/grammar-explanations-de-fi.md
  && sudo -u maverock24 grep -c "grammar_explanation_\|grammar_rule_" /home/maverock24/gdrive-mount/notes/grammar-explanations-de-fi.md`,
  expected `140`: the file exists and carries all 140 keys. Repo gate not re-run, because nothing in the
  repo changes.
- **Human, by reading**: the owner reads the worksheet against the screen in both languages and marks what
  is wrong. Nothing in this slice can be judged by the implementer, which is the point of it.

### Commit message

```
docs(games): hand the German and Finnish drafts to the owner

D18: all 140 keys with the English beside each draft, as a worksheet in the
owner's notes. D14: the 36 new keys took the same blind second pass as the
existing 84, with the divergences and the reader's reach into the repo
recorded.
```

---

## 9. Mutation table

Each row is one changed behaviour. Run the row's check with the row's revert in place; a row that stays
green guards nothing.

| # | Guard | The one-line revert | The check that must go red |
| --- | --- | --- | --- |
| 1 | the round is ten | `ROUND_QUESTIONS = 6` in `services/games/grammarRules.ts:43` | `npx jest --ci --runTestsByPath services/__tests__/gamesGrammarRules.test.js` |
| 2 | twenty points | delete `'connector'` from `GRAMMAR_POINTS` | same file (`toHaveLength(20)`) |
| 3 | `pastContinuous` agreement | in `pastContinuousTest`, swap the `was`/`were` subject test | same file, the single-survivor case |
| 4 | `questionTags` polarity | make the tag affirmative regardless of the main clause | same file, the single-survivor case for `questionTags-01` |
| 5 | `verbPatterns` selector | remove `'enjoy'` from `ING_VERBS` (the original row, "add `'like'`", escaped at review: no item has `like` before its gap, so the mutation changed no verdict) | same file, its six items' adjacency cases |
| 6 | the bank is 120 | delete `modalPerfect-06` from `GRAMMAR_ITEMS` | same file (`toHaveLength(120)`, two per answer index) |
| 7 | the id key transform | `item.id` instead of `item.id.replace(/-/g, '_')` in `grammarExplanationKey` | `components/locales/__tests__/localeParity.test.js` derived-key case |
| 8 | every locale has every grammar key | delete `grammar_rule_cond2` from `de.json` | same file, both the union case and the derived-key case |
| 9 | de/fi is not English | copy one English paragraph into `fi.json` | same file, the untranslated case |
| 10 | even backticks | delete one backtick from any German paragraph | `components/locales/__tests__/grammarExplanations.test.js`, the even-count case |
| 11 | the budget | append 40 words to one English paragraph | same file, the budget case |
| 12 | the term ban | change one Finnish sentence to name `prepositio` | same file, the term case |
| 13 | the screen reads the locale | `explanationRuns(item.options[0])` at `app/(tabs)/games/grammar.tsx:224` | `npx playwright test e2e/games.spec.ts --workers=1`, `expectRenderedExplanation` |
| 14 | the paragraph is drawn | delete the `grammar-rule` `Text` | `npx playwright test e2e/games-a11y.spec.ts --workers=1` (the row matches nothing) |
| 15 | the page scrolls rather than clips | wrap the paragraph in `<View style={{ maxHeight: 60, overflow: 'hidden' }}>` | `npx playwright test e2e/games.spec.ts --workers=1`, the 1280x600 reachability case |
| 16 | the sweep strips the page's language | strip `LOCALES.en` instead of `LOCALES[language]` | `npx playwright test e2e/i18n-coverage.spec.ts --workers=1` |

---

## 10. Risk register

| # | Risk | Mitigation |
| --- | --- | --- |
| 1 | **S2 weakens the adjacency proof and stays green.** Inserting a point makes the old pair two apart (`adjacentPoints` is not transitive), so a pair stops being checked with no failure. | D5's order keeps `prepTime`/`prepPlace` adjacent (the fixture at `:256-275` is the canary). S2's commit body lists, per point, the neighbour pair before and after, and states that `cannot be decided by an adjacent point's test` (`:243-253`) is green over all 84 items against the 20-point order. If it goes red, the **new test** is wrong, not the old item. |
| 2 | `questionTagsTest` is the one test with a pronoun table, a negated-auxiliary table and a polarity rule, so it is the likeliest to be wrong on one of its own items. | Write its six items last in S3. If a leg of the test has to be softened to keep an item, the item goes instead: a point whose test cannot single out its key is not provable and must be replaced, not excused. |
| 3 | 420 values of drafted prose in four commits is the largest writing load, and a single German value equal to English turns the gate red. | The per-slice `node -e` content check prints the number before the gate ever runs, and `localeParity` catches a copied value. The draft rule in §3 S4-S7 says: write from the English, never paste it. |
| 4 | The term ban fails a good draft, because German grammar vocabulary is the natural way to write a rule. | §1 constraint 6 lists the exact words, the case-sensitivity trap is decided (§0.7), and the paragraph rule says describe the forms, not the label. This is the most likely cause of a rejected draft; it is checked cheaply. |
| 5 | The painted explanation at 1280x600 does not fit and the new case cannot be made green without a cap, which D10 forbids. | Measured: 66 px of room today (research §5), so it does not fit and the page must scroll. The assertion is written against scrolling, not against fitting: at max scroll, Next clears the bar by `CONTENT_BOTTOM_PADDING` 90 minus the 70 px bar. If it fails, the failure is in the shell's padding, not in the explanation. |
| 6 | `e2e/games.spec.ts` is edited by S3 and by S8, in two different fan-outs. | §2's file-disjointness note: the chain is serial. If S3 and S8 ever run together, run them as one child. |
| 7 | German and Finnish are about a third longer than English, so `375x667` may need a scroll where English did not. | The reachability case is written for both symbols: it asserts a scroll is *allowed* (never sideways, Next reachable at the end) rather than that none happens, so language length cannot fail it. Only the 1280x600 leg asserts a scroll exists. |
| 8 | `grammarExplanations.test.js` in S7 is a new suite, so the gate's suite count moves and a later slice's expected count is wrong. | Expected counts are stated per slice (32 → 32 suites; tests 532 → 535 → 536 → 538 → 535). A mismatch is the implementer's first signal that a case was added or lost. |

---

## 11. Definition of done

From a clean tree on `qrspi/grammar-grow-localize`, in this order, each with its expected tail:

```
timeout 240 npm run check
  Test Suites: 32 passed, 32 total
  Tests:       535 passed, 535 total        # 532 + 3 helper cases, less the 3 coverage-moved cases
timeout 420 npx playwright test e2e/games.spec.ts --workers=1
  21 passed
timeout 420 npx playwright test e2e/games-a11y.spec.ts --workers=1
  33 passed
timeout 420 npx playwright test e2e/i18n-coverage.spec.ts --workers=1
  62 passed
node -e '...'                                # the §3 content check, last group
  checked 35 keys x3, problems 0
sudo -u maverock24 grep -c "grammar_explanation_\|grammar_rule_" \
  /home/maverock24/gdrive-mount/notes/grammar-explanations-de-fi.md
  140
```

Ten commits, trailer `QRSPI: grammar-grow-localize`, in slice order, no push.

**What no automated check reaches.** That the 36 new answer keys are *right* (the declared tests prove
they are the only grammatical option in the frame, not that the frame is natural, nor that the distractor
is the mistake a learner makes); that the German and Finnish read like a teacher wrote them; that a
paragraph explains rather than lists; and that the blind second reader agreed for the right reasons. Those
are S10, and the review that follows it.
