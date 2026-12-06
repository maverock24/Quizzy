/**
 * The grammar game's rules: the twenty points, the closed test each point's
 * answer key has to survive, and the deal that builds a round of ten.
 *
 * The risk this module exists to remove is a **wrong answer key**, taught with
 * confidence. So every point carries a *declared test*: a closed, string level
 * procedure that reads the words either side of the gap and the candidate
 * option, and says whether the result is grammatical. Substituting all three
 * options and requiring exactly one survivor is the mechanical core of the
 * item's proof, and it is what `survivors` computes. Nothing here decides
 * whether a sentence is *true*, *natural* or *appropriate*; that is the part no
 * script can do, and the part a blind re-derivation pass still has to check.
 *
 * A test only ever speaks about its own point's paradigm. Ask the article test
 * about `went` and it declines; ask the past simple test about `an` and it
 * declines. That is why a round can run every test over every item and still
 * mean something, and why `adjacentPoints` names the two tests most likely to
 * speak about the same slot.
 *
 * The level of a point is the British Council/EAQUALS Core Inventory's, as the
 * examenglish table reproduces it, and the rule text is the Cambridge
 * Dictionary British Grammar entry named beside it. `plural` is labelled A2 as
 * a consolidation: the inventory gives number marking no row of its own, and
 * the item re-tests it inside an A2 noun phrase rather than introducing a new
 * A2 structure.
 *
 * Pure and total like the rest of `services/games/`. No React, no `t()`, no
 * storage, no clock, nothing throws. Randomness is injected and every draw is
 * clamped, so a source that answers exactly `1` still deals whole items rather
 * than reading past the end of the pool.
 */

import { GRAMMAR_ITEMS } from './grammarItems';

/** The gap token. One `__` per prompt; the screen replaces it. */
export const GAP = '__';

/** Options per question. Three, so a guess is 1 in 3 and a tap is one thumb. */
export const CHOICES = 3;

/** Questions in one round, the same ten on both levels. */
export const ROUND_QUESTIONS = 10;

export type GrammarLevel = 'a2' | 'b1';

/**
 * The points, named in the order a child works through them: one noun's form,
 * then the words beside it, then the phrase, then the tense, then the clause
 * that needs two clauses to exist.
 */
export type GrammarPoint =
  | 'plural'
  | 'article'
  | 'quant'
  | 'prepTime'
  | 'prepPlace'
  | 'pastSimple'
  | 'pastContinuous'
  | 'compare'
  | 'perfectMarkers'
  | 'verbPatterns'
  | 'passive'
  | 'perfectVsPast'
  | 'pastPerfect'
  | 'cond2'
  | 'reported'
  | 'questionTags'
  | 'pastWhQuestion'
  | 'perfectContinuous'
  | 'modalPerfect'
  | 'connector';

/** The twenty points, in working order. `adjacentPoints` reads this order. */
export const GRAMMAR_POINTS: readonly GrammarPoint[] = [
  'plural',
  'article',
  'quant',
  'prepTime',
  'prepPlace',
  'pastSimple',
  'pastContinuous',
  'compare',
  'perfectMarkers',
  'verbPatterns',
  'passive',
  'perfectVsPast',
  'pastPerfect',
  'cond2',
  'reported',
  'questionTags',
  'pastWhQuestion',
  'perfectContinuous',
  'modalPerfect',
  'connector',
];

export interface GrammarReference {
  /** The section title, as the source prints it. */
  title: string;
  /** The page it was read at. */
  url: string;
}

/**
 * One point's rule record. An item is written by filling in the test shape,
 * never by writing a sentence and then deciding which option is right.
 */
export interface GrammarRule {
  /** The point this record keys, and the value an item's `rule` must hold. */
  point: GrammarPoint;
  /** The inventory's level for the area, copied onto every item of the point. */
  level: GrammarLevel;
  /** The rule in one sentence: what an item's explanation is written from. */
  statement: string;
  /** Two independent references: the rule, and the level it is tagged with. */
  references: readonly [GrammarReference, GrammarReference];
  /** The closed test the point implies, in words, for a reviewer to check. */
  test: string;
}

const CORE_INVENTORY = 'https://www.examenglish.com/CEFR/cefr_grammar.htm';
const CAMBRIDGE = 'https://dictionary.cambridge.org/grammar/british-grammar';

/** One sentence of a rule, plus where its level and its wording were read. */
function inventory(section: string): GrammarReference {
  return {
    title: `${section} (British Council/EAQUALS Core Inventory)`,
    url: CORE_INVENTORY,
  };
}

function cambridge(path: string, title: string): GrammarReference {
  return { title, url: `${CAMBRIDGE}/${path}` };
}

