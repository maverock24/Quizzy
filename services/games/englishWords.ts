/**
 * The English vocabulary the word games draw from: one hundred and twenty
 * records across three levels, each carried by one of two things. Thirty-six
 * carry a bundled photograph and its recording, and are the words a child can
 * be shown a picture of. Eighty-four carry a one clause English gloss instead,
 * and no picture and no recording at all: nothing in `assets/` shows a
 * `butterfly` or a `purpose`.
 *
 * The list is our own selection, screened word by word against the Cambridge
 * English Pre A1 Starters, A1 Movers and A2 Flyers word lists for the A1 and A2
 * tiers and against the per-word CEFR label in the Cambridge Dictionary for B1.
 * Nothing here is a compiled list: no Cambridge list, in whole or in part, is
 * copied into this file, and every level is the record's own claim.
 *
 * One labelling decision, so a reviewer can check it: Cambridge's ladder opens
 * at Pre A1 Starters, and every Starters word is tagged `a1` here rather than
 * `pre-a1`. Three tags are what the level selector needs, and a primary
 * classroom calls everything up to Movers "A1" anyway.
 *
 * The per-word level used to be a comment rather than a field, on the grounds
 * that nothing read it. Something does now: a draw can be filtered to one level.
 *
 * Pure like the rest of `services/games/`. No React, no `t()`, no storage, no
 * clock, nothing throws. Randomness is injected, and a draw is clamped into the
 * pool so a source that answers exactly 1 cannot deal `undefined`.
 */

export type WordTheme =
  | 'animals'
  | 'food'
  | 'home'
  | 'clothes'
  | 'toys'
  | 'school';

/**
 * The three levels a word is tagged with. `a1` covers Cambridge's Pre A1
 * Starters and A1 Movers, `a2` is A2 Flyers and `b1` is a B1 dictionary label.
 */
export type EnglishLevel = 'a1' | 'a2' | 'b1';

/** The levels, easiest first, in the order a selector should offer them. */
export const LEVELS: readonly EnglishLevel[] = ['a1', 'a2', 'b1'];

export interface EnglishWord {
  /** The word itself, lowercase: what the child hears and spells. */
  word: string;
  /** The level the word is tagged with. */
  level: EnglishLevel;
  /**
   * The theme a listening question draws its distractors from. Only a word a
   * photograph carries has one: a gloss-only word is never a listening option
   * until the game knows how to draw four glosses at one level.
   */
  theme?: WordTheme;
  /**
   * The confusable set. Two words a small thumbnail can confuse share a group,
   * and the listening game never offers one as the other's distractor. Absent
   * on a gloss-only word, for the same reason as `theme`.
   */
  group?: string;
  /** The `require` handle of the bundled photograph, if one carries the word. */
  image?: number;
  /** The `require` handle of the bundled recording, if one carries the word. */
  audio?: number;
  /**
   * One clause in plain English that defines the word without using it. Every
   * word no photograph carries must have one; a photo word may, but nothing
   * reads it.
   */
  gloss?: string;
}

/**
 * A word one of the thirty-six photographs carries, with every field the
 * photo-carried games need present. The games that show a picture take this
 * rather than `EnglishWord`, so a gloss-only word cannot reach them by mistake.
 */
export type PhotoWord = EnglishWord & {
  theme: WordTheme;
  group: string;
  image: number;
  audio: number;
};

/** True when a photograph and its recording carry this word. */
export function isPhotoWord(entry: EnglishWord): entry is PhotoWord {
  return (
    entry.theme !== undefined &&
    entry.group !== undefined &&
    entry.image !== undefined &&
    entry.audio !== undefined
  );
}

/** Words in one spelling round and one listening round. */
export const ROUND_WORDS = 6;

/**
 * One hundred and twenty words: forty A1, fifty A2, thirty B1. The thirty-six
 * photo words come first, in a child's own order (pet, food, bed, shoe, ball,
 * book), and the gloss-only words follow by level.
 *
 * The order matters to nothing but the reading: a draw shuffles.
 */
