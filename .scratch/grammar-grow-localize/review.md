# Review: grammar-grow-localize

Two things this effort cannot prove about itself. Each is written down here rather than assumed.

---

## 1. The German and Finnish are drafts, and the owner has the worksheet (D4, D18)

The 140 values the grammar screen renders live in `components/locales/{en,de,fi}.json`: one sentence per
bank item under `grammar_explanation_<id>`, one paragraph per point under `grammar_rule_<point>`. The
English is the reference. **The German and the Finnish in those files are this effort's drafts, written
by the agent that wrote the rules, and no speaker has read them yet.** The gate proves things about them
that a script can see: one backticked run at minimum, an even backtick count, no grammar term in any of
the three languages, 12 to 30 words in a sentence and 35 to 60 in a paragraph, and the key present in
all three files. It cannot prove that a German or Finnish sentence sounds like something a person would
say.

The owner's read is therefore the last step, not an optional one:

- Worksheet: `/home/maverock24/gdrive-mount/notes/grammar-explanations-de-fi.md`, 140 rows of
  `key | en | de | fi`, grouped by point in `GRAMMAR_POINTS` order, each point's paragraph first and its
  six sentences after it. Written through the owner's account because the mount is not readable by the
  account this effort ran as.
- What to correct is in the file's header: the de and fi wording, keeping the backticked words, because
  the screen draws a backticked run as a highlighted word and a lost backtick is a lost highlight with
  no visible failure.

Rejected candidates, quoted from `research/1-new-points.md` §6, because a rejected point is the
justification for the six that shipped:

