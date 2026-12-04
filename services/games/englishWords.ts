/**
 * The English vocabulary the three word games draw from: one record per word,
 * carrying the word, its theme, the confusable group it must never be a
 * listening distractor for, and the two bundled handles it needs.
 *
 * The word list is our own selection, screened against the Cambridge English
 * Pre A1 Starters word list for level and chosen so a photograph can carry the
 * meaning at 82 px, the size a card is on a 390 px phone. Nothing here is a
 * compiled list: 35 of the 36 words are Pre A1 Starters vocabulary and
 * `rabbit` is A1 Movers, which is why it is the one word whose photograph the
 * memory game already ships. The per-word level is deliberately not a field:
 * nothing would read it, and the split is stated once here instead.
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

export interface EnglishWord {
  /** The word itself, lowercase: what the child hears and spells. */
  word: string;
  /** The theme a listening question draws its distractors from. */
  theme: WordTheme;
  /**
   * The confusable set. Two words a small thumbnail can confuse share a group,
   * and the listening game never offers one as the other's distractor.
   */
  group: string;
  /** The `require` handle of the bundled photograph. */
  image: number;
  /** The `require` handle of the bundled recording of the word. */
  audio: number;
}

/** Words in one spelling round and one listening round. */
export const ROUND_WORDS = 6;

/**
 * Thirty-six words, six themes. The order is a child's own world first: pet,
 * food, bed, shoe, ball, book.
 */