export const GRAMMAR_RULES: readonly GrammarRule[] = [
  {
    point: 'plural',
    level: 'a2',
    statement:
      'A count noun after a number above one takes its plural form, and some nouns make the plural by changing their vowel rather than by adding -s.',
    references: [
      cambridge('nouns-singular-and-plural', 'Nouns: singular and plural'),
      inventory('A2: Articles - with countable and uncountable nouns'),
    ],
    test: 'the prompt names one thing after `one`, `a` or `an`; the option must equal the plural of that named singular, regular or irregular, from the table.',
  },
  {
    point: 'article',
    level: 'a2',
    statement:
      'A singular count noun takes `a` before a consonant sound and `an` before a vowel sound, and takes `the` only where something in the sentence has already made it definite.',
    references: [
      cambridge('a-an-and-the', 'A/an and the'),
      inventory('A2: Articles - with countable and uncountable nouns'),
    ],
    test: 'read the first sound of the word after the gap against a vowel sound table with an exception list; read definiteness from a second mention of the same noun or from `same`, `only`, an ordinal, `last`, `next`, `best` or `worst`; `a` and `an` are illegal once definite, `the` is illegal before either, and the zero article is illegal before a singular count noun.',
  },
  {
    point: 'quant',
    level: 'a2',
    statement:
      '`some` is for affirmative sentences, `any` for negatives and questions, `much` for a mass noun and `many` for a plural one.',
    references: [
      cambridge('some-and-any', 'Some and any'),
      inventory('A2: Countables and Uncountables: much/many'),
    ],
    test: "read polarity from `not`, `n't`, `never`, a question mark, or `How` at the gap; read countability from the first mass or plural noun after the gap; `some` and `few` are affirmative only, `any` is negative or a question only, `much` is mass only and `many` plural only, and `much` and `many` need a question, a negative, `so`, `too` or `very` in an affirmative sentence.",
  },
  {
    point: 'prepTime',
    level: 'a2',
    statement:
      '`at` takes a clock time, `on` takes a day or a date, and `in` takes a month, a year, a season or a part of the day.',
    references: [
      cambridge('at-on-and-in-time', 'At, on and in (time)'),
      inventory('A2: Prepositions of time: on/in/at'),
    ],
    test: 'classify the first words after the gap: a digit clock time, an hour word before `o clock`, or a named point of the day takes `at`; a day name or a date takes `on`; a month, a year, a season or `the morning`, `the afternoon`, `the evening` takes `in`; an unclassifiable complement has no survivor.',
  },
  {
    point: 'prepPlace',
    level: 'a2',
    statement:
      'The complement decides the preposition: a city takes `in`, an address takes `at`, a floor or a side takes `on`, an enclosure takes `in`, and a meeting place takes `at`.',
    references: [
      cambridge('at-on-and-in-place', 'At, on and in (place)'),
      inventory('A2: Prepositional phrases (place, time and movement)'),
    ],
    test: 'classify the complement by a table of place classes (city, number and street, floor, side, enclosure, meeting place); exactly one preposition is legal for the class; an unclassifiable complement has no survivor.',
  },
  {
    point: 'pastSimple',
    level: 'a2',
    statement:
      'A finished time takes the past simple form of the verb, never the base form and never a participle without an auxiliary.',
    references: [
      cambridge('past-simple-i-worked', 'Past simple (I worked)'),
      inventory('A2: Past simple'),
    ],
    test: 'the sentence must carry a finished time adverbial or another past form; the slot must not sit behind `has`, `have` or `had`; the option must be the past form of a verb in the table.',
  },
  {
    point: 'pastContinuous',
    level: 'a2',
    statement:
      'When something was going on at a time in the past, we use `was` or `were` and the -ing word.',
    references: [
      cambridge(
        'past-continuous-i-was-working',
        'Past continuous (I was working)',
      ),
      inventory('A2: Past continuous'),
    ],
    test: 'the option must be exactly two words, `was` or `were` and then an -ing form from the table; the subject before the gap decides which of the two, never both; and the sentence must carry a finished time or another past form, so an unanchored `are` or `is` has no survivor.',
  },
  {
    point: 'compare',
    level: 'a2',
    statement:
      'A short adjective takes `-er` and `-est`, a long one takes `more` and `most`, and `than` needs a comparative while a superlative cue needs the superlative.',
    references: [
      cambridge(
        'comparative-and-superlative-adjectives',
        'Comparative and superlative adjectives',
      ),
      inventory(
        'A2: Adjectives - comparative - use of than and definite article',
      ),
    ],
    test: '`than` in the sentence means the option must be the comparative of an adjective in the form table; `the` at the gap with `ever`, `of all`, `in the world` or a named class means it must be the superlative; a form the table does not hold (`more tall`, `goodest`) never survives.',
  },
  {
    point: 'perfectMarkers',
    level: 'a2',
    statement:
      'After `have` or `has` an affirmative sentence takes `already`, `just` or `never`, a negative or a question takes `yet`, and `ago` belongs to the past simple.',
    references: [
      cambridge(
        'present-perfect-simple-i-have-worked',
        'Present perfect simple (I have worked)',
      ),
      inventory('A2: Present perfect'),
    ],
    test: "read the auxiliary immediately before the gap, which must be `has`, `have` or `had`; read polarity from `not`, `n't` and a question mark; `yet` is legal only negative or interrogative, `already`, `just` and `never` only affirmative, `ever` only interrogative, and `ago`, `since` and `for` never legal in this slot.",
  },
  {
    point: 'verbPatterns',
    level: 'a2',
    statement:
      'Some words take `to` and the plain word after them, and some take the -ing word, and the word before the gap tells you which.',
    references: [
      cambridge(
        'verb-patterns-verb-infinitive-or-verb-ing',
        'Verb patterns: verb + infinitive or verb + -ing',
      ),
      inventory('A2: Verb + ing/infinitive: like/ want-would like'),
    ],
    test: 'read the verb immediately before the gap: `want`, `hope`, `need`, `decide`, `plan`, `promise`, `agree` and `refuse` take exactly `to` and a plain word from the table, `enjoy`, `finish`, `avoid`, `mind`, `practise`, `suggest` and `keep` take exactly one -ing form from the table, and any other cue verb, a bare plain word or the wrong pattern has no survivor.',
  },
  {
    point: 'passive',
    level: 'b1',
    statement:
      'The passive is a form of `be` agreeing with the subject in tense and number, followed by the past participle of the verb.',
    references: [
      cambridge('passive-forms', 'Passive: forms'),
      inventory('B1: Simple passive'),
    ],
    test: 'the option must be exactly two words: a `be` form and a past participle from the table; the `be` form must agree in number with the noun before the gap and in tense with the sentence (past with a finished time cue, present with `every`, `usually`, `often`, `always`, `sometimes` or `now`).',
  },
  {
    point: 'perfectVsPast',
    level: 'b1',
    statement:
      'A finished time adverbial forbids the present perfect, and `since`, `ever`, `never`, `already`, `just` and `yet` forbid the past simple.',
    references: [
      cambridge(
        'present-perfect-simple-i-have-worked',
        'Present perfect simple (I have worked)',
      ),
      inventory('B1: Present perfect/past simple'),
    ],
    test: 'a finished time adverbial licenses only a past form and rejects every `have` plus participle; `ever` behind an auxiliary licenses only a participle; `since`, `never`, `already`, `just` or `yet` licenses only `has` or `have` plus a participle; no cue at all has no survivor.',
  },
  {
    point: 'pastPerfect',
    level: 'b1',
    statement:
      'The earlier of two past events takes `had` plus the past participle, and a present perfect cannot carry a past narrative.',
    references: [
      cambridge(
        'past-perfect-i-had-worked',
        'Past perfect simple (I had worked)',
      ),
      inventory('B1: Past perfect'),
    ],
    test: 'the sentence must carry another past form or a `before`, `after` or `by the time` anchor; the option must be `had` optionally with an adverb plus a past participle from the table; a `has` or `have` perfect never survives a past narrative.',
  },
  {
    point: 'cond2',
    level: 'b1',
    statement:
      'A second conditional puts a past form in the `if` clause and `would` plus the base verb in the main clause.',
    references: [
      cambridge('conditionals-if', 'Conditionals: if'),
      inventory('B1: Conditionals, 2nd and 3rd'),
    ],
    test: 'with `would` in the main clause the `if` gap takes a past form, a past modal or `were`, never a present or a `will`; with a past `if` clause the main gap takes `would` before a base verb, `would have` only before a participle, and never `will`.',
  },
  {
    point: 'reported',
    level: 'b1',
    statement:
      'A past reporting verb backshifts the reported verb, `asked` takes `if` for a yes or no question, and a past frame adverb takes `had` plus the participle.',
    references: [
      cambridge('reported-speech', 'Reported speech'),
      inventory('B1: Reported speech (range of tenses)'),
    ],
    test: 'after `asked` only `if` or `whether` survives; behind `the day before`, `the week before` or `two hours earlier` only `had` plus a participle survives; with a `when` clause that is itself past, only a backshifted past modal survives; no frame at all has no survivor.',
  },
  {
    point: 'questionTags',
    level: 'b1',
    statement:
      'A short question at the end repeats the little word from the first part and turns it around: a positive sentence takes a negative tag.',
    references: [
      cambridge('question-tags', 'Question tags'),
      inventory('B1: Complex question tags'),
    ],
    test: "the prompt must end with a question mark and the words before the gap with a comma; read the main clause for its first `be` form, `has`, `have`, `had` or modal, else `did` for a clause that holds a past form or a finished time, `does` for a third-person singular present subject and `do` otherwise; the option must be exactly that verb, turned negative with `n't` when the main clause holds no `not`, `n't` or `never`, and then the pronoun of the main clause subject; an unknown subject or a same-polarity tag has no survivor.",
  },
  {
    point: 'pastWhQuestion',
    level: 'b1',
    statement:
      'In a question about the past we say `did` and then the plain word: `Where did she go?`',
    references: [
      cambridge('questions-yes-no-questions', 'Questions: yes-no questions'),
      inventory('B1: Wh- questions in the past'),
    ],
    test: 'the prompt must open with `what`, `where`, `when`, `who`, `why`, `how` or `which` and end with a question mark; the word after the gap must be a subject pronoun and the word after that a plain form from the table; the sentence must carry a finished time or another past form, and the option must be exactly `did`, so `do`, `does` and a two-word option have no survivor.',
  },
  {
    point: 'perfectContinuous',
    level: 'b1',
    statement:
      'To say something started before now and is still going on, use `has` or `have` and `been` and the -ing word.',
    references: [
      cambridge(
        'present-perfect-continuous-i-have-been-working',
        'Present perfect continuous (I have been working)',
      ),
      inventory('B1: Present perfect continuous'),
    ],
    test: 'the option must be exactly three words, `has` or `have`, then `been`, then an -ing form from the table; the subject before the gap decides the auxiliary, never both; and the sentence must hold `for` with a length of time, `since` with a point in time, or open with `How long`, so a sentence without the duration cue has no survivor.',
  },
  {
    point: 'modalPerfect',
    level: 'b1',
    statement:
      'After `should`, `might` or `must`, talk about the past with `have` and the third form of the word: `should have told`.',
    references: [
      cambridge('should', 'Should'),
      inventory('B1: Modals should have/might have/etc'),
    ],
    test: 'the option must be exactly three words: `should`, `might`, `must` or `could`, then `have`, then a participle from the table; the sentence must carry a finished time or another past form, `has` or `had` in the second slot and a base or past form in the third never survive, and `if` anywhere in the prompt has no survivor.',
  },
  {
    point: 'connector',
    level: 'b1',
    statement:
      '`although` and `because` join a finite clause, and `despite`, `in spite of` and `because of` join a noun phrase.',
    references: [
      cambridge('despite-and-in-spite-of', 'In spite of and despite'),
      inventory(
        'B1: Connecting words expressing cause and effect, contrast etc.',
      ),
    ],
    test: 'classify the words between the gap and the next comma: a finite verb among them means only a clause linker survives; a noun phrase with no finite verb means only a noun phrase linker survives; anything else has no survivor.',
  },
];

