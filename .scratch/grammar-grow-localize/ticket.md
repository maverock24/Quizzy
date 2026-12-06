# Localized, longer grammar explanations on a bigger bank

- **Slug**: grammar-grow-localize
- **Stage**: Research
- **Critical**: no
- **Tier**: full
- **Done**: none

## What the owner asked for

Three requests, in their words, on the Grammar game:

1. "the explanations for the Grammar games should be in the respected language that is chosen in settings"
2. "The explanation should be longer and more detailed"
3. "the grammar games should be longer contain more exercises"

## Owner decisions taken in the request window

- **Round length**: 10 sentences per round, on both levels.
- **Point coverage**: grow the bank so a round never repeats a grammar point. That means 10 points at
  A2 and 10 at B1, so 2 new A2 points and 4 new B1 points, 6 sentences each.
- **Explanation shape**: a sentence about this item, plus a detailed rule paragraph per grammar point.
- **German and Finnish**: this window writes drafts; the owner corrects the wording afterwards. The
  gate must be green, so every new key carries a real de and fi value in this effort.
- **Which points to add**: research picks them from uncovered CEFR A2/B1 areas.

## Evidence already gathered

The bank and its rules:

- `services/games/grammarRules.ts:43` — `ROUND_QUESTIONS = 6`, one number for both levels.
- `services/games/grammarRules.ts:1202-1236` — `pickRound` filters by level, shuffles, and takes at
  most one item per point (`taken` set, `services/games/grammarRules.ts:1222-1233`). A level with 8
  points can never deal more than 8 questions; B1 has 6 points and cannot exceed 6.
- `services/games/grammarRules.ts:30-56` — the 14 `GrammarPoint`s and `GRAMMAR_POINTS` in working
  order; `adjacentPoints` reads that order, and every item must survive its two neighbours' tests.
- `services/games/grammarRules.ts` also holds, per point, a `statement` (the rule in one sentence), two
  `references`, and a `test` in prose that `DECLARED_TESTS` implements as a string-level function.
- `services/games/grammarItems.ts:60` — `GRAMMAR_ITEMS`, 84 items, 6 per point, 48 at A2 and 36 at B1.
  Each item carries `prompt`, 3 `options`, `answer`, `rule`, a one-line `explanation`, and `whyWrong`.
- `services/games/grammarItems.ts:41-58` — the module header's three rules (grammaticality only, one
  dimension, a lock in the sentence) and the line "the prompts and the explanations are English content
  by design".

What the screen draws today:

- `app/(tabs)/games/grammar.tsx:224` — `explanationRuns(item.explanation)`, one block.
- `app/(tabs)/games/grammar.tsx:432-448` — the explanation block, `testID="grammar-explanation"`,
  inside `styles.explanation` (a `SURFACE` fill with a 3 px accent left border, white text).
- `app/(tabs)/games/grammar.tsx:60-75` — `explanationRuns` splits the bank's backticked words so the
  screen draws a quoted word as a run and never prints a backtick.
- `components/i18n.ts` — three resources, `en`/`de`/`fi`, fallback `en`; `useTranslation()` is already
  in this screen, so `i18n.language` is available without new plumbing.

What the tests pin, and would have to move:

- `services/__tests__/gamesGrammarRules.test.js:79` — "is eighty-four items, six for each of the
  fourteen points".
- `services/__tests__/gamesGrammarRules.test.js:162-168` — every prompt to 12 words and every
  explanation to 14 words. A longer explanation breaks this by design.
- `services/__tests__/gamesGrammarRules.test.js:188-199` — a grammar term (`passive`, `tense`,
  `article`, ...) may not appear in a child-facing explanation.
- `services/__tests__/gamesGrammarRules.test.js:288-296` — a round "is six questions at one level, with
  no point twice", and `:300-306` holds that no point repeats over 25 seeds.
- `e2e/games.spec.ts:1198` and `:1227` — two specs loop `index <= 6` to play a round out, and
  `:1303` measures every grammar control's bottom against the tab bar at 390x844 **after a miss**,
  when the explanation and Next are both drawn.
- `e2e/games.spec.ts:365` `expectRenderedExplanation` asserts the rendered explanation equals the
  bank's own string with the backticks stripped. That assertion blessed 84 backticked explanations
  once already (recorded in `MEMORY.md`); with three languages it must read the string for the
  language the page is in, not the English one.
- `e2e/i18n-coverage.spec.ts:232-250` `stripGrammarContent` removes the bank's English content before
  sweeping for English interface text, and it strips `item.explanation` only.
- `e2e/games-a11y.spec.ts:220-244` measures `grammar-explanation` text contrast and the choices'
  borders, after one answer (`drive: answerOneItem`, `:396-402`).
- `components/locales/__tests__/localeParity.test.js:127-140` — every locale carries every key; and
  `:142-153` — no de/fi value may equal its English value. `:160-186` shows the precedent for a key
  derived from data (achievements, levels) being checked by walking the data, since the `t('literal')`
  scan cannot see a template key.

Measured room for a longer explanation, at 390x844, after a wrong answer (probe `.scratch/probe-grammar-room.mjs`):

- prompt bottom 177, choices bottom 237 / 297 / 357, explanation 20 px tall at 381-401, `grammar-next`
  bottom 464. The tab bar starts at about 774, so roughly 310 px of height is unspent: a 5 to 7 line
  explanation fits the reference phone, but German runs about a third longer than English.

## Questions the code must answer before it can be designed

**Q1. Which grammar points are added, and can each be proved?**

The bank covers 14 CEFR areas. Find the A2 and B1 areas the British Council/EAQUALS Core Inventory
lists that the bank does not cover, and for each candidate answer: does it admit a **closed string
test** over the three options where exactly one survives (the `DECLARED_TESTS` shape), do the tested
cues live in the sentence rather than in what a child means, and does it survive the `adjacentPoints`
check against the point ordered beside it? Recommend exactly 2 A2 points and 4 B1 points, each with a
Cambridge Dictionary British Grammar reference URL, a one-sentence rule, and the test in words a
reviewer can check. Say which candidates were rejected and why (`will` vs `going to` is the known
rejection: both are grammatical).

**Q2. Where do the localized explanation texts live, and what reads them?**

Compare carrying `{en, de, fi}` on each item against carrying them as locale keys derived from the item
id, given the parity test's derived-key precedent, the i18n sweep, the 20 rule paragraphs, and the
`explanationRuns` backtick convention in three languages. Say exactly what changes in
`components/locales/__tests__/localeParity.test.js` and `e2e/i18n-coverage.spec.ts`, what the screen
renders (item line and rule paragraph, one block or two, in which order, which `testID`s), and how the
de/fi value is selected without a new i18n dependency.

**Q3. What moves so a round is 10 questions with no repeated point?**

List every assertion, in jest and in Playwright, that pins the current six-question round, the 84-item
bank, the 6-per-point shape, or the two-part explanation, and say what each becomes. Cover the
`exclude` path (`pickRound` never repeats an id from the previous round) at 10 questions on a level
with 60 items, and the a11y and layout constraints above: what a longer explanation does to the
390x844 control-clearance assertion and to the five-viewport fit test.
