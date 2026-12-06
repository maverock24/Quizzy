/**
 * The grammar item bank: one hundred and twenty items, six for each of the
 * twenty points, sixty at A2 and sixty at B1.
 *
 * Every item was written by filling in its point's declared test, never by
 * writing a sentence and then deciding which option was right. Three rules did
 * the work, and each one is a thing the tests can check:
 *
 * - **Grammaticality only.** One option is grammatical in the gap and the other
 *   two are impossible there. An item whose three options are all grammatical
 *   does not ship, however inappropriate two of them would be: `will` against
 *   `going to` is the type case, and it is not in this bank.
 * - **One dimension.** Both distractors are forms of the key's own paradigm:
 *   `went / go / gone`, `in / on / at`, `has / have / had`. An item never asks a
 *   child to choose between two different words.
 * - **A lock in the sentence.** The cue that kills the distractors is written
 *   into the sentence before the options are chosen: a finished time, `than`,
 *   `would`, an auxiliary, a noun instead of a clause.
 *
 * The `answer` index is spread deliberately: each of the three positions holds
 * forty of the hundred and twenty keys, and every point holds two of each, so
 * position can never be the thing a child learns. `whyWrong` is the audit
 * trail: every non-key option carries the clause of the rule it breaks, and the
 * key's own slot is empty because the key is not wrong.
 *
 * Two options need a word of explanation. `NO_ARTICLE` is the dash a child sees
 * where English uses no article at all; it is offered only as a distractor,
 * because every noun phrase here is a singular count one, and leaving the
 * article out of those is never English. And in the quantifier items the
 * polarity stands in the sentence rather than in the options: `some` in a plain
 * negative is marked rather than impossible, so it is never offered against
 * `any`, and those items turn on countability, which is decidable.
 *
 * Where the bank's own proof stops is the answer key: the declared tests are
 * string level, and no test in this file can judge whether a sentence is natural
 * or whether a second option is defensible. That pass has now run over the whole
 * bank, in two halves with two records: the first eighty-four items are in
 * `.scratch/english-harder/review.md`, as an appendix, a sheet with neutral ids,
 * no `answer` field and rotated options, and 84 of 84 keys named the same way the
 * bank has them; the thirty-six items added since are in
 * `.scratch/grammar-grow-localize/review.md` section 2, the same sheet shape, and
 * 36 of 36 keys named the same way. Both were run by an agent that had already
 * read this file, so each is a re-derivation rather than the blind second reader
 * the research asks for, and both records say so.
 *
 * Child-facing text does not name a grammar term. An explanation says what the
 * sentence shows ("more than one `woman` is `women`") rather than what the rule
 * is called, because a label a ten year old has not met teaches nothing.
 *
 * Pure like the rest of `services/games/`. No React, no `t()`, no storage: the
 * prompts are English content by design. The explanation the child reads is not
 * here: it lives in `components/locales/{en,de,fi}.json`, keyed from the item id
 * by `grammarExplanationKey`, so the bank carries no child-facing prose.
 */

import type { GrammarItem } from './grammarRules';

/**
 * One hundred and twenty items in working order: the ten A2 points first, one
 * point at a time, then the ten B1 points. `rule` is the point's key in
 * `GRAMMAR_RULES`, which is where the rule sentence, the two references and the
 * declared test live; `point` is the same value, kept on the record so a screen
 * never has to look anything up to know what it is showing.
 */
