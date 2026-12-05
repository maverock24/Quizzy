/**
 * The photo manifest for the memory game, the picture puzzle and the word
 * photos.
 *
 * Every URL, size and credit below is copied verbatim from
 * `.scratch/dame-photos/research/3.md` sections 5.1, 5.2 and 5.3, and from the
 * Unsplash photo pages named in `pageUrl`. This file is the only place a CDN
 * URL is written down: `scripts/checkGamePhotos.js` reads the committed bytes
 * back against these records, and `scripts/checkGamePhotos.js --credits` prints
 * the notices block from them, so nothing is retyped by hand anywhere else.
 *
 * CommonJS with no dependencies on purpose. The audit is a build-time check,
 * not app code, and the magic-byte and frame-header parsing below are small
 * enough to own rather than to pull a decoder in for.
 */

const MEMORY_DIR = 'assets/games/memory';
const PUZZLE_DIR = 'assets/games/puzzle';
const WORDS_DIR = 'assets/games/words';

/** The request the memory cards were cropped with, proven at `w=512`. */
const MEMORY_PARAMS = '?w=512&h=512&fit=crop&crop=entropy&q=75&fm=jpg';
/** The request the puzzle pictures were cropped with, proven at `w=1200`. */
const PUZZLE_PARAMS = '?w=1200&h=1200&fit=crop&crop=entropy&q=80&fm=jpg';
/**
 * The request the word photos were cropped with. `q=75` was measured over the
 * 80 KB per-file ceiling on one file, and these are shown at 82 px, so `q=70`
 * buys the headroom with nothing lost.
 */
const WORDS_PARAMS = '?w=512&h=512&fit=crop&crop=entropy&q=70&fm=jpg';

/** 80 KB: a memory file over this is a bad URL, not a policy. */
const MEMORY_MAX_BYTES = 80 * 1024;
/** 500 KB: the same ceiling logic for the sixteen big squares. */
const PUZZLE_MAX_BYTES = 500 * 1024;
/** The same 80 KB ceiling for one word photo: it is shown at 82 px. */
const WORDS_MAX_BYTES = 80 * 1024;
/**
 * One ceiling per directory, because the three sets are three different sizes
 * of board. Each sits above what its set measures and below the per-file
 * ceiling times that set's file count, so a set cannot creep to eight or
 * thirty-five maximal files while every single file passes.
 *
 * Measured at the slice that added the words: memory 485,263 bytes, words
 * 1,194,787 bytes. Measured at the slice that took the puzzle to twelve horses
 * and four landscapes: puzzle 6,338,791 bytes, which is what its ceiling sits
 * above. Sixteen files at the 500 KiB per-file ceiling would be 8,192,000
 * bytes, so the set ceiling is 8 MB in the decimal sense and not eight
 * mebibytes: a ceiling of 8,388,608 would sit above the most its own per-file
 * ceilings allow and so bound nothing, and this one still bites 192,000 bytes
 * before that is reached.
 */
const SET_MAX_BYTES = {
  [MEMORY_DIR]: Math.floor(600 * 1024),
  [PUZZLE_DIR]: 8 * 1000 * 1000,
  [WORDS_DIR]: Math.floor(1.5 * 1024 * 1024),
};

const LICENCE = 'Unsplash License';
const LICENCE_URL = 'https://unsplash.com/license';

/**
 * Cute animals, one per pair, read at 90 px before they were shortlisted.
 * The title of each is the photo's own page slug, which is the same text
 * `kitten.jpg` shows in the worked example in research section 5.3.
 */