export interface GrammarItem {
  /** Stable across releases: a key change must be a new id, never a new answer. */
  id: string;
  /** The point this item tests. */
  point: GrammarPoint;
  /** The point's level, copied at build time so a screen never derives it. */
  level: GrammarLevel;
  /** One sentence, one `GAP`, and no second oddity. */
  prompt: string;
  /** Exactly `CHOICES` options; the key is `answer`, not the first. */
  options: readonly [string, string, string];
  /** Index into `options`: 0, 1 or 2, never a word. */
  answer: 0 | 1 | 2;
  /** The rule record this item instantiates: a key into `GRAMMAR_RULES`. */
  rule: GrammarPoint;
  /** One English sentence a ten year old can read, shown after answering. */
  explanation: string;
  /** Why each option is wrong, index aligned; empty in the key's own slot. */
  whyWrong: readonly [string, string, string];
}

export interface GapContext {
  /** Everything before the gap, trailing space included. */
  before: string;
  /** Everything after it, leading space included. */
  after: string;
}

/**
 * Split a prompt on its single gap token. A prompt without exactly one gap is
 * `null` rather than a guess, so a malformed item declines its own test instead
 * of producing a survivor by accident.
 */
export function splitGap(prompt: string): GapContext | null {
  const first = prompt.indexOf(GAP);
  if (first < 0) return null;
  if (prompt.indexOf(GAP, first + GAP.length) >= 0) return null;
  return {
    before: prompt.slice(0, first),
    after: prompt.slice(first + GAP.length),
  };
}

/**
 * The prompt with an option in the gap. This is the reference reading of a
 * filled sentence and what the tests compare against; the screen draws the gap
 * as its own run inside the sentence (a tinted slot the word sits in), so it
 * reads the key's text from `item.options[item.answer]` rather than calling
 * this, and this is not the only way a sentence is drawn filled. An option that
 * is not an index of this item's options, or is not an integer, falls back to
 * the key, so the gap always holds a sentence that was checked rather than a
 * blank.
 */
export function fillGap(item: GrammarItem, option: number): string {
  const usable =
    Number.isInteger(option) && option >= 0 && option < item.options.length
      ? option
      : item.answer;
  return item.prompt.replace(GAP, item.options[usable]);
}

/** One run of an explanation: the text as the child reads it. */
export interface ExplanationRun {
  /** The run's words, with no backticks: exactly what the screen draws. */
  text: string;
  /** True when the bank wrote this run between backticks. */
  quoted: boolean;
}

/**
 * An explanation split into its plain and quoted runs. The bank writes the
 * words a rule is about in backticks, and a child reads the word rather than the
 * mark, so the screen draws the quoted runs as themselves and never prints a
 * backtick. The text of every run, joined, is the explanation with its
 * backticks removed, which is what the i18n sweep strips.
 */
export function explanationRuns(text: string): ExplanationRun[] {
  const runs: ExplanationRun[] = [];
  const parts = text.split('`');
  for (const [index, part] of parts.entries()) {
    if (part === '') continue;
    runs.push({ text: part, quoted: index % 2 === 1 });
  }
  return runs;
}

/**
 * The locale key of an item's sentence: `grammar_explanation_<id, dashes as
 * underscores>`. Dashes become underscores because the i18n sweep's raw-key
 * detector has no dash in its class, so a dashed key that went missing would
 * render raw and be reported as nothing.
 */
export function grammarExplanationKey(item: Pick<GrammarItem, 'id'>): string {
  return `grammar_explanation_${item.id.replace(/-/g, '_')}`;
}

/** The locale key of a point's rule paragraph: `grammar_rule_<point verbatim>`. */
export function grammarRuleKey(point: GrammarPoint): string {
  return `grammar_rule_${point}`;
}

/**
 * Lowercase words, the apostrophe inside one and the digits of a time or a
 * date: the only shapes the tests read.
 */
