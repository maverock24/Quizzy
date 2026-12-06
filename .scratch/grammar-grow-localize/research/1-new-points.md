# Q1: which grammar points are added, and can each be proved?

Stage: Research. Ticket: `.scratch/grammar-grow-localize/ticket.md`, Q1.

Every level claim below is read from one page: the British Council/EAQUALS Core Inventory as
examenglish reproduces it, `https://www.examenglish.com/CEFR/cefr_grammar.htm`, fetched for this
question. Every Cambridge URL below was fetched and its entry title read; the entries whose wording
is quoted were read past the navigation block, and where the extractor returned only the site index
that is said so.

## 1. What the inventory lists

The A2 column, verbatim, from `https://www.examenglish.com/CEFR/cefr_grammar.htm`:

| # | Inventory row | In the bank |
|---|---|---|
| 1 | Adjectives comparative, use of than and definite article | yes (`compare`) |
| 2 | Adjectives superlative, use of definite article | yes (`compare`) |
| 3 | Adverbial phrases of time, place and frequency including word order | no |
| 4 | Adverbs of frequency | no |
| 5 | Articles with countable and uncountable nouns | yes (`article`) |
| 6 | Countables and Uncountables: much/many | yes (`quant`) |
| 7 | Future Time (will and going to) | no |
| 8 | Gerunds | no |
| 9 | Going to | no |
| 10 | Imperatives | no |
| 11 | Modals can/could | no |
| 12 | Modals have to | no |
| 13 | Modals should | no |
| 14 | Past continuous | no |
| 15 | Past simple | yes (`pastSimple`) |
| 16 | Phrasal verbs common | no |
| 17 | Possessives use of s, s' | no |
| 18 | Prepositional phrases (place, time and movement) | yes, place part (`prepPlace`) |
| 19 | Prepositions of time: on/in/at | yes (`prepTime`) |
| 20 | Present continuous | no |
| 21 | Present continuous for future | no |
| 22 | Present perfect | yes (`perfectMarkers`) |
| 23 | Questions | no |
| 24 | Verb + ing/infinitive: like/want-would like | no |
| 25 | Wh-questions in past | no (also a B1 row) |
| 26 | Zero and 1st conditional | no |

`plural` is not an inventory row. The module already flags it as an A2 consolidation, and it stays
that way.

The B1 column, same page:

| # | Inventory row | In the bank |
|---|---|---|
| 1 | Adverbs | no |
| 2 | Broader range of intensifiers such as too, enough | no |
| 3 | Comparatives and superlatives | yes (`compare`, tagged A2) |
| 4 | Complex question tags | no |
| 5 | Conditionals, 2nd and 3rd | yes (`cond2`) |
| 6 | Connecting words expressing cause and effect, contrast etc. | yes (`connector`) |
| 7 | Future continuous | no |
| 8 | Modals - must/can't deduction | no |
| 9 | Modals might, may, will, probably | no |
| 10 | Modals should have/might have/etc | no |
| 11 | Modals: must/have to | no |
| 12 | Past continuous | no at B1 (see the A2 row) |
| 13 | Past perfect | yes (`pastPerfect`) |
| 14 | Past simple | yes (`pastSimple`, tagged A2) |
| 15 | Past tense responses | no |
| 16 | Phrasal verbs, extended | no |
| 17 | Present perfect continuous | no |
| 18 | Present perfect/past simple | yes (`perfectVsPast`) |
| 19 | Reported speech (range of tenses) | yes (`reported`) |
| 20 | Simple passive | yes (`passive`) |
| 21 | Wh- questions in the past | no |
| 22 | Will and going to, for prediction | no |

So the visible gap is 18 A2 rows and 16 B1 rows untouched, which is far more than six points.

## 2. The candidates, and the entry that documents each

Rows that restate another row are folded together (going to into future time; gerunds into verb
patterns; wh-questions in the past counted once, at B1). Each row of this table is a candidate in
section 5.