const MEMORY_PHOTOS = [
  {
    file: 'kitten.jpg',
    subject: 'kitten, brown tabby',
    photographer: 'Edgar',
    title: 'brown tabby kitten sitting on floor',
    pageUrl:
      'https://unsplash.com/photos/brown-tabby-kitten-sitting-on-floor-nKC772R_qog',
    cdnUrl: 'https://images.unsplash.com/photo-1529778873920-4da4926a72c2',
  },
  {
    file: 'puppy.jpg',
    subject: 'puppy, white and fluffy',
    photographer: 'Joe Caione',
    title:
      'shallow focus photography of white shih tzu puppy running on the grass',
    pageUrl:
      'https://unsplash.com/photos/shallow-focus-photography-of-white-shih-tzu-puppy-running-on-the-grass-qO-PIF84Vxg',
    cdnUrl: 'https://images.unsplash.com/photo-1534361960057-19889db9621e',
  },
  {
    file: 'rabbit.jpg',
    subject: 'rabbit, white',
    photographer: 'Satyabratasm',
    title: 'white rabbit on green grass',
    pageUrl:
      'https://unsplash.com/photos/white-rabbit-on-green-grass-u_kMWN-BWyU',
    cdnUrl: 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308',
  },
  {
    file: 'hedgehog.jpg',
    subject: 'hedgehog',
    photographer: 'Alexas_Fotos',
    title: 'hedgehog on green moss during daytime',
    pageUrl:
      'https://unsplash.com/photos/hedgehog-on-green-moss-during-daytime-eHMLxD3W_m4',
    cdnUrl: 'https://images.unsplash.com/photo-1605369179814-cfc635981c03',
  },
  {
    file: 'fawn.jpg',
    subject: 'fawn, spotted',
    photographer: 'Charly Seyler',
    title: 'a baby deer standing on top of a lush green field',
    pageUrl:
      'https://unsplash.com/photos/a-baby-deer-standing-on-top-of-a-lush-green-field-6_yeoBQsnCc',
    cdnUrl: 'https://images.unsplash.com/photo-1719453410572-591af3831e64',
  },
  {
    file: 'lamb.jpg',
    subject: 'lamb, white',
    photographer: 'Bill Fairs',
    title: 'white and gray sheep lamb',
    pageUrl:
      'https://unsplash.com/photos/white-and-gray-sheep-lamb-1j9Yrl0nW10',
    cdnUrl: 'https://images.unsplash.com/photo-1535979863199-3c77338429a0',
  },
  {
    file: 'duckling.jpg',
    subject: 'duckling, yellow',
    photographer: 'Ray Harrington',
    title: 'yellow duckling on green grass during daytime',
    pageUrl:
      'https://unsplash.com/photos/yellow-duckling-on-green-grass-during-daytime-1xfxLL4E8Cs',
    cdnUrl: 'https://images.unsplash.com/photo-1613923004014-1e3ab5b741c6',
  },
  {
    file: 'red-panda.jpg',
    subject: 'red panda',
    photographer: 'Xiangkun ZHU',
    title: 'a red panda on a tree branch',
    pageUrl:
      'https://unsplash.com/photos/a-red-panda-on-a-tree-branch-HKyOAZkFzRM',
    cdnUrl: 'https://images.unsplash.com/photo-1656899367728-cf0194bf3aeb',
  },
];

/**
 * Twelve horses and four landscapes: horses are what the owner asked to see
 * more of, and each square carries detail in all sixteen windows, not sky over a
 * wide subject. Every candidate was sliced into the sixteen windows a 4x4 board
 * shows and measured before it was kept, and the worst window of the ten added
 * here carries a high-pass spread of 6.7, above the 6.5 of the weakest photo
 * already on the board. Two entries carry their own `params`: a focal-point
 * zoom, the same remedy `lake-dusk` needed, lifts a smooth sky band out of the
 * top row where the photo's own aspect left one.
 */
