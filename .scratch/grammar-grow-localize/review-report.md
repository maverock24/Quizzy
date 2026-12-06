# Review: grammar-grow-localize (independent Review stage)

Fixed point `9bb5f1d`, branch `qrspi/grammar-grow-localize`, 10 commits. Spec: `tree.md` (D1-D18) and `plan.md`. Every row was run as `node ~/github/pi-qrspi/scripts/mutation-check.mjs --file <path> --find '<text>' --replace '<text>' --check '<cmd>' --timeout 180`, jest check `npx jest --ci --runTestsByPath <path>`. Tree verified clean after every run.

## Mutations

| # | File | Mutation | Verdict |
| --- | --- | --- | --- |
| 1 | `services/games/grammarRules.ts` | `ROUND_QUESTIONS = 6` (`:43`) | exit 0, **caught** (the `count: 99` clamp case still deals 10) |
| 2 | `services/games/grammarRules.ts` | delete `'connector'` from `GRAMMAR_POINTS` | exit 0, **caught** |
| 3 | `services/games/grammarRules.ts` | invert the `was`/`were` subject test in `pastContinuousTest` | exit 0, **caught** |
| 4 | `services/games/grammarRules.ts` | tag always affirmative (`const wanted = verb`) | exit 0, **caught** |
| 5 | `services/games/grammarRules.ts` | add `'like'` to `ING_VERBS` (`:1307`) | exit 1, **ESCAPED** |
| 6 | `services/games/grammarItems.ts` | delete `modalPerfect-06` (`:1784`) | exit 0, **caught** |
| 7 | `services/games/grammarRules.ts` | `grammarExplanationKey` keeps the dash | exit 0, **caught** (localeParity) |
| 8 | `components/locales/de.json` | rename `grammar_rule_cond2` | exit 0, **caught** (localeParity) |
| 9 | `components/locales/fi.json` | copy the English `cond2` paragraph into fi | exit 0, **caught** (untranslated case) |
| 10 | `components/locales/de.json` | drop one backtick from `grammar_rule_cond2` | exit 0, **caught** (even-count case alone: "closes every backtick it opens" ✕, 4 others ✓) |
| 11 | `components/locales/en.json` | append 40 words to the `cond2` paragraph | exit 0, **caught** (budget case) |
| 12 | `components/locales/fi.json` | insert `prepositio` into `grammar_rule_prepTime` | exit 0, **caught** (term case) |
| 13 | `app/(tabs)/games/grammar.tsx` | render `item.options[0]` instead of the locale value | **unproven** — Playwright, not run |
| 14 | `app/(tabs)/games/grammar.tsx` | delete the `grammar-rule` `Text` | **unproven** — Playwright, not run |
| 15 | `app/(tabs)/games/grammar.tsx` | cap the paragraph at `maxHeight: 60` | **unproven** — Playwright, not run |
| 16 | `e2e/i18n-coverage.spec.ts` | strip `LOCALES.en` instead of `LOCALES[language]` | **unproven**, predicted to escape: F1 |

Two probes of row 5's behaviour, both exit 0 / **caught**: remove `'enjoy'` from `ING_VERBS`; remove `'want'` from `TO_VERBS`. The selector is guarded; row 5's written mutation is what fails.

**12 of 16 rows run, 1 escaped (row 5); rows 13-16 are Playwright and none was run.**

## Findings

**F1. MAJOR — the sweep's language-aware strip guards nothing (row 16).** `e2e/i18n-coverage.spec.ts:238` takes the language, and the candidate filter at `:161` already drops every English value that occurs anywhere in the target locale's values; the de/fi grammar prose *is* those values, so no candidate can match inside it stripped or not. I replayed the spec's own predicate over all 140 values per language (`node /tmp/sim16.mjs`): 684 candidates for `de`, 691 for `fi`, **0 matches** in the untranslated grammar text. Stripping `LOCALES.en` leaves the sweep green. Fix: have `stripGrammarContent` return the count it removed and assert `> 0` for de/fi, or drop the argument and call the strip defensive.

**F2. MINOR — row 5 of the mutation table is inert.** `plan.md:838`. No item has `like` before the gap, so adding it to `ING_VERBS` (`services/games/grammarRules.ts:1307`, comment `:1304-1305`) changes no verdict. Fix: make the row "remove `'enjoy'` from `ING_VERBS`", verified caught.

**F3. MINOR — expected value taken from the object under test.** `services/__tests__/gamesGrammarRules.test.js:406` `expect(missCount(allWrong)).toBe(round.length)`: both sides derive from the round the case built, so it passes for a round of any length, zero included (`plan.md` S1 authorises it). Fix: `toBe(ROUND_QUESTIONS)`.

**F4. MINOR — a vacuous guard.** `services/__tests__/gamesGrammarRules.test.js:333` `expect(narrow.length).toBeGreaterThanOrEqual(1)` (authorised at `plan.md:171`): with a one-item pool the `toHaveLength(1)` below proves nothing about a shorter round. Fix: `toBeGreaterThan(1)`.

**F5. MINOR — a deleted field comes back.** `services/__tests__/gamesGrammarRules.test.js:354` sets `explanation: '`is` fits `she`.'` though D7 removed it from `GrammarItem`, and the fixture's own comment (`:341-345`) says only fields the deal reads are filled in. Fix: delete the line.