export const ENGLISH_WORDS: readonly EnglishWord[] = [
  // Animals. `cat`, `dog` and `rabbit` share `pets`: kitten and puppy are not
  // in the list, but a seven year old can name a photo of either.
  {
    word: 'cat',
    theme: 'animals',
    group: 'pets',
    image: require('../../assets/games/words/cat.jpg'),
    audio: require('../../assets/sounds/words/cat.mp3'),
  },
  {
    word: 'dog',
    theme: 'animals',
    group: 'pets',
    image: require('../../assets/games/words/dog.jpg'),
    audio: require('../../assets/sounds/words/dog.mp3'),
  },
  {
    word: 'duck',
    theme: 'animals',
    group: 'duck',
    image: require('../../assets/games/words/duck.jpg'),
    audio: require('../../assets/sounds/words/duck.mp3'),
  },
  {
    word: 'rabbit',
    theme: 'animals',
    group: 'pets',
    // The one reuse: the memory game already ships this photo, and that set
    // stays byte-identical.
    image: require('../../assets/games/memory/rabbit.jpg'),
    audio: require('../../assets/sounds/words/rabbit.mp3'),
  },
  {
    word: 'horse',
    theme: 'animals',
    group: 'horse',
    image: require('../../assets/games/words/horse.jpg'),
    audio: require('../../assets/sounds/words/horse.mp3'),
  },
  {
    word: 'frog',
    theme: 'animals',
    group: 'frog',
    image: require('../../assets/games/words/frog.jpg'),
    audio: require('../../assets/sounds/words/frog.mp3'),
  },

  // Food. `bread` and `cake` share `bakery`: both are baked and both are
  // photographed close up.
  {
    word: 'apple',
    theme: 'food',
    group: 'apple',
    image: require('../../assets/games/words/apple.jpg'),
    audio: require('../../assets/sounds/words/apple.mp3'),
  },
  {
    word: 'banana',
    theme: 'food',
    group: 'banana',
    image: require('../../assets/games/words/banana.jpg'),
    audio: require('../../assets/sounds/words/banana.mp3'),
  },
  {
    word: 'egg',
    theme: 'food',
    group: 'egg',
    image: require('../../assets/games/words/egg.jpg'),
    audio: require('../../assets/sounds/words/egg.mp3'),
  },
  {
    word: 'cake',
    theme: 'food',
    group: 'bakery',
    image: require('../../assets/games/words/cake.jpg'),
    audio: require('../../assets/sounds/words/cake.mp3'),
  },
  {
    word: 'bread',
    theme: 'food',
    group: 'bakery',
    image: require('../../assets/games/words/bread.jpg'),
    audio: require('../../assets/sounds/words/bread.mp3'),
  },
  {
    word: 'carrot',
    theme: 'food',
    group: 'carrot',
    image: require('../../assets/games/words/carrot.jpg'),
    audio: require('../../assets/sounds/words/carrot.mp3'),
  },

  // Home. `door` and `window` share `openings`: one is a hole in the wall, the
  // other fills one.
  {
    word: 'bed',
    theme: 'home',
    group: 'bed',
    image: require('../../assets/games/words/bed.jpg'),
    audio: require('../../assets/sounds/words/bed.mp3'),
  },
  {
    word: 'chair',
    theme: 'home',
    group: 'chair',
    image: require('../../assets/games/words/chair.jpg'),
    audio: require('../../assets/sounds/words/chair.mp3'),
  },
  {
    word: 'door',
    theme: 'home',
    group: 'openings',
    image: require('../../assets/games/words/door.jpg'),
    audio: require('../../assets/sounds/words/door.mp3'),
  },
  {
    word: 'table',
    theme: 'home',
    group: 'table',
    image: require('../../assets/games/words/table.jpg'),
    audio: require('../../assets/sounds/words/table.mp3'),
  },
  {
    word: 'window',
    theme: 'home',
    group: 'openings',
    image: require('../../assets/games/words/window.jpg'),
    audio: require('../../assets/sounds/words/window.mp3'),
  },
  {
    word: 'house',
    theme: 'home',
    group: 'house',
    image: require('../../assets/games/words/house.jpg'),
    audio: require('../../assets/sounds/words/house.mp3'),
  },
  {
    word: 'lamp',
    theme: 'home',
    group: 'lamp',
    image: require('../../assets/games/words/lamp.jpg'),
    audio: require('../../assets/sounds/words/lamp.mp3'),
  },

  // Clothes. `shoe` and `sock` share `footwear`: both are one white thing on a
  // plain surface until you look closely.
  {
    word: 'hat',
    theme: 'clothes',
    group: 'hat',
    image: require('../../assets/games/words/hat.jpg'),
    audio: require('../../assets/sounds/words/hat.mp3'),
  },
  {
    word: 'shoe',
    theme: 'clothes',
    group: 'footwear',
    image: require('../../assets/games/words/shoe.jpg'),
    audio: require('../../assets/sounds/words/shoe.mp3'),
  },
  {
    word: 'sock',
    theme: 'clothes',
    group: 'footwear',
    image: require('../../assets/games/words/sock.jpg'),
    audio: require('../../assets/sounds/words/sock.mp3'),
  },
  {
    word: 'dress',
    theme: 'clothes',
    group: 'dress',
    image: require('../../assets/games/words/dress.jpg'),
    audio: require('../../assets/sounds/words/dress.mp3'),
  },
  {
    word: 'shirt',
    theme: 'clothes',
    group: 'shirt',
    image: require('../../assets/games/words/shirt.jpg'),
    audio: require('../../assets/sounds/words/shirt.mp3'),
  },
  {
    word: 'bag',
    theme: 'clothes',
    group: 'bag',
    image: require('../../assets/games/words/bag.jpg'),
    audio: require('../../assets/sounds/words/bag.mp3'),
  },

  // Toys. `ball` and `balloon` share `round`: a sphere at 82 px is a sphere.
  {
    word: 'ball',
    theme: 'toys',
    group: 'round',
    image: require('../../assets/games/words/ball.jpg'),
    audio: require('../../assets/sounds/words/ball.mp3'),
  },
  {
    word: 'car',
    theme: 'toys',
    group: 'car',
    image: require('../../assets/games/words/car.jpg'),
    audio: require('../../assets/sounds/words/car.mp3'),
  },
  {
    word: 'train',
    theme: 'toys',
    group: 'train',
    image: require('../../assets/games/words/train.jpg'),
    audio: require('../../assets/sounds/words/train.mp3'),
  },
  {
    word: 'balloon',
    theme: 'toys',
    group: 'round',
    image: require('../../assets/games/words/balloon.jpg'),
    audio: require('../../assets/sounds/words/balloon.mp3'),
  },
  {
    word: 'kite',
    theme: 'toys',
    group: 'kite',
    image: require('../../assets/games/words/kite.jpg'),
    audio: require('../../assets/sounds/words/kite.mp3'),
  },
  {
    word: 'robot',
    theme: 'toys',
    group: 'robot',
    image: require('../../assets/games/words/robot.jpg'),
    audio: require('../../assets/sounds/words/robot.mp3'),
  },

  // School. `pencil` and `crayon` share `writing`: two long thin drawing tools.
  {
    word: 'book',
    theme: 'school',
    group: 'book',
    image: require('../../assets/games/words/book.jpg'),
    audio: require('../../assets/sounds/words/book.mp3'),
  },
  {
    word: 'pencil',
    theme: 'school',
    group: 'writing',
    image: require('../../assets/games/words/pencil.jpg'),
    audio: require('../../assets/sounds/words/pencil.mp3'),
  },
  {
    word: 'crayon',
    theme: 'school',
    group: 'writing',
    image: require('../../assets/games/words/crayon.jpg'),
    audio: require('../../assets/sounds/words/crayon.mp3'),
  },
  {
    word: 'ruler',
    theme: 'school',
    group: 'ruler',
    image: require('../../assets/games/words/ruler.jpg'),
    audio: require('../../assets/sounds/words/ruler.mp3'),
  },
  {
    word: 'eraser',
    theme: 'school',
    group: 'eraser',
    image: require('../../assets/games/words/eraser.jpg'),
    audio: require('../../assets/sounds/words/eraser.mp3'),
  },
];

export interface PickWordsOptions {
  /** How many words to deal. Clamped into `0..pool.length`. */
  count: number;
  /** The pool to draw from. Omitted draws from the bundled thirty-six. */
  words?: readonly EnglishWord[];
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
  random = Math.random,
  exclude = [],
}: PickWordsOptions): EnglishWord[] {
  const skipped = new Set(exclude);
  const pool = words.filter((entry) => !skipped.has(entry.word));
  return shuffle(pool, random).slice(0, clampCount(count, pool.length));
}

/**
 * Deal one round: six distinct words, shortest first. The graded shape
 * (three three-letter words, two four-letter, one five-letter) is not enforced:
 * a theme running short would make such a round impossible, and the length
 * sort alone keeps most of the ramp.
 */
export function pickRound(
  options: Omit<PickWordsOptions, 'count'> = {},
): EnglishWord[] {
  const dealt = pickWords({ ...options, count: ROUND_WORDS });
  return [...dealt].sort((a, b) => a.word.length - b.word.length);
}
