/**
 * The photo manifest for the memory game and the picture puzzle.
 *
 * Every URL, size and credit below is copied verbatim from
 * `.scratch/dame-photos/research/3.md` sections 5.1, 5.2 and 5.3. This file is
 * the only place a CDN URL is written down: `scripts/checkGamePhotos.js` reads
 * the committed bytes back against these records, and
 * `scripts/checkGamePhotos.js --credits` prints the notices file from them, so
 * nothing is retyped by hand anywhere else.
 *
 * CommonJS with no dependencies on purpose. The audit is a build-time check,
 * not app code, and the magic-byte and frame-header parsing below are small
 * enough to own rather than to pull a decoder in for.
 */

const MEMORY_DIR = 'assets/games/memory';
const PUZZLE_DIR = 'assets/games/puzzle';

/** The request the memory cards were cropped with, proven at `w=512`. */
const MEMORY_PARAMS = '?w=512&h=512&fit=crop&crop=entropy&q=75&fm=jpg';
/** The request the puzzle pictures were cropped with, proven at `w=1200`. */
const PUZZLE_PARAMS = '?w=1200&h=1200&fit=crop&crop=entropy&q=80&fm=jpg';

/** 80 KB: a memory file over this is a bad URL, not a policy. */
const MEMORY_MAX_BYTES = 80 * 1024;
/** 500 KB: the same ceiling logic for the five big squares. */
const PUZZLE_MAX_BYTES = 500 * 1024;
/** 2.1 MB for the whole set. Measured set: 2,064,898 bytes. */
const TOTAL_MAX_BYTES = Math.floor(2.1 * 1024 * 1024);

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

/** Horses and landscapes, each square enough to carry detail in all nine tiles. */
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
    file: 'lake-dusk.jpg',
    subject: 'lake and mountains at dusk',
    photographer: 'Tobias Keller',
    title: 'landscape photography of lake and mountain',
    pageUrl:
      'https://unsplash.com/photos/landscape-photography-of-lake-and-mountain-73F4pKoUkM0',
    cdnUrl: 'https://images.unsplash.com/photo-1465056836041-7f43ac27dcb5',
    // Its source is 3:2, so a square crop spans the full height and only a focal-point zoom lifts the plain sky out of the top row.
    params:
      '?w=1200&h=1200&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.72&fp-z=1.8&q=80&fm=jpg',
  },
  {
    file: 'seceda.jpg',
    subject: 'Seceda ridge and wildflowers',
    photographer: 'Daniela Kokina',
    title: 'seceda mountains in ortisei italy',
    pageUrl:
      'https://unsplash.com/photos/seceda-mountains-in-ortisei-italy-hOhlYhAiizc',
    cdnUrl: 'https://images.unsplash.com/photo-1615729947596-a598e5de0ab3',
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
];

/** The two directories the audit walks, in the order it prints them. */
const PHOTO_DIRECTORIES = [MEMORY_DIR, PUZZLE_DIR];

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
  PHOTO_DIRECTORIES,
  MEMORY_DIR,
  PUZZLE_DIR,
  TOTAL_MAX_BYTES,
  sniffFormat,
  jpegSize,
  auditPhoto,
  creditsLine,
};