const PUZZLE_PHOTOS = [
  {
    file: 'horse-running.jpg',
    subject: 'white horse running',
    photographer: 'Helena Lopes',
    title: 'running white horse',
    pageUrl: 'https://unsplash.com/photos/running-white-horse-lIeqGEdvex0',
    cdnUrl: 'https://images.unsplash.com/photo-1553284965-83fd3e82fa5a',
  },
  {
    file: 'horse-head.jpg',
    subject: 'brown horse, head close-up',
    photographer: 'Luisa Peter',
    title: 'brown horse with black halter',
    pageUrl:
      'https://unsplash.com/photos/brown-horse-with-black-halter-Olt577JtPM0',
    cdnUrl: 'https://images.unsplash.com/photo-1593179449458-e0d43d512551',
  },
  {
    file: 'mare-and-foal.jpg',
    subject: 'mare and foal grazing, green field',
    photographer: 'Ben Berwers',
    title: 'a horse and a foal grazing in a field',
    pageUrl:
      'https://unsplash.com/photos/a-horse-and-a-foal-grazing-in-a-field-C0un_YyNgfE',
    cdnUrl: 'https://images.unsplash.com/photo-1688291515733-85305adb1f7e',
  },
  {
    file: 'horse-meadow.jpg',
    subject: 'two horses with pale manes, meadow',
    photographer: 'Sebastian Sammer',
    title: 'two white-and-brown horses on grass fields',
    pageUrl:
      'https://unsplash.com/photos/two-white-and-brown-horses-on-grass-fields-IpZsP_seWLc',
    cdnUrl: 'https://images.unsplash.com/photo-1565070995754-07f2be6dc828',
  },
  {
    file: 'snow-horses.jpg',
    subject: 'horses on snow, bare trees',
    photographer: 'chris robert',
    title: 'brown horse on snow covered ground during daytime',
    pageUrl:
      'https://unsplash.com/photos/brown-horse-on-snow-covered-ground-during-daytime-EJOtwrzcbF0',
    cdnUrl: 'https://images.unsplash.com/photo-1614290268032-1d709d8f688b',
  },
  {
    file: 'stable-horses.jpg',
    subject: 'horses in a wooden stable, warm brown light',
    photographer: 'Kyriacos Georgiou',
    title: 'brown horses in brown stable',
    pageUrl:
      'https://unsplash.com/photos/brown-horses-in-brown-stable-PogRO4E_tok',
    cdnUrl: 'https://images.unsplash.com/photo-1566392785474-926a4c6257b5',
  },
  {
    file: 'horse-by-lake.jpg',
    subject: 'bay horse standing in long grass above a lake',
    photographer: 'Fermin Rodriguez Penelas',
    title: 'brown horse on green grass field near lake during daytime',
    pageUrl:
      'https://unsplash.com/photos/brown-horse-on-green-grass-field-near-lake-during-daytime-yKQlJCyKwP4',
    cdnUrl: 'https://images.unsplash.com/photo-1612610815870-b32cfcae13bc',
  },
  {
    file: 'forest-horses.jpg',
    subject: 'three horses running through a meadow in a pine forest',
    photographer: 'Gene Devine',
    title: 'Three horses running through a grassy meadow in a pine forest',
    pageUrl:
      'https://unsplash.com/photos/three-horses-running-in-forest-ahxNfsInPVM',
    cdnUrl: 'https://images.unsplash.com/photo-1508859459823-38ea91d8f937',
  },
  {
    file: 'dust-horse.jpg',
    subject: 'black horse running in a dusty enclosure',
    photographer: 'Sinisa Lekovic',
    title: 'A black horse running in a dusty field',
    pageUrl:
      'https://unsplash.com/photos/a-black-horse-running-in-a-dusty-field-dC96NmeDtXs',
    cdnUrl: 'https://images.unsplash.com/photo-1757496798794-4b19ef24951c',
  },
  {
    file: 'beach-gallop.jpg',
    subject: 'black horse galloping on a beach under an orange evening sky',
    photographer: 'Dennis Noreen',
    title:
      'A black horse galloping along a sandy beach under a vibrant orange sky',
    pageUrl:
      'https://unsplash.com/photos/black-horse-galloping-on-sandy-beach-Be-TAPcuesY',
    cdnUrl: 'https://images.unsplash.com/photo-1787940430791-51a2c651c6d3',
  },
  {
    file: 'herd-field.jpg',
    subject: 'herd of horses standing together on a hillside field',
    photographer: 'Christine Mendoza',
    title: 'a herd of horses standing on top of a grass covered field',
    pageUrl:
      'https://unsplash.com/photos/a-herd-of-horses-standing-on-top-of-a-grass-covered-field-HDDZOfX8pLA',
    cdnUrl: 'https://images.unsplash.com/photo-1516704135885-dc4c68a189e3',
    // Its top row is a smooth hazy sky band, so a focal-point zoom drops it out of frame.
    params:
      '?w=1200&h=1200&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.62&fp-z=1.4&q=80&fm=jpg',
  },
  {
    file: 'spiky-mane.jpg',
    subject: 'brown horse with a spiky mane, head turned left',
    photographer: 'Peter Hoogmoed',
    title: 'A brown horse with a spiky mane looks left',
    pageUrl:
      'https://unsplash.com/photos/a-brown-horse-with-a-spiky-mane-looks-left-7mG9Gc2PEKo',
    cdnUrl: 'https://images.unsplash.com/photo-1784750313723-d34163822ac7',
    // Cropped square, its shadowed background fills the top-right corner; the zoom keeps every window on hair.
    params:
      '?w=1200&h=1200&fit=crop&crop=focalpoint&fp-x=0.6&fp-y=0.45&fp-z=1.6&q=80&fm=jpg',
  },
  {
    file: 'mountain-lake.jpg',
    subject: 'mountain lake, trees, cliff',
    photographer: 'Pietro De Grandi',
    title: 'white mountain near body of water',
    pageUrl:
      'https://unsplash.com/photos/white-mountain-near-body-of-water-Q5dMq3cKqec',
    cdnUrl: 'https://images.unsplash.com/photo-1501786223405-6d024d7c3b8d',
  },
  {
    file: 'forest-falls.jpg',
    subject: 'waterfall over moss-covered rocks in a forest',
    photographer: 'Zheng Z',
    title: 'A lush waterfall cascades over moss-covered rocks in a forest',
    pageUrl:
      'https://unsplash.com/photos/a-lush-waterfall-cascades-over-moss-covered-rocks-in-a-forest-A_-cJ3PmB2o',
    cdnUrl: 'https://images.unsplash.com/photo-1775644719700-648b3b85d120',
  },
  {
    file: 'shore-cliffs.jpg',
    subject: 'sea cliffs and surf seen from the rocks below',
    photographer: 'José Duarte',
    title: 'rock cliff near shore',
    pageUrl: 'https://unsplash.com/photos/rock-cliff-near-shore-yfQRbv7oYCg',
    cdnUrl: 'https://images.unsplash.com/photo-1500828131278-8de6878641b8',
  },
  {
    file: 'desert-dunes.jpg',
    subject: 'wavy sand dunes, warm desert tones',
    photographer: 'Alexey O',
    title: 'Wavy sand dunes texture with warm desert tones',
    pageUrl:
      'https://unsplash.com/photos/wavy-sand-dunes-texture-with-warm-desert-tones-8aiu0xnW4qs',
    cdnUrl: 'https://images.unsplash.com/photo-1770932537112-a7b24b062bf2',
  },
];