**F6. MINOR — the bank header dates its proof at 84.** `services/games/grammarItems.ts:36-39` says the answer-key pass covers "all eighty-four items" and names `.scratch/english-harder/review.md`; the bank is 120 and this effort's pass is in `.scratch/grammar-grow-localize/review.md` §2. Fix: one sentence naming the 36 and the new record.

**F7. MINOR — the adjacency proof narrowed.** `services/__tests__/gamesGrammarRules.test.js:239-246` checks only `adjacentPoints`. An item-by-item census over all 120 items against both orders shows three formerly checked directed pairs are gone: pastSimple↔compare, perfectMarkers↔passive, reported↔connector. Only `reported|connector` ever spoke (key singled out on 2 of 6 connector items), so one real cross-check was lost. The `prepTime`/`prepPlace` canary holds: fixture `:248-266` yields `[{ point: 'prepPlace', index: 2 }]`, suite green. Fix: none required; check two points either side if the lost cross-check matters.

**F8. MAJOR — five `questionTags` items offer a distractor that is grammatical as an echo question.** `services/games/grammarItems.ts`, items `questionTags-01` (`does she`), `-02` (`do they`), `-04` (`is it`), `-05` (`did he`), `-06` (`can she`). "She plays the piano, does she?" is well-formed English, so the key is not the only grammatical option in the frame — the failure the module exists to remove. No test sees it and the blind pass recorded 0 disagreements (`review.md` §2). Fix: give those five a distractor that breaks agreement or pronoun (`doesn't he`).

**F9. MINOR — `pastWhQuestion-03` admits a past-less reading.** `services/games/grammarItems.ts` `pastWhQuestion-03`: "When __ they arrive at the station this morning?" offers `do`, grammatical as a timetable question. Fix: `last Monday`.

**F10. QUESTION — two `modalPerfect` frames argue against their own key.** `modalPerfect-05` ("She might have known the answer, but nobody told her") and `-03` ("She could have lost her keys, because the door was open"): the key is the only grammatical option, but each second clause points at `would have known`. Intentional? Fix if not: drop the clause.

**F11. MINOR — the de/fi `passive` paragraph adds a clause the English lacks.** `de.json:622` "Jemand tut etwas mit dem Ding vorn", `fi.json:622` "Joku tekee jotakin edessä olevalle asialle" (not in `en.json:622`); accurate, but not in the reference. `fi.json` `perfectVsPast` ("sulkee pois sanat `has` tai `have` ja kolmannen muodon") can be read as excluding the third form outright. `pastPerfect`, `cond2`, `reported` track the English. Fix: both go to the owner's read.

**F12. QUESTION — the grammar sweep no longer reads the unanswered screen.** `e2e/i18n-coverage.spec.ts:335-347` answers one item before reading, so the arrival state (level picker) is only read after a tap. Intended per `plan.md` S8; noting the shift.

No CRITICAL finding. No unrelated edit; no deleted case whose coverage did not move (the bank's term ban and backtick-runs cases reappear over 420 locale values in `components/locales/__tests__/grammarExplanations.test.js`); the e2e clearance clause scrolls first only for grammar, spelling and listening still read at rest (`e2e/games.spec.ts:1385-1450`).

## The six failure shapes

1. **A green test that guards nothing.** 12 rows run: 11 caught, row 5 escaped (F2); row 16 not run but its own predicate replays to an escape (F1). The rest is load-bearing.
2. **Expected value from the thing under test.** `expectRenderedExplanation` reads `en.json` through the key helpers, not the bank (`e2e/games.spec.ts:378-390`) — clean. Rounds pin `120`/`20`/`60`/`60` (`gamesGrammarRules.test.js:96-110`) and `ROUND_QUESTIONS`, load-bearing by row 1; one case derives instead (`:406`, F3).
3. **The adjacency proof, weakened.** `GRAMMAR_POINTS` matches D5 exactly, the `prepTime`/`prepPlace` canary holds, all 120 items are walked; three former pairs are gone and one did work (F7).
4. **The odd-backtick silent failure.** `grammarExplanations.test.js:96-110` reddens on an odd count and nothing else: one backtick removed from `de.json` `cond2` failed "closes every backtick it opens" alone (4 others ✓), restored with `git checkout --`.
5. **Content the tests cannot see.** 12 of 36 new items judged by hand: 9 keys are the only grammatical option with both distractors impossible; `questionTags` 01/02/04/05/06 and `pastWhQuestion-03` are the exceptions (F8, F9); two `modalPerfect` frames are backwards (F10). The five hardest de/fi paragraphs were read against their English (F11).
6. **Anything unauthorised.** `git diff 9bb5f1d..HEAD --stat`: 14 files, all named in `plan.md` §2 plus the two `.scratch` artifacts S10 asks for; the worksheet exists with 140 keys (`sudo -u maverock24 grep -c` → `140`). No assertion weakened beyond those the plan authorises (F3, F4), no case deleted without moved coverage, every doc comment checked describes the code except F5 and F6.

## What this review cannot prove

- Rows 13-16 are Playwright and no spec ran here; the three green runs are taken on trust, so the rendering, the `grammar-rule` contrast row, scroll reachability and the sweep's strip are unverified — F1 is a replay prediction, not an observation.
- Whether the de/fi read like a teacher wrote them, or say the same thing in all 140 values: I read five paragraphs and sampled others; the owner's read is still blocking (`review.md` §1).
- Whether the blind second pass was blind: the reader shares the filesystem with the repo (`review.md` §2 says so).
- Whether the other 24 new keys are right: they rest on the declared tests plus that pass.
- A browser verdict on rows 13-15 and 16.