function tokens(text: string): string[] {
  return text.toLowerCase().match(/[a-z'0-9]+/g) ?? [];
}

/** The last word before the gap, which is the subject or the auxiliary. */
function previousToken(before: string): string | undefined {
  const words = tokens(before);
  return words[words.length - 1];
}

/* ---------------------------------------------------------------- plural -- */

/**
 * The nouns the plural items are built from: the irregulars the inventory's
 * A2 noun phrase meets, plus the regular rule the test applies to anything else
 * so the table never has to hold a word that follows a rule.
 */
const IRREGULAR_PLURALS: Record<string, string> = {
  child: 'children',
  man: 'men',
  woman: 'women',
  tooth: 'teeth',
  foot: 'feet',
  mouse: 'mice',
  sheep: 'sheep',
  person: 'people',
  fish: 'fish',
  knife: 'knives',
  leaf: 'leaves',
};

/** The plural of a singular per the irregular table, then the regular rules. */
function pluralOf(singular: string): string {
  const known = IRREGULAR_PLURALS[singular];
  if (known !== undefined) return known;
  if (/(s|x|z|ch|sh)$/.test(singular)) return `${singular}es`;
  if (/[^aeiou]y$/.test(singular)) return `${singular.slice(0, -1)}ies`;
  return `${singular}s`;
}

/** A count above one, or a word that means one: the cue a plural answers. */
const COUNT_CUE =
  /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|hundred|many|lots|both|all)\b/i;

/** The singular a sentence names after `one`, `a` or `an`, if it names one. */
function namedSingular(prompt: string): string | null {
  const found = /\b(?:one|a|an)\s+([a-z]+)/i.exec(prompt);
  return found === null ? null : found[1].toLowerCase();
}

function pluralTest({ before, after }: GapContext, option: string): boolean {
  const prompt = `${before}${GAP}${after}`;
  if (!COUNT_CUE.test(prompt)) return false;
  const singular = namedSingular(prompt);
  if (singular === null) return false;
  return option.trim().toLowerCase() === pluralOf(singular);
}

/* --------------------------------------------------------------- article -- */

/** Nouns the article items put after a gap: singular, countable, determinate. */
const SINGULAR_COUNTABLE = new Set([
  'apple',
  'bag',
  'bike',
  'book',
  'cake',
  'cat',
  'church',
  'dog',
  'door',
  'egg',
  'film',
  'garden',
  'hour',
  'house',
  'person',
  'picture',
  'song',
  'story',
  'teacher',
  'umbrella',
  'village',
]);

/** Written with a vowel letter, said with a consonant sound. */
const CONSONANT_SOUND = new Set([
  'european',
  'one',
  'uniform',
  'union',
  'united',
  'university',
  'useful',
  'user',
  'usual',
]);

/** Written with a consonant letter, said with a vowel sound. */
const VOWEL_SOUND = new Set(['heir', 'honest', 'honesty', 'honour', 'hour']);

/** What makes a noun phrase definite without naming it twice. */
const DEFINITE_CUE = /\b(same|only|first|second|third|last|next|best|worst)\b/i;

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

/** True when the word starts with a vowel sound, per the exception lists. */
function vowelSound(word: string): boolean {
  const clean = word.toLowerCase();
  if (VOWEL_SOUND.has(clean)) return true;
  if (CONSONANT_SOUND.has(clean)) return false;
  return VOWELS.has(clean.slice(0, 1));
}

/** The first noun after the gap that the noun table knows. */
function headNoun(after: string): string | null {
  for (const word of tokens(after)) {
    if (SINGULAR_COUNTABLE.has(word)) return word;
  }
  return null;
}

/**
 * The zero article, as a child sees it: a card that means "no word here". No
 * item keys it, because every noun phrase in the bank is a singular count one,
 * and only a plural or a mass noun can go without an article.
 */
export const NO_ARTICLE = '\u2014';

function articleTest({ before, after }: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  const next = tokens(after)[0];
  const noun = headNoun(after);
  if (clean === NO_ARTICLE) {
    // Leaving the article out is English only where no singular count noun
    // follows the gap, which is the plural and mass case this bank never keys.
    return noun === null;
  }
  if (clean !== 'a' && clean !== 'an' && clean !== 'the') return false;
  if (next === undefined || noun === null) return false;
  const definite = DEFINITE_CUE.test(prompt) || tokens(before).includes(noun);
  if (clean === 'the') return definite;
  if (definite) return false;
  return clean === 'an' ? vowelSound(next) : !vowelSound(next);
}

/* ----------------------------------------------------------------- quant -- */

/** Nouns with no plural: `much` and `a little` are their quantifiers. */
const MASS_NOUNS = new Set([
  'bread',
  'cheese',
  'food',
  'information',
  'juice',
  'milk',
  'money',
  'music',
  'rain',
  'rice',
  'snow',
  'sugar',
  'tea',
  'time',
  'water',
]);

/** Count nouns in the plural: `many` and `a few` are their quantifiers. */
const PLURAL_NOUNS = new Set([
  'apples',
  'bikes',
  'books',
  'cakes',
  'cars',
  'cats',
  'chairs',
  'eggs',
  'friends',
  'games',
  'shoes',
  'songs',
]);

/** Which quantifier family the noun after the gap belongs to. */
function nounKind(after: string): 'mass' | 'plural' | null {
  for (const word of tokens(after)) {
    if (MASS_NOUNS.has(word)) return 'mass';
    if (PLURAL_NOUNS.has(word)) return 'plural';
  }
  return null;
}

/** `much` and `many` in an affirmative sentence need one of these. */
const LOW_DEGREE = /\b(so|too|very|as)\b/i;

function quantTest({ before, after }: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  const kind = nounKind(after);
  if (kind === null) return false;
  const negative = /n't\b|\bnot\b|\bnever\b/i.test(prompt);
  const howGap = /\bhow$/i.test(before.trim());
  const question = prompt.includes('?') || howGap;
  const affirmative = !negative && !question;
  const lowDegree = LOW_DEGREE.test(prompt);
  switch (clean) {
    case 'some':
      return affirmative && !howGap;
    case 'any':
      return negative || (question && !howGap);
    case 'much':
      return kind === 'mass' && (question || negative || lowDegree);
    case 'many':
      return kind === 'plural' && (question || negative || lowDegree);
    case 'a few':
    case 'few':
      return kind === 'plural' && affirmative && !howGap;
    case 'a little':
      return kind === 'mass' && affirmative && !howGap;
    default:
      return false;
  }
}

/* ------------------------------------------------------------- prep time -- */

const DAYS = new Set([
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]);

const MONTHS = new Set([
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]);

const SEASONS = new Set(['spring', 'summer', 'autumn', 'winter']);

/** Points on the clock, which take `at`. */
const POINTS_OF_DAY = new Set([
  'breakfast',
  'dinnertime',
  'lunchtime',
  'midday',
  'midnight',
  'night',
  'noon',
]);

const PARTS_OF_DAY = new Set(['morning', 'afternoon', 'evening']);

const CLOCK = /^\d{1,2}(:\d{2})?$/;

/**
 * Which preposition the time expression after the gap takes, if any. The order
 * of the checks matters: `12 May` is a date, so the date rule has to be read
 * before the bare number that would otherwise read as a clock time.
 */
function timeClass(after: string): 'at' | 'on' | 'in' | null {
  const words = tokens(after);
  const first = words[0];
  if (first === undefined) return null;
  const second = words[1] ?? '';
  if (second === "o'clock") return 'at';
  if (/^\d{1,2}$/.test(first) && MONTHS.has(second)) return 'on';
  if (/^\d{4}$/.test(first)) return 'in';
  if (CLOCK.test(first)) return 'at';
  if (POINTS_OF_DAY.has(first)) return 'at';
  if (DAYS.has(first)) return 'on';
  if (MONTHS.has(first) || SEASONS.has(first)) return 'in';
  if (first === 'the' && PARTS_OF_DAY.has(second)) return 'in';
  return null;
}

function prepTimeTest(context: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const wanted = timeClass(context.after);
  return wanted !== null && clean === wanted;
}

/* ------------------------------------------------------------ prep place -- */

const CITIES = new Set([
  'berlin',
  'dublin',
  'leeds',
  'london',
  'madrid',
  'oslo',
  'paris',
  'rome',
  'tokyo',
  'york',
]);

const STREET_WORDS = new Set([
  'avenue',
  'drive',
  'lane',
  'road',
  'square',
  'street',
  'way',
]);

/** Places you are inside, which take `in`. */
const ENCLOSURES = new Set([
  'bath',
  'box',
  'classroom',
  'garden',
  'house',
  'kitchen',
  'park',
  'pool',
]);

const FLOORS = new Set(['first', 'second', 'third', 'fourth', 'ground', 'top']);

const SIDES = new Set(['left', 'right']);

/** Places you wait at rather than go inside, which take `at`. */
const MEETING_PLACES = new Set(['airport', 'bus', 'door', 'gate', 'station']);

/** Which preposition the place after the gap takes, if any. */
function placeClass(after: string): 'at' | 'in' | 'on' | null {
  const words = tokens(after);
  const first = words[0];
  if (first === undefined) return null;
  if (/^\d+$/.test(first) && STREET_WORDS.has(words[2] ?? '')) return 'at';
  if (CITIES.has(first)) return 'in';
  if (first !== 'the') return null;
  const noun = words[1] ?? '';
  if (ENCLOSURES.has(noun)) return 'in';
  if (FLOORS.has(noun) || SIDES.has(noun)) return 'on';
  if (MEETING_PLACES.has(noun)) return 'at';
  return null;
}

function prepPlaceTest(context: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const wanted = placeClass(context.after);
  return wanted !== null && clean === wanted;
}

/* ------------------------------------------------------------ verb forms -- */

interface VerbForms {
  base: string;
  past: string;
  participle: string;
}

/**
 * The verbs the tense, voice and conditional items are built from. Three forms
 * each, so a distractor is a form of the *same* verb and the item tests the
 * form rather than the word.
 */
const VERB_FORMS: readonly VerbForms[] = [
  { base: 'arrive', past: 'arrived', participle: 'arrived' },
  { base: 'be', past: 'was', participle: 'been' },
  { base: 'break', past: 'broke', participle: 'broken' },
  { base: 'build', past: 'built', participle: 'built' },
  { base: 'buy', past: 'bought', participle: 'bought' },
  { base: 'come', past: 'came', participle: 'come' },
  { base: 'do', past: 'did', participle: 'done' },
  { base: 'eat', past: 'ate', participle: 'eaten' },
  { base: 'fall', past: 'fell', participle: 'fallen' },
  { base: 'finish', past: 'finished', participle: 'finished' },
  { base: 'get', past: 'got', participle: 'got' },
  { base: 'go', past: 'went', participle: 'gone' },
  { base: 'have', past: 'had', participle: 'had' },
  { base: 'know', past: 'knew', participle: 'known' },
  { base: 'leave', past: 'left', participle: 'left' },
  { base: 'live', past: 'lived', participle: 'lived' },
  { base: 'lose', past: 'lost', participle: 'lost' },
  { base: 'make', past: 'made', participle: 'made' },
  { base: 'pass', past: 'passed', participle: 'passed' },
  { base: 'play', past: 'played', participle: 'played' },
  { base: 'reach', past: 'reached', participle: 'reached' },
  { base: 'read', past: 'read', participle: 'read' },
  { base: 'ring', past: 'rang', participle: 'rung' },
  { base: 'see', past: 'saw', participle: 'seen' },
  { base: 'sing', past: 'sang', participle: 'sung' },
  { base: 'speak', past: 'spoke', participle: 'spoken' },
  { base: 'start', past: 'started', participle: 'started' },
  { base: 'stay', past: 'stayed', participle: 'stayed' },
  { base: 'tell', past: 'told', participle: 'told' },
  { base: 'visit', past: 'visited', participle: 'visited' },
  { base: 'wash', past: 'washed', participle: 'washed' },
  { base: 'work', past: 'worked', participle: 'worked' },
];

const BASE_FORMS = new Set(VERB_FORMS.map((entry) => entry.base));
const PAST_FORMS = new Set(VERB_FORMS.map((entry) => entry.past));
const PARTICIPLES = new Set(VERB_FORMS.map((entry) => entry.participle));

/**
 * The -ing forms the points that need one are built from, spelled out. The
 * alternative is a spelling rule (`come`/`coming`, `get`/`getting`, `live`/
 * `living`), which would have to be implemented and could itself be wrong; a
 * literal table simply declines for a form it does not hold.
 */
const ING_FORMS = new Set([
  'arriving',
  'being',
  'breaking',
  'building',
  'buying',
  'coming',
  'doing',
  'eating',
  'falling',
  'finishing',
  'getting',
  'going',
  'having',
  'knowing',
  'leaving',
  'living',
  'losing',
  'making',
  'passing',
  'playing',
  'reaching',
  'reading',
  'ringing',
  'seeing',
  'singing',
  'speaking',
  'starting',
  'staying',
  'telling',
  'visiting',
  'washing',
  'working',
]);

/** A finished time, which the past simple takes and the perfect cannot. */
const FINISHED_TIME =
  /\b(yesterday|last\s+(night|week|month|year|summer|winter|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this\s+(morning|afternoon|evening)|in\s+\d{4}|\d+\s+(minute|hour|day|week|month|year)s?\s+ago)\b/i;

/** An auxiliary that makes the slot a perfect one, before the gap. */
const AUX_BEFORE = new Set(['has', 'have', 'had']);

/** True when any word of the text is one of the table's past forms. */
function hasPastForm(text: string): boolean {
  return tokens(text).some((word) => PAST_FORMS.has(word));
}

/* ----------------------------------------------------------- past simple -- */

function pastSimpleTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  const previous = previousToken(before);
  if (previous !== undefined && AUX_BEFORE.has(previous)) return false;
  const locked = FINISHED_TIME.test(prompt) || hasPastForm(prompt);
  if (!locked) return false;
  return PAST_FORMS.has(clean);
}

/* --------------------------------------------------------------- compare -- */

interface AdjectiveForms {
  base: string;
  comparative: string;
  superlative: string;
}

const ADJECTIVES: readonly AdjectiveForms[] = [
  { base: 'bad', comparative: 'worse', superlative: 'worst' },
  {
    base: 'beautiful',
    comparative: 'more beautiful',
    superlative: 'most beautiful',
  },
  { base: 'big', comparative: 'bigger', superlative: 'biggest' },
  { base: 'fast', comparative: 'faster', superlative: 'fastest' },
  { base: 'good', comparative: 'better', superlative: 'best' },
  { base: 'happy', comparative: 'happier', superlative: 'happiest' },
  {
    base: 'interesting',
    comparative: 'more interesting',
    superlative: 'most interesting',
  },
  { base: 'tall', comparative: 'taller', superlative: 'tallest' },
];

const COMPARATIVES = new Set(ADJECTIVES.map((entry) => entry.comparative));
const SUPERLATIVES = new Set(ADJECTIVES.map((entry) => entry.superlative));

/** What makes a superlative definite without a class of its own. */
const SUPERLATIVE_CUE =
  /\b(ever|of all|in the world|in our class|in my family)\b/i;

function compareTest({ before, after }: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  if (/\bthan\b/i.test(prompt)) return COMPARATIVES.has(clean);
  const superlativeSlot =
    /\bthe$/i.test(before.trim()) && SUPERLATIVE_CUE.test(prompt);
  return superlativeSlot && SUPERLATIVES.has(clean);
}

/* ------------------------------------------------------- perfect markers -- */

const MARKERS = new Set([
  'just',
  'already',
  'yet',
  'ever',
  'never',
  'ago',
  'since',
  'for',
]);

function perfectMarkersTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  const clean = option.trim().toLowerCase();
  if (!MARKERS.has(clean)) return false;
  const prompt = `${before}${GAP}${after}`;
  const previous = previousToken(before);
  if (previous === undefined || !AUX_BEFORE.has(previous)) return false;
  const question = prompt.includes('?');
  const negative = /n't\b|\bnot\b/i.test(prompt);
  switch (clean) {
    case 'yet':
      return question || negative;
    case 'already':
    case 'just':
    case 'never':
      return !question && !negative;
    case 'ever':
      return question;
    default:
      return false;
  }
}