export const GRAMMAR_ITEMS: readonly GrammarItem[] = [
  // Plural nouns, regular and irregular. Each prompt names one thing after
  // `one`, so the singular the plural has to agree with is in the sentence.
  {
    id: 'plural-01',
    point: 'plural',
    level: 'a2',
    prompt: 'There is one child outside and three __ in the house.',
    options: ['children', 'childs', 'child'],
    answer: 0,
    rule: 'plural',
    whyWrong: [
      '',
      '`childs` adds -s to a word that changes its vowel: children.',
      '`child` is the singular the sentence already named with `one`.',
    ],
  },
  {
    id: 'plural-02',
    point: 'plural',
    level: 'a2',
    prompt: 'My sister has one tooth missing, but I have all my __.',
    options: ['tooths', 'teeth', 'tooth'],
    answer: 1,
    rule: 'plural',
    whyWrong: [
      '`tooths` adds -s; `tooth` changes its vowel to `teeth`.',
      '',
      '`tooth` is the singular; `all my` needs the plural.',
    ],
  },
  {
    id: 'plural-03',
    point: 'plural',
    level: 'a2',
    prompt: 'Two __ are in the box and one mouse is outside.',
    options: ['mouses', 'mouse', 'mice'],
    answer: 2,
    rule: 'plural',
    whyWrong: [
      '`mouses` keeps the vowel; one mouse, two mice.',
      '`mouse` is the singular; `two` needs the plural.',
      '',
    ],
  },
  {
    id: 'plural-04',
    point: 'plural',
    level: 'a2',
    prompt: 'We have one sheep here and twenty __ on the hill.',
    options: ['sheep', 'sheeps', 'sheepes'],
    answer: 0,
    rule: 'plural',
    whyWrong: [
      '',
      '`sheeps` adds -s to a word that never changes.',
      '`sheepes` is not a word; `sheep` stays the same.',
    ],
  },
  {
    id: 'plural-05',
    point: 'plural',
    level: 'a2',
    prompt: 'One foot got wet and now both __ are cold.',
    options: ['foot', 'feet', 'foots'],
    answer: 1,
    rule: 'plural',
    whyWrong: [
      '`foot` is the singular; `both` needs the plural.',
      '',
      '`foots` keeps the vowel; one foot, two feet.',
    ],
  },
  {
    id: 'plural-06',
    point: 'plural',
    level: 'a2',
    prompt: 'One woman drives the bus and three __ wait at the stop.',
    options: ['womans', 'woman', 'women'],
    answer: 2,
    rule: 'plural',
    whyWrong: [
      '`womans` adds -s; the plural is `women`.',
      '`woman` is the singular; `three` needs the plural.',
      '',
    ],
  },

  // Articles. The sound of the next word decides `a` or `an`; whether anything
  // has made the noun definite decides `the` against the other two.
  {
    id: 'article-01',
    point: 'article',
    level: 'a2',
    prompt: 'There is __ old church in our village.',
    options: ['a', 'an', '—'],
    answer: 1,
    rule: 'article',
    whyWrong: [
      '`a` cannot come before a vowel sound like `old`.',
      '',
      '`There is old church` is not English; a count noun needs an article.',
    ],
  },
  {
    id: 'article-02',
    point: 'article',
    level: 'a2',
    prompt: 'I saw __ big dog in the park.',
    options: ['an', '—', 'a'],
    answer: 2,
    rule: 'article',
    whyWrong: [
      '`an` cannot come before the consonant sound `big`.',
      '`I saw big dog` is not English; a count noun needs an article.',
      '',
    ],
  },
  {
    id: 'article-03',
    point: 'article',
    level: 'a2',
    prompt: 'Sam was __ first person to cross that line.',
    options: ['the', 'a', 'an'],
    answer: 0,
    rule: 'article',
    whyWrong: [
      '',
      '`a first person` is not English; an ordinal needs `the`.',
      '`an` cannot come before `first`.',
    ],
  },
  {
    id: 'article-04',
    point: 'article',
    level: 'a2',
    prompt: 'We waited for __ hour at the bus stop.',
    options: ['a', 'an', '—'],
    answer: 1,
    rule: 'article',
    whyWrong: [
      '`hour` begins with a vowel sound, so not `a`.',
      '',
      '`We waited for hour` is not English; a count noun needs an article.',
    ],
  },
  {
    id: 'article-05',
    point: 'article',
    level: 'a2',
    prompt: 'He is reading __ book about dinosaurs.',
    options: ['an', '—', 'a'],
    answer: 2,
    rule: 'article',
    whyWrong: [
      '`an` cannot come before the consonant sound `book`.',
      '`He is reading book` is not English; a count noun needs an article.',
      '',
    ],
  },
  {
    id: 'article-06',
    point: 'article',
    level: 'a2',
    prompt: 'My mum has __ same bag as me.',
    options: ['the', 'a', 'an'],
    answer: 0,
    rule: 'article',
    whyWrong: [
      '',
      '`same` needs `the`; `a same bag` is not English.',
      '`an` cannot come before `same`.',
    ],
  },

  // Quantifiers. Polarity decides `some` against `any`, countability decides
  // `much` against `many`, and each prompt carries both cues.
  {
    id: 'quant-01',
    point: 'quant',
    level: 'a2',
    prompt: 'How __ sugar do you want in your tea?',
    options: ['many', 'a few', 'much'],
    answer: 2,
    rule: 'quant',
    whyWrong: [
      '`many` needs a plural noun like `eggs`.',
      '`a few` needs a plural noun like `eggs`.',
      '',
    ],
  },
  {
    id: 'quant-02',
    point: 'quant',
    level: 'a2',
    prompt: 'How __ eggs do we need for the cake?',
    options: ['many', 'much', 'a little'],
    answer: 0,
    rule: 'quant',
    whyWrong: [
      '',
      '`much` needs an uncountable noun like `sugar`.',
      '`a little` needs an uncountable noun like `sugar`.',
    ],
  },
  {
    id: 'quant-03',
    point: 'quant',
    level: 'a2',
    prompt: "There isn't __ milk left in the fridge.",
    options: ['many', 'any', 'few'],
    answer: 1,
    rule: 'quant',
    whyWrong: [
      '`many` needs a plural noun like `eggs`.',
      '',
      '`few` needs a plural noun like `eggs`.',
    ],
  },
  {
    id: 'quant-04',
    point: 'quant',
    level: 'a2',
    prompt: "There aren't __ chairs in the classroom.",
    options: ['much', 'a little', 'any'],
    answer: 2,
    rule: 'quant',
    whyWrong: [
      '`much` needs an uncountable noun like `milk`.',
      '`a little` needs an uncountable noun like `milk`.',
      '',
    ],
  },
  {
    id: 'quant-05',
    point: 'quant',
    level: 'a2',
    prompt: 'We need __ bread for the sandwiches.',
    options: ['some', 'many', 'few'],
    answer: 0,
    rule: 'quant',
    whyWrong: [
      '',
      '`many` needs a plural noun like `eggs`.',
      '`few` needs a plural noun like `eggs`.',
    ],
  },
  {
    id: 'quant-06',
    point: 'quant',
    level: 'a2',
    prompt: 'She bought __ apples at the market.',
    options: ['much', 'some', 'a little'],
    answer: 1,
    rule: 'quant',
    whyWrong: [
      '`much` needs an uncountable noun like `bread`.',
      '',
      '`a little` needs an uncountable noun like `bread`.',
    ],
  },

  // Prepositions of time. The shape of the expression after the gap decides.
  {
    id: 'prepTime-01',
    point: 'prepTime',
    level: 'a2',
    prompt: "The film starts __ eight o'clock.",
    options: ['at', 'on', 'in'],
    answer: 0,
    rule: 'prepTime',
    whyWrong: [
      '',
      '`on` takes a day or a date, not a clock time.',
      '`in` takes a month, a year or a part of the day.',
    ],
  },
  {
    id: 'prepTime-02',
    point: 'prepTime',
    level: 'a2',
    prompt: 'My birthday is __ 12 May.',
    options: ['in', 'at', 'on'],
    answer: 2,
    rule: 'prepTime',
    whyWrong: [
      '`in` takes a month on its own, not a date.',
      '`at` takes a clock time, not a date.',
      '',
    ],
  },
  {
    id: 'prepTime-03',
    point: 'prepTime',
    level: 'a2',
    prompt: 'We go swimming __ summer.',
    options: ['on', 'in', 'at'],
    answer: 1,
    rule: 'prepTime',
    whyWrong: ['`on` takes a day or a date.', '', '`at` takes a clock time.'],
  },
  {
    id: 'prepTime-04',
    point: 'prepTime',
    level: 'a2',
    prompt: 'We have lunch __ noon.',
    options: ['at', 'in', 'on'],
    answer: 0,
    rule: 'prepTime',
    whyWrong: [
      '',
      '`in` takes a month, a year or a part of the day.',
      '`on` takes a day or a date.',
    ],
  },
  {
    id: 'prepTime-05',
    point: 'prepTime',
    level: 'a2',
    prompt: 'My grandad was born __ 1952.',
    options: ['on', 'at', 'in'],
    answer: 2,
    rule: 'prepTime',
    whyWrong: ['`on` takes a day or a date.', '`at` takes a clock time.', ''],
  },
  {
    id: 'prepTime-06',
    point: 'prepTime',
    level: 'a2',
    prompt: 'We have football __ Saturday morning.',
    options: ['in', 'on', 'at'],
    answer: 1,
    rule: 'prepTime',
    whyWrong: [
      '`in` takes `the morning` alone, not `Saturday morning`.',
      '',
      '`at` takes a clock time.',
    ],
  },

  // Prepositions of place. The complement's class decides, and each complement
  // is chosen so only one preposition is possible rather than merely better.
  {
    id: 'prepPlace-01',
    point: 'prepPlace',
    level: 'a2',
    prompt: 'My cousin lives __ London.',
    options: ['at', 'in', 'on'],
    answer: 1,
    rule: 'prepPlace',
    whyWrong: [
      '`at` takes a meeting place, not a city.',
      '',
      '`on` takes a surface, a floor or a side.',
    ],
  },
  {
    id: 'prepPlace-02',
    point: 'prepPlace',
    level: 'a2',
    prompt: 'The party is __ 14 Green Road.',
    options: ['at', 'in', 'on'],
    answer: 0,
    rule: 'prepPlace',
    whyWrong: [
      '',
      '`in` needs a space you can go inside, like a house.',
      '`on` takes a surface, a floor or a side.',
    ],
  },
  {
    id: 'prepPlace-03',
    point: 'prepPlace',
    level: 'a2',
    prompt: 'Our flat is __ the third floor.',
    options: ['in', 'at', 'on'],
    answer: 2,
    rule: 'prepPlace',
    whyWrong: [
      '`in` needs a space you can go inside.',
      '`at` takes a meeting place.',
      '',
    ],
  },
  {
    id: 'prepPlace-04',
    point: 'prepPlace',
    level: 'a2',
    prompt: 'The bus stop is __ the left, next to the shop.',
    options: ['in', 'on', 'at'],
    answer: 1,
    rule: 'prepPlace',
    whyWrong: [
      '`in` needs a space you can go inside.',
      '',
      '`at` takes a meeting place, and this is a direction.',
    ],
  },
  {
    id: 'prepPlace-05',
    point: 'prepPlace',
    level: 'a2',
    prompt: 'The children are playing __ the kitchen.',
    options: ['in', 'on', 'at'],
    answer: 0,
    rule: 'prepPlace',
    whyWrong: [
      '',
      '`on` takes a surface, a floor or a side.',
      '`at` takes a meeting place.',
    ],
  },
  {
    id: 'prepPlace-06',
    point: 'prepPlace',
    level: 'a2',
    prompt: 'I will meet you __ the bus stop after lunch.',
    options: ['in', 'on', 'at'],
    answer: 2,
    rule: 'prepPlace',
    whyWrong: [
      '`in` needs a space you can go inside.',
      '`on` takes a surface, a floor or a side.',
      '',
    ],
  },

  // Past simple. A finished time adverbial or a second past clause locks the
  // tense, and the distractors are the base form and the participle.
  {
    id: 'pastSimple-01',
    point: 'pastSimple',
    level: 'a2',
    prompt: 'She __ to Italy in 2019.',
    options: ['go', 'gone', 'went'],
    answer: 2,
    rule: 'pastSimple',
    whyWrong: [
      '`go` is the base form; a past sentence needs `went`.',
      '`gone` needs `has` or `have` in front of it.',
      '',
    ],
  },
  {
    id: 'pastSimple-02',
    point: 'pastSimple',
    level: 'a2',
    prompt: 'He __ his leg when he fell off his bike.',
    options: ['break', 'broke', 'broken'],
    answer: 1,
    rule: 'pastSimple',
    whyWrong: [
      '`break` is the base form; this sentence is in the past.',
      '',
      '`broken` needs `has` or `have` in front of it.',
    ],
  },
  {
    id: 'pastSimple-03',
    point: 'pastSimple',
    level: 'a2',
    prompt: 'We __ pizza at the restaurant yesterday.',
    options: ['ate', 'eat', 'eaten'],
    answer: 0,
    rule: 'pastSimple',
    whyWrong: [
      '',
      '`eat` is the base form; this sentence is in the past.',
      '`eaten` needs `has` or `have` in front of it.',
    ],
  },
  {
    id: 'pastSimple-04',
    point: 'pastSimple',
    level: 'a2',
    prompt: 'She __ a beautiful song at the concert last week.',
    options: ['sing', 'sung', 'sang'],
    answer: 2,
    rule: 'pastSimple',
    whyWrong: [
      '`sing` is the base form; this sentence is in the past.',
      '`sung` needs `has` or `have` in front of it.',
      '',
    ],
  },
  {
    id: 'pastSimple-05',
    point: 'pastSimple',
    level: 'a2',
    prompt: 'Dad __ some bread on his way home this morning.',
    options: ['buyed', 'bought', 'buy'],
    answer: 1,
    rule: 'pastSimple',
    whyWrong: [
      '`buyed` is not a word; the past of `buy` is `bought`.',
      '',
      '`buy` is the base form; `this morning` is the past.',
    ],
  },
  {
    id: 'pastSimple-06',
    point: 'pastSimple',
    level: 'a2',
    prompt: 'I __ a big fish in the lake last summer.',
    options: ['saw', 'see', 'seen'],
    answer: 0,
    rule: 'pastSimple',
    whyWrong: [
      '',
      '`see` is the base form; this sentence is in the past.',
      '`seen` needs `has` or `have` in front of it.',
    ],
  },

  // Comparatives and superlatives. `than` needs a comparative, a superlative
  // cue needs the superlative, and a form the adjective table lacks never wins.
  {
    id: 'compare-01',
    point: 'compare',
    level: 'a2',
    prompt: 'My brother is __ than me.',
    options: ['taller', 'tallest', 'more tall'],
    answer: 0,
    rule: 'compare',
    whyWrong: [
      '',
      '`tallest` is a superlative and cannot take `than`.',
      '`more tall` is not a form of a one syllable adjective.',
    ],
  },
  {
    id: 'compare-02',
    point: 'compare',
    level: 'a2',
    prompt: 'That was the __ film I have ever seen.',
    options: ['better', 'best', 'goodest'],
    answer: 1,
    rule: 'compare',
    whyWrong: [
      '`better` compares two; `the ... ever` needs the superlative.',
      '',
      '`goodest` is not a word.',
    ],
  },
  {
    id: 'compare-03',
    point: 'compare',
    level: 'a2',
    prompt: 'This book is __ than the last one.',
    options: ['interestinger', 'most interesting', 'more interesting'],
    answer: 2,
    rule: 'compare',
    whyWrong: [
      '`interestinger` is not a word; long adjectives take `more`.',
      '`most interesting` is a superlative and cannot take `than`.',
      '',
    ],
  },
  {
    id: 'compare-04',
    point: 'compare',
    level: 'a2',
    prompt: 'She looks __ than she did yesterday.',
    options: ['happyer', 'happiest', 'happier'],
    answer: 2,
    rule: 'compare',
    whyWrong: [
      '`happyer` keeps the -y where it must become -i.',
      '`happiest` is a superlative and cannot take `than`.',
      '',
    ],
  },
  {
    id: 'compare-05',
    point: 'compare',
    level: 'a2',
    prompt: 'That is the __ ice cream in the world.',
    options: ['biggest', 'bigger', 'most big'],
    answer: 0,
    rule: 'compare',
    whyWrong: [
      '',
      '`bigger` compares two; `in the world` needs the superlative.',
      '`most big` is not a form of a one syllable adjective.',
    ],
  },
  {
    id: 'compare-06',
    point: 'compare',
    level: 'a2',
    prompt: 'Her drawing is __ than mine.',
    options: ['beautifuler', 'more beautiful', 'most beautiful'],
    answer: 1,
    rule: 'compare',
    whyWrong: [
      '`beautifuler` is not a word; long adjectives take `more`.',
      '',
      '`most beautiful` is a superlative and cannot take `than`.',
    ],
  },

  // Perfect markers. The auxiliary sits before the gap and the marker's own
  // polarity requirement does the deciding.
  {
    id: 'perfectMarkers-01',
    point: 'perfectMarkers',
    level: 'a2',
    prompt: 'She has __ finished her lunch, so she can play now.',
    options: ['yet', 'already', 'ago'],
    answer: 1,
    rule: 'perfectMarkers',
    whyWrong: [
      '`yet` belongs in a negative or a question.',
      '',
      '`ago` measures back from now and takes the past simple.',
    ],
  },
  {
    id: 'perfectMarkers-02',
    point: 'perfectMarkers',
    level: 'a2',
    prompt: 'He has __ eaten sushi, but he would like to try it.',
    options: ['ever', 'ago', 'never'],
    answer: 2,
    rule: 'perfectMarkers',
    whyWrong: [
      '`ever` needs a question like `Have you ever ...?`.',
      '`ago` measures back from now and takes the past simple.',
      '',
    ],
  },
  {
    id: 'perfectMarkers-03',
    point: 'perfectMarkers',
    level: 'a2',
    prompt: 'The postman has __ brought a parcel for us.',
    options: ['just', 'yet', 'ago'],
    answer: 0,
    rule: 'perfectMarkers',
    whyWrong: [
      '',
      '`yet` belongs in a negative or a question.',
      '`ago` measures back from now and takes the past simple.',
    ],
  },
  {
    id: 'perfectMarkers-04',
    point: 'perfectMarkers',
    level: 'a2',
    prompt: 'We have __ seen that film twice, so let us choose another.',
    options: ['already', 'ever', 'ago'],
    answer: 0,
    rule: 'perfectMarkers',
    whyWrong: [
      '',
      '`ever` needs a question like `Have you ever ...?`.',
      '`ago` measures back from now and takes the past simple.',
    ],
  },
  {
    id: 'perfectMarkers-05',
    point: 'perfectMarkers',
    level: 'a2',
    prompt: 'My little brother has __ ridden a bike without help.',
    options: ['ever', 'never', 'ago'],
    answer: 1,
    rule: 'perfectMarkers',
    whyWrong: [
      '`ever` needs a question like `Have you ever ...?`.',
      '',
      '`ago` measures back from now and takes the past simple.',
    ],
  },
  {
    id: 'perfectMarkers-06',
    point: 'perfectMarkers',
    level: 'a2',
    prompt: 'Mum has __ come home from work.',
    options: ['yet', 'ago', 'just'],
    answer: 2,
    rule: 'perfectMarkers',
    whyWrong: [
      '`yet` belongs in a negative or a question.',
      '`ago` measures back from now and takes the past simple.',
      '',
    ],
  },

  // The simple passive. `be` agrees with the subject and with the time cue, and
  // the second word has to be a past participle rather than a past form.
  {
    id: 'passive-01',
    point: 'passive',
    level: 'b1',
    prompt: 'This bridge __ in 1998.',
    options: ['is built', 'was build', 'was built'],
    answer: 2,
    rule: 'passive',
    whyWrong: [
      '`in 1998` is past, so the present `is built` is wrong.',
      '`was build` needs the participle `built`.',
      '',
    ],
  },
  {
    id: 'passive-02',
    point: 'passive',
    level: 'b1',
    prompt: 'English __ in more than fifty countries.',
    options: ['is spoken', 'speaks', 'is speaking'],
    answer: 0,
    rule: 'passive',
    whyWrong: [
      '',
      '`speaks` is active; English does not speak anything.',
      '`is speaking` is active; `speaking` is not a participle.',
    ],
  },
  {
    id: 'passive-03',
    point: 'passive',
    level: 'b1',
    prompt: 'Three new houses __ in our street last year.',
    options: ['was built', 'were built', 'was build'],
    answer: 1,
    rule: 'passive',
    whyWrong: [
      '`houses` is plural, so it needs `were`, not `was`.',
      '',
      '`was build` needs the participle `built`.',
    ],
  },
  {
    id: 'passive-04',
    point: 'passive',
    level: 'b1',
    prompt: 'These cakes __ by my grandma every Sunday.',
    options: ['is made', 'are made', 'make'],
    answer: 1,
    rule: 'passive',
    whyWrong: [
      '`cakes` is plural, so it needs `are`, not `is`.',
      '',
      '`make` is active; the cakes do not make anything.',
    ],
  },
  {
    id: 'passive-05',
    point: 'passive',
    level: 'b1',
    prompt: 'The last piece of cake __ by my brother.',
    options: ['ate', 'was ate', 'was eaten'],
    answer: 2,
    rule: 'passive',
    whyWrong: [
      '`ate` is active; the cake does not eat anything.',
      '`was ate` needs the participle `eaten`.',
      '',
    ],
  },
  {
    id: 'passive-06',
    point: 'passive',
    level: 'b1',
    prompt: 'These games __ on the playground every break.',
    options: ['are played', 'is played', 'play'],
    answer: 0,
    rule: 'passive',
    whyWrong: [
      '',
      '`is played` does not agree with the plural `games`.',
      '`play` is active; the games do not play anything.',
    ],
  },

  // Present perfect against past simple. A finished time forbids the perfect,
  // and `since` or `ever` forbids the past simple.
  {
    id: 'perfectVsPast-01',
    point: 'perfectVsPast',
    level: 'b1',
    prompt: 'I __ my keys yesterday, so I cannot get in.',
    options: ['lost', 'have lost', 'lose'],
    answer: 0,
    rule: 'perfectVsPast',
    whyWrong: [
      '',
      '`have lost` is the present perfect, which `yesterday` forbids.',
      '`lose` is the base form; this sentence is in the past.',
    ],
  },
  {
    id: 'perfectVsPast-02',
    point: 'perfectVsPast',
    level: 'b1',
    prompt: 'We __ that film last week at the cinema.',
    options: ['have seen', 'saw', 'see'],
    answer: 1,
    rule: 'perfectVsPast',
    whyWrong: [
      '`have seen` is the present perfect, which `last week` forbids.',
      '',
      '`see` is the base form; this sentence is in the past.',
    ],
  },
  {
    id: 'perfectVsPast-03',
    point: 'perfectVsPast',
    level: 'b1',
    prompt: 'She __ her grandma since Friday.',
    options: ['visited', 'visits', 'has visited'],
    answer: 2,
    rule: 'perfectVsPast',
    whyWrong: [
      '`visited` is the past simple, which `since` forbids.',
      '`visits` is the present simple, which `since` forbids.',
      '',
    ],
  },
  {
    id: 'perfectVsPast-04',
    point: 'perfectVsPast',
    level: 'b1',
    prompt: 'They __ to Spain for a holiday in 2019.',
    options: ['have gone', 'went', 'go'],
    answer: 1,
    rule: 'perfectVsPast',
    whyWrong: [
      '`have gone` is the present perfect, which `in 2019` forbids.',
      '',
      '`go` is the base form; this sentence is in the past.',
    ],
  },
  {
    id: 'perfectVsPast-05',
    point: 'perfectVsPast',
    level: 'b1',
    prompt: 'Have you ever __ sushi?',
    options: ['ate', 'eat', 'eaten'],
    answer: 2,
    rule: 'perfectVsPast',
    whyWrong: [
      '`ate` is the past simple and cannot follow `have`.',
      '`eat` is the base form and cannot follow `have`.',
      '',
    ],
  },
  {
    id: 'perfectVsPast-06',
    point: 'perfectVsPast',
    level: 'b1',
    prompt: 'She __ in this house since 2015.',
    options: ['has lived', 'lived', 'lives'],
    answer: 0,
    rule: 'perfectVsPast',
    whyWrong: [
      '',
      '`lived` is the past simple, which `since` forbids.',
      '`lives` is the present simple, which `since` forbids.',
    ],
  },

  // Past perfect. Another past form in the sentence marks the later event, so
  // the gap takes `had` plus the participle.
  {
    id: 'pastPerfect-01',
    point: 'pastPerfect',
    level: 'b1',
    prompt: 'When we reached the cinema, the film __.',
    options: ['has started', 'had started', 'starts'],
    answer: 1,
    rule: 'pastPerfect',
    whyWrong: [
      '`has started` is present perfect in a past story.',
      '',
      '`starts` is present; both events are in the past.',
    ],
  },
  {
    id: 'pastPerfect-02',
    point: 'pastPerfect',
    level: 'b1',
    prompt: 'She told me she __ the book a year before.',
    options: ['had read', 'has read', 'reads'],
    answer: 0,
    rule: 'pastPerfect',
    whyWrong: [
      '',
      '`has read` is present perfect and cannot sit in a past story.',
      '`reads` is present; both events are in the past.',
    ],
  },
  {
    id: 'pastPerfect-03',
    point: 'pastPerfect',
    level: 'b1',
    prompt: 'By the time Mum came home, we __ our dinner.',
    options: ['have finished', 'finishes', 'had finished'],
    answer: 2,
    rule: 'pastPerfect',
    whyWrong: [
      '`have finished` is present perfect in a past story.',
      '`finishes` is present; both events are in the past.',
      '',
    ],
  },
  {
    id: 'pastPerfect-04',
    point: 'pastPerfect',
    level: 'b1',
    prompt: 'When we arrived at the station, the train __.',
    options: ['has left', 'leaves', 'had left'],
    answer: 2,
    rule: 'pastPerfect',
    whyWrong: [
      '`has left` is present perfect in a past story.',
      '`leaves` is present; both events are in the past.',
      '',
    ],
  },
  {
    id: 'pastPerfect-05',
    point: 'pastPerfect',
    level: 'b1',
    prompt: 'The film __ before we arrived at the cinema.',
    options: ['has finished', 'had finished', 'finishes'],
    answer: 1,
    rule: 'pastPerfect',
    whyWrong: [
      '`has finished` is present perfect in a past story.',
      '',
      '`finishes` is present; both events are in the past.',
    ],
  },
  {
    id: 'pastPerfect-06',
    point: 'pastPerfect',
    level: 'b1',
    prompt: 'She __ her lunch before her friends came.',
    options: ['had eaten', 'has eaten', 'eats'],
    answer: 0,
    rule: 'pastPerfect',
    whyWrong: [
      '',
      '`has eaten` is present perfect and cannot sit in a past story.',
      '`eats` is present; both events are in the past.',
    ],
  },

  // The second conditional. `would` in the main clause forces a past form in
  // the `if` clause; a past `if` clause forces `would` plus the base verb.
  {
    id: 'cond2-01',
    point: 'cond2',
    level: 'b1',
    prompt: 'If I __ rich, I would travel the world.',
    options: ['am', 'will be', 'were'],
    answer: 2,
    rule: 'cond2',
    whyWrong: [
      '`am` is present and cannot go with `would`.',
      '`will be` is future and cannot go with `would`.',
      '',
    ],
  },
  {
    id: 'cond2-02',
    point: 'cond2',
    level: 'b1',
    prompt: 'If she were taller, she __ play basketball.',
    options: ['would', 'will', 'would have'],
    answer: 0,
    rule: 'cond2',
    whyWrong: [
      '',
      '`will` cannot go with the unreal `were`.',
      '`would have` needs a participle, and `play` is not one.',
    ],
  },
  {
    id: 'cond2-03',
    point: 'cond2',
    level: 'b1',
    prompt: 'If I __ the answer, I would tell you.',
    options: ['know', 'knew', 'will know'],
    answer: 1,
    rule: 'cond2',
    whyWrong: [
      '`know` is present and cannot go with `would`.',
      '',
      '`will know` is future and cannot go with `would`.',
    ],
  },
  {
    id: 'cond2-04',
    point: 'cond2',
    level: 'b1',
    prompt: 'If the weather were warmer, we __ eat outside.',
    options: ['would', 'will', 'would have'],
    answer: 0,
    rule: 'cond2',
    whyWrong: [
      '',
      '`will` cannot go with the unreal `were`.',
      '`would have` needs a participle, and `eat` is not one.',
    ],
  },
  {
    id: 'cond2-05',
    point: 'cond2',
    level: 'b1',
    prompt: 'If we __ more time, we would visit the museum.',
    options: ['have', 'will have', 'had'],
    answer: 2,
    rule: 'cond2',
    whyWrong: [
      '`have` is present and cannot go with `would`.',
      '`will have` is future and cannot go with `would`.',
      '',
    ],
  },
  {
    id: 'cond2-06',
    point: 'cond2',
    level: 'b1',
    prompt: 'If I __ fly, I would visit my cousins every week.',
    options: ['can', 'could', 'will'],
    answer: 1,
    rule: 'cond2',
    whyWrong: [
      '`can` is present and cannot go with `would`.',
      '',
      '`will` is future and cannot go with `would`.',
    ],
  },

  // Reported speech. `asked` takes `if`, a past frame takes `had` plus the
  // participle, and a past `when` clause takes a backshifted modal.
  {
    id: 'reported-01',
    point: 'reported',
    level: 'b1',
    prompt: 'My teacher asked me __ I had done my homework.',
    options: ['if', 'that', 'do'],
    answer: 0,
    rule: 'reported',
    whyWrong: [
      '',
      '`asked me that` reports a statement, not a question.',
      '`do` cannot join the question to the report.',
    ],
  },
  {
    id: 'reported-02',
    point: 'reported',
    level: 'b1',
    prompt: 'He said he __ swim when he was five.',
    options: ['can', 'could', 'will'],
    answer: 1,
    rule: 'reported',
    whyWrong: [
      '`can` is present and clashes with `when he was five`.',
      '',
      '`will` is future and clashes with `when he was five`.',
    ],
  },
  {
    id: 'reported-03',
    point: 'reported',
    level: 'b1',
    prompt: 'She told me she __ the film the week before.',
    options: ['has seen', 'sees', 'had seen'],
    answer: 2,
    rule: 'reported',
    whyWrong: [
      '`has seen` is present perfect, which `the week before` forbids.',
      '`sees` is present, and the report is in the past.',
      '',
    ],
  },
  {
    id: 'reported-04',
    point: 'reported',
    level: 'b1',
    prompt: 'He said he __ his homework two hours earlier.',
    options: ['has finished', 'finishes', 'had finished'],
    answer: 2,
    rule: 'reported',
    whyWrong: [
      '`has finished` is present perfect, which `two hours earlier` forbids.',
      '`finishes` is present, and the report is in the past.',
      '',
    ],
  },
  {
    id: 'reported-05',
    point: 'reported',
    level: 'b1',
    prompt: 'My friend asked me __ I had seen her keys.',
    options: ['if', 'that', 'do'],
    answer: 0,
    rule: 'reported',
    whyWrong: [
      '',
      '`asked me that` reports a statement, not a question.',
      '`do` cannot join the question to the report.',
    ],
  },
  {
    id: 'reported-06',
    point: 'reported',
    level: 'b1',
    prompt: 'She said she __ play the piano when she was six.',
    options: ['can', 'could', 'will'],
    answer: 1,
    rule: 'reported',
    whyWrong: [
      '`can` is present and clashes with `when she was six`.',
      '',
      '`will` is future and clashes with `when she was six`.',
    ],
  },

  // Linkers. What follows the gap decides: a finite clause takes `although` or
  // `because`, a noun phrase takes `despite` or `because of`. The options never
  // offer two linkers of the same kind, because two would both be grammatical.
  {
    id: 'connector-01',
    point: 'connector',
    level: 'b1',
    prompt: '__ it was raining, we went for a long walk.',
    options: ['Despite', 'Although', 'Because of'],
    answer: 1,
    rule: 'connector',
    whyWrong: [
      '`despite` needs a noun like `the rain`, not a clause.',
      '',
      '`because of` needs a noun, not a clause.',
    ],
  },
  {
    id: 'connector-02',
    point: 'connector',
    level: 'b1',
    prompt: '__ the heavy rain, we went for a long walk.',
    options: ['Although', 'Because', 'Despite'],
    answer: 2,
    rule: 'connector',
    whyWrong: [
      '`although` needs a clause with a verb.',
      '`because` needs a clause with a verb.',
      '',
    ],
  },
  {
    id: 'connector-03',
    point: 'connector',
    level: 'b1',
    prompt: '__ she was tired, she went to bed early.',
    options: ['Because', 'Despite', 'Because of'],
    answer: 0,
    rule: 'connector',
    whyWrong: [
      '',
      '`despite` needs a noun, not a clause.',
      '`because of` needs a noun, not a clause.',
    ],
  },
  {
    id: 'connector-04',
    point: 'connector',
    level: 'b1',
    prompt: '__ the terrible weather, the match was cancelled.',
    options: ['Because of', 'Although', 'Because'],
    answer: 0,
    rule: 'connector',
    whyWrong: [
      '',
      '`although` needs a clause with a verb.',
      '`because` needs a clause with a verb.',
    ],
  },
  {
    id: 'connector-05',
    point: 'connector',
    level: 'b1',
    prompt: '__ it was cold, she did not bring a coat.',
    options: ['In spite of', 'Although', 'Because of'],
    answer: 1,
    rule: 'connector',
    whyWrong: [
      '`in spite of` needs a noun, not a clause.',
      '',
      '`because of` needs a noun, not a clause.',
    ],
  },
  {
    id: 'connector-06',
    point: 'connector',
    level: 'b1',
    prompt: '__ her best efforts, she missed the last bus.',
    options: ['Although', 'Because', 'Despite'],
    answer: 2,
    rule: 'connector',
    whyWrong: [
      '`although` needs a clause with a verb.',
      '`because` needs a clause with a verb.',
      '',
    ],
  },

  // When something was going on at a past moment: `was` or `were` plus the -ing
  // word, agreeing with the subject right before the gap, in a sentence that
  // carries a finished time.
  {
    id: 'pastContinuous-01',
    point: 'pastContinuous',
    level: 'a2',
    prompt: "At eight o'clock last night the children __ their homework.",
    options: ['were doing', 'was doing', 'are doing'],
    answer: 0,
    rule: 'pastContinuous',
    whyWrong: [
      '',
      '`was` does not agree with `the children`; more than one takes `were`.',
      '`are doing` is about now, but `last night` is finished.',
    ],
  },
  {
    id: 'pastContinuous-02',
    point: 'pastContinuous',
    level: 'a2',
    prompt: 'Last Saturday my aunt __ a cake in the kitchen.',
    options: ['is making', 'was making', 'were making'],
    answer: 1,
    rule: 'pastContinuous',
    whyWrong: [
      '`is making` is about now, but `last Saturday` is finished.',
      '',
      '`my aunt` is one person, so `were` does not agree.',
    ],
  },
  {
    id: 'pastContinuous-03',
    point: 'pastContinuous',
    level: 'a2',
    prompt: "At ten o'clock last night we __ ready for the school trip.",
    options: ['was getting', 'is getting', 'were getting'],
    answer: 2,
    rule: 'pastContinuous',
    whyWrong: [
      '`we` is not one person, so `was` does not agree.',
      '`is getting` is about now, and `last night` is finished.',
      '',
    ],
  },
  {
    id: 'pastContinuous-04',
    point: 'pastContinuous',
    level: 'a2',
    prompt: 'This morning two men __ the windows of our school.',
    options: ['were washing', 'was washing', 'are washing'],
    answer: 0,
    rule: 'pastContinuous',
    whyWrong: [
      '',
      '`two men` is more than one, so `was` does not agree.',
      '`are washing` is about now, but `this morning` is finished.',
    ],
  },
  {
    id: 'pastContinuous-05',
    point: 'pastContinuous',
    level: 'a2',
    prompt: 'Yesterday afternoon the children __ their books in the garden.',
    options: ['was reading', 'were reading', 'is reading'],
    answer: 1,
    rule: 'pastContinuous',
    whyWrong: [
      '`the children` is more than one, so `was` does not agree.',
      '',
      '`is reading` happens now, not `yesterday afternoon`.',
    ],
  },
  {
    id: 'pastContinuous-06',
    point: 'pastContinuous',
    level: 'a2',
    prompt: "At nine o'clock last night my father __ the dishes after dinner.",
    options: ['were washing', 'are washing', 'was washing'],
    answer: 2,
    rule: 'pastContinuous',
    whyWrong: [
      '`my father` is one person, so `were` does not agree.',
      '`are washing` happens now, but `last night` is finished.',
      '',
    ],
  },

  // The word before the gap decides the pattern: `want` and its table take `to`
  // and the plain word, `enjoy` and its table take the -ing word, and neither
  // pattern survives after the other's cue.
  {
    id: 'verbPatterns-01',
    point: 'verbPatterns',
    level: 'a2',
    prompt: 'They want __ a new bike for the summer.',
    options: ['to buy', 'buying', 'buy'],
    answer: 0,
    rule: 'verbPatterns',
    whyWrong: [
      '',
      '`buying` follows `enjoy`, not `want`.',
      '`buy` cannot stand after `want` without `to`.',
    ],
  },
  {
    id: 'verbPatterns-02',
    point: 'verbPatterns',
    level: 'a2',
    prompt: 'My friends enjoy __ football in the park.',
    options: ['to play', 'playing', 'play'],
    answer: 1,
    rule: 'verbPatterns',
    whyWrong: [
      '`enjoy` never takes `to` and a plain word.',
      '',
      '`play` alone cannot follow `enjoy`.',
    ],
  },
  {
    id: 'verbPatterns-03',
    point: 'verbPatterns',
    level: 'a2',
    prompt: 'We hope __ my grandma next weekend.',
    options: ['visiting', 'visit', 'to visit'],
    answer: 2,
    rule: 'verbPatterns',
    whyWrong: [
      '`hope` takes `to` and the plain word, not the -ing word.',
      '`visit` needs `to` before it after `hope`.',
      '',
    ],
  },
  {
    id: 'verbPatterns-04',
    point: 'verbPatterns',
    level: 'a2',
    prompt: 'The children need __ their homework before dinner.',
    options: ['to finish', 'finishing', 'finish'],
    answer: 0,
    rule: 'verbPatterns',
    whyWrong: [
      '',
      '`finishing` follows `enjoy`, not `need`.',
      '`finish` cannot stand after `need` without `to`.',
    ],
  },
  {
    id: 'verbPatterns-05',
    point: 'verbPatterns',
    level: 'a2',
    prompt: 'I avoid __ sweets before bedtime.',
    options: ['to eat', 'eating', 'eat'],
    answer: 1,
    rule: 'verbPatterns',
    whyWrong: [
      '`avoid` never takes `to` and a plain word.',
      '',
      '`eat` alone cannot follow `avoid`.',
    ],
  },
  {
    id: 'verbPatterns-06',
    point: 'verbPatterns',
    level: 'a2',
    prompt: 'You should practise __ the piano every day.',
    options: ['to play', 'play', 'playing'],
    answer: 2,
    rule: 'verbPatterns',
    whyWrong: [
      '`practise` takes the -ing word, not `to` and a plain word.',
      '`play` alone cannot follow `practise`.',
      '',
    ],
  },

  // A short question at the end: the helper comes back, turns around, and a
  // positive first part takes a negative tag.
  {
    id: 'questionTags-01',
    point: 'questionTags',
    level: 'b1',
    prompt: 'She plays the piano, __?',
    options: ["doesn't she", "isn't she", "doesn't he"],
    answer: 0,
    rule: 'questionTags',
    whyWrong: [
      '',
      "`isn't she` needs an `is` in the first part, and there is none.",
      "`doesn't he` is about a man, and the first part is about `she`.",
    ],
  },
  {
    id: 'questionTags-02',
    point: 'questionTags',
    level: 'b1',
    prompt: 'The children like ice cream, __?',
    options: ["don't she", "don't they", "aren't they"],
    answer: 1,
    rule: 'questionTags',
    whyWrong: [
      "`don't she` is about one female person; the first part is about `children`.",
      '',
      "`aren't they` needs an `are` in the first part.",
    ],
  },
  {
    id: 'questionTags-03',
    point: 'questionTags',
    level: 'b1',
    prompt: 'She never eats breakfast, __?',
    options: ["doesn't she", "isn't she", 'does she'],
    answer: 2,
    rule: 'questionTags',
    whyWrong: [
      "The first part is already negative, so `doesn't she` cannot follow.",
      "`isn't she` needs an `is` in the first part.",
      '',
    ],
  },
  {
    id: 'questionTags-04',
    point: 'questionTags',
    level: 'b1',
    prompt: 'The baby is sleeping, __?',
    options: ["isn't it", "isn't they", "doesn't it"],
    answer: 0,
    rule: 'questionTags',
    whyWrong: [
      '',
      "`isn't they` is for more than one, and `the baby` is one `it`.",
      "`doesn't it` needs a plain word in the first part, and `is` is there.",
    ],
  },
  {
    id: 'questionTags-05',
    point: 'questionTags',
    level: 'b1',
    prompt: 'Your brother went to the zoo, __?',
    options: ["didn't she", "didn't he", "wasn't he"],
    answer: 1,
    rule: 'questionTags',
    whyWrong: [
      "`didn't she` is about a female, and `your brother` is a `he`.",
      '',
      "`wasn't he` needs a `was` in the first part.",
    ],
  },
  {
    id: 'questionTags-06',
    point: 'questionTags',
    level: 'b1',
    prompt: 'Your sister can swim, __?',
    options: ["can't he", "isn't she", "can't she"],
    answer: 2,
    rule: 'questionTags',
    whyWrong: [
      "`can't he` is about a man, and `your sister` is a `she`.",
      "`isn't she` needs an `is` in the first part.",
      '',
    ],
  },

  // A question about the past: the question word, then `did`, then the person
  // and the plain word, with a finished time in the sentence.
  {
    id: 'pastWhQuestion-01',
    point: 'pastWhQuestion',
    level: 'b1',
    prompt: 'Where __ she go last summer?',
    options: ['did', 'does', 'do'],
    answer: 0,
    rule: 'pastWhQuestion',
    whyWrong: [
      '',
      '`does` is for the present, and `last summer` is past.',
      '`do` is for the present, and `last summer` is past.',
    ],
  },
  {
    id: 'pastWhQuestion-02',
    point: 'pastWhQuestion',
    level: 'b1',
    prompt: 'Why __ he leave the party so early yesterday?',
    options: ['does', 'did', 'do'],
    answer: 1,
    rule: 'pastWhQuestion',
    whyWrong: [
      '`does` asks about now, and `yesterday` is past.',
      '',
      '`do` asks about now, and `yesterday` is past.',
    ],
  },
  {
    id: 'pastWhQuestion-03',
    point: 'pastWhQuestion',
    level: 'b1',
    prompt: 'When __ they arrive at the station last Monday?',
    options: ['does', 'do', 'did'],
    answer: 2,
    rule: 'pastWhQuestion',
    whyWrong: [
      '`does` is present; `last Monday` is over.',
      '`do` is present; `last Monday` is over.',
      '',
    ],
  },
  {
    id: 'pastWhQuestion-04',
    point: 'pastWhQuestion',
    level: 'b1',
    prompt: 'What __ you eat for breakfast this morning?',
    options: ['did', 'do', 'does'],
    answer: 0,
    rule: 'pastWhQuestion',
    whyWrong: [
      '',
      '`do` asks about the present, but breakfast is finished.',
      '`does` cannot stand before `you` here.',
    ],
  },
  {
    id: 'pastWhQuestion-05',
    point: 'pastWhQuestion',
    level: 'b1',
    prompt: 'How __ they get home after the concert last night?',
    options: ['do', 'did', 'does'],
    answer: 1,
    rule: 'pastWhQuestion',
    whyWrong: [
      '`do` is present, and `last night` is past.',
      '',
      '`does` is present, and `last night` is past.',
    ],
  },
  {
    id: 'pastWhQuestion-06',
    point: 'pastWhQuestion',
    level: 'b1',
    prompt: 'Which film __ you see at the cinema yesterday?',
    options: ['do', 'does', 'did'],
    answer: 2,
    rule: 'pastWhQuestion',
    whyWrong: [
      '`do` asks about the present, and the film was yesterday.',
      '`does` cannot stand before `you` here.',
      '',
    ],
  },

  // Still going on: `has` or `have`, `been`, the -ing word, agreeing with the
  // subject, in a sentence that says for how long.
  {
    id: 'perfectContinuous-01',
    point: 'perfectContinuous',
    level: 'b1',
    prompt: 'She __ in the garden for two hours.',
    options: ['has been working', 'have been working', 'has being working'],
    answer: 0,
    rule: 'perfectContinuous',
    whyWrong: [
      '',
      '`she` is one person, so `have` does not agree.',
      '`being` never follows `has`; the form is `been`.',
    ],
  },
  {
    id: 'perfectContinuous-02',
    point: 'perfectContinuous',
    level: 'b1',
    prompt: 'They __ football since breakfast.',
    options: ['has been playing', 'have been playing', 'have been play'],
    answer: 1,
    rule: 'perfectContinuous',
    whyWrong: [
      '`they` takes `have`, not `has`.',
      '',
      '`play` needs the -ing ending after `been`.',
    ],
  },
  {
    id: 'perfectContinuous-03',
    point: 'perfectContinuous',
    level: 'b1',
    prompt: 'I __ this book for three days.',
    options: ['has been reading', 'have being reading', 'have been reading'],
    answer: 2,
    rule: 'perfectContinuous',
    whyWrong: [
      '`I` takes `have`, not `has`.',
      '`being` never follows `have`; the form is `been`.',
      '',
    ],
  },
  {
    id: 'perfectContinuous-04',
    point: 'perfectContinuous',
    level: 'b1',
    prompt: 'The baby __ with the bricks for an hour.',
    options: ['has been playing', 'have been playing', 'has been played'],
    answer: 0,
    rule: 'perfectContinuous',
    whyWrong: [
      '',
      '`the baby` is one person, so `have` does not agree.',
      '`played` is not the -ing word `playing`.',
    ],
  },
  {
    id: 'perfectContinuous-05',
    point: 'perfectContinuous',
    level: 'b1',
    prompt: 'We __ in this house since 2015.',
    options: ['has been living', 'have been living', 'have been lived'],
    answer: 1,
    rule: 'perfectContinuous',
    whyWrong: [
      '`we` takes `have`, not `has`.',
      '',
      '`lived` is not the -ing word `living`.',
    ],
  },
  {
    id: 'perfectContinuous-06',
    point: 'perfectContinuous',
    level: 'b1',
    prompt: 'You __ that song since Monday.',
    options: ['has been singing', 'have been sing', 'have been singing'],
    answer: 2,
    rule: 'perfectContinuous',
    whyWrong: [
      '`you` takes `have`, not `has`.',
      '`sing` needs the -ing ending after `been`.',
      '',
    ],
  },

  // After a modal, the past is `have` and the third form. `should call` is
  // grammatical in other frames, so it is never one of the options here.
  {
    id: 'modalPerfect-01',
    point: 'modalPerfect',
    level: 'b1',
    prompt: 'I __ you, but my phone was dead.',
    options: ['should have told', 'should has told', 'should have tell'],
    answer: 0,
    rule: 'modalPerfect',
    whyWrong: [
      '',
      '`have` never becomes `has` after `should`.',
      '`tell` is the plain word; the third form is `told`.',
    ],
  },
  {
    id: 'modalPerfect-02',
    point: 'modalPerfect',
    level: 'b1',
    prompt: 'You __ me about the test yesterday.',
    options: ['should have tell', 'should have told', 'should has told'],
    answer: 1,
    rule: 'modalPerfect',
    whyWrong: [
      '`tell` is the plain word; the third form is `told`.',
      '',
      '`have` never becomes `has` after `should`.',
    ],
  },
  {
    id: 'modalPerfect-03',
    point: 'modalPerfect',
    level: 'b1',
    prompt: 'She __ her keys, because the door was open.',
    options: ['could has lost', 'could have lose', 'could have lost'],
    answer: 2,
    rule: 'modalPerfect',
    whyWrong: [
      '`have` never becomes `has` after `could`.',
      '`lose` is the plain word; the third form is `lost`.',
      '',
    ],
  },
  {
    id: 'modalPerfect-04',
    point: 'modalPerfect',
    level: 'b1',
    prompt: 'I __ my breakfast, but I was late for school.',
    options: ['should have eaten', 'should has eaten', 'should have eat'],
    answer: 0,
    rule: 'modalPerfect',
    whyWrong: [
      '',
      '`have` never becomes `has` after `should`.',
      '`eat` is the plain word; the third form is `eaten`.',
    ],
  },
  {
    id: 'modalPerfect-05',
    point: 'modalPerfect',
    level: 'b1',
    prompt: 'She __ the answer, but nobody told her.',
    options: ['might has known', 'might have known', 'might have know'],
    answer: 1,
    rule: 'modalPerfect',
    whyWrong: [
      '`have` never becomes `has` after `might`.',
      '',
      '`know` is the plain word; the third form is `known`.',
    ],
  },
  {
    id: 'modalPerfect-06',
    point: 'modalPerfect',
    level: 'b1',
    prompt: 'They __ the window with a ball yesterday.',
    options: ['must has broken', 'must have broke', 'must have broken'],
    answer: 2,
    rule: 'modalPerfect',
    whyWrong: [
      '`have` never becomes `has` after `must`.',
      '`broke` is the past; the third form is `broken`.',
      '',
    ],
  },
];
