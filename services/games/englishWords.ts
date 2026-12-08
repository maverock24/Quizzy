/**
 * The English vocabulary the word games draw from: one hundred and twenty
 * records across three levels, each carried by one of two things. Thirty-six
 * carry a bundled photograph, and are the words a child can be shown a
 * picture of. Eighty-four carry a one clause English gloss instead and no
 * picture at all: nothing in `assets/` shows a `butterfly` or a `purpose`.
 * Every one of the 120 carries a recording, so the hard level hears its word
 * and picks the gloss that defines it.
 *
 * Every one of the 120 is dealt by a screen. Spelling draws all forty A1 words
 * at the easy level, photograph or gloss, and the eighty above A1 at the hard
 * one; listening draws the thirty-six photographed words at easy and the same
 * eighty at hard; word memory draws the photographs. The four A1 words no
 * photograph carries were dead content until spelling took the whole level.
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

import { random as appRandom } from '../random';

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
   * photograph carries has one: a glossed word is dealt as a gloss card on the
   * hard level, where a theme would have nothing to group.
   */
  theme?: WordTheme;
  /**
   * The confusable set. Two words a child could read the same way share a
   * group, and the listening game never puts two of them in one item: on a
   * photograph, two thumbnails a small picture confuses; on a glossed word,
   * two clauses that paraphrase each other. A glossed word carries no `theme`
   * (a theme groups photos), so on the hard level the group is the only
   * exclusion there is.
   */
  group?: string;
  /** The `require` handle of the bundled photograph, if one carries the word. */
  image?: number;
  /** The `require` handle of the bundled recording: every word has one. */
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
    audio: require('../../assets/sounds/words/tree.mp3'),
  },
  {
    word: 'water',
    level: 'a1',
    gloss: 'the clear liquid you drink every day',
    audio: require('../../assets/sounds/words/water.mp3'),
  },
  {
    word: 'breakfast',
    level: 'a1',
    gloss: 'the first meal you eat in the morning',
    audio: require('../../assets/sounds/words/breakfast.mp3'),
  },
  {
    word: 'grandmother',
    level: 'a1',
    gloss: 'the mother of your mum or dad',
    audio: require('../../assets/sounds/words/grandmother.mp3'),
  },

  // A2. No photograph carries any of these: all fifty are gloss-only, and the
  // gloss is what the spelling study step shows in place of a picture.
  {
    word: 'conversation',
    level: 'a2',
    gloss: 'when people talk with each other',
    audio: require('../../assets/sounds/words/conversation.mp3'),
  },
  {
    word: 'photographer',
    level: 'a2',
    gloss: 'a person who takes pictures with a camera',
    audio: require('../../assets/sounds/words/photographer.mp3'),
  },
  {
    word: 'competition',
    level: 'a2',
    gloss: 'an event where people try to win',
    audio: require('../../assets/sounds/words/competition.mp3'),
  },
  {
    word: 'dictionary',
    level: 'a2',
    gloss: 'a book that tells you what words mean',
    audio: require('../../assets/sounds/words/dictionary.mp3'),
  },
  {
    word: 'strawberry',
    level: 'a2',
    gloss: 'a small soft red fruit with tiny seeds',
    audio: require('../../assets/sounds/words/strawberry.mp3'),
  },
  {
    word: 'butterfly',
    level: 'a2',
    gloss: 'an insect with big coloured wings',
    audio: require('../../assets/sounds/words/butterfly.mp3'),
  },
  {
    word: 'ambulance',
    level: 'a2',
    gloss: 'a van that takes ill people to hospital',
    audio: require('../../assets/sounds/words/ambulance.mp3'),
  },
  {
    word: 'suitcase',
    level: 'a2',
    gloss: 'a big bag for your clothes when you travel',
    audio: require('../../assets/sounds/words/suitcase.mp3'),
  },
  {
    word: 'umbrella',
    level: 'a2',
    gloss: 'you hold it over your head in the rain',
    audio: require('../../assets/sounds/words/umbrella.mp3'),
  },
  {
    word: 'calendar',
    level: 'a2',
    gloss: 'a chart of the days and months of a year',
    audio: require('../../assets/sounds/words/calendar.mp3'),
  },
  {
    word: 'dinosaur',
    level: 'a2',
    gloss: 'a huge animal that lived long, long ago',
    audio: require('../../assets/sounds/words/dinosaur.mp3'),
  },
  {
    word: 'scissors',
    level: 'a2',
    gloss: 'a tool with two sharp parts for cutting',
    audio: require('../../assets/sounds/words/scissors.mp3'),
  },
  {
    word: 'museum',
    level: 'a2',
    gloss: 'a place where you can see old things',
    audio: require('../../assets/sounds/words/museum.mp3'),
  },
  {
    word: 'desert',
    level: 'a2',
    gloss: 'a very dry place with sand and little rain',
    audio: require('../../assets/sounds/words/desert.mp3'),
  },
  {
    word: 'ocean',
    level: 'a2',
    gloss: 'a very big sea',
    audio: require('../../assets/sounds/words/ocean.mp3'),
  },
  {
    word: 'tent',
    level: 'a2',
    gloss: 'a cloth house you sleep in when you camp',
    audio: require('../../assets/sounds/words/tent.mp3'),
  },
  {
    word: 'arrive',
    level: 'a2',
    gloss: 'to get to a place',
    audio: require('../../assets/sounds/words/arrive.mp3'),
  },
  {
    word: 'borrow',
    level: 'a2',
    gloss: 'to take something and give it back later',
    audio: require('../../assets/sounds/words/borrow.mp3'),
  },
  {
    word: 'decide',
    level: 'a2',
    gloss: 'to choose what to do',
    audio: require('../../assets/sounds/words/decide.mp3'),
  },
  {
    word: 'explain',
    level: 'a2',
    gloss: 'to make something clear so others understand',
    audio: require('../../assets/sounds/words/explain.mp3'),
  },
  {
    word: 'improve',
    level: 'a2',
    gloss: 'to become better at something',
    audio: require('../../assets/sounds/words/improve.mp3'),
  },
  {
    word: 'invent',
    level: 'a2',
    gloss: 'to make something new for the first time',
    audio: require('../../assets/sounds/words/invent.mp3'),
  },
  {
    word: 'prefer',
    level: 'a2',
    gloss: 'to like one thing more than another',
    audio: require('../../assets/sounds/words/prefer.mp3'),
  },
  {
    word: 'prepare',
    level: 'a2',
    gloss: 'to get something ready before you need it',
    audio: require('../../assets/sounds/words/prepare.mp3'),
  },
  {
    word: 'remember',
    level: 'a2',
    gloss: 'to keep something in your mind and not lose it',
    audio: require('../../assets/sounds/words/remember.mp3'),
  },
  {
    word: 'repair',
    level: 'a2',
    gloss: 'to fix something that is broken',
    audio: require('../../assets/sounds/words/repair.mp3'),
  },
  {
    word: 'repeat',
    level: 'a2',
    gloss: 'to say or do something again',
    audio: require('../../assets/sounds/words/repeat.mp3'),
  },
  {
    word: 'whisper',
    level: 'a2',
    gloss: 'to speak very quietly so others cannot hear',
    audio: require('../../assets/sounds/words/whisper.mp3'),
  },
  {
    word: 'disappear',
    level: 'a2',
    gloss: 'to go away and not be seen',
    audio: require('../../assets/sounds/words/disappear.mp3'),
  },
  {
    word: 'shout',
    level: 'a2',
    gloss: 'to say something very loudly',
    audio: require('../../assets/sounds/words/shout.mp3'),
  },
  {
    word: 'amazing',
    level: 'a2',
    gloss: 'very surprising and exciting',
    audio: require('../../assets/sounds/words/amazing.mp3'),
  },
  {
    word: 'broken',
    level: 'a2',
    gloss: 'damaged and not working',
    audio: require('../../assets/sounds/words/broken.mp3'),
  },
  {
    word: 'cheap',
    level: 'a2',
    gloss: 'costing little money',
    audio: require('../../assets/sounds/words/cheap.mp3'),
  },
  {
    word: 'delicious',
    level: 'a2',
    gloss: 'tasting very good',
    audio: require('../../assets/sounds/words/delicious.mp3'),
  },
  {
    word: 'empty',
    level: 'a2',
    gloss: 'with nothing inside',
    audio: require('../../assets/sounds/words/empty.mp3'),
  },
  {
    word: 'enormous',
    level: 'a2',
    gloss: 'very, very big',
    audio: require('../../assets/sounds/words/enormous.mp3'),
  },
  {
    word: 'excellent',
    level: 'a2',
    group: 'firstRate',
    gloss: 'as good as something can be',
    audio: require('../../assets/sounds/words/excellent.mp3'),
  },
  {
    word: 'expensive',
    level: 'a2',
    gloss: 'costing a lot of money',
    audio: require('../../assets/sounds/words/expensive.mp3'),
  },
  {
    word: 'friendly',
    level: 'a2',
    gloss: 'kind and nice to other people',
    audio: require('../../assets/sounds/words/friendly.mp3'),
  },
  {
    word: 'interesting',
    level: 'a2',
    gloss: 'making you want to know more',
    audio: require('../../assets/sounds/words/interesting.mp3'),
  },
  {
    word: 'noisy',
    level: 'a2',
    gloss: 'making a lot of sound',
    audio: require('../../assets/sounds/words/noisy.mp3'),
  },
  {
    word: 'popular',
    level: 'a2',
    gloss: 'liked by many people',
    audio: require('../../assets/sounds/words/popular.mp3'),
  },
  {
    word: 'strange',
    level: 'a2',
    gloss: 'unusual and hard to understand',
    audio: require('../../assets/sounds/words/strange.mp3'),
  },
  {
    word: 'wonderful',
    level: 'a2',
    group: 'firstRate',
    gloss: 'so good that it makes you happy',
    audio: require('../../assets/sounds/words/wonderful.mp3'),
  },
  {
    word: 'suddenly',
    level: 'a2',
    group: 'rightAway',
    gloss: 'quickly, when you did not expect it',
    audio: require('../../assets/sounds/words/suddenly.mp3'),
  },
  {
    word: 'twice',
    level: 'a2',
    gloss: 'two times',
    audio: require('../../assets/sounds/words/twice.mp3'),
  },
  {
    word: 'perhaps',
    level: 'a2',
    gloss: 'used when you are not sure if something is true',
    audio: require('../../assets/sounds/words/perhaps.mp3'),
  },
  {
    word: 'together',
    level: 'a2',
    gloss: 'with another person or other people',
    audio: require('../../assets/sounds/words/together.mp3'),
  },
  {
    word: 'already',
    level: 'a2',
    gloss: 'before now or earlier than you expected',
    audio: require('../../assets/sounds/words/already.mp3'),
  },
  {
    word: 'immediately',
    level: 'a2',
    group: 'rightAway',
    gloss: 'right away, with no waiting',
    audio: require('../../assets/sounds/words/immediately.mp3'),
  },

  // B1. Gloss-only too, and the longest words in the list live here and in A2.
  {
    word: 'knowledge',
    level: 'b1',
    group: 'schooling',
    gloss: 'all the things a person has learned and understands',
    audio: require('../../assets/sounds/words/knowledge.mp3'),
  },
  {
    word: 'experience',
    level: 'b1',
    gloss: 'the things you have done and felt in your life',
    audio: require('../../assets/sounds/words/experience.mp3'),
  },
  {
    word: 'opinion',
    level: 'b1',
    gloss: 'what you think about something',
    audio: require('../../assets/sounds/words/opinion.mp3'),
  },
  {
    word: 'purpose',
    level: 'b1',
    gloss: 'why you do something or why it exists',
    audio: require('../../assets/sounds/words/purpose.mp3'),
  },
  {
    word: 'distance',
    level: 'b1',
    gloss: 'the space between two places',
    audio: require('../../assets/sounds/words/distance.mp3'),
  },
  {
    word: 'pollution',
    level: 'b1',
    gloss: 'dirty air or water caused by waste',
    audio: require('../../assets/sounds/words/pollution.mp3'),
  },
  {
    word: 'education',
    level: 'b1',
    group: 'schooling',
    gloss: 'the teaching and learning you get at school',
    audio: require('../../assets/sounds/words/education.mp3'),
  },
  {
    word: 'attention',
    level: 'b1',
    group: 'noticing',
    gloss: 'watching or listening to something carefully',
    audio: require('../../assets/sounds/words/attention.mp3'),
  },
  {
    word: 'energy',
    level: 'b1',
    gloss: 'the power in your body to move and be active',
    audio: require('../../assets/sounds/words/energy.mp3'),
  },
  {
    word: 'imagination',
    level: 'b1',
    group: 'makingNew',
    gloss: 'the power to make pictures and stories in your mind',
    audio: require('../../assets/sounds/words/imagination.mp3'),
  },
  {
    word: 'achieve',
    level: 'b1',
    group: 'gotResult',
    gloss: 'to do something good after trying hard',
    audio: require('../../assets/sounds/words/achieve.mp3'),
  },
  {
    word: 'avoid',
    level: 'b1',
    gloss: 'to stay away from someone or something',
    audio: require('../../assets/sounds/words/avoid.mp3'),
  },
  {
    word: 'complain',
    level: 'b1',
    gloss: 'to say that something is not good enough',
    audio: require('../../assets/sounds/words/complain.mp3'),
  },
  {
    word: 'continue',
    level: 'b1',
    gloss: 'to keep going and not stop',
    audio: require('../../assets/sounds/words/continue.mp3'),
  },
  {
    word: 'encourage',
    level: 'b1',
    gloss: 'to tell someone that they can do it',
    audio: require('../../assets/sounds/words/encourage.mp3'),
  },
  {
    word: 'protect',
    level: 'b1',
    gloss: 'to keep someone or something safe',
    audio: require('../../assets/sounds/words/protect.mp3'),
  },
  {
    word: 'suggest',
    level: 'b1',
    gloss: 'to offer an idea for someone to think about',
    audio: require('../../assets/sounds/words/suggest.mp3'),
  },
  {
    word: 'notice',
    level: 'b1',
    group: 'noticing',
    gloss: 'to see something and become aware of it',
    audio: require('../../assets/sounds/words/notice.mp3'),
  },
  {
    word: 'allow',
    level: 'b1',
    gloss: 'to say that someone may do something',
    audio: require('../../assets/sounds/words/allow.mp3'),
  },
  {
    word: 'refuse',
    level: 'b1',
    gloss: 'to say no to something you are asked to do',
    audio: require('../../assets/sounds/words/refuse.mp3'),
  },
  {
    word: 'confident',
    level: 'b1',
    gloss: 'sure that you can do something well',
    audio: require('../../assets/sounds/words/confident.mp3'),
  },
  {
    word: 'nervous',
    level: 'b1',
    gloss: 'afraid and worried about something',
    audio: require('../../assets/sounds/words/nervous.mp3'),
  },
  {
    word: 'responsible',
    level: 'b1',
    gloss: 'having the duty to look after something',
    audio: require('../../assets/sounds/words/responsible.mp3'),
  },
  {
    word: 'serious',
    level: 'b1',
    gloss: 'so bad that it needs real care',
    audio: require('../../assets/sounds/words/serious.mp3'),
  },
  {
    word: 'successful',
    level: 'b1',
    group: 'gotResult',
    gloss: 'getting the result you wanted',
    audio: require('../../assets/sounds/words/successful.mp3'),
  },
  {
    word: 'curious',
    level: 'b1',
    gloss: 'wanting to learn about things',
    audio: require('../../assets/sounds/words/curious.mp3'),
  },
  {
    word: 'creative',
    level: 'b1',
    group: 'makingNew',
    gloss: 'good at making new things or ideas',
    audio: require('../../assets/sounds/words/creative.mp3'),
  },
  {
    word: 'honest',
    level: 'b1',
    gloss: 'always telling the truth',
    audio: require('../../assets/sounds/words/honest.mp3'),
  },
  {
    word: 'necessary',
    level: 'b1',
    gloss: 'needed for something to happen',
    audio: require('../../assets/sounds/words/necessary.mp3'),
  },
  {
    word: 'recently',
    level: 'b1',
    gloss: 'not long ago',
    audio: require('../../assets/sounds/words/recently.mp3'),
  },
];