/**
 * One photograph per English word, each read at 82 px against the `clause`
 * recorded beside it: that is the size a memory card and a spelling photo are
 * on a 390 px phone, and a photo that misses its clause is replaced rather than
 * shipped. `rabbit` is absent on purpose: the memory game already ships
 * `memory/rabbit.jpg` and that set stays byte-identical, so `wordPhotoFor`
 * resolves it there.
 *
 * Three of the thirty-five miss one part of their clause, and each is recorded
 * here rather than quietly accepted. The free Unsplash corpus, measured across
 * a dozen query variants per word, has no photograph of a single carrot, no
 * standalone rubber eraser and no crayon seen whole: every such photo is an
 * Unsplash+ one, whose page reports `https://unsplash.com/plus/license` and
 * `isAccessibleForFree: false`. So `carrot` shows two whole carrots on plain
 * white (no pile, no prop, no scene), `eraser` shows a pink rectangular eraser
 * at the end of its pencil, and `crayon` is a close-up of one crayon with its
 * paper wrapper and no readable label.
 */
const WORD_PHOTOS = [
  {
    word: 'cat',
    file: 'cat.jpg',
    subject: 'white and brown long fur cat',
    clause: 'one whole cat, standing or sitting, no other animal, no person',
    photographer: 'Alvan Nee',
    title: 'white and brown long fur cat',
    pageUrl:
      'https://unsplash.com/photos/white-and-brown-long-fur-cat-ZCHj_2lJP00',
    cdnUrl: 'https://images.unsplash.com/photo-1592194996308-7b43878e84a6',
  },
  {
    word: 'dog',
    file: 'dog.jpg',
    subject: 'black and white short coated dog',
    clause:
      'one adult dog, whole body or head-and-shoulders, nothing in its mouth',
    photographer: 'Victor G',
    title: 'black and white short coated dog',
    pageUrl:
      'https://unsplash.com/photos/black-and-white-short-coated-dog-N04FIfHhv_k',
    cdnUrl: 'https://images.unsplash.com/photo-1561037404-61cd46aa615b',
  },
  {
    word: 'duck',
    file: 'duck.jpg',
    subject: 'white and brown duck on green grass during daytime',
    clause: 'one duck on water or grass, side-on, beak visible',
    photographer: 'Jason Leung',
    title: 'white and brown duck on green grass during daytime',
    pageUrl:
      'https://unsplash.com/photos/white-and-brown-duck-on-green-grass-during-daytime-K6Jh8T84J9Q',
    cdnUrl: 'https://images.unsplash.com/photo-1585533530535-2f4236949d08',
  },
  {
    word: 'horse',
    file: 'horse.jpg',
    subject: 'white horse on forest',
    clause: 'one horse, side-on and whole, no rider and no cart',
    photographer: 'Helena Lopes',
    title: 'white horse on forest',
    pageUrl: 'https://unsplash.com/photos/white-horse-on-forest-Y5iPU37b7Zs',
    cdnUrl: 'https://images.unsplash.com/photo-1553284965-fa61e9ad4795',
  },
  {
    word: 'frog',
    file: 'frog.jpg',
    subject: 'green frog on wood',
    clause: 'one frog, whole body, not a toad, not a toy',
    photographer: 'David Clode',
    title: 'green frog on wood',
    pageUrl: 'https://unsplash.com/photos/green-frog-on-wood-2slBHG3HtdA',
    cdnUrl: 'https://images.unsplash.com/photo-1502780402662-acc01c084a25',
  },
  {
    word: 'apple',
    file: 'apple.jpg',
    subject: 'red apple on white background',
    clause: 'one whole apple, stalk or not, no knife, no second fruit',
    photographer: 'Amit Lahav',
    title: 'red apple on white background',
    pageUrl:
      'https://unsplash.com/photos/red-apple-on-white-background-rxN2MRdFJVg',
    cdnUrl: 'https://images.unsplash.com/photo-1619546813926-a78fa6372cd2',
  },
  {
    word: 'banana',
    file: 'banana.jpg',
    subject: 'yellow banana on white background',
    clause: 'one single banana, peeled or not, not a bunch',
    photographer: 'Mockup Graphics',
    title: 'yellow banana on white background',
    pageUrl:
      'https://unsplash.com/photos/yellow-banana-on-white-background-Kl3467edwsE',
    cdnUrl: 'https://images.unsplash.com/photo-1587132137056-bfbf0166836e',
  },
  {
    word: 'egg',
    file: 'egg.jpg',
    subject: 'a brown egg sitting on top of a white surface',
    clause: 'one egg, shell on, not a fried egg in a pan (that is breakfast)',
    photographer: 'personalgraphic.com',
    title: 'a brown egg sitting on top of a white surface',
    pageUrl:
      'https://unsplash.com/photos/a-brown-egg-sitting-on-top-of-a-white-surface-UQawLoFS4uM',
    cdnUrl: 'https://images.unsplash.com/photo-1691480158362-d958b907dc35',
  },
  {
    word: 'cake',
    file: 'cake.jpg',
    subject: 'white cake with chocolate syrup on white ceramic plate',
    clause:
      'one whole small cake or one clear slice, with no candles and no birthday setting',
    photographer: 'American Heritage Chocolate',
    title: 'white cake with chocolate syrup on white ceramic plate',
    pageUrl:
      'https://unsplash.com/photos/white-cake-with-chocolate-syrup-on-white-ceramic-plate-vdx5hPQhXFk',
    cdnUrl: 'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b',
  },
  {
    word: 'bread',
    file: 'bread.jpg',
    subject: 'A rustic loaf of sourdough bread on a wooden board',
    clause: 'one loaf, whole, unwrapped: not a slice, not a bakery shelf',
    photographer: 'Diego Arenas de Rodrigo',
    title: 'A rustic loaf of sourdough bread on a wooden board',
    pageUrl:
      'https://unsplash.com/photos/a-rustic-loaf-of-sourdough-bread-on-a-wooden-board-guFjW-4kjCc',
    cdnUrl: 'https://images.unsplash.com/photo-1767065888377-e5ffb4e39645',
  },
  {
    word: 'carrot',
    file: 'carrot.jpg',
    subject: 'two orange carrots',
    clause: 'one carrot, whole, green top on or off, not a pile',
    photographer: 'Marcos Ramírez',
    title: 'two orange carrots',
    pageUrl: 'https://unsplash.com/photos/two-orange-carrots-6PG3k3_SRHU',
    cdnUrl: 'https://images.unsplash.com/photo-1576181256399-834e3b3a49bf',
  },
  {
    word: 'bed',
    file: 'bed.jpg',
    subject: 'a bed with a white cover and pillows on top of it',
    clause:
      'one made bed, head-on or three-quarter, no person and no bedroom clutter',
    photographer: 'Zulian Firmansyah',
    title: 'a bed with a white cover and pillows on top of it',
    pageUrl:
      'https://unsplash.com/photos/a-bed-with-a-white-cover-and-pillows-on-top-of-it-3AvEi1EoIyM',
    cdnUrl: 'https://images.unsplash.com/photo-1635594202056-9ea3b497e5c0',
  },
  {
    word: 'chair',
    file: 'chair.jpg',
    subject: 'gray and white padded chair',
    clause: 'one plain chair on a plain floor, no table, no armrests',
    photographer: 'Sam Moghadam',
    title: 'gray and white padded chair',
    pageUrl:
      'https://unsplash.com/photos/gray-and-white-padded-chair-kvmdsTrGOBM',
    cdnUrl: 'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91',
  },
  {
    word: 'door',
    file: 'door.jpg',
    subject: 'closed door',
    clause:
      'one closed door filling the frame, handle visible, no window beside it',
    photographer: 'Jon Tyson',
    title: 'closed door',
    pageUrl: 'https://unsplash.com/photos/closed-door-7uPzmidQ4jI',
    cdnUrl: 'https://images.unsplash.com/photo-1544641724-73f0d1bee38b',
  },
  {
    word: 'table',
    file: 'table.jpg',
    subject: 'brown wooden table with yellow steel frame',
    clause: 'one empty table, top visible, no chairs and no food',
    photographer: 'Yolk CoWorking - Krakow',
    title: 'brown wooden table with yellow steel frame',
    pageUrl:
      'https://unsplash.com/photos/brown-wooden-table-with-yellow-steel-frame-l_brMXgpJhk',
    cdnUrl: 'https://images.unsplash.com/photo-1594125674956-61a9b49c8ecc',
  },
  {
    word: 'window',
    file: 'window.jpg',
    subject: 'gray wooden windowpane',
    clause:
      'one window seen from inside, frame complete, nothing hanging in it',
    photographer: 'Nicolas Solerieu',
    title: 'gray wooden windowpane',
    pageUrl: 'https://unsplash.com/photos/gray-wooden-windowpane-4gRNmhGzYZE',
    cdnUrl: 'https://images.unsplash.com/photo-1527352774566-e4916e36c645',
  },
  {
    word: 'house',
    file: 'house.jpg',
    subject: 'A modern grey house with a green lawn and trees',
    clause: 'one detached house, whole building, no shop sign (that is shop)',
    photographer: 'Roger Starnes Sr',
    title: 'A modern grey house with a green lawn and trees',
    pageUrl:
      'https://unsplash.com/photos/a-modern-grey-house-with-a-green-lawn-and-trees-1XRV7Z4lhGo',
    cdnUrl: 'https://images.unsplash.com/photo-1781797221329-c3d083ab6d99',
  },
  {
    word: 'lamp',
    file: 'lamp.jpg',
    subject: 'brown and white table lamp with light',
    clause: 'one table lamp switched on, in a dark-ish room, no ceiling light',
    photographer: 'Joel Henry',
    title: 'brown and white table lamp with light',
    pageUrl:
      'https://unsplash.com/photos/brown-and-white-table-lamp-with-light-pdIwPL3HU2s',
    cdnUrl: 'https://images.unsplash.com/photo-1517991104123-1d56a6e81ed9',
  },
  {
    word: 'hat',
    file: 'hat.jpg',
    subject: 'brown wicker hat',
    clause:
      'one hat on a plain background, no head inside, no cap peak (that is baseball cap)',
    photographer: 'Hal Gatewood',
    title: 'brown wicker hat',
    pageUrl: 'https://unsplash.com/photos/brown-wicker-hat-ILXDHMXRTIg',
    cdnUrl: 'https://images.unsplash.com/photo-1573875256766-daac8fc04efe',
  },
  {
    word: 'shoe',
    file: 'shoe.jpg',
    subject:
      'A white sneaker with perforated side panels against a dark background',
    clause: 'one shoe, side-on, not a pair (the word is singular)',
    photographer: 'The DK Photography',
    title:
      'A white sneaker with perforated side panels against a dark background',
    pageUrl:
      'https://unsplash.com/photos/white-sneaker-on-dark-background-NUoPWImmjCU',
    cdnUrl: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5',
  },
  {
    word: 'sock',
    file: 'sock.jpg',
    subject: 'gray sock on white textile',
    clause: 'one sock, laid flat, not on a foot',
    photographer: 'Nynne Schrøder',
    title: 'gray sock on white textile',
    pageUrl:
      'https://unsplash.com/photos/gray-sock-on-white-textile-axt96zsVXL8',
    cdnUrl: 'https://images.unsplash.com/photo-1613151848917-80e67f421fff',
  },
  {
    word: 'dress',
    file: 'dress.jpg',
    subject: 'black leather spaghetti strap dress',
    clause: 'one dress on a hanger, full length, no body in it, no skirt shape',
    photographer: 'Raquel Gambin',
    title: 'black leather spaghetti strap dress',
    pageUrl:
      'https://unsplash.com/photos/black-leather-spaghetti-strap-dress-kS3YkVtf85U',
    cdnUrl: 'https://images.unsplash.com/photo-1618932260643-eee4a2f652a6',
  },
  {
    word: 'shirt',
    file: 'shirt.jpg',
    subject: 'blue polo shirt on pink textile',
    clause:
      'one shirt with a collar, buttoned, laid flat: a collar is what separates it from a T-shirt at 82 px',
    photographer: 'Background Foto Pixell Design',
    title: 'blue polo shirt on pink textile',
    pageUrl:
      'https://unsplash.com/photos/blue-polo-shirt-on-pink-textile-OsvD4y41C4g',
    cdnUrl: 'https://images.unsplash.com/photo-1623658580851-3b25bf83b4ea',
  },
  {
    word: 'bag',
    file: 'bag.jpg',
    subject: 'A grey leather satchel with gold buckles on a white surface',
    clause:
      'one closed bag with a handle, no logo and no school books (that is school bag)',
    photographer: 'mostafa mahmoudi',
    title: 'A grey leather satchel with gold buckles on a white surface',
    pageUrl:
      'https://unsplash.com/photos/grey-leather-satchel-with-gold-buckles-J4DnKxz_3sA',
    cdnUrl: 'https://images.unsplash.com/photo-1605733513597-a8f8341084e6',
  },
  {
    word: 'ball',
    file: 'ball.jpg',
    subject: 'shallow focus photography of tennis ball',
    clause: 'one round ball, one colour pattern, no goal and no players',
    photographer: 'Ben Hershey',
    title: 'shallow focus photography of tennis ball',
    pageUrl:
      'https://unsplash.com/photos/shallow-focus-photography-of-tennis-ball-VEW78A1YZ6I',
    cdnUrl: 'https://images.unsplash.com/photo-1510697963685-53101e615777',
  },
  {
    word: 'car',
    file: 'car.jpg',
    subject: 'red coupe die-cast model',
    clause: 'one toy car on a plain surface, not a real car',
    photographer: 'Mink Mingle',
    title: 'red coupe die-cast model',
    pageUrl: 'https://unsplash.com/photos/red-coupe-die-cast-model-Riz1qAplMQk',
    cdnUrl: 'https://images.unsplash.com/photo-1508896694512-1eade558679c',
  },
  {
    word: 'train',
    file: 'train.jpg',
    subject: 'A red model steam train on tracks',
    clause: 'one toy train or one locomotive, side-on, no station',
    photographer: 'beda marek',
    title: 'A red model steam train on tracks',
    pageUrl:
      'https://unsplash.com/photos/a-red-model-steam-train-on-tracks-SjtxACw0Po8',
    cdnUrl: 'https://images.unsplash.com/photo-1762015918694-e49071a0deb4',
  },
  {
    word: 'balloon',
    file: 'balloon.jpg',
    subject: 'A single black balloon floats against a white wall',
    clause:
      'one inflated balloon on a string, sky or plain wall behind, no bunch',
    photographer: 'Charlie Deets',
    title: 'A single black balloon floats against a white wall',
    pageUrl:
      'https://unsplash.com/photos/a-single-black-balloon-floats-against-a-white-wall-tlNvpKnwiIg',
    cdnUrl: 'https://images.unsplash.com/photo-1777752612222-fe07691f2be8',
  },
  {
    word: 'kite',
    file: 'kite.jpg',
    subject: 'A colorful kite flies against a blue sky',
    clause: 'one kite against plain sky, string visible, no people',
    photographer: 'Christian Lue',
    title: 'A colorful kite flies against a blue sky',
    pageUrl:
      'https://unsplash.com/photos/a-colorful-kite-flies-against-a-blue-sky-BTgX5MKIGc0',
    cdnUrl: 'https://images.unsplash.com/photo-1757743066006-0ce767097ab4',
  },
  {
    word: 'robot',
    file: 'robot.jpg',
    subject: 'gray and orange plastic robot toy',
    clause: 'one toy robot, whole, front-on, no film character',
    photographer: 'Emilipothèse',
    title: 'gray and orange plastic robot toy',
    pageUrl:
      'https://unsplash.com/photos/gray-and-orange-plastic-robot-toy-LEPhZkQbUrk',
    cdnUrl: 'https://images.unsplash.com/photo-1546776230-bb86256870ce',
  },
  {
    word: 'book',
    file: 'book.jpg',
    subject: 'whitey book',
    clause:
      'one closed book, cover up, spine visible, no title a child could read as the word',
    photographer: 'Thought Catalog',
    title: 'whitey book',
    pageUrl: 'https://unsplash.com/photos/whitey-book-Q7sGp9MStSY',
    cdnUrl: 'https://images.unsplash.com/photo-1519764340700-3db40311f21e',
  },
  {
    word: 'pencil',
    file: 'pencil.jpg',
    subject: 'yellow pencil',
    clause:
      'one wooden pencil, side-on, point and eraser end both visible: this is what separates it from pen',
    photographer: 'Jenny Pace',
    title: 'yellow pencil',
    pageUrl: 'https://unsplash.com/photos/yellow-pencil-Bh2Ccn0lD0I',
    cdnUrl: 'https://images.unsplash.com/photo-1544724759-e2e242adb0db',
  },
  {
    word: 'crayon',
    file: 'crayon.jpg',
    subject: 'purple crayon in closeup photography',
    clause: 'one crayon, side-on, paper wrapper visible with no readable label',
    photographer: 'Jack Carter',
    title: 'purple crayon in closeup photography',
    pageUrl:
      'https://unsplash.com/photos/purple-crayon-in-closeup-photography-PsAJZTNy6Wo',
    cdnUrl: 'https://images.unsplash.com/photo-1556482038-7313d3733ecc',
  },
  {
    word: 'ruler',
    file: 'ruler.jpg',
    subject: 'brown ruler with stand',
    clause: 'one ruler with visible markings, full length in frame',
    photographer: 'Markus Spiske',
    title: 'brown ruler with stand',
    pageUrl: 'https://unsplash.com/photos/brown-ruler-with-stand-pwpVGQ-A5qI',
    cdnUrl: 'https://images.unsplash.com/photo-1529651795107-e5a141e34843',
  },
  {
    word: 'eraser',
    file: 'eraser.jpg',
    subject: 'pencil eraser',
    clause: 'one rectangular rubber eraser, plain surface, no pencil beside it',
    photographer: 'Kim Leary',
    title: 'pencil eraser',
    pageUrl: 'https://unsplash.com/photos/pencil-eraser-2Zl80uqruUU',
    cdnUrl: 'https://images.unsplash.com/photo-1517448869439-1effdb9069db',
  },
];

