import {
  PHOTOS,
  MEMORY_DIR,
  PUZZLE_DIR,
  WORDS_DIR,
  SET_MAX_BYTES,
  WORD_PHOTOS,
  wordPhotoFor,
  sniffFormat,
  jpegSize,
  auditPhoto,
  creditsLine,
} from '../gamePhotos';

/**
 * A tiny JPEG with a real frame header, built here rather than committed as a
 * fixture: the audit parses the frame header, so a test needs bytes that state
 * their own size. `padding` bytes of comment segment are inserted before the
 * frame header, which keeps the magic bytes at both ends intact.
 */
function jpegOf(width, height, padding = 0) {
  const parts = [Buffer.from([0xff, 0xd8])];

  parts.push(
    Buffer.from([
      0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00,
      0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    ]),
  );

  let left = padding;
  while (left > 0) {
    const chunk = Math.min(left, 60000);
    const segment = Buffer.alloc(4 + chunk, 0x20);
    segment[0] = 0xff;
    segment[1] = 0xfe;
    segment.writeUInt16BE(chunk + 2, 2);
    parts.push(segment);
    left -= chunk;
  }

  const frame = Buffer.alloc(19);
  frame[0] = 0xff;
  frame[1] = 0xc0;
  frame.writeUInt16BE(17, 2);
  frame[4] = 0x08;
  frame.writeUInt16BE(height, 5);
  frame.writeUInt16BE(width, 7);
  frame[9] = 0x03;
  parts.push(frame);

  parts.push(Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}

/** A RIFF/WEBP header, the shape the Pixabay CDN served under a `.jpg` URL. */
function webpOf() {
  const bytes = Buffer.alloc(32, 0x00);
  bytes.write('RIFF', 0, 'latin1');
  bytes.writeUInt32LE(24, 4);
  bytes.write('WEBP', 8, 'latin1');
  bytes.write('VP8 ', 12, 'latin1');
  return bytes;
}

function memoryEntry(overrides = {}) {
  return {
    file: 'kitten.jpg',
    directory: MEMORY_DIR,
    width: 512,
    height: 512,
    maxBytes: 80 * 1024,
    photographer: 'Edgar',
    pageUrl: 'https://unsplash.com/photos/x',
    title: 'brown tabby kitten sitting on floor',
    licence: 'Unsplash License',
    licenceUrl: 'https://unsplash.com/license',
    ...overrides,
  };
}

describe('sniffFormat', () => {
  test('sniffFormat reads JPEG from its first three bytes and its last two', () => {
    expect(sniffFormat(jpegOf(512, 512))).toBe('jpeg');
    expect(sniffFormat(jpegOf(1200, 1200))).toBe('jpeg');
  });

  test('sniffFormat names WebP even when the file is called .jpg', () => {
    const bytes = webpOf();
    expect(sniffFormat(bytes)).toBe('webp');
    expect(() =>
      auditPhoto(memoryEntry({ file: 'kitten.jpg' }), bytes),
    ).toThrow(/webp/);
  });

  test('sniffFormat rejects an HTML error body as no image at all', () => {
    const body = Buffer.from('<html><body>404</body></html>', 'latin1');
    expect(() => sniffFormat(body)).toThrow(/HTML error page/);
  });
});

describe('jpegSize', () => {
  test('jpegSize reads the width and the height out of the frame header', () => {
    expect(jpegSize(jpegOf(512, 512))).toEqual({ width: 512, height: 512 });
    expect(jpegSize(jpegOf(1200, 1200))).toEqual({
      width: 1200,
      height: 1200,
    });
  });

  test('jpegSize refuses a buffer with no frame header', () => {
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    expect(() => jpegSize(bytes)).toThrow(/no frame header/);
  });
});

describe('auditPhoto', () => {
  test('auditPhoto accepts a 512 square memory photo under its 80 KB budget', () => {
    const entry = memoryEntry();
    const bytes = jpegOf(512, 512);
    expect(auditPhoto(entry, bytes)).toEqual({
      file: 'kitten.jpg',
      format: 'jpeg',
      width: 512,
      height: 512,
      bytes: bytes.length,
    });
  });

  test('auditPhoto refuses a memory photo over its 80 KB budget', () => {
    const entry = memoryEntry();
    const bytes = jpegOf(512, 512, 82 * 1024);
    expect(bytes.length).toBeGreaterThan(80 * 1024);
    expect(() => auditPhoto(entry, bytes)).toThrow(
      /over its 81920 byte ceiling/,
    );
  });

  test('auditPhoto refuses a photo whose pixels are not the size that was asked for', () => {
    const entry = memoryEntry();
    expect(() => auditPhoto(entry, jpegOf(512, 341))).toThrow(
      /512x341, expected 512x512/,
    );
  });
});

describe('the manifest', () => {
  test('the manifest names fifty-nine files, and every entry carries its photographer, page and licence', () => {
    expect(PHOTOS).toHaveLength(59);

    const memory = PHOTOS.filter((entry) => entry.directory === MEMORY_DIR);
    const puzzle = PHOTOS.filter((entry) => entry.directory === PUZZLE_DIR);
    const words = PHOTOS.filter((entry) => entry.directory === WORDS_DIR);
    expect(memory).toHaveLength(8);
    expect(puzzle).toHaveLength(16);
    expect(words).toHaveLength(35);
    expect(memory.length + puzzle.length + words.length).toBe(PHOTOS.length);

    for (const entry of PHOTOS) {
      expect(entry.photographer).toBeTruthy();
      expect(entry.pageUrl).toMatch(/^https:\/\/unsplash\.com\/photos\//);
      expect(entry.licence).toBe('Unsplash License');
      expect(entry.licenceUrl).toBe('https://unsplash.com/license');
      expect(entry.cdnUrl).toMatch(/^https:\/\/images\.unsplash\.com\//);
      expect(entry.file).toMatch(/\.jpg$/);
      expect(creditsLine(entry)).toContain(entry.photographer);
    }

    const names = PHOTOS.map((entry) => `${entry.directory}/${entry.file}`);
    expect(new Set(names).size).toBe(names.length);
  });

  test('each set sits under its own byte ceiling, which is what bounds the growth', () => {
    // Measured at the slice that took the puzzle to twelve horses and four
    // landscapes.
    const measured = {
      [MEMORY_DIR]: 485263,
      [PUZZLE_DIR]: 6338791,
      [WORDS_DIR]: 1194787,
    };

    expect(Object.keys(SET_MAX_BYTES).sort()).toEqual(
      [MEMORY_DIR, PUZZLE_DIR, WORDS_DIR].sort(),
    );
    for (const directory of [MEMORY_DIR, PUZZLE_DIR, WORDS_DIR]) {
      expect(measured[directory]).toBeLessThanOrEqual(SET_MAX_BYTES[directory]);
      // A ceiling above the per-file ceilings times the file count bounds nothing.
      const files = PHOTOS.filter((entry) => entry.directory === directory);
      expect(SET_MAX_BYTES[directory]).toBeLessThan(
        files.reduce((sum, entry) => sum + entry.maxBytes, 0),
      );
    }
  });

  test('wordPhotoFor finds a word photo by its word, and resolves rabbit to the memory photo', () => {
    expect(WORD_PHOTOS).toHaveLength(35);

    const cat = wordPhotoFor('cat');
    expect(cat.directory).toBe(WORDS_DIR);
    expect(cat.file).toBe('cat.jpg');
    expect(cat.clause).toBeTruthy();
    expect(cat.width).toBe(512);
    expect(cat.height).toBe(512);

    // The one reuse: the memory game's own file, byte-identical.
    const rabbit = wordPhotoFor('rabbit');
    expect(rabbit.directory).toBe(MEMORY_DIR);
    expect(rabbit.file).toBe('rabbit.jpg');

    // A word nobody photographed is undefined, not the first entry.
    expect(wordPhotoFor('unicorn')).toBeUndefined();

    for (const photo of WORD_PHOTOS) {
      expect(photo.word).toBe(photo.file.replace(/\.jpg$/, ''));
      expect(wordPhotoFor(photo.word).directory).toBe(WORDS_DIR);
      expect(wordPhotoFor(photo.word).file).toBe(photo.file);
    }
  });
});