/* --------------------------------------------------------------- passive -- */

/** The `be` forms, each with the tense and the number it carries. */
const BE_FORMS: Record<string, { tense: 'past' | 'present'; plural: boolean }> =
  {
    am: { tense: 'present', plural: false },
    is: { tense: 'present', plural: false },
    are: { tense: 'present', plural: true },
    was: { tense: 'past', plural: false },
    were: { tense: 'past', plural: true },
  };

/** Subjects in the plural, so `are` and `were` can agree with them. */
const PLURAL_SUBJECTS = new Set([
  'books',
  'cakes',
  'cars',
  'children',
  'feet',
  'games',
  'houses',
  'men',
  'people',
  'shoes',
  'teeth',
  'they',
  'we',
  'women',
  'you',
]);

/** A present habit, which a present passive answers. */
const PRESENT_CUE = /\b(every|usually|often|always|sometimes|now)\b/i;

function passiveTest({ before, after }: GapContext, option: string): boolean {
  const prompt = `${before}${GAP}${after}`;
  const words = option.trim().toLowerCase().split(/\s+/);
  if (words.length !== 2) return false;
  const be = BE_FORMS[words[0]];
  if (be === undefined) return false;
  if (!PARTICIPLES.has(words[1])) return false;
  const subject = previousToken(before);
  if (subject === undefined) return false;
  if (be.plural !== PLURAL_SUBJECTS.has(subject)) return false;
  if (FINISHED_TIME.test(prompt) && be.tense !== 'past') return false;
  if (PRESENT_CUE.test(prompt) && be.tense !== 'present') return false;
  return true;
}