function expand(photos, directory, params, size, maxBytes) {
  return photos.map((photo) => ({
    ...photo,
    directory,
    params: photo.params ?? params,
    width: size,
    height: size,
    maxBytes,
    licence: LICENCE,
    licenceUrl: LICENCE_URL,
  }));
}

const PHOTOS = [
  ...expand(MEMORY_PHOTOS, MEMORY_DIR, MEMORY_PARAMS, 512, MEMORY_MAX_BYTES),
  ...expand(PUZZLE_PHOTOS, PUZZLE_DIR, PUZZLE_PARAMS, 1200, PUZZLE_MAX_BYTES),
  ...expand(WORD_PHOTOS, WORDS_DIR, WORDS_PARAMS, 512, WORDS_MAX_BYTES),
];

/** The three directories the audit walks, in the order it prints them. */
const PHOTO_DIRECTORIES = [MEMORY_DIR, PUZZLE_DIR, WORDS_DIR];

/**
 * The photograph of one English word, by the word rather than by a second map,
 * so a photo cannot drift from the word it belongs to. `rabbit` resolves to
 * `memory/rabbit.jpg`, which is the one reuse: the memory set stays
 * byte-identical.
 */
function wordPhotoFor(word) {
  return PHOTOS.find((entry) => entry.file === `${word}.jpg`);
}