/**
 * The thirty-six words a photograph carries, in list order. Every game that
 * shows a picture draws from this rather than from `ENGLISH_WORDS`, because a
 * glossed word has nothing to show at 171 px.
 */
export const PHOTO_WORDS: readonly PhotoWord[] =
  ENGLISH_WORDS.filter(isPhotoWord);

/**
 * Every A1 word: the thirty-six a photograph carries and the four that only a
 * gloss does (`tree`, `water`, `breakfast`, `grandmother`). Spelling's easy
 * level deals from this, because a screen that can show a gloss as readily as
 * a picture has no reason to hide four words; listening's easy level stays on
 * `PHOTO_WORDS`, because its four options are photographs and a gloss card
 * beside them would be the odd one out.
 */
export const A1_WORDS: readonly EnglishWord[] = ENGLISH_WORDS.filter(
  (entry) => entry.level === 'a1',
);

/**
 * Every word above A1: the eighty glossed A2 and B1 words, and the pool the
 * hard level deals from. No photograph carries any of them, so a game that
 * shows a picture cannot draw here; the gloss is the card the child picks from,
 * and the recording is what the level plays first.
 *
 * Those eighty are also where the glossed `group` tags live: `rightAway`
 * (`suddenly`, `immediately`), `firstRate` (`excellent`, `wonderful`),
 * `schooling` (`knowledge`, `education`), `noticing` (`notice`, `attention`),
 * `makingNew` (`creative`, `imagination`) and `gotResult` (`achieve`,
 * `successful`). Each pair's two clauses can be read for the other word, so no
 * listening item may offer both. The pairs are same-level by construction, and
 * an option never leaves the target's level, so a tag only has to hold inside
 * its own level: `recently` (B1) against `already` (A2) never share an item.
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
  random = appRandom,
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
