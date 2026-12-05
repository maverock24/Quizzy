/**
 * The grammar item bank: eighty-four items, six for each of the fourteen
 * points, forty-eight at A2 and thirty-six at B1.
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
 * twenty-eight of the eighty-four keys, and every point holds two of each, so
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
 * or whether a second option is defensible. That pass has now run and its record
 * is in `.scratch/english-harder/review.md`, as an appendix: all eighty-four
 * items on a sheet with neutral ids, no `answer` field and rotated options, and
 * 84 of 84 keys named the same way the bank has them. It was run by an agent
 * that had already read this file, so it is a re-derivation rather than the
 * blind second reader the research asks for, and the appendix says so.
 *
 * Child-facing text does not name a grammar term. An explanation says what the
 * sentence shows ("more than one `woman` is `women`") rather than what the rule
 * is called, because a label a ten year old has not met teaches nothing.
 *
 * Pure like the rest of `services/games/`. No React, no `t()`, no storage: the
 * prompts and the explanations are English content by design.
 */

import type { GrammarItem } from './grammarRules';

/**
 * Eighty-four items in working order: the eight A2 points first, one point at a
 * time, then the six B1 points. `rule` is the point's key in `GRAMMAR_RULES`,
 * which is where the rule sentence, the two references and the declared test
 * live; `point` is the same value, kept on the record so a screen never has to
 * look anything up to know what it is showing.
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
    explanation:
      '`one child` names the singular, and `three` needs `children`.',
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
    explanation: 'For more than one `tooth` we say `teeth`, not `tooths`.',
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
    explanation: 'More than one `mouse` is `mice`.',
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
    explanation: '`sheep` is the same word for one and for many.',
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
    explanation: 'More than one `foot` is `feet`.',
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
    explanation: 'More than one `woman` is `women`.',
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
    explanation: '`old` starts with a vowel sound, so we say `an old church`.',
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
    explanation: '`big` starts with a consonant sound, so we say `a big dog`.',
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
    explanation: '`first` makes the person definite, so it takes `the`.',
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
    explanation: '`hour` starts with a vowel sound, so we say `an hour`.',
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
    explanation: '`book` starts with a consonant sound, so we say `a book`.',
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
    explanation: '`same` makes the bag definite, so it takes `the`.',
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
    explanation: '`sugar` cannot be counted, so we ask `how much`.',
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
    explanation: '`eggs` can be counted, so we ask `how many`.',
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
    explanation: "After `isn't` we use `any`: there isn't any milk.",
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
    explanation: "After `aren't` we use `any`: there aren't any chairs.",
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
    explanation:
      '`bread` cannot be counted, so `some` fits and `many` does not.',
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
    explanation: '`apples` can be counted, so `some` fits and `much` does not.',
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
    explanation: "A clock time takes `at`: at eight o'clock.",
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
    explanation: 'A date takes `on`: on 12 May.',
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
    explanation: 'A season takes `in`: in summer.',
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
    explanation: '`noon` is a point in the day, so it takes `at`.',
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
    explanation: 'A year takes `in`: in 1952.',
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
    explanation: 'A day with its part of the day takes `on`.',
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
    explanation: 'A city takes `in`: in London.',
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
    explanation: 'An address with a number takes `at`.',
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
    explanation: 'A floor takes `on`: on the third floor.',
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
    explanation: 'A side takes `on`: on the left.',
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
    explanation: 'A kitchen is a space you go inside, so it takes `in`.',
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
    explanation: 'A bus stop is a place to meet, so it takes `at`.',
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
    explanation: '`in 2019` is finished time, so the past form `went`.',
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
    explanation: '`break` is irregular: break, broke, broken.',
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
    explanation: '`yesterday` is finished time, so the past form `ate`.',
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
    explanation:
      '`sing` is irregular: sing, sang, sung, and `last week` is past.',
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
    explanation: '`buy` is irregular: buy, bought, bought.',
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
    explanation:
      '`see` is irregular: see, saw, seen, and `last summer` is past.',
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
    explanation: 'A short adjective adds -er with `than`: taller than.',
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
    explanation: '`good` is irregular: good, better, best.',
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
    explanation: 'A long adjective takes `more` with `than`.',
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
    explanation: '`happy` changes -y to -i before -er: happier.',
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
    explanation: 'A one syllable adjective takes -est with `the`.',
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
    explanation: 'A long adjective takes `more` with `than`.',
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
    explanation: 'A positive perfect takes `already` before the participle.',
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
    explanation: '`never` goes before the participle in a positive statement.',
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
    explanation: '`just` sits before the participle in a positive perfect.',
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
    explanation: 'A positive perfect takes `already` before the participle.',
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
    explanation: '`never` goes before the participle in a positive statement.',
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
    explanation: '`just` sits before the participle in a positive perfect.',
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
    explanation:
      'The bridge cannot build, so the action is done to it: `was built`.',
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
    explanation: 'People speak English, so English `is spoken`.',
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
    explanation: '`houses` is plural and `last year` is past, so `were built`.',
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
    explanation: '`cakes` is more than one, so `are made`, not `is made`.',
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
    explanation:
      'The cake cannot eat, so the eating is done to it: `was eaten`.',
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
    explanation: '`games` is more than one, so `are played`, not `is played`.',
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
    explanation: '`yesterday` is over and done, so `lost`, not `have lost`.',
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
    explanation: '`last week` is over and done, so `saw`, not `have seen`.',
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
    explanation:
      '`since Friday` still reaches today, so `has visited`, not `visited`.',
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
    explanation: '`in 2019` is over and done, so `went`, not `have gone`.',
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
    explanation: '`have` takes the third form of `eat`, which is `eaten`.',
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
    explanation:
      '`since 2015` still reaches today, so `has lived`, not `lived`.',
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
    explanation: 'The film started before we reached it, so `had started`.',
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
    explanation: 'The reading came first, so `had` plus the participle `read`.',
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
    explanation: 'Our dinner came before Mum came home, so `had finished`.',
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
    explanation: 'The train left before we arrived, so `had left`.',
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
    explanation: 'The film finished before we arrived, so `had finished`.',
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
    explanation: 'She ate before her friends came, so `had eaten`.',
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
    explanation: '`would` in the other half needs the past form `were`.',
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
    explanation: '`were` is not real, so the other half takes `would`.',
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
    explanation: '`would` in the other half needs the past form `knew`.',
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
    explanation: '`were` is not real, so the other half takes `would`.',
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
    explanation: '`would` in the other half needs the past form `had`.',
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
    explanation: '`would` in the other half needs the past form `could`.',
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
    explanation: 'A reported yes or no question takes `asked ... if`.',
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
    explanation:
      '`when he was five` is past, so the reported modal is `could`.',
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
    explanation: '`the week before` is past, so the report takes `had seen`.',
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
    explanation:
      '`two hours earlier` is past, so the report takes `had finished`.',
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
    explanation: 'A reported yes or no question takes `asked ... if`.',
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
    explanation:
      '`when she was six` is past, so the reported modal is `could`.',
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
    explanation: '`it was raining` is a clause, so it takes `although`.',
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
    explanation: '`the heavy rain` is a noun, so it takes `despite`.',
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
    explanation: '`she was tired` is a clause, so it takes `because`.',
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
    explanation: '`the terrible weather` is a noun, so it takes `because of`.',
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
    explanation: '`it was cold` is a clause, so it takes `although`.',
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
    explanation: '`her best efforts` is a noun, so it takes `despite`.',
    whyWrong: [
      '`although` needs a clause with a verb.',
      '`because` needs a clause with a verb.',
      '',
    ],
  },
];