/** `assets/games/memory/kitten.jpg`, for an error message a reader can act on. */
function photoPath(entry) {
  const dir = entry.directory ? `${entry.directory}/` : '';
  return `${dir}${entry.file}`;
}

/**
 * Names the format from the bytes alone, because the extension lies: the
 * research measured a WebP served under a `.jpg` URL and a 4xx that returned
 * `<html><body>404</body></html>` in 29 bytes. Both must be caught here rather
 * than trusted downstream. Returns 'jpeg' or 'webp'; anything else throws.
 */
function sniffFormat(bytes) {
  if (!bytes || bytes.length < 12) {
    throw new Error(
      `not an image: ${bytes ? bytes.length : 0} bytes, too short for a header`,
    );
  }

  const isJpeg =
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff &&
    bytes[bytes.length - 1] === 0xd9;
  if (isJpeg) {
    return 'jpeg';
  }

  const isWebp = bytes.toString('latin1', 0, 4) === 'RIFF';
  const isWebpPayload = bytes.toString('latin1', 8, 12) === 'WEBP';
  if (isWebp && isWebpPayload) {
    return 'webp';
  }

  if (bytes[0] === 0x3c) {
    const head = bytes.toString('latin1', 0, 40);
    throw new Error(`an HTML error page, not an image: ${head}`);
  }

  throw new Error('neither a JPEG nor a WebP: the magic bytes match nothing');
}

