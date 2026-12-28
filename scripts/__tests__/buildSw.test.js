const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  discoverShell,
  cacheVersion,
  renderSw,
  buildSw,
} = require('../buildSw');

const TEMPLATE_PATH = path.join(__dirname, '..', '..', 'public', 'sw.js');

const ENTRY_PATH = '_expo/static/js/web/entry-aaaa1111.js';
const ENTRY_LABEL = '/^entry-[0-9a-f]+\\.js$/';

const ICON_NAMES = [
  'apple-touch-icon.png',
  'icon-120x120.png',
  'icon-144x144.png',
  'icon-152x152.png',
  'icon-192x192.png',
  'icon-48x48.png',
  'icon-512x512.png',
  'icon-72x72.png',
  'icon-96x96.png',
  'maskable-192x192.png',
  'maskable-512x512.png',
];

const FONT_DIR =
  'assets/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts';
const SPACE_PATH =
  'assets/assets/fonts/SpaceMono-Regular.49a79d66bdea2debf1832bf4d7aca127.ttf';
const AWESOME_PATH = `${FONT_DIR}/FontAwesome.b06871f281fee6b241d60582ae9369b9.ttf`;
const STARS_PATH =
  'assets/assets/images/stars.035e51d2e49442b0b1513f01ab0f7c45.jpeg';

const SPACE_LABEL = '/^SpaceMono-Regular\\.[0-9a-f]+\\.ttf$/';
const AWESOME_LABEL = '/^FontAwesome\\.[0-9a-f]+\\.ttf$/';
const STARS_LABEL = '/^stars\\.[0-9a-f]+\\.jpeg$/';

const SHELL_BYTES = 15800;

/** 19 shell files plus noise and five FontAwesome5 decoys, 50 KB each. */
const BASE_FILES = {
  'index.html': 1000,
  'manifest.json': 500,
  'favicon.ico': 200,
  'favicon.png': 300,
  [ENTRY_PATH]: 8000,
  [SPACE_PATH]: 1500,
  [AWESOME_PATH]: 1200,
  [STARS_PATH]: 2000,
  'assets/assets/glossary.abc.json': 700,
  'games/memory.html': 900,
  ...Object.fromEntries(ICON_NAMES.map((name) => [`icons/${name}`, 100])),
  [`${FONT_DIR}/FontAwesome5_Brands.11111111111111111111111111111111.ttf`]: 50000,
  [`${FONT_DIR}/FontAwesome5_Regular.22222222222222222222222222222222.ttf`]: 50000,
  [`${FONT_DIR}/FontAwesome5_Solid.33333333333333333333333333333333.ttf`]: 50000,
  [`${FONT_DIR}/FontAwesome5_Free.44444444444444444444444444444444.ttf`]: 50000,
  [`${FONT_DIR}/FontAwesome5_Light.55555555555555555555555555555555.ttf`]: 50000,
};

let distDir;

beforeEach(() => {
  distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buildSw-'));
});

afterEach(() => {
  fs.rmSync(distDir, { recursive: true, force: true });
});

function writeFixture(files = BASE_FILES) {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  for (const [relative, size] of Object.entries(files)) {
    const full = path.join(distDir, relative);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, Buffer.alloc(size, 1));
  }
}

function errorMessage(fn) {
  try {
    fn();
  } catch (error) {
    return error.message;
  }
  throw new Error('expected the call to throw');
}

function shellTotal(entries) {
  return entries.reduce((sum, entry) => sum + entry.bytes, 0);
}

test('discovers the 19 shell files and their byte sizes from a dist tree', () => {
  writeFixture();
  const entries = discoverShell(distDir);
  expect(entries).toHaveLength(19);
  expect(shellTotal(entries)).toBe(SHELL_BYTES);
  expect(new Set(entries.map((entry) => entry.url)).size).toBe(19);
});

test('maps dist/index.html to / and every other file to its dist-relative url', () => {
  writeFixture();
  const entries = discoverShell(distDir);
  const urls = entries.map((entry) => entry.url);

  expect(urls[0]).toBe('/');
  expect(urls).toContain('/manifest.json');
  expect(urls).toContain('/favicon.ico');
  expect(urls).toContain('/favicon.png');
  expect(urls).toContain('/icons/icon-192x192.png');
  expect(urls).toContain('/_expo/static/js/web/entry-aaaa1111.js');
  expect(urls).toContain(`/${SPACE_PATH}`);
  expect(urls).toContain(`/${AWESOME_PATH}`);
  expect(urls).toContain(`/${STARS_PATH}`);
  expect(urls).not.toContain('/index.html');
  expect(urls).not.toContain('/games/memory.html');
  expect(urls).not.toContain('/assets/assets/glossary.abc.json');
});

test('throws when the entry bundle is missing or duplicated', () => {
  const missing = { ...BASE_FILES };
  delete missing[ENTRY_PATH];
  writeFixture(missing);
  const missingMessage = errorMessage(() => discoverShell(distDir));
  expect(missingMessage).toContain(ENTRY_LABEL);
  expect(missingMessage).toContain('found 0');

  writeFixture({
    ...BASE_FILES,
    '_expo/static/js/web/entry-bbbb2222.js': 8000,
  });
  const duplicatedMessage = errorMessage(() => discoverShell(distDir));
  expect(duplicatedMessage).toContain(ENTRY_LABEL);
  expect(duplicatedMessage).toContain('found 2');
});