export const ENGLISH_WORDS: readonly EnglishWord[] = [
  // Animals. `cat`, `dog` and `rabbit` share `pets`: kitten and puppy are not
  // in the list, but a seven year old can name a photo of either.
  {
    word: 'cat',
    level: 'a1',
    theme: 'animals',
    group: 'pets',
    image: require('../../assets/games/words/cat.jpg'),
    audio: require('../../assets/sounds/words/cat.mp3'),
  },
  {
    word: 'dog',
    level: 'a1',
    theme: 'animals',
    group: 'pets',
    image: require('../../assets/games/words/dog.jpg'),
    audio: require('../../assets/sounds/words/dog.mp3'),
  },
  {
    word: 'duck',
    level: 'a1',
    theme: 'animals',
    group: 'duck',
    image: require('../../assets/games/words/duck.jpg'),
    audio: require('../../assets/sounds/words/duck.mp3'),
  },
  {
    word: 'rabbit',
    level: 'a1',
    theme: 'animals',
    group: 'pets',
    // The one reuse: the memory game already ships this photo, and that set
    // stays byte-identical.
    image: require('../../assets/games/memory/rabbit.jpg'),
    audio: require('../../assets/sounds/words/rabbit.mp3'),
  },
  {
    word: 'horse',
    level: 'a1',
    theme: 'animals',
    group: 'horse',
    image: require('../../assets/games/words/horse.jpg'),
    audio: require('../../assets/sounds/words/horse.mp3'),
  },
  {
    word: 'frog',
    level: 'a1',
    theme: 'animals',
    group: 'frog',
    image: require('../../assets/games/words/frog.jpg'),
    audio: require('../../assets/sounds/words/frog.mp3'),
  },

  // Food. `bread` and `cake` share `bakery`: both are baked and both are
  // photographed close up.
  {
    word: 'apple',
    level: 'a1',
    theme: 'food',
    group: 'apple',
    image: require('../../assets/games/words/apple.jpg'),
    audio: require('../../assets/sounds/words/apple.mp3'),
  },
  {
    word: 'banana',
    level: 'a1',
    theme: 'food',
    group: 'banana',
    image: require('../../assets/games/words/banana.jpg'),
    audio: require('../../assets/sounds/words/banana.mp3'),
  },
  {
    word: 'egg',
    level: 'a1',
    theme: 'food',
    group: 'egg',
    image: require('../../assets/games/words/egg.jpg'),
    audio: require('../../assets/sounds/words/egg.mp3'),
  },
  {
    word: 'cake',
    level: 'a1',
    theme: 'food',
    group: 'bakery',
    image: require('../../assets/games/words/cake.jpg'),
    audio: require('../../assets/sounds/words/cake.mp3'),
  },
  {
    word: 'bread',
    level: 'a1',
    theme: 'food',
    group: 'bakery',
    image: require('../../assets/games/words/bread.jpg'),
    audio: require('../../assets/sounds/words/bread.mp3'),
  },
  {
    word: 'carrot',
    level: 'a1',
    theme: 'food',
    group: 'carrot',
    image: require('../../assets/games/words/carrot.jpg'),
    audio: require('../../assets/sounds/words/carrot.mp3'),
  },

  // Home. `door` and `window` share `openings`: one is a hole in the wall, the
  // other fills one.
  {
    word: 'bed',
    level: 'a1',
    theme: 'home',
    group: 'bed',
    image: require('../../assets/games/words/bed.jpg'),
    audio: require('../../assets/sounds/words/bed.mp3'),
  },
  {
    word: 'chair',
    level: 'a1',
    theme: 'home',
    group: 'chair',
    image: require('../../assets/games/words/chair.jpg'),
    audio: require('../../assets/sounds/words/chair.mp3'),
  },
  {
    word: 'door',
    level: 'a1',
    theme: 'home',
    group: 'openings',
    image: require('../../assets/games/words/door.jpg'),
    audio: require('../../assets/sounds/words/door.mp3'),
  },
  {
    word: 'table',
    level: 'a1',
    theme: 'home',
    group: 'table',
    image: require('../../assets/games/words/table.jpg'),
    audio: require('../../assets/sounds/words/table.mp3'),
  },
  {
    word: 'window',
    level: 'a1',
    theme: 'home',
    group: 'openings',
    image: require('../../assets/games/words/window.jpg'),
    audio: require('../../assets/sounds/words/window.mp3'),
  },
  {
    word: 'house',
    level: 'a1',
    theme: 'home',
    group: 'house',
    image: require('../../assets/games/words/house.jpg'),
    audio: require('../../assets/sounds/words/house.mp3'),
  },
  {
    word: 'lamp',
    level: 'a1',
    theme: 'home',
    group: 'lamp',
    image: require('../../assets/games/words/lamp.jpg'),
    audio: require('../../assets/sounds/words/lamp.mp3'),
  },

  // Clothes. `shoe` and `sock` share `footwear`: both are one white thing on a
  // plain surface until you look closely.
  {
    word: 'hat',
    level: 'a1',
    theme: 'clothes',
    group: 'hat',
    image: require('../../assets/games/words/hat.jpg'),
    audio: require('../../assets/sounds/words/hat.mp3'),
  },
  {
    word: 'shoe',
    level: 'a1',
    theme: 'clothes',
    group: 'footwear',
    image: require('../../assets/games/words/shoe.jpg'),
    audio: require('../../assets/sounds/words/shoe.mp3'),
  },
  {
    word: 'sock',
    level: 'a1',
    theme: 'clothes',
    group: 'footwear',
    image: require('../../assets/games/words/sock.jpg'),
    audio: require('../../assets/sounds/words/sock.mp3'),
  },
  {
    word: 'dress',
    level: 'a1',
    theme: 'clothes',
    group: 'dress',
    image: require('../../assets/games/words/dress.jpg'),
    audio: require('../../assets/sounds/words/dress.mp3'),
  },
  {
    word: 'shirt',
    level: 'a1',
    theme: 'clothes',
    group: 'shirt',
    image: require('../../assets/games/words/shirt.jpg'),
    audio: require('../../assets/sounds/words/shirt.mp3'),
  },
  {
    word: 'bag',
    level: 'a1',
    theme: 'clothes',
    group: 'bag',
    image: require('../../assets/games/words/bag.jpg'),
    audio: require('../../assets/sounds/words/bag.mp3'),
  },

  // Toys. `ball` and `balloon` share `round`: a sphere at 82 px is a sphere.
  {
    word: 'ball',
    level: 'a1',
    theme: 'toys',
    group: 'round',
    image: require('../../assets/games/words/ball.jpg'),
    audio: require('../../assets/sounds/words/ball.mp3'),
  },
  {
    word: 'car',
    level: 'a1',
    theme: 'toys',
    group: 'car',
    image: require('../../assets/games/words/car.jpg'),
    audio: require('../../assets/sounds/words/car.mp3'),
  },
  {
    word: 'train',
    level: 'a1',
    theme: 'toys',
    group: 'train',
    image: require('../../assets/games/words/train.jpg'),
    audio: require('../../assets/sounds/words/train.mp3'),
  },
  {
    word: 'balloon',
    level: 'a1',
    theme: 'toys',
    group: 'round',
    image: require('../../assets/games/words/balloon.jpg'),
    audio: require('../../assets/sounds/words/balloon.mp3'),
  },
  {
    word: 'kite',
    level: 'a1',
    theme: 'toys',
    group: 'kite',
    image: require('../../assets/games/words/kite.jpg'),
    audio: require('../../assets/sounds/words/kite.mp3'),
  },
  {
    word: 'robot',
    level: 'a1',
    theme: 'toys',
    group: 'robot',
    image: require('../../assets/games/words/robot.jpg'),
    audio: require('../../assets/sounds/words/robot.mp3'),
  },

  // School. `pencil` and `crayon` share `writing`: two long thin drawing tools.
  {
    word: 'book',
    level: 'a1',
    theme: 'school',
    group: 'book',
    image: require('../../assets/games/words/book.jpg'),
    audio: require('../../assets/sounds/words/book.mp3'),
  },
  {
    word: 'pencil',
    level: 'a1',
    theme: 'school',
    group: 'writing',
    image: require('../../assets/games/words/pencil.jpg'),
    audio: require('../../assets/sounds/words/pencil.mp3'),
  },
  {
    word: 'crayon',
    level: 'a1',
    theme: 'school',
    group: 'writing',
    image: require('../../assets/games/words/crayon.jpg'),
    audio: require('../../assets/sounds/words/crayon.mp3'),
  },
  {
    word: 'ruler',
    level: 'a1',
    theme: 'school',
    group: 'ruler',
    image: require('../../assets/games/words/ruler.jpg'),
    audio: require('../../assets/sounds/words/ruler.mp3'),
  },
  {
    word: 'eraser',
    level: 'a1',
    theme: 'school',
    group: 'eraser',
    image: require('../../assets/games/words/eraser.jpg'),
    audio: require('../../assets/sounds/words/eraser.mp3'),
  },
  // The four A1 words that no bundled photograph carries. Every A1 word with a
  // picture is above; these four are the level's gloss-only tail.
  {
    word: 'tree',
    level: 'a1',
    gloss: 'a tall plant with a hard stem and leaves',
  },
  {
    word: 'water',
    level: 'a1',
    gloss: 'the clear liquid you drink every day',
  },
  {
    word: 'breakfast',
    level: 'a1',
    gloss: 'the first meal you eat in the morning',
  },
  {
    word: 'grandmother',
    level: 'a1',
    gloss: 'the mother of your mum or dad',
  },

  // A2. No photograph carries any of these: all fifty are gloss-only, and the
  // gloss is what the spelling study step shows in place of a picture.
  {
    word: 'conversation',
    level: 'a2',
    gloss: 'when people talk with each other',
  },
  {
    word: 'photographer',
    level: 'a2',
    gloss: 'a person who takes pictures with a camera',
  },
  {
    word: 'competition',
    level: 'a2',
    gloss: 'an event where people try to win',
  },
  {
    word: 'dictionary',
    level: 'a2',
    gloss: 'a book that tells you what words mean',
  },
  {
    word: 'strawberry',
    level: 'a2',
    gloss: 'a small soft red fruit with tiny seeds',
  },
  {
    word: 'butterfly',
    level: 'a2',
    gloss: 'an insect with big coloured wings',
  },
  {
    word: 'ambulance',
    level: 'a2',
    gloss: 'a van that takes ill people to hospital',
  },
  {
    word: 'suitcase',
    level: 'a2',
    gloss: 'a big bag for your clothes when you travel',
  },
  {
    word: 'umbrella',
    level: 'a2',
    gloss: 'you hold it over your head in the rain',
  },
  {
    word: 'calendar',
    level: 'a2',
    gloss: 'a chart of the days and months of a year',
  },
  {
    word: 'dinosaur',
    level: 'a2',
    gloss: 'a huge animal that lived long, long ago',
  },
  {
    word: 'scissors',
    level: 'a2',
    gloss: 'a tool with two sharp parts for cutting',
  },
  {
    word: 'museum',
    level: 'a2',
    gloss: 'a place where you can see old things',
  },
  {
    word: 'desert',
    level: 'a2',
    gloss: 'a very dry place with sand and little rain',
  },
  {
    word: 'ocean',
    level: 'a2',
    gloss: 'a very big sea',
  },
  {
    word: 'tent',
    level: 'a2',
    gloss: 'a cloth house you sleep in when you camp',
  },
  {
    word: 'arrive',
    level: 'a2',
    gloss: 'to get to a place',
  },
  {
    word: 'borrow',
    level: 'a2',
    gloss: 'to take something and give it back later',
  },
  {
    word: 'decide',
    level: 'a2',
    gloss: 'to choose what to do',
  },
  {
    word: 'explain',
    level: 'a2',
    gloss: 'to make something clear so others understand',
  },
  {
    word: 'improve',
    level: 'a2',
    gloss: 'to become better at something',
  },
  {
    word: 'invent',
    level: 'a2',
    gloss: 'to make something new for the first time',
  },
  {
    word: 'prefer',
    level: 'a2',
    gloss: 'to like one thing more than another',
  },
  {
    word: 'prepare',
    level: 'a2',
    gloss: 'to get something ready before you need it',
  },
  {
    word: 'remember',
    level: 'a2',
    gloss: 'to keep something in your mind and not lose it',
  },
  {
    word: 'repair',
    level: 'a2',
    gloss: 'to fix something that is broken',
  },
  {
    word: 'repeat',
    level: 'a2',
    gloss: 'to say or do something again',
  },
  {
    word: 'whisper',
    level: 'a2',
    gloss: 'to speak very quietly so others cannot hear',
  },
  {
    word: 'disappear',
    level: 'a2',
    gloss: 'to go away and not be seen',
  },
  {
    word: 'shout',
    level: 'a2',
    gloss: 'to say something very loudly',
  },
  {
    word: 'amazing',
    level: 'a2',
    gloss: 'very surprising and exciting',
  },
  {
    word: 'broken',
    level: 'a2',
    gloss: 'damaged and not working',
  },
  {
    word: 'cheap',
    level: 'a2',
    gloss: 'costing little money',
  },
  {
    word: 'delicious',
    level: 'a2',
    gloss: 'tasting very good',
  },
  {
    word: 'empty',
    level: 'a2',
    gloss: 'with nothing inside',
  },
  {
    word: 'enormous',
    level: 'a2',
    gloss: 'very, very big',
  },
  {
    word: 'excellent',
    level: 'a2',
    gloss: 'as good as something can be',
  },
  {
    word: 'expensive',
    level: 'a2',
    gloss: 'costing a lot of money',
  },
  {
    word: 'friendly',
    level: 'a2',
    gloss: 'kind and nice to other people',
  },
  {
    word: 'interesting',
    level: 'a2',
    gloss: 'making you want to know more',
  },
  {
    word: 'noisy',
    level: 'a2',
    gloss: 'making a lot of sound',
  },
  {
    word: 'popular',
    level: 'a2',
    gloss: 'liked by many people',
  },
  {
    word: 'strange',
    level: 'a2',
    gloss: 'unusual and hard to understand',
  },
  {
    word: 'wonderful',
    level: 'a2',
    gloss: 'so good that it makes you happy',
  },
  {
    word: 'suddenly',
    level: 'a2',
    gloss: 'quickly, when you did not expect it',
  },
  {
    word: 'twice',
    level: 'a2',
    gloss: 'two times',
  },
  {
    word: 'perhaps',
    level: 'a2',
    gloss: 'used when you are not sure if something is true',
  },
  {
    word: 'together',
    level: 'a2',
    gloss: 'with another person or other people',
  },
  {
    word: 'already',
    level: 'a2',
    gloss: 'before now or earlier than you expected',
  },
  {
    word: 'immediately',
    level: 'a2',
    gloss: 'right away, with no waiting',
  },

  // B1. Gloss-only too, and the longest words in the list live here and in A2.
  {
    word: 'knowledge',
    level: 'b1',
    gloss: 'all the things a person has learned and understands',
  },
  {
    word: 'experience',
    level: 'b1',
    gloss: 'the things you have done and felt in your life',
  },
  {
    word: 'opinion',
    level: 'b1',
    gloss: 'what you think about something',
  },
  {
    word: 'purpose',
    level: 'b1',
    gloss: 'why you do something or why it exists',
  },
  {
    word: 'distance',
    level: 'b1',
    gloss: 'the space between two places',
  },
  {
    word: 'pollution',
    level: 'b1',
    gloss: 'dirty air or water caused by waste',
  },
  {
    word: 'education',
    level: 'b1',
    gloss: 'the teaching and learning you get at school',
  },
  {
    word: 'attention',
    level: 'b1',
    gloss: 'watching or listening to something carefully',
  },
  {
    word: 'energy',
    level: 'b1',
    gloss: 'the power in your body to move and be active',
  },
  {
    word: 'imagination',
    level: 'b1',
    gloss: 'the power to make pictures and stories in your mind',
  },
  {
    word: 'achieve',
    level: 'b1',
    gloss: 'to do something good after trying hard',
  },
  {
    word: 'avoid',
    level: 'b1',
    gloss: 'to stay away from someone or something',
  },
  {
    word: 'complain',
    level: 'b1',
    gloss: 'to say that something is not good enough',
  },
  {
    word: 'continue',
    level: 'b1',
    gloss: 'to keep going and not stop',
  },
  {
    word: 'encourage',
    level: 'b1',
    gloss: 'to tell someone that they can do it',
  },
  {
    word: 'protect',
    level: 'b1',
    gloss: 'to keep someone or something safe',
  },
  {
    word: 'suggest',
    level: 'b1',
    gloss: 'to offer an idea for someone to think about',
  },
  {
    word: 'notice',
    level: 'b1',
    gloss: 'to see something and become aware of it',
  },
  {
    word: 'allow',
    level: 'b1',
    gloss: 'to say that someone may do something',
  },
  {
    word: 'refuse',
    level: 'b1',
    gloss: 'to say no to something you are asked to do',
  },
  {
    word: 'confident',
    level: 'b1',
    gloss: 'sure that you can do something well',
  },
  {
    word: 'nervous',
    level: 'b1',
    gloss: 'afraid and worried about something',
  },
  {
    word: 'responsible',
    level: 'b1',
    gloss: 'having the duty to look after something',
  },
  {
    word: 'serious',
    level: 'b1',
    gloss: 'so bad that it needs real care',
  },
  {
    word: 'successful',
    level: 'b1',
    gloss: 'getting the result you wanted',
  },
  {
    word: 'curious',
    level: 'b1',
    gloss: 'wanting to learn about things',
  },
  {
    word: 'creative',
    level: 'b1',
    gloss: 'good at making new things or ideas',
  },
  {
    word: 'honest',
    level: 'b1',
    gloss: 'always telling the truth',
  },
  {
    word: 'necessary',
    level: 'b1',
    gloss: 'needed for something to happen',
  },
  {
    word: 'recently',
    level: 'b1',
    gloss: 'not long ago',
  },
];