const FRAME_MARKERS = [
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
];

/**
 * The true pixel size, read out of the JPEG frame header. A CDN that honoured
 * `w` but ignored `fit=crop` would otherwise ship a 512x341 file that the
 * square tile letterboxes, and no byte check would notice.
 */
function jpegSize(bytes) {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('not a JPEG: no start-of-image marker');
  }

  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9) {
      break;
    }

    const length = bytes.readUInt16BE(offset + 2);
    if (FRAME_MARKERS.includes(marker)) {
      return {
        width: bytes.readUInt16BE(offset + 7),
        height: bytes.readUInt16BE(offset + 5),
      };
    }
    if (length < 2) {
      throw new Error(`a JPEG segment with a nonsense length at ${offset}`);
    }
    offset += 2 + length;
  }

  throw new Error('no frame header: the JPEG never states a pixel size');
}

/**
 * Refuses a file for the four reasons a downloaded photo can be wrong: not a
 * JPEG, not the size that was asked for, over its per-file ceiling, or no
 * manifest entry to check it against. Returns the facts on acceptance, so the
 * CLI can print one line per file. There is no `--force` anywhere.
 */
function auditPhoto(entry, bytes) {
  if (!entry) {
    throw new Error('no manifest entry for these bytes');
  }

  const format = sniffFormat(bytes);
  if (format !== 'jpeg') {
    throw new Error(
      `${photoPath(entry)} is ${format}, and React Native does not promise a ` +
        `${format} decoder on Android`,
    );
  }

  const { width, height } = jpegSize(bytes);
  if (width !== entry.width || height !== entry.height) {
    throw new Error(
      `${photoPath(entry)} is ${width}x${height}, expected ` +
        `${entry.width}x${entry.height}`,
    );
  }

  if (bytes.length > entry.maxBytes) {
    throw new Error(
      `${photoPath(entry)} is ${bytes.length} bytes, over its ${
        entry.maxBytes
      } ` + 'byte ceiling: that is a bad URL, not a policy',
    );
  }

  return { file: entry.file, format, width, height, bytes: bytes.length };
}

/** One notices line, in the format research section 5.3 settled. */
function creditsLine(entry) {
  return [
    entry.file,
    `"${entry.title}"`,
    entry.photographer,
    entry.pageUrl,
    `${entry.licence}, ${entry.licenceUrl}`,
  ].join(' | ');
}

module.exports = {
  PHOTOS,
  MEMORY_PHOTOS,
  PUZZLE_PHOTOS,
  WORD_PHOTOS,
  PHOTO_DIRECTORIES,
  MEMORY_DIR,
  PUZZLE_DIR,
  WORDS_DIR,
  SET_MAX_BYTES,
  wordPhotoFor,
  sniffFormat,
  jpegSize,
  auditPhoto,
  creditsLine,
};
