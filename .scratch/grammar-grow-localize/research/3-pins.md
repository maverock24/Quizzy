# Q3. What moves so a round is 10 questions with no repeated point

Branch `master`, HEAD `9bb5f1d70a8eda0fd080d4cb02e671b1d0d56347`. Working tree clean apart from
untracked `.scratch/` (including this file). No source file was changed by this research.

Change under study: `ROUND_QUESTIONS` 6 -> 10 (`services/games/grammarRules.ts:43`), bank 84 -> 120
items and 14 -> 20 points, 6 items per point, 10 points per level (`services/games/grammarItems.ts:60`,
6 per point confirmed by counting `point:` keys), explanation = per-item sentence + per-point rule
paragraph, all three in en/de/fi.

---

## 1. Jest: `services/__tests__/gamesGrammarRules.test.js` (428 lines, read in full)

### 1a. Structural cases

| line | pins today | becomes |
| --- | --- | --- |
| `:75-81` | `GRAMMAR_ITEMS` length 84, `GRAMMAR_POINTS` length 14, 6 items per point | **retarget**: 84 -> 120, 14 -> 20, per-point 6 stays. Title says "eighty-four ... fourteen", must be reworded |
| `:84-91` | 48 A2 / 36 B1 and every item's level equals its point's level | **retarget**: 60 / 60; the two `every(...)` level assertions keep working and are the pin that the 6 new points are filed at the right level |
| `:94-97` | ids unique | keep, now over 120 |
| `:99-105` | item keys a real point, `item.rule === item.point`, level matches | keep, now over 20 points |
| `:108-121` | 3 distinct options, integer answer in range, option <= 3 words | keep unchanged |
| `:125-130` | exactly one `__` per prompt, `splitGap` non-null | keep unchanged |
| `:133-141` | key fills into a clean sentence | keep unchanged |
| `:144-147` | no prompt repeats a key | keep unchanged; harder at 120 items and the risk item for the new points |
| `:149-158` | `whyWrong` length 3, empty in the key slot | keep unchanged |
| `:170-186` | no option word appears in its own prompt (`plural` exempt) | keep unchanged; must hold for the 54 new items |
| `:215-230` | 2 of each answer index per point (`:219`), each index within 5 points of a third (`:229`) | both keep working at 120 items / 20 points |

### 1b. Word count and grammar-term cases (both break by design)

- `:162-167` `it('keeps every prompt to twelve words and every explanation to fourteen')`.
  `:164` prompt <= 12 words: **keep**. `:165` `wordCount(item.explanation) <= 14`: **delete or
  retarget**; the detailed paragraph cannot fit 14 words. If the field becomes an object, `:165`
  fails at *runtime* with `text.trim is not a function` (wordCount at `:44-46`), not at typecheck.
  `:166` non-empty: keep.
  New cases needed: a word or character budget for the item sentence, a separate (larger) budget for
  the rule paragraph, and both applied to all three locales rather than to one string.
- `:188-198` `it('keeps a grammar term out of every child-facing explanation')`. `:192-194` regex is
  English-only (`passive|present perfect|...|tense|article|preposition|...`). Under this change it
  must be **retargeted three ways**: (a) run per locale for the item sentence, (b) rename the title
  if the paragraph is allowed to name the rule, (c) add German/Finnish term lists (`Passiv`,
  `Artikel`, `Präposition`, `Perfekt`, `passiivi`, `artikkeli`, `prepositio`), which the current
  regex cannot see. If the per-point paragraph is allowed to say "the passive", this test has to
  split into two: child-facing item sentence (no terms) and rule paragraph (terms expected).
- `:200-212` `it('writes a quoted word in backticks the screen can draw as a run')`.
  `:205-207` joined runs equal the string with backticks stripped; `:208` requires at least one
  quoted run; `:210` no run holds a backtick. **Retarget** to every localised string: 120 items x 3
  languages plus 20 rule paragraphs x 3. Note `:206` `item.explanation.replace(...)` throws the same
  runtime TypeError if `explanation` becomes an object. `:208` (`some(run => run.quoted)`) is a real
  per-string constraint: 360 new strings each need a backticked word, and the detailed paragraph will
  need at least one too. Unbalanced backticks already fail here (joined !== stripped).

### 1c. Round cases (`describe('a grammar round')`, `:287-350`)