| Candidate | Reason |
|---|---|
| future with will / going to (A2 7, A2 9, B1 22) | Both are grammatical in the same slot, the rejection the module header already records. |
| present continuous, present continuous for future (A2 20, 21) | Simple and continuous are both grammatical; only the speaker's meaning separates them. |
| zero and first conditional (A2 26) | The main-clause slot takes both `will` and `would`, and the `if`-clause slot is `cond2`'s own slot with the opposite cue. |
| imperatives (A2 10) | The only cue is `please` or a missing subject, so the item is a base-form drill whose distractors are wrong in every frame. |
| modals can/could (A2 11) | `can` and `could` are both grammatical for permission, requests and possibility; the closed test collapses to a tense clash `pastSimple` already owns. |
| modals have to, modals: must/have to (A2 12, B1 11) | `must` and `have to` are both grammatical; only `has to` agreement is decidable, which the new `pastContinuous` test already covers. |
| modals should (A2 13) | `should`, `must` and `have to` are all grammatical in an advice slot. |
| phrasal verbs, common and extended (A2 16, B1 16) | With a full noun object both orders are grammatical (`turn down the music`, `turn the music down`), and pronoun placement alone is lexical knowledge, not a grammaticality rule. |
| possessive s and s' (A2 17) | Decidable, but it reads the same noun form `plural` owns, so the two points would share one slot for one idea. |
| movement prepositions (A2 18) | `walked into the room` and `walked in the room` are both grammatical with different meanings. |
| yes/no questions (A2 23) | The discriminator is do-support agreement with the subject, which duplicates agreement already proved elsewhere, and the wh-word variant is the B1 point chosen instead. |
| adverbs, adverb placement (A2 3, A2 4, B1 1) | Adverb position is graded naturalness and emphasis, not grammaticality. |
| intensifiers too/enough (B1 2) | `too heavy to lift` and `heavy enough to lift` are both grammatical, and `very heavy to lift` is too. |
| future continuous (B1 7) | `will fly` is grammatical, so only a spelling drill survives, which repeats the shape of `perfectContinuous`. |
| modals of deduction must/can't (B1 8) | `must be` and `can't be` are both grammatical, and which one is right depends on a fact about the world. |
| modals might/may/will/probably (B1 9) | All three modal options are grammatical; the difference is the speaker's confidence. |
| past tense responses, so/neither (B1 15) | The distractors are grammatical sentences, only wrong in meaning, which the bank's first rule forbids. |

Nothing above changes an item. It records why the other fourteen candidates did not become points.

---

## 2. The blind second pass on the 36 new items (D14)

The bank's own proof is string level: each point declares a test and every item's key is the one option
that survives it. No test in the repository can judge whether a second option is defensible, so the 36
items added by this effort were read by a window that had not seen the bank.

| | |
|---|---|
| Items on the sheet | 36, the six new points (`pastContinuous`, `verbPatterns`, `questionTags`, `pastWhQuestion`, `perfectContinuous`, `modalPerfect`), six each |
| The sheet | `.scratch/grammar-grow-localize/review-second-pass.md` |
| Stripped | `answer`, `whyWrong`, `point`, `rule` and the item id; ids replaced with `n01`…`n36` in a shuffled order (seed `20261206`) |
| Options rotated | by `(answer - target) mod 3`, with the target positions shuffled and balanced to 12 A, 12 B, 12 C, so the key's sheet position carries nothing |
| Reader's derivations matching the key | **36 of 36, zero disagreements** |
| Items where the reader judged a second option defensible | **none** |
| Items changed to match the reader | **none, because there were no divergences to settle** |

**The caveat, stated because it is true.** The reader ran as a headless agent window from `/tmp`, was
given the sheet and nothing else, and was told not to open any file or look in any git repository. It
ran on the same machine as the repository, with the same access, so its compliance is taken on trust
and not proved: **the reader could reach the repository.** It is a stronger check than the bank's own
string tests and weaker than a stranger's pass with no filesystem at all. The earlier eighty-four items
were read the same way and are recorded in `.scratch/english-harder/review.md`.

One process note, because it would otherwise look like the rotation was chosen to flatter the result.
The first sheet balanced the key's position by assigning A, B, C in turn, which made the answer
sequence `ABCABC…`; the first reader returned exactly that sequence, which tests nothing. The sheet was
regenerated with the target positions shuffled under a seed before the pass above was run, and the key's
positions on the sheet now read `CCAACBAAABCCCAABBACCCBAABBBBBACBCCBA` (12 each of A, B and C). The first
run is discarded, not counted.

What this pass does not reach: whether a sentence is natural, whether a ten year old reads it, and
whether the German or the Finnish beside it says the same thing. Those are the owner's read, §1.

---

## 3. The gate and the browser evidence, as run by the orchestrator

Branch `qrspi/grammar-grow-localize`, 15 commits on `9bb5f1d`, 14 files, +2464 / -225.

| Command | Result |
|---|---|
| `npm run check` | 33 suites, 540 tests, green |
| `npx playwright test e2e/games.spec.ts --workers=1` | 21 passed (4.1 m) |
| `npx playwright test e2e/games-a11y.spec.ts --workers=1` | 33 passed (6.4 m) |
| `npx playwright test e2e/i18n-coverage.spec.ts --workers=1` | 62 passed (7.0 m) |

The gate's baseline before this effort was 32 suites and 532 tests, so the effort adds one suite
(`components/locales/__tests__/grammarExplanations.test.js`) and eight cases.

The i18n sweep's 62 is the assertion that holds the request itself: a `de` and a `fi` grammar page each
carry their own language's explanation, and the sweep finds no English interface text on either.

## 4. The independent review, and what it changed

A window that wrote none of the code reviewed the diff against `tree.md` and `plan.md`, ran 12 of the
plan's 16 mutation rows, judged 12 of the 36 new items by hand, and read the German and Finnish of the
five hardest points. Full report: `.scratch/grammar-grow-localize/review-report.md`.

**0 critical, 2 major, 8 minor, 2 questions.** Every one is closed or recorded:

| Finding | Severity | Outcome |
|---|---|---|
| F8 five tag items offered a same-polarity tag that is grammatical as an echo question ("She plays the piano, does she?"), so the key was not the only grammatical option | MAJOR | **fixed** `82ee183`. The five distractors now fail on the pronoun (`doesn't he`, `don't she`, `isn't they`, `didn't she`, `can't he`), impossible in every reading. No test could see this one: the declared test checks polarity, and it was the hand read that caught it |
| F1 the sweep's language-aware strip guarded nothing, because the English-candidate filter already excludes any English value occurring in the German or Finnish prose, so stripping the wrong locale stayed green | MAJOR | **fixed** `3111319`. The strip now returns what it removed and the grammar screen asserts it removed the page's own language. The implementer found that a single count did not bite (the rule paragraph alone keeps it above zero) and added a second count for the explanation values specifically; both mutations now caught |
| F9 `pastWhQuestion-03` allowed `do` as a timetable question | MINOR | **fixed** `82ee183`, anchor moved to `last Monday` |
| F11 the Finnish `perfectVsPast` paragraph excluded the third form outright, which the English does not | MINOR | **fixed** `d016e71` |
| F3 an assertion compared the miss count against the length of the round it had just built | MINOR | **fixed** `4317331`, pinned to `ROUND_QUESTIONS` |
| F4 a vacuous `>= 1` guard beside a `toHaveLength(1)` | MINOR | **fixed** `4317331` |
| F5 a fixture still set a field D7 deleted | MINOR | **fixed** `4317331` |
| F6 the bank header still dated its answer-key proof at 84 items | MINOR | **fixed** `82ee183`, now names 84 and 36 with their records |
| F2 the plan's mutation row 5 was inert: no item has `like` before its gap | MINOR | **fixed** in `plan.md`; the working mutation is removing `enjoy` from `ING_VERBS` |
| F7 inserting six points left three former neighbour pairs unchecked, and `reported`/`connector` was a pair that used to speak | MINOR | **recorded, not fixed.** `adjacentPoints` is not transitive, so the proof is narrower than before. Widening it to two neighbours either side is right, and it is exactly the change that can turn red on existing items, so it belongs in its own effort |
| F10 two `modalPerfect` frames invite a form that is not among the options (their second clause points at `must have lost`) | QUESTION | **recorded.** The key is still the only grammatical option, so the bank's rule holds; the frame is a teaching question for the owner |
| F12 the grammar sweep now reads the screen after one answer, not at arrival | QUESTION | **recorded**, intended by D8: the explanation is what the sweep had to see |

