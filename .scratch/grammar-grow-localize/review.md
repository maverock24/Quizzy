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