test('throws when a head font or the splash image is missing or duplicated', () => {
  const cases = [
    {
      label: SPACE_LABEL,
      path: SPACE_PATH,
      duplicate:
        'assets/assets/fonts/SpaceMono-Regular.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.ttf',
    },
    {
      label: AWESOME_LABEL,
      path: AWESOME_PATH,
      duplicate: `${FONT_DIR}/FontAwesome.bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.ttf`,
    },
    {
      label: STARS_LABEL,
      path: STARS_PATH,
      duplicate:
        'assets/assets/images/stars.cccccccccccccccccccccccccccccccccc.jpeg',
    },
  ];

  for (const { label, path: rel, duplicate } of cases) {
    const missing = { ...BASE_FILES };
    delete missing[rel];
    writeFixture(missing);
    const missingMessage = errorMessage(() => discoverShell(distDir));
    expect(missingMessage).toContain(label);
    expect(missingMessage).toContain('found 0');

    writeFixture({ ...BASE_FILES, [duplicate]: 100 });
    const duplicatedMessage = errorMessage(() => discoverShell(distDir));
    expect(duplicatedMessage).toContain(label);
    expect(duplicatedMessage).toContain('found 2');
  }
});

test('ignores the five FontAwesome5 font files when it picks the head FontAwesome', () => {
  writeFixture();
  const entries = discoverShell(distDir);
  const fontUrls = entries
    .map((entry) => entry.url)
    .filter((url) => url.endsWith('.ttf'));

  expect(fontUrls).toHaveLength(2);
  expect(fontUrls).toContain(`/${AWESOME_PATH}`);
  expect(fontUrls).toContain(`/${SPACE_PATH}`);
  expect(fontUrls.filter((url) => url.includes('FontAwesome5'))).toEqual([]);
  expect(shellTotal(entries)).toBe(SHELL_BYTES);
});

test('derives the cache version from the shell list and changes when the entry hash changes', () => {
  writeFixture();
  const entries = discoverShell(distDir);
  const expectedInput = entries
    .map((entry) => `${entry.url} ${entry.bytes}`)
    .join('\n');
  const expected = crypto
    .createHash('sha256')
    .update(expectedInput)
    .digest('hex')
    .slice(0, 12);

  const version = cacheVersion(entries);
  expect(version).toBe(expected);
  expect(version).toMatch(/^[0-9a-f]{12}$/);
  expect(cacheVersion(entries.slice().reverse())).toBe(version);

  const changed = { ...BASE_FILES };
  delete changed[ENTRY_PATH];
  changed['_expo/static/js/web/entry-bbbb2222.js'] = 8000;
  writeFixture(changed);
  expect(cacheVersion(discoverShell(distDir))).not.toBe(version);
});

test('renders the template with the version and the url list, and throws when a marker is missing', () => {
  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const rendered = renderSw(template, {
    version: 'abcdef123456',
    urls: ['/', '/manifest.json'],
  });

  expect(rendered).toContain("const CACHE_NAME = 'quizzy-abcdef123456';");
  expect(rendered).toContain('const PRECACHE_URLS = ["/","/manifest.json"];');
  expect(rendered).not.toContain('__SW_VERSION__');
  expect(rendered).not.toContain('__SW_PRECACHE__');

  const withoutVersion = template.replace(
    "'quizzy-__SW_VERSION__'",
    "'quizzy-v4'",
  );
  expect(() =>
    renderSw(withoutVersion, { version: 'abcdef123456', urls: [] }),
  ).toThrow(/version marker/);

  const withoutPrecache = template.replace('/* __SW_PRECACHE__ */ []', '[]');
  expect(() =>
    renderSw(withoutPrecache, { version: 'abcdef123456', urls: [] }),
  ).toThrow(/precache marker/);
});

test('rejects a shell over the size cap and names both byte counts', () => {
  writeFixture();
  const total = shellTotal(discoverShell(distDir));
  const cap = 1000;

  const message = errorMessage(() =>
    buildSw({ distDir, maxBytes: cap, write: false }),
  );
  expect(message).toContain(String(total));
  expect(message).toContain(String(cap));
  expect(fs.existsSync(path.join(distDir, 'sw.js'))).toBe(false);
});

test('writes dist/sw.js and returns the count, byte total and version', () => {
  writeFixture();
  const entries = discoverShell(distDir);
  const result = buildSw({ distDir });

  expect(result).toEqual({
    version: cacheVersion(entries),
    count: 19,
    bytes: SHELL_BYTES,
  });

  const written = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf8');
  expect(written).toContain(`const CACHE_NAME = 'quizzy-${result.version}';`);
  expect(written).toContain(
    `const PRECACHE_URLS = ${JSON.stringify(
      entries.map((entry) => entry.url),
    )};`,
  );
});