/* --------------------------------------------------------- perfect or past -- */

/** What the present perfect needs, and the past simple cannot take. */
const PERFECT_CUE = /\b(since|ever|never|already|just|yet)\b/i;

function perfectOrPastTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  if (FINISHED_TIME.test(prompt)) return PAST_FORMS.has(clean);
  const auxBefore = tokens(before).some((word) => AUX_BEFORE.has(word));
  if (/\bever\b/i.test(prompt) && auxBefore) return PARTICIPLES.has(clean);
  if (!PERFECT_CUE.test(prompt)) return false;
  const words = clean.split(/\s+/);
  if (words.length !== 2) return false;
  if (words[0] !== 'has' && words[0] !== 'have') return false;
  return PARTICIPLES.has(words[1]);
}

/* ----------------------------------------------------------- past perfect -- */

function pastPerfectTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  const anchored =
    hasPastForm(before) ||
    hasPastForm(after) ||
    /\b(before|after|by the time)\b/i.test(prompt);
  if (!anchored) return false;
  const words = clean.split(/\s+/);
  if (words.length < 2 || words.length > 3) return false;
  if (words[0] !== 'had') return false;
  return PARTICIPLES.has(words[words.length - 1]);
}

/* ----------------------------------------------------------------- cond 2 -- */

/** Past modals, the only modals a second conditional's `if` clause takes. */
const PAST_MODALS = new Set(['could', 'might', 'would']);

function cond2Test({ before, after }: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  if (!/^if\b/i.test(prompt)) return false;
  if (/\bwould\b/i.test(prompt)) {
    return PAST_FORMS.has(clean) || PAST_MODALS.has(clean) || clean === 'were';
  }
  if (!before.includes(',')) return false;
  const next = tokens(after)[0];
  if (next === undefined) return false;
  if (clean === 'would') return BASE_FORMS.has(next);
  if (clean === 'would have') return PARTICIPLES.has(next);
  return false;
}

/* --------------------------------------------------------------- reported -- */

/** A past frame adverb, which forces `had` plus the participle. */
const PAST_FRAME =
  /\b(the|a)\s+(day|week|month|year|night)\s+before\b|\b(two|three|four|five|a few)\s+(hours?|days?|weeks?)\s+earlier\b/i;

/** Modals a past reporting verb backshifts into. */
const BACKSHIFT_MODALS = new Set(['could', 'might', 'would']);

function reportedTest({ before, after }: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const prompt = `${before}${GAP}${after}`;
  if (/\basked\b/i.test(before)) return clean === 'if' || clean === 'whether';
  if (PAST_FRAME.test(prompt)) {
    const words = clean.split(/\s+/);
    return (
      words.length === 2 && words[0] === 'had' && PARTICIPLES.has(words[1])
    );
  }
  if (!/\bwhen\b/i.test(after)) return false;
  return BACKSHIFT_MODALS.has(clean);
}

/* -------------------------------------------------------------- connector -- */

/** Linkers that need a finite clause beside them. */
const CLAUSE_LINKERS = new Set(['although', 'because', 'while', 'when', 'if']);

/** Linkers that need a noun phrase beside them. */
const NOUN_LINKERS = new Set(['despite', 'because of', 'in spite of']);

/** Words that make the group beside the gap a finite clause. */
const FINITE_WORDS = new Set([
  'am',
  'are',
  'can',
  'could',
  'did',
  'do',
  'does',
  'had',
  'has',
  'have',
  'is',
  'rains',
  'snows',
  'was',
  'were',
  'will',
  'would',
  ...PAST_FORMS,
]);

/** True when the words between the gap and the next comma hold a finite verb. */
function clauseComplement(after: string): boolean {
  const stop = after.indexOf(',');
  const group = stop < 0 ? after : after.slice(0, stop);
  return tokens(group).some((word) => FINITE_WORDS.has(word));
}

/** A noun phrase starts with a determiner or a possessive, never a pronoun. */
const DETERMINERS = new Set([
  'a',
  'an',
  'her',
  'his',
  'its',
  'my',
  'our',
  'that',
  'the',
  'their',
  'this',
  'your',
]);

function connectorTest({ after }: GapContext, option: string): boolean {
  const clean = option.trim().toLowerCase();
  const clause = clauseComplement(after);
  if (CLAUSE_LINKERS.has(clean)) return clause;
  if (NOUN_LINKERS.has(clean)) {
    const first = tokens(after)[0];
    return !clause && first !== undefined && DETERMINERS.has(first);
  }
  return false;
}

/* ------------------------------------------------- the six new points -- */

/** The subjects that take the plural form of an auxiliary, beside the nouns. */
const PLURAL_AGREEMENT = new Set(['i', 'you', 'we', 'they']);

/**
 * True when the subject before the gap takes the plural form of the auxiliary.
 * `i` counts as plural here, which is what `have` needs and also what `were`
 * needs, so a `was`/`were` slot must never sit after `I`: only one of the two
 * survives there and it would not be the one a child says.
 */