- `:288-295` `it('is six questions at one level, with no point twice')`. `:291`
  `toHaveLength(ROUND_QUESTIONS)` and `:294` `new Set(points).size === ROUND_QUESTIONS` both **hold
  unchanged** once each level has 10 points (proved in section 3). Only the title needs "ten".
- `:298-303` no repeated point over 25 seeds: **holds**, keep. Worth widening to both levels and
  more seeds; at 10 points a level the round now consumes *every* point of the level, so this is the
  assertion that would catch an 11th question or a lost point.
- `:306-318` `excludes the previous round's ids` (B1, seeded 3 and 4): **holds**, keep as is.
- `:321-332` `excludes a played id even when a source never shuffles`, `:322`
  `played = GRAMMAR_ITEMS.slice(0, 5)`. Today that is 5 of the 6 `plural` items (the bank is grouped
  by point). It still passes at 10 questions: 1 plural item survives plus 9 other A2 points = 10
  distinct points. Keep, but the fixture is bank-order dependent: if the new points are not appended
  in working order, `slice(0,5)` may span two points and the test silently stops testing what its
  name says.
- `:335-341` `it('deals a shorter round rather than one point twice')`. **This is the one assertion
  that fails outright.** `:339` `expect(narrow.length).toBeGreaterThanOrEqual(ROUND_QUESTIONS)` is
  `6 >= 10` -> false. `:340` `expect(round).toHaveLength(1)` still holds (one point in the pool
  deals one question). **Retarget** `:339` to `toBeGreaterThanOrEqual(1)` or delete the guard, and
  consider adding a second fixture of exactly 10 single-point items that deals 10.
- `:343-349` count clamps. All four **hold** at 10: `:344` count 0 -> `[]`, `:345` count 99 -> 10
  (the loop stops at distinct points, not at `count`), `:346` NaN -> `[]`, `:347-349` `random()=>1`
  -> 10.
- `:372-382` `it('counts a whole round: six keys is no miss, six others is six')`. `:380` and `:381`
  `missCount(allWrong) === ROUND_QUESTIONS` **hold** at 10 intact; title says six.

### 1d. Fixture-based cases that build a `GrammarItem` by hand

- `:256-275` `it('the adjacent check can fail: a prepTime item keyed to the wrong slot')`. The
  fixture at `:258-268` carries `explanation: 'A bus stop is a place to meet.'` (`:267`).
  **The ticket's premise is wrong here: this file is not typechecked.** `tsconfig.json` includes only
  `**/*.ts` and `**/*.tsx`, and although `expo/tsconfig.base` sets `allowJs`, `checkJs` is not set,
  so a `.js` test file outside `include` is not in the program; `.eslintrc.js` has no type-aware
  rules. A new explanation shape therefore fails this fixture only if something it *calls* reads the
  field. `survivors` (`services/games/grammarRules.ts:1135-1144`) and `adjacentDisagreements`
  (`:63-72`) read `point`, `level`, `prompt`, `options`, `answer` only, so **the fixture survives
  unchanged unless `GrammarItem` gains a required field those functions read** (for example if the
  per-point paragraph is resolved through `GrammarItem` instead of through `point`).
  `:271-274` is the assertion that moves for a *different* reason: it pins
  `adjacentPoints('prepTime')` to contain `prepPlace` with `index: 2` (see section 4).
- `:277-284` `it('the single survivor test can fail')` spreads `GRAMMAR_ITEMS[0]` and flips the
  answer, expecting `survivors(broken) === [0]`. It holds only while `GRAMMAR_ITEMS[0]` is still
  `plural-01` with `answer: 0` and its existing options. Fragile, not failing; a plan that re-sorts or
  rewrites the head of the bank must re-check it.
- `:406-427` the `explanationRuns` unit cases are pure strings and are **untouched** by length or
  locale. `describe('the gap')` (`:385-403`) is untouched.

---

## 2. Playwright: every assertion that breaks

### `e2e/games.spec.ts`

- `:341-358` `grammarItemOnScreen` finds the bank item by squashed prompt. Unaffected by length,
  but it is the helper every explanation assertion goes through: it commits the spec to the *English*
  prompt matching, which stays true (prompts are English content).