### What verifying the fixes found, after the review reported

Fixing F9 changed `pastWhQuestion-03`'s prompt, and its explanation in all three languages kept quoting
the old anchor (`this morning`) for a sentence that now says `last Monday`. No test could see it: the
content test checks budgets, backticks and terms, and nothing reads an explanation against its own
prompt. **Fixed** in `c9a3eb3`.

This is the defect class the design invites: D6 and D7 moved the prose out of the item record so English
would have one home, and the price is that an item and the sentence about it can drift apart with every
test green. It is owed a check, and no cheap one has been found: an explanation legitimately quotes
forms that are not in its own prompt (`went` for `go`, `children` for `one child`), so a substring test
over the prompt would fail on good content.

## 5. What this effort owes the next one

- ~~A cross-check between an item and its explanation.~~ **Done**, see the closing note below.
- **The adjacency check at two neighbours either side.** F7: the proof narrowed when six points were
  inserted between existing pairs.
- **The owner's read of 140 German and Finnish values.** The blocking handover, §1.
- **The two `modalPerfect` frames**, F10, if the owner judges them misleading.
- `~/.pi/agent/projects-memory/Quizzy/MEMORY.md` carries the durable rule from this effort: grammar
  text lives in the locale files keyed from the data, the bank carries no prose, and the explanation is
  two parts in the chosen language.

## 6. Cost

`heuristic`: stage labels come from the first stage word of each spawn's description, joined to the
child transcript by prompt-prefix length. Copied from this session's task directory only.

| Stage | children | turns | total tokens | cacheRead share | cost |
| --- | --- | --- | --- | --- | --- |
| research | 3 | 102 | 5,050,670 | 95.2% | $0.199 |
| plan | 1 | 55 | 4,621,649 | 97.0% | $0.127 |
| implement | 6 | 178 | 11,080,088 | 97.3% | $0.270 |
| fix | 5 | 97 | 2,220,993 | 95.4% | $0.079 |
| review | 1 | 56 | 3,334,630 | 96.9% | $0.078 |
| other (the resumed review report, and four unmatched) | 5 | 205 | 8,431,170 | 96.2% | $0.301 |
| **children** | **17** | **693** | **34,739,200** | **96.5%** | **$1.055** |
| orchestrator window | — | 130 | 18,573,904 | 98.7% | $0.260 |

Two observations worth carrying: the implement stage was 6 children for 10 slices because slices that
share a file were merged, and the fix stage cost less than the research stage, so a review that finds
real defects is not the expensive part of an effort this size.

---

## 7. Closing the item/explanation drift gap

`c9a3eb3` proved the gap: an item's prompt moved and its three explanations kept the old anchor with
every test green. Two cases now close it, in `components/locales/__tests__/grammarExplanations.test.js`:

- **`quotes only words its own sentence and options carry, or a declared word, in every language.**
  Every backticked run of every item sentence is split into words, and each word must appear in that
  item's own prompt or in one of its options, or be a closed-class auxiliary, or one of five declared
  contrast words (`some`, `good`, `happy`, `speak`, `enjoy`). Proven by putting the stale anchor back:
  it goes red in `en.json` and in `de.json`.
- **`keeps the declared contrast words necessary, so none is a free pass.`** With the exception list
  removed, exactly those five words must surface as untraceable. Proven by making one unnecessary: turn
  `compare-02`'s option `goodest` into `good` and the case goes red.

An adversarial pass over the guard found two holes before it shipped, both fixed: the word pattern
ignored digits, so three items anchored on a year (`2019`, `1952`, `2015`) were invisible to it; and the
first version of the second case counted a contrast word used anywhere, so a dead entry survived.

**What it still cannot see**, stated because it is true: only backticked runs are read, so drift in
un-backticked prose passes; and a closed-class word or a declared contrast word may appear anywhere, so
a drift that lands entirely inside those is invisible. It catches an anchor whose content word moved,
which is the failure that shipped.