| Candidate | Inventory row(s) | Cambridge Dictionary British Grammar entry |
|---|---|---|
| adverbial phrases, adverb placement | A2 3, A2 4 | `https://dictionary.cambridge.org/grammar/british-grammar/adverbs-and-adverb-phrases` |
| future with will / going to | A2 7, A2 9, B1 22 | `https://dictionary.cambridge.org/grammar/british-grammar/will`, `.../be-going-to` |
| verb patterns (to-infinitive or -ing) | A2 8, A2 24 | `https://dictionary.cambridge.org/grammar/british-grammar/verb-patterns-verb-infinitive-or-verb-ing` |
| imperatives | A2 10 | `https://dictionary.cambridge.org/grammar/british-grammar/imperatives` |
| modals can/could | A2 11 | `https://dictionary.cambridge.org/grammar/british-grammar/can`, `.../could` |
| modals have to | A2 12, B1 11 | `https://dictionary.cambridge.org/grammar/british-grammar/have-to`, `.../must-have` |
| modals should | A2 13 | `https://dictionary.cambridge.org/grammar/british-grammar/should` |
| past continuous | A2 14, B1 12 | `https://dictionary.cambridge.org/grammar/british-grammar/past-continuous-i-was-working` |
| phrasal verbs | A2 16, B1 16 | `https://dictionary.cambridge.org/grammar/british-grammar/phrasal-verbs` |
| possessive s and s' | A2 17 | `https://dictionary.cambridge.org/grammar/british-grammar/possessive-s` |
| movement prepositions | A2 18 | `https://dictionary.cambridge.org/grammar/british-grammar/at-on-and-in-place` |
| present continuous (and for future) | A2 20, A2 21 | `https://dictionary.cambridge.org/grammar/british-grammar/present-continuous-i-am-working` |
| yes/no questions | A2 23 | `https://dictionary.cambridge.org/grammar/british-grammar/questions-yes-no-questions` |
| zero and first conditional | A2 26 | `https://dictionary.cambridge.org/grammar/british-grammar/conditionals` |
| adverbs (B1) | B1 1 | `https://dictionary.cambridge.org/grammar/british-grammar/adverbs-and-adverb-phrases` |
| intensifiers too/enough | B1 2 | `https://dictionary.cambridge.org/grammar/british-grammar/too`, `.../enough` |
| complex question tags | B1 4 | `https://dictionary.cambridge.org/grammar/british-grammar/question-tags` |
| future continuous | B1 7 | `https://dictionary.cambridge.org/grammar/british-grammar/future-continuous-i-will-be-working` |
| modals of deduction (must/can't) | B1 8 | `https://dictionary.cambridge.org/grammar/british-grammar/must-have` |
| modals might/may/will/probably | B1 9 | `https://dictionary.cambridge.org/grammar/british-grammar/might`, `.../may`, `.../will` |
| modal + have + third form | B1 10 | `https://dictionary.cambridge.org/grammar/british-grammar/should`, `.../must-have` |
| past tense responses (so / neither) | B1 15 | `https://dictionary.cambridge.org/grammar/british-grammar/so-do-i` |
| present perfect continuous | B1 17 | `https://dictionary.cambridge.org/grammar/british-grammar/present-perfect-continuous-i-have-been-working` |
| wh-questions in the past | A2 25, B1 21 | `https://dictionary.cambridge.org/grammar/british-grammar/questions-yes-no-questions`, `.../questions-wh-questions` |

## 3. Which candidates admit a closed string test

The bar: the words either side of the gap plus one candidate option decide grammaticality, and
exactly one of the three options survives. Nothing about intention, register, dialect or the world.

Accepted, with the deciding cue named:

1. **verb patterns** (A2 8/24). The cue is the verb immediately before the gap. Cambridge's
   `verb-patterns-verb-infinitive-or-verb-ing` splits "Verbs followed by a to-infinitive", "Verbs
   followed by -ing" and "-ing but not to-infinitive" into separate sections, and lists
   "Hate, like, love, prefer" separately because those take both. So the selecting verb decides:
   `want`/`hope`/`need`/`decide`/`plan`/`promise` take `to` + base, `enjoy`/`finish`/`avoid`/`mind`/
   `practise`/`suggest`/`keep` take the -ing word, and the other two options are impossible.
2. **past continuous** (A2 14). Cambridge: "We use was/were + the -ing form of the verb." The cue is
   the subject before the gap plus a past anchor in the sentence. `was doing` after `my brothers`
   is ungrammatical by agreement; `are doing` after `last night` is ungrammatical by tense.
3. **complex question tags** (B1 4). Cambridge's "Type 1" is "an affirmative main clause and a
   negative tag, or a negative main clause and an affirmative tag", and "Tags: form" says the tag
   repeats the main clause's be/do/have/modal, uses `do, does, did` when the main clause has none,
   and gives `aren't I` for `I am`. The cue is the main clause before the comma. `isn't she` after a
   lexical verb, and a same-polarity tag, are ungrammatical.
4. **wh-questions in the past** (B1 21). Cambridge's yes-no entry gives the shape as auxiliary
   (be, do or have) plus subject plus main verb, with `Did you go to the concert?` and the
   prohibition `Not: Liked you ...?`. The cue is the question word opening the sentence plus a past
   anchor and a base verb after the subject. `does` and `do` clash with the past anchor.
5. **present perfect continuous** (B1 17). Cambridge: "We use have/has + been + the -ing form of the
   verb." The cue is the subject (for agreement) and the form of the option. `have been working`
   after `she` fails agreement; `has being working` fails the form. The honest limit: `has worked`
   is also grammatical with `for two hours`, so the simple perfect is never offered, and the
   survivor is decided by form and agreement rather than by the simple/continuous contrast.
6. **modal + have + third form** (B1 10). Cambridge's `should` entry: "We use should have + -ed
   form to talk about things that were ideal in the past but which didn't happen"; its `must-have`
   entry: "We use must have + ed form and can't have + ed form to talk about deductions in the
   past". The cue is the modal before the gap. `should has called` and `should have call` are both
   ungrammatical. Same honest limit as 5: `should call` is grammatical in other frames, so it is
   never offered.

Rejected, one line each, in section 6.

## 4. The six recommendations

Point ids in camelCase, the same shape as the existing keys. The proposed working order, which
`adjacentPoints` reads, becomes:

```
A2 (10): plural, article, quant, prepTime, prepPlace, pastSimple, pastContinuous,
         compare, perfectMarkers, verbPatterns
B1 (10): passive, perfectVsPast, pastPerfect, cond2, reported, questionTags,
         pastWhQuestion, perfectContinuous, modalPerfect, connector
```

The A2 and B1 blocks stay intact and every existing adjacency survives except the three that these
insertions deliberately replace: `pastSimple`↔`compare` becomes `pastSimple`↔`pastContinuous`↔
`compare`; `perfectMarkers`↔`passive` becomes `perfectMarkers`↔`verbPatterns`↔`passive`;
`reported`↔`connector` becomes `reported`↔`questionTags`↔...↔`connector`, with `connector` left
last because it closes the bank.

Each test below is written as the body of a `DeclaredTest`:
`(context: { before, after }, option: string) => boolean`, true when the sentence with that option in
the gap is grammatical. "Decline" means return false for every option, which the survivor proof then
reports as an item with no answer key.

### 4.1 `pastContinuous` (A2)

- Rule for a child: "When something was going on at a time in the past, we use `was` or `were` and
  the -ing word."
- Reference: `https://dictionary.cambridge.org/grammar/british-grammar/past-continuous-i-was-working`
  with the inventory row "A2: Past continuous" from the Core Inventory page.
- Test procedure:
  1. Split the option on whitespace. Decline unless it is exactly two words.
  2. Word one must be `was` or `were`; word two must be a base form from `VERB_FORMS` with `ing`
     appended, and the base form must be long enough that the spelling rule is unambiguous
     (`run` is excluded, `live` is excluded because it drops the e). Anything else declines.
  3. Read the last word before the gap, which is the subject. `were` is legal only when that word is
     `i`, `you`, `we`, `they` or a member of the existing `PLURAL_SUBJECTS` set; `was` is legal for
     every other subject. The other number never survives.
  4. The sentence must carry a past anchor: `FINISHED_TIME` matches somewhere in `before` or `after`,
     or `hasPastForm` finds a past form of another verb. Without an anchor, decline.
- Item shape: `At eight o'clock last night my brothers __ their homework.` with
  `were doing / was doing / are doing`. `were doing` is the only survivor: `was doing` breaks
  agreement with `my brothers`, `are doing` breaks the past anchor.

### 4.2 `verbPatterns` (A2)

- Rule for a child: "Some words take `to` and the plain word after them, and some take the -ing
  word, and the word before the gap tells you which."
- Reference: `https://dictionary.cambridge.org/grammar/british-grammar/verb-patterns-verb-infinitive-or-verb-ing`
  with the inventory row "A2: Verb + ing/infinitive: like/ want-would like".
- Test procedure:
  1. Read the last word before the gap. Decline unless it is in one of two tables:
     `TO_VERBS = want, hope, need, decide, plan, promise, agree, refuse`;
     `ING_VERBS = enjoy, finish, avoid, mind, practise, suggest, keep`.
     `like`, `love`, `hate` and `prefer` are deliberately absent, because Cambridge lists them under
     "Verbs followed by a to-infinitive or -ing" and they decide nothing.
  2. For a `TO_VERBS` cue the option must be exactly two words: `to` plus a base form from
     `VERB_FORMS`. For an `ING_VERBS` cue the option must be exactly one word: a base form from
     `VERB_FORMS` with `ing` appended. The other pattern never survives, and a bare base form never
     survives.
  3. Additional item constraint: the option's base form must not already appear in the prompt, which
     is the existing test `never puts an option word in its own prompt`.
- Item shape: `She wants __ a new bike.` with `to buy / buying / buy`. `to buy` is the only survivor.

### 4.3 `questionTags` (B1)

- Rule for a child: "A short question at the end repeats the little word from the first part and
  turns it around: a positive sentence takes a negative tag."
- Reference: `https://dictionary.cambridge.org/grammar/british-grammar/question-tags` with the
  inventory row "B1: Complex question tags".
- Test procedure:
  1. Require the prompt to end with `?` and require the gap to be the last thing before that `?`.
     Require the words before the gap, trailing space trimmed, to end with `,`. Decline otherwise.
  2. Split the main clause (everything before the comma) into tokens. Find its finite verb, which is
     the first token in one of these sets: the `BE_FORMS` keys, `has`/`have`/`had`, or a modal
     (`can`, `could`, `will`, `would`, `should`, `must`, `might`, `shall`). If none is present, the
     clause's only verb is a lexical one, and the tag takes `do`, `does` or `did`: `does` for a
     third-person singular subject in the present, `do` for any other present subject, `did` for a
     clause that holds a past form from `VERB_FORMS` or a `FINISHED_TIME`.
  3. Split the option on whitespace; it must be exactly two words. Word one must be the tag verb from
     step 2, negated with `n't` when the tag is negative. Word two must be the pronoun of the main
     clause's subject: use the pronoun as printed when the subject is already a pronoun, otherwise a
     table from the subject noun to `he`/`she`/`it`/`they`.
  4. Polarity: a main clause with no `not`, `n't` or `never` in it takes a negative tag; a negative
     main clause takes an affirmative tag. A same-polarity tag never survives. The one exception
     Cambridge prints is `I am` taking `aren't I`, and no `amn't` form ever survives.
- Item shape: `She plays the piano, __?` with `doesn't she / isn't she / does she`. `doesn't she` is
  the only survivor: the main clause has no auxiliary so the tag takes `does`, `isn't she` needs a
  `be` clause, and `does she` repeats the polarity.
- Item constraint: no tag item may contain `asked` or a past frame adverb, and none may open with a
  `when` clause, so the two neighbour tests in section 5 keep declining.

### 4.4 `pastWhQuestion` (B1)

- Rule for a child: "In a question about the past we say `did` and then the plain word: `Where did
  she go?`"
- Reference: `https://dictionary.cambridge.org/grammar/british-grammar/questions-yes-no-questions`
  ("auxiliary verb (be, do or have) + subject + main verb", `Did you go to the concert?`,
  `Not: Liked you ...?`) and `https://dictionary.cambridge.org/grammar/british-grammar/questions-wh-questions`
  for the question-word order, with the inventory row "B1: Wh- questions in the past".
- Test procedure:
  1. Require the prompt's first token to be one of `what`, `where`, `when`, `who`, `why`, `how`,
     `which`, and require the prompt to end with `?`.
  2. The token straight after the gap must be a subject pronoun (`i`, `you`, `he`, `she`, `it`, `we`,
     `they`) and the token after that must be a base form from `VERB_FORMS`.
  3. The sentence must carry a past anchor: `FINISHED_TIME` matches, or `hasPastForm` finds a past
     form. Without it, decline.
  4. The option must be exactly `did`. Anything else, including `do` and `does` (present, and killed
     by the anchor) and any two-word option, declines.
- Item shape: `Where __ she go last summer?` with `did / does / do`. `did` is the only survivor.
- Known overlap, disclosed: `pastSimple`'s own test also selects `did` on this shape, because `did`
  is the past of `do` and the sentence holds a finished time. It selects the key, never a different
  option, so it breaks neither the survivor proof nor `adjacentPoints`, and the point is ordered
  away from `pastSimple` so no neighbour check has to lean on that agreement. If a reviewer wants
  the overlap gone, the fallback is a three-word option set (`did she go / did she went / does she
  go`), which no existing test can single out, at the cost of a chunk-shaped item.

### 4.5 `perfectContinuous` (B1)

- Rule for a child: "To say something started before now and is still going on, use `has` or `have`
  and `been` and the -ing word."
- Reference: `https://dictionary.cambridge.org/grammar/british-grammar/present-perfect-continuous-i-have-been-working`
  with the inventory row "B1: Present perfect continuous".
- Test procedure:
  1. Split the option on whitespace; it must be exactly three words.
  2. Word one must be `has` or `have`, word two must be `been`, word three must be a base form from
     `VERB_FORMS` with `ing` appended.
  3. Word one agrees with the subject, which is the last word before the gap: `has` for a singular
     subject, `have` for `i`, `you`, `we`, `they` or a member of `PLURAL_SUBJECTS`. The other
     auxiliary never survives.
  4. The sentence must carry a duration cue: `for` followed by a length of time, `since` followed by
     a point in time, or `How long` at the start. Without one, decline.
- Item shape: `She __ in the garden for two hours.` with `has been working / have been working /
  has being working`. Only the first survives.
- Known limit, disclosed: `has worked` is also grammatical with `for two hours`, so the simple
  perfect is never offered as a distractor. The survivor is proved by auxiliary agreement and by the
  shape of the option, not by the simple/continuous contrast.

### 4.6 `modalPerfect` (B1)

- Rule for a child: "After `should`, `might` or `must`, talk about the past with `have` and the third
  form of the word: `should have told`."
- Reference: `https://dictionary.cambridge.org/grammar/british-grammar/should` ("We use should have
  + -ed form to talk about things that were ideal in the past but which didn't happen"), plus
  `https://dictionary.cambridge.org/grammar/british-grammar/must-have`, with the inventory row
  "B1: Modals should have/might have/etc".
- Test procedure:
  1. Split the option on whitespace; it must be exactly three words.
  2. Word one must be one of `should`, `might`, `must`, `could`; word two must be `have`; word three
     must be a past participle from `VERB_FORMS`. `has`, `having` and `had` in word two never
     survive, and a base form or a past form in word three never survives.
  3. The sentence must carry a past anchor: `FINISHED_TIME` matches, or `hasPastForm` finds a past
     form of another verb. Without one, decline.
  4. No `if` clause in the prompt, so this point never shares a slot with `cond2`.
- Item shape: `I __ you, but my phone was dead.` with `should have called / should has called /
  should have call`. Only the first survives.
- Known limit, disclosed: `should call` is grammatical in other frames, so it is never offered. The
  survivor is proved by the shape of the option.

## 5. The neighbour each new point sits beside

Each row names the point ordered next to it and why that point's declared test returns `false` for
every option of the new point's items, and why the new test returns `false` for every option of the
neighbour's existing items.

| New point | Neighbours | Why neither test decides the other |
|---|---|---|
| `pastContinuous` | `pastSimple`, `compare` | `pastSimple` requires the option to be a single word in `PAST_FORMS`; every past-continuous option is two words, and the whole string is looked up, so all three decline. `compare` fires only on `than` or a superlative cue plus an adjective form from its own table; a past-continuous prompt has no `than` and offers no -er/-est form. In the other direction, all six `pastSimple` items and all six `compare` items offer single-word options, so the two-word requirement of the new test declines on every one. |
| `verbPatterns` | `perfectMarkers`, `passive` | `perfectMarkers` fires only when the option is one of `just/already/yet/ever/never/ago/since/for` and the word before the gap is `has`, `have` or `had`; a verb-patterns option is `to X`, `Xing` or `X`, none of which is a marker. `passive` needs exactly two words whose first is a `be` form and whose second is a participle; `to buy` has `to` as its first word, and `buying`/`buy` are one word. In the other direction, both points put `has`/`have` or a subject noun immediately before their gap, never a selecting verb, so the new test declines on all twelve of their items. |
| `questionTags` | `reported`, `pastWhQuestion` | `reported` fires on `asked` before the gap, or a past frame (`the day before`, `two hours earlier`), or `when` after it; tag prompts hold none of those, and no existing `reported` item has a comma straight before its gap or a trailing `?`. `pastWhQuestion` fires only when the prompt opens with a question word; a tag prompt opens with its subject. In the other direction, all six `reported` items carry no comma next to the gap and no `?`, so the new test declines. |
| `pastWhQuestion` | `questionTags`, `perfectContinuous` | `questionTags` requires a comma immediately before the gap and a trailing `?`; a wh-question has no comma there, and its gap holds one word where a tag needs two. `perfectContinuous` requires the option's first word to be `has` or `have`; `did`, `do` and `does` are not. In the other direction, every tag item has two-word options whose first word is a tag verb, and every perfect-continuous item opens with its subject and offers `has`/`have` first, so neither new item shape is touched. |
| `perfectContinuous` | `pastWhQuestion`, `modalPerfect` | `pastWhQuestion` requires a leading question word, a `did` option and a subject pronoun after the gap; a perfect-continuous prompt starts with its subject and its option is three words. `modalPerfect` requires the option's first word to be `should`/`might`/`must`/`could`; `has`/`have` is not one. In the other direction, a modal-perfect option is three words starting with a modal, which fails word one of the new test, and a wh-question prompt does not open with a subject. |
| `modalPerfect` | `perfectContinuous`, `connector` | `perfectContinuous` requires word one `has`/`have` and word two `been`; a modal-perfect option starts with a modal and has `have` in word two. `connector` fires only when the option is one of `although`, `because`, `while`, `when`, `if`, `despite`, `because of`, `in spite of`; `should have called` is not one. In the other direction, every `connector` item offers only linker words, so the new test's three-word modal requirement declines on all six. |

Two further consequences worth recording for the plan stage. The bank becomes 20 points and, at six
items each, 120 items, 60 per level, which is what a ten-question round on a level needs. And every
new test must be added to `DECLARED_TESTS` and to the `GrammarPoint` union, in that order, or
`adjacentPoints` will read a stale `GRAMMAR_POINTS`.

## 6. Every candidate rejected, with the one-line reason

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

`plural` is not a candidate: it is the existing A2 consolidation the module documents.

## What is unresolved

- The CEFR level of `pastContinuous` rests on the A2 row "Past continuous", and the same structure
  also has a B1 row. Tagging it A2 follows the lower row, as `compare` already does with "Comparatives
  and superlatives" at B1.
- `perfectContinuous` and `modalPerfect` are proved by form and agreement, not by the contrast their
  inventory rows name. If the design stage wants a semantic discriminator for either, no such
  discriminator exists: the simple perfect and the simple modal are grammatical in the same frames.
- `pastWhQuestion` overlaps `pastSimple` on the same key (`did`) by design; section 4.4 records the
  three-word fallback that removes the overlap if review asks for it.