function pluralSubject(subject: string | undefined): boolean {
  if (subject === undefined) return false;
  return PLURAL_AGREEMENT.has(subject) || PLURAL_SUBJECTS.has(subject);
}

/**
 * True when the sentence carries a past anchor: a finished time somewhere, or
 * the past form of some other verb. The points that place an auxiliary in the
 * gap all require one, so none of them speaks about a present-day sentence.
 */
function pastAnchor(before: string, after: string): boolean {
  const prompt = `${before}${GAP}${after}`;
  return FINISHED_TIME.test(prompt) || hasPastForm(prompt);
}

/* --------------------------------------------------------- past continuous -- */

function pastContinuousTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  const words = option.trim().toLowerCase().split(/\s+/);
  if (words.length !== 2) return false;
  if (words[0] !== 'was' && words[0] !== 'were') return false;
  if (!ING_FORMS.has(words[1])) return false;
  const subject = previousToken(before);
  if (subject === undefined) return false;
  const plural = pluralSubject(subject);
  if (words[0] === 'were' && !plural) return false;
  if (words[0] === 'was' && plural) return false;
  return pastAnchor(before, after);
}

/* ---------------------------------------------------------- verb patterns -- */

/** The verbs after which only `to` and a plain form survive. */
const TO_VERBS = new Set([
  'want',
  'hope',
  'need',
  'decide',
  'plan',
  'promise',
  'agree',
  'refuse',
]);

/**
 * The verbs after which only the -ing form survives. `like`, `love`, `hate` and
 * `prefer` are deliberately absent: they take both patterns and decide nothing.
 */
const ING_VERBS = new Set([
  'enjoy',
  'finish',
  'avoid',
  'mind',
  'practise',
  'suggest',
  'keep',
]);

function verbPatternsTest({ before }: GapContext, option: string): boolean {
  const cue = previousToken(before);
  if (cue === undefined) return false;
  const words = option.trim().toLowerCase().split(/\s+/);
  if (TO_VERBS.has(cue)) {
    return words.length === 2 && words[0] === 'to' && BASE_FORMS.has(words[1]);
  }
  if (ING_VERBS.has(cue)) return words.length === 1 && ING_FORMS.has(words[0]);
  return false;
}

/* ---------------------------------------------------------- question tags -- */

/** The subject pronouns, used as printed. */
const SUBJECT_PRONOUNS = new Set(['i', 'you', 'he', 'she', 'it', 'we', 'they']);

/** The noun a tag's main subject is, mapped to the pronoun that stands for it. */
const TAG_PRONOUNS: Record<string, string> = {
  aunt: 'she',
  baby: 'it',
  bike: 'it',
  book: 'it',
  boy: 'he',
  brother: 'he',
  brothers: 'they',
  cake: 'it',
  car: 'it',
  cat: 'it',
  children: 'they',
  dad: 'he',
  dog: 'it',
  father: 'he',
  friend: 'he',
  friends: 'they',
  garden: 'it',
  girl: 'she',
  grandfather: 'he',
  grandmother: 'she',
  house: 'it',
  man: 'he',
  men: 'they',
  mother: 'she',
  mum: 'she',
  parents: 'they',
  people: 'they',
  rain: 'it',
  sister: 'she',
  sisters: 'they',
  snow: 'it',
  sun: 'it',
  tree: 'it',
  uncle: 'he',
  woman: 'she',
  women: 'they',
};

/** The modals a tag repeats when the main clause has one. */
const TAG_MODALS = new Set([
  'can',
  'could',
  'will',
  'would',
  'should',
  'must',
  'might',
  'shall',
]);

/** The negative of each tag verb, spelled out: `amn't` is in no branch. */
const NEGATED: Record<string, string> = {
  am: "aren't",
  is: "isn't",
  are: "aren't",
  was: "wasn't",
  were: "weren't",
  do: "don't",
  does: "doesn't",
  did: "didn't",
  has: "hasn't",
  have: "haven't",
  had: "hadn't",
  can: "can't",
  could: "couldn't",
  will: "won't",
  would: "wouldn't",
  should: "shouldn't",
  must: "mustn't",
  might: "mightn't",
  shall: "shan't",
};

/** The first token of the main clause that is a finite auxiliary, if any. */
function mainAuxiliary(words: readonly string[]): string | undefined {
  return words.find(
    (word) =>
      BE_FORMS[word] !== undefined ||
      AUX_BEFORE.has(word) ||
      TAG_MODALS.has(word),
  );
}

/** The pronoun that stands for the main clause's subject, if it is known. */
function subjectPronoun(words: readonly string[]): string | undefined {
  for (const word of words) {
    if (SUBJECT_PRONOUNS.has(word)) return word;
    const mapped = TAG_PRONOUNS[word];
    if (mapped !== undefined) return mapped;
    if (PLURAL_SUBJECTS.has(word)) return 'they';
  }
  return undefined;
}

/** The tag verb `do`, `does` or `did` of a main clause that has no auxiliary. */
function lexicalTagVerb(
  clause: string,
  words: readonly string[],
  pronoun: string,
): string {
  const past =
    words.some((word) => PAST_FORMS.has(word)) || FINISHED_TIME.test(clause);
  if (past) return 'did';
  return pronoun === 'he' || pronoun === 'she' || pronoun === 'it'
    ? 'does'
    : 'do';
}

function questionTagsTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  const prompt = `${before}${GAP}${after}`;
  if (!prompt.trimEnd().endsWith('?')) return false;
  const main = before.trimEnd();
  if (!main.endsWith(',')) return false;
  const clause = main.slice(0, -1);
  const words = tokens(clause);
  const pronoun = subjectPronoun(words);
  if (pronoun === undefined) return false;
  const verb = mainAuxiliary(words) ?? lexicalTagVerb(clause, words, pronoun);
  const negative = /\bnot\b|n't\b|\bnever\b/i.test(clause);
  const wanted = negative ? verb : NEGATED[verb];
  const parts = option.trim().toLowerCase().split(/\s+/);
  if (parts.length !== 2) return false;
  return parts[0] === wanted && parts[1] === pronoun;
}

/* ------------------------------------------------------ past wh-questions -- */

/** The words a wh-question opens with. */
const WH_WORDS = new Set([
  'what',
  'where',
  'when',
  'who',
  'why',
  'how',
  'which',
]);

function pastWhQuestionTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  if (option.trim().toLowerCase() !== 'did') return false;
  const prompt = `${before}${GAP}${after}`;
  if (!prompt.trimEnd().endsWith('?')) return false;
  const opening = tokens(prompt)[0] ?? '';
  if (!WH_WORDS.has(opening)) return false;
  const words = tokens(after);
  if (!SUBJECT_PRONOUNS.has(words[0] ?? '')) return false;
  if (!BASE_FORMS.has(words[1] ?? '')) return false;
  return pastAnchor(before, after);
}

/* --------------------------------------------------- perfect continuous -- */

/** A length of time after `for`, which measures a lasting action. */
const FOR_DURATION =
  /\bfor\s+(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|many|several|a few)\s+(second|minute|hour|day|week|month|year)s?\b/i;