- `:359-372` `expectRenderedExplanation(page, explanation)`. `:368`
  `toHaveText(explanation.replace(/`/g, ''))` is an **exact** full-text equality on
  `grammar-explanation`. Under this change it breaks twice: the rendered text is now the item
  sentence **plus** the rule paragraph (so the expected string is two strings, joined by whatever
  separates them), and the string is language-dependent (`i18n.language`), so passing
  `item.explanation` is wrong in de and fi. **Retarget**: take the expected text from the bank for
  the page's language, and decide the separator. If the screen renders two `testID`s, `:366` selects
  only one of them and the assertion must name both.
- `:1014-1069` `grammar strikes a wrong choice through ...`. `:1042` and `:1052`
  `grammar-explanation` `toHaveCount(0)` before the reveal: keep. `:1057` visible: keep. `:1058`
  `expectRenderedExplanation(page, item.explanation)`: retarget as above. `:1064` progress contains
  '2' after Next: keep.
- `:1071-1091` `grammar draws a right choice ...`. `:1085` same retarget. `:1090` progress '2': keep.
- `:1158-1174` hard-level first-frame spec: reads `GRAMMAR_ITEMS` by prompt and asserts `level ===
  'b1'` on every mounted prompt. Unaffected by the count, but every new B1 point must be findable by
  this squash, so the new prompts must be unique after `__` and whitespace are removed.
- `:1220-1252` `the picker switches grammar to hard, and a hard round plays through`.
  **`:1227` `for (let index = 1; index <= 6; index += 1)` must become 10.** With the bound left at 6,
  the loop plays 6 of 10 questions and `:1250 expect(grammar-result).toBeVisible()` fails because the
  round is not over. Inside the loop `:1242 expectRenderedExplanation` also needs the language-aware
  retarget. The comment at `:1243-1244` ("the sixth included: index six is what draws the panel")
  becomes wrong. **Do not touch `:1198`**, the spelling round's own `index <= 6` (and `:1211`
  `Set(words).size === 6`, `:1285` listening's `item <= 6`): those are other games whose round is
  still six.
- `:1300-1395` `every control on the three English screens clears the tab bar at 390 x 844`.
  `:1362-1372` reads every `[role="button"]` bottom after a miss and asserts `bottom <= barTop`
  (`:1366-1370`), with `barTop` read once at `:1318` from the spelling screen. `grammar-next` bottom
  is 464 and the bar is at 774 today (section 5). A 9-line explanation moves the Next bottom to
  464 + 8x20 = 624, still clear; a 15-line one reaches 744 and would pass by 30 px; 16 lines fails.
  So this assertion is **not** the binding one — the phone has ~310 px of slack. It does become
  meaningful if the plan reserves the box in the arrival state, because the arrival reading at
  `:1349-1354` then grows too.
- The a11y contrast test and both grammar specs run at Playwright's default 1280x720
  (`playwright.config.ts:22-24`, `devices['Desktop Chrome']`), not at 390x844.

### `e2e/games-a11y.spec.ts`

- `:218-247` the six grammar rows in `ROWS`: `body`/`grammar-prompt`/`grammar-explanation` as `text`,
  `grammar-choice-*` and `grammar-next` as `border`, `grammar-choice-*` as `inactive`. Nothing here
  counts lines: a longer explanation changes how many pixels are sampled, not the ratio. **Breaks only
  on a rename or a split**: if the paragraph gets its own `testID`, `:228` measures one of the two
  strings and the other is unmeasured, and the file's own rule ("a named selector that stops
  matching fails the run", `:45-50`) makes a rename a hard failure rather than a skip.
- `:214-247` + `:390-403` `answerOneItem` clicks `grammar-choice-0` and waits for `grammar-next`
  visible plus `inactiveCount > 0`. Unaffected by text length; unaffected by a 10-question round (it
  answers question 1 of 10).
- `:1079-1086` `FIT_VIEWPORTS` (390x844, 375x667, 1280x720, 1024x768, 1280x600).
  `:1320-1395` the fit test: `scrollable` false (`:1346`), `scrollTop` 0 (`:1356`), board bottom
  <= tabTop (`:1372`), `lowest.bottom <= tabTop + 1` (`:1386`). **This test never sees the
  explanation**: `:1324-1328` says the `drive` is deliberately not run, so it measures the arrival
  state, where `grammar-explanation` and `grammar-next` do not exist (`app/(tabs)/games/grammar.tsx:432`
  and `:451` are both behind `answered && gapFilled`). It breaks only if the plan *reserves* room for
  the explanation in the arrival layout (section 5), which is the honest way to keep it passing.
- `:1226-1294` `nothing scrolls sideways or hides under the tab bar` (VIEWPORTS 390x844, 1024x768)
  also visits `screen.path` directly and never runs `visit`, so again arrival only.

### `e2e/i18n-coverage.spec.ts` (not in the ticket's list, but it reads the bank)

- `:232-250` `stripGrammarContent` removes `item.prompt` halves and
  `explanationRuns(item.explanation).map(run => run.text).join('')`. With three languages it strips
  only English, so a German or Finnish explanation on screen is swept as untranslated interface text.
  Must become a walk over every locale's item sentence **and** the 20 rule paragraphs. `:239` is the
  line that breaks.

---

## 3. `pickRound` at 10 questions (`services/games/grammarRules.ts:1202-1236`)

The algorithm needs **no change**. It filters by level, drops `exclude` ids, shuffles, then walks the
shuffled pool taking the first item of each unseen point (`:1222-1233`, `taken` set). Because a round
of 10 at a level with 10 points and 6 items per point can always find at least one item per point,
the deal is exactly 10 items and 10 distinct points. The `exclude` path cannot starve a point: a
10-question round contains at most one item per point, so it excludes at most 1 of the 6 items of any
point, leaving 5.

Evidence, running the repo's own `shuffle`/`clampCount`/`pickRound` source (type-stripped with
`node:module.stripTypeScriptTypes`, `ROUND_QUESTIONS` patched 6 -> 10, nothing written to disk) over a
synthetic 120-item bank, 10 points per level, 6 items per point:

```
ROUND_QUESTIONS = 10
rounds with a repeated point or wrong length over 200 seeds x 2 levels: 0
pairs: second round repeats a first id: 0 | second round short or point twice: 0
three rounds back to back, third excludes only the second: 10/10/10
count 99 -> 10 | count 0 -> 0 | random()=>1 -> 10
one point, 6 items, count 10 -> 1
```

Two limits a plan must not cross:

1. `limit = clampCount(count, pool.length)` (`:1215`) clamps against **items**, not against distinct
   points, so the real ceiling is the number of points at the level. At 10 points and
   `ROUND_QUESTIONS = 10` the margin is zero: an 11th question, or one point losing all its items in
   a level, deals a shorter round and `expect(round).toHaveLength(ROUND_QUESTIONS)`
   (`services/__tests__/gamesGrammarRules.test.js:291`) fails.
2. One item per point is per-round, not across rounds. At 10 questions a level is fully consumed
   every round, so consecutive rounds repeat all ten **points** with different items. That is what
   `exclude` buys, and `:306-318` is the assertion that holds it.

The screen already adapts: `app/(tabs)/games/grammar.tsx:281-285` passes
`level`/`exclude: previousIds.current` and does not import `ROUND_QUESTIONS`; the progress label uses
`items.length` as the total (`:377-382`). No screen change is needed for the round length.

---

## 4. `GRAMMAR_POINTS` order and `adjacentPoints`

`adjacentPoints` (`services/games/grammarRules.ts:1150-1157`) returns the immediate previous and next
entry in `GRAMMAR_POINTS` (`:69-84`), so adjacency is a property of list position, not of grammar.
`survivors` (`:1135-1144`) runs one point's `DECLARED_TESTS` entry (`:1110`) over the three options;
`adjacentDisagreements` in the test (`services/__tests__/gamesGrammarRules.test.js:63-72`) flags an
item when a neighbour's test singles out a different option.

Inserting 6 points does three different things to existing items:

- **New neighbour.** Any existing point placed directly after, or before, a new point gains it as a
  neighbour and its items must survive that new point's test. Their current pass was never checked
  against it.
- **Lost neighbour.** The pair that used to be adjacent is now two apart and is no longer checked at
  all. The check is not transitive, so inserting a point *weakens* the proof of the old pair while
  every test stays green. The concrete case in this bank is `prepTime` (`:73`) next to `prepPlace`
  (`:74`): it is the one pair the fixture at `services/__tests__/gamesGrammarRules.test.js:256-275`
  exists for, and `:272-274` asserts the disagreement is exactly `[{ point: 'prepPlace', index: 2 }]`.
  Insert a point between them and that assertion returns `[]` and **fails**. So: do not insert
  between `prepTime` and `prepPlace`, or retarget the fixture deliberately.
- **The new points themselves** need the same proof in both directions, and the position chosen
  decides which existing test is allowed to speak about their options.

What a plan must do about every existing item's adjacency result:

1. Fix the 20-point order first, then regenerate the adjacency result for all 120 items against the
   final order. Recomputing only the items of the new points is not enough: 6 insertions can change
   up to 12 existing pairs.
2. Record, per item, the neighbour tests that declined and the ones that agreed with the key, so a
   green `:247-253` is not confused with an unchecked pair.
3. The 6 new points need `DECLARED_TESTS` entries: `:1110` is typed
   `Record<GrammarPoint, DeclaredTest>`, so widening `GrammarPoint` (`:52-66`) is a hard typecheck
   error until all six exist. `GRAMMAR_RULES` (`:125`) likewise needs a record per point
   (`statement`, two `references`, `test`), and `statement` (`:103`) is filled for all 14 points
   today (`:129-286`) but **read by nothing** (grep, whole word, below), so the per-point rule
   paragraph has no existing field to reuse and no consumer to satisfy.

```
$ grep -rnw "statement" --include=*.ts --include=*.tsx --include=*.js --exclude-dir=node_modules .
services/games/grammarRules.ts:103:  statement: string;
services/games/grammarRules.ts:129..286: 14 x statement:      <- definitions only
(only other hits are the word "statement" inside two item texts, grammarItems.ts:732,777,1189,1251)
```

---

## 5. Vertical room for the explanation

Measured arrival-after-a-miss state at 390x844 (ticket's probe `.scratch/probe-grammar-room.mjs`,
which reads `getBoundingClientRect` of `grammar-prompt`, `grammar-choice-{0,1,2}`,
`grammar-explanation`, `grammar-next` and `[role="tablist"]`): prompt bottom 177, choices
237/297/357, explanation text 381-401, `grammar-next` bottom 464, tab bar top 774.

Constants that govern it: `TYPE.body` lineHeight 20 (`components/games/theme.ts:126`), explanation
padding `SPACING.section` 12 (`:81-88` used at `app/(tabs)/games/grammar.tsx:564-570`), tab bar 70 px
(`theme.ts:97`), `SHELL_PADDING` 20 (`:95`), `SHELL_MAX_WIDTH` 550 (`:94`), `CONTENT_BOTTOM_PADDING`
90 (`:97`), `contentHeight(h) = h - 20 - 90` (`:168-170`). The explanation box sits above the Next
control (`grammar.tsx:432` then `:451`), so **every extra line moves `grammar-next` down 20 px** and
the box is `24 + 20 x lines` tall. Text column = `contentWidth - 24 - 3` = `min(w,550) - 67`, i.e.
323 px at 390, 308 at 375, 483 at 1024 and 1280.

Room = `(viewportHeight - 70) - 464` (with the prompt on one line, which holds at 375 and up only if
the prompt is short; at 335 px content width a 12-word prompt can wrap, adding 28 px):

| viewport | tab top | next bottom | room | extra lines | lines total | chars/line |
| --- | --- | --- | --- | --- | --- | --- |
| 390x844 | 774 | 464 | 310 px | +15 | 16 | ~45 |
| 375x667 | 597 | 492 (one extra prompt line +28) | 105 px | +5 | 6 | ~42 |
| 1024x768 | 698 | 464 | 234 px | +11 | 12 | ~67 |
| 1280x720 | 650 | 464 | 186 px | +9 | 10 | ~67 |
| 1280x600 | 530 | 464 | **66 px** | **+3** | **4** | ~67 |

Because the wide viewports get 1.5x the characters per line, an explanation of L lines at phone width
is about 0.67L lines at 1280 and 1024.

**Verdict for a 6 to 9 line explanation.** At 390x844 yes, trivially (up to 16 lines). At 375x667
only just: 6 lines puts Next at 592 against a bar at 597, and 9 lines overshoots by 55 px. At
1280x600 no: 9 lines at phone width is ~6 lines at 483 px, which puts Next at 464 + 5x20 = 564
against a bar at 530, 34 px over. A 6-line English explanation (~270 characters) is ~4 lines at
1280 and lands at 534, 4 px over the bar. German runs about a third longer, so even a 6-line English
explanation becomes ~8 lines at phone width and fails at 1280x600 and at 375x667.

**The binding viewport is 1280x600.** 375x667 is second and fails for anything past six phone lines.

Two consequences for the plan:

- No current assertion catches it. The five-viewport fit test measures arrival only
  (`e2e/games-a11y.spec.ts:1324-1328`, board/lowest at `:1372`/`:1386`), and the clearance test is
  fixed at 390x844 (`e2e/games.spec.ts:1312-1315`, assertion `:1366-1370`). At 1280x600 the drawn
  explanation state has never been measured. A plan that only keeps the existing assertions green can
  ship a Next button under the tab bar at 1280x600. Either add a clearance reading at 1280x600 after
  a miss, or cap and scroll the explanation.
- Reserving the box in the arrival layout is what keeps the fit test honest, and it has its own
  budget: at 1280x600 the arrival `lowest` is `grammar-choice-2` at ~357 and the bar is at 530, so
  `24 + 20N <= 173` gives N <= 7 reserved lines. A 9-line unconditional reserve (204 px) fails the
  existing fit test at 1280x600 today.

Uncertain: the 375x667 and 1280 rows assume the same top chrome as the 390x844 measurement (back row
44, picker, HUD 29, prompt 1 line) and web safe-area insets of zero; only the 390x844 numbers were
measured. The plan should re-run `.scratch/probe-grammar-room.mjs` per viewport before and after.

---

## 6. Every consumer of `ROUND_QUESTIONS`, `GRAMMAR_ITEMS`, `GrammarItem.explanation`, the point list

```
$ grep -rn "grammarRules\|grammarItems" --include=*.ts --include=*.tsx --include=*.js --include=*.mjs
```

- `app/(tabs)/games/grammar.tsx:35-44` imports `explanationRuns, judge, missCount, pickRound,
  splitGap` and the types `GrammarItem, GrammarLevel, JudgeOutcome`. `:224` is the only reader of
  `item.explanation` in the app (`explanationRuns(item.explanation)`), drawn at `:433`. `:281-285`
  the only `pickRound` caller for grammar. It does **not** import `ROUND_QUESTIONS`; the round total
  comes from `items.length` (`:377-382`).
- `services/games/grammarRules.ts:34` imports `GRAMMAR_ITEMS` as the default bank (`:1204`);
  `:125` `GRAMMAR_RULES`; `:69-84` `GRAMMAR_POINTS`; `:1149-1157` `adjacentPoints`; `:35-43`
  `GAP`/`CHOICES`/`ROUND_QUESTIONS`.
- `services/games/grammarItems.ts:51` imports the `GrammarItem` type; `:60` the 84 items.
- `services/__tests__/gamesGrammarRules.test.js` — the whole file, listed in section 1.
- `e2e/games.spec.ts:3-5` imports `GRAMMAR_ITEMS`, `GAP`, `GrammarItem`; used at `:341-358`, `:1165`.
- `e2e/i18n-coverage.spec.ts:3-4` imports `GRAMMAR_ITEMS`, `GAP`, `explanationRuns`; `:234-250`.
- `services/__tests__/gamesProgress.test.js:19` names the game id `'grammar'` only; no round length.
- `scripts/` holds only `checkGamePhotos.js`, `gamePhotos.js` and `__tests__/`; `grep -rln grammar
  scripts/` returns nothing. There is no word-count tool in the repo: the only word counter is the
  local `wordCount` helper at `services/__tests__/gamesGrammarRules.test.js:44-46`.
- i18n: `components/locales/en.json:535-539` carries `kids_game_grammar_title`,
  `kids_game_grammar_desc` ("Pick the word that fits the gap", no count claim) and
  `kids_game_grammar_line`; `kids_game_sentence_progress` is the progress template. No locale string
  states the number of sentences, so the round length change needs no locale edit.
- Not consumers, same word: `quizzes.json`, `components/Reader.tsx`, `components/learning/*`,
  `services/multiplicationProblems.ts` all have their own `explanation` field for the quiz side.

## Corrections to the ticket

1. The hand-built `GrammarItem` fixture at `services/__tests__/gamesGrammarRules.test.js:256-275`
   does not stop typechecking, because that `.js` file is outside `tsconfig.json`'s `include` and
   `checkJs` is unset. It fails only if a function it calls starts reading a new field.
2. The ticket's "roughly 310 px unspent, a 5 to 7 line explanation fits" understates the phone: 310 px
   is 15 extra lines at 20 px. The phone is not the constraint; 1280x600 is.
3. `e2e/i18n-coverage.spec.ts:239` also reads `item.explanation` and is missing from the ticket's
   Playwright list.