/**
 * The thirty-six words a photograph carries, in list order. Every game that
 * shows a picture draws from this rather than from `ENGLISH_WORDS`, because a
 * gloss-only word has nothing to show at 171 px and nothing to play.
 */
export const PHOTO_WORDS: readonly PhotoWord[] =
  ENGLISH_WORDS.filter(isPhotoWord);

/**
 * Every word above A1: the eighty glossed A2 and B1 words, and the pool the
 * hard level deals from. No photograph and no recording carries any of them, so
 * a game that shows a picture cannot draw here; the gloss is the carrier.
 */
export const HARD_WORDS: readonly EnglishWord[] = ENGLISH_WORDS.filter(
  (entry) => entry.level !== 'a1',
);

export interface PickWordsOptions {
  /** How many words to deal. Clamped into `0..pool.length`. */
  count: number;
  /** The pool to draw from. Omitted draws from all one hundred and twenty. */
  words?: readonly EnglishWord[];
  /** Draw from one level only. Omitted draws from every level. */
  level?: EnglishLevel;
  /** Random source in `[0, 1)`. Injected so a caller can seed it. */
  random?: () => number;
  /** Words to leave out, by `word`: the round already played them. */
  exclude?: readonly string[];
}

/** A count that cannot be dealt is no words at all, not a broken draw. */
function clampCount(count: number, pool: number): number {
  if (!Number.isFinite(count)) {
    return 0;
  }
  return Math.min(Math.max(Math.floor(count), 0), pool);
}