/** A point in time after `since`, which anchors the start of the action. */
const SINCE_POINT =
  /\bsince\s+(today|yesterday|then|noon|midnight|breakfast|lunch|christmas|this\s+\w+|last\s+\w+|\d{1,4}(:\d{2})?(\s+o.clock)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;

/** A question that asks how long something has gone on. */
const HOW_LONG = /^how long\b/i;

/**
 * True when the sentence says how long the action has lasted: `for` and a
 * length of time, `since` and a point in time, or a question opening with
 * `How long`. Without one the sentence is not about a lasting action at all.
 */
function durationCue(prompt: string): boolean {
  return (
    HOW_LONG.test(prompt) ||
    FOR_DURATION.test(prompt) ||
    SINCE_POINT.test(prompt)
  );
}

function perfectContinuousTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  const words = option.trim().toLowerCase().split(/\s+/);
  if (words.length !== 3) return false;
  if (words[0] !== 'has' && words[0] !== 'have') return false;
  if (words[1] !== 'been') return false;
  if (!ING_FORMS.has(words[2])) return false;
  const subject = previousToken(before);
  if (subject === undefined) return false;
  const plural = pluralSubject(subject);
  if (words[0] === 'have' && !plural) return false;
  if (words[0] === 'has' && plural) return false;
  return durationCue(`${before}${GAP}${after}`);
}

/* ------------------------------------------------------- modal + perfect -- */

/** The modals a past deduction or regret is built from. */
const PERFECT_MODALS = new Set(['should', 'might', 'must', 'could']);

function modalPerfectTest(
  { before, after }: GapContext,
  option: string,
): boolean {
  if (/\bif\b/i.test(`${before}${GAP}${after}`)) return false;
  const words = option.trim().toLowerCase().split(/\s+/);
  if (words.length !== 3) return false;
  if (!PERFECT_MODALS.has(words[0])) return false;
  if (words[1] !== 'have') return false;
  if (!PARTICIPLES.has(words[2])) return false;
  return pastAnchor(before, after);
}

/**
 * The declared test of every point, keyed by point. Each one reads the words
 * either side of the gap and one candidate option, and answers whether the
 * sentence is grammatical with that option in the gap. It never reads `answer`,
 * so it cannot be talked into agreeing with the key.
 */
export const DECLARED_TESTS: Readonly<Record<GrammarPoint, DeclaredTest>> = {
  plural: pluralTest,
  article: articleTest,
  quant: quantTest,
  prepTime: prepTimeTest,
  prepPlace: prepPlaceTest,
  pastSimple: pastSimpleTest,
  pastContinuous: pastContinuousTest,
  compare: compareTest,
  perfectMarkers: perfectMarkersTest,
  verbPatterns: verbPatternsTest,
  passive: passiveTest,
  perfectVsPast: perfectOrPastTest,
  pastPerfect: pastPerfectTest,
  cond2: cond2Test,
  reported: reportedTest,
  questionTags: questionTagsTest,
  pastWhQuestion: pastWhQuestionTest,
  perfectContinuous: perfectContinuousTest,
  modalPerfect: modalPerfectTest,
  connector: connectorTest,
};

export type DeclaredTest = (context: GapContext, option: string) => boolean;

/**
 * The indices of the options that survive the item's own declared test. The one
 * survivor proof is `survivors(item)` being exactly `[item.answer]`; an item
 * this returns nothing for is one the test cannot speak about, and an item it
 * returns two for is one with no answer key at all.
 */
export function survivors(item: GrammarItem): number[] {
  const context = splitGap(item.prompt);
  if (context === null) return [];
  const test = DECLARED_TESTS[item.point];
  const found: number[] = [];
  item.options.forEach((option, index) => {
    if (test(context, option)) found.push(index);
  });
  return found;
}

/**
 * The points either side of this one in working order: the tests most likely to
 * speak about the same slot, and the pair worth re-running over an item.
 */
export function adjacentPoints(point: GrammarPoint): GrammarPoint[] {
  const at = GRAMMAR_POINTS.indexOf(point);
  if (at < 0) return [];
  const near: GrammarPoint[] = [];
  if (at > 0) near.push(GRAMMAR_POINTS[at - 1]);
  if (at < GRAMMAR_POINTS.length - 1) near.push(GRAMMAR_POINTS[at + 1]);
  return near;
}

/* ------------------------------------------------------------------ deal -- */

export interface PickRoundOptions {
  /** The level to deal. Omitted deals both levels, one point each. */
  level?: GrammarLevel;
  /** The bank. Omitted deals from the bundled `GRAMMAR_ITEMS`. */
  items?: readonly GrammarItem[];
  /** Ids the previous round played, so back to back rounds never repeat one. */
  exclude?: readonly string[];
  /** How many questions. Clamped into what the level can supply. */
  count?: number;
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
}

/**
 * Fisher-Yates over a copy, the same step `englishWords.ts` takes: the index is
 * drawn forwards and clamped into the array, so a source that answers exactly
 * `1` cannot read past the end, and a source that never moves anything still
 * deals every candidate.
 */
function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = 0; i < copy.length - 1; i += 1) {
    const drawn = i + Math.floor(random() * (copy.length - i));
    const j = Math.min(Math.max(drawn, i), copy.length - 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** A count that cannot be dealt is no questions, not a broken draw. */
function clampCount(count: number, pool: number): number {
  if (!Number.isFinite(count)) return 0;
  return Math.min(Math.max(Math.floor(count), 0), pool);
}

/**
 * Deal one round: at most one item per point, never an excluded id, and as many
 * questions as the level can supply distinct points for. A thinner round is
 * better than a repeated point, which would let three article questions stand
 * in for a round.
 */
export function pickRound({
  level,
  items = GRAMMAR_ITEMS,
  exclude = [],
  count = ROUND_QUESTIONS,
  random = Math.random,
}: PickRoundOptions = {}): GrammarItem[] {
  const skipped = new Set(exclude);
  const pool = items.filter(
    (item) =>
      !skipped.has(item.id) && (level === undefined || item.level === level),
  );
  const limit = clampCount(count, pool.length);
  const taken = new Set<GrammarPoint>();
  const picked: GrammarItem[] = [];
  for (const item of shuffle(pool, random)) {
    if (picked.length >= limit) break;
    if (taken.has(item.point)) continue;
    taken.add(item.point);
    picked.push(item);
  }
  return picked;
}

/** What one tapped option did, so the screen knows whether to count a miss. */
export type JudgeOutcome = 'right' | 'wrong' | 'ignored';

/**
 * One tapped option: `right` when it is the key, `wrong` when it is not, and
 * `ignored` when it is not an index of this item at all, so a stray tap can
 * never be scored as a miss.
 */
export function judge(item: GrammarItem, choice: number): JudgeOutcome {
  if (!Number.isInteger(choice)) return 'ignored';
  if (choice < 0 || choice >= item.options.length) return 'ignored';
  return choice === item.answer ? 'right' : 'wrong';
}

/**
 * The round's miss count: one per wrong tap, the smaller-is-better score. The
 * grammar screen keeps its round's outcomes and calls this, so the count on
 * screen and the count the tests prove are one count.
 */
export function missCount(outcomes: readonly JudgeOutcome[]): number {
  return outcomes.filter((outcome) => outcome === 'wrong').length;
}