/**
 * Fisher-Yates over a copy, the same step `services/games/memoryDeck.ts` takes:
 * the draw is clamped into the array so a source that answers exactly 1 cannot
 * read past the end, and a source that never moves anything still deals a
 * whole pool rather than a partial one.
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

/**
 * Deal `count` distinct words from the pool, minus anything excluded. Never
 * repeats a word, and returns what it has when the pool is short of the count
 * rather than throwing: a theme running out is a smaller round, not a crash.
 */
export function pickWords({
  count,
  words = ENGLISH_WORDS,
  level,
  random = Math.random,
  exclude = [],
}: PickWordsOptions): EnglishWord[] {
  const skipped = new Set(exclude);
  const pool = words.filter(
    (entry) =>
      !skipped.has(entry.word) &&
      (level === undefined || entry.level === level),
  );
  return shuffle(pool, random).slice(0, clampCount(count, pool.length));
}

/**
 * Deal one round: six distinct words, shortest first, all of one level when a
 * level is given. The graded shape (three three-letter words, two four-letter,
 * one five-letter) is not enforced: a pool running short would make such a
 * round impossible, and the length sort alone keeps most of the ramp.
 */
export function pickRound(
  options: Omit<PickWordsOptions, 'count'> = {},
): EnglishWord[] {
  const dealt = pickWords({ ...options, count: ROUND_WORDS });
  return [...dealt].sort((a, b) => a.word.length - b.word.length);
}
