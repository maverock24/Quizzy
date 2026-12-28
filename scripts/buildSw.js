/**
 * Builds `dist/sw.js` from the `public/sw.js` template and the web shell that
 * `expo export` wrote to `dist/`.
 *
 * The shell is fixed by D1: `/` (from `index.html`), the manifest, the two
 * favicons, every file under `icons/`, the hashed entry bundle, the two head
 * fonts and the splash image. Discovery fails when a piece is missing or
 * duplicated, so a renamed export cannot quietly ship an uncached shell. The
 * cache version is a content hash of the shell list, and the build fails when
 * the shell is over the size cap.
 *
 * CommonJS with no dependencies on purpose: this runs as the step after
 * `expo export`, not as app code.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DEFAULT_TEMPLATE = path.join(ROOT, 'public', 'sw.js');

/** 12 MiB: the shell measures about 10.3 MB, so this leaves headroom only. */
const SHELL_MAX_BYTES = 12 * 1024 * 1024;

const VERSION_MARKER = "'quizzy-__SW_VERSION__'";
const PRECACHE_MARKER = '/* __SW_PRECACHE__ */ []';

const FIXED_FILES = [
  'index.html',
  'manifest.json',
  'favicon.ico',
  'favicon.png',
];
const ICONS_DIR = 'icons';
const ENTRY_DIR = path.join('_expo', 'static', 'js', 'web');
const ENTRY_PATTERN = /^entry-[0-9a-f]+\.js$/;
const ENTRY_LABEL = '/^entry-[0-9a-f]+\\.js$/';
const ASSETS_DIR = 'assets';

/**
 * The anchored patterns matter: an unanchored `FontAwesome` also matches the
 * `FontAwesome5_*` and `FontAwesome6_*` icon fonts and would pull megabytes of
 * extra fonts into the shell.
 */
const HEAD_PATTERNS = [
  {
    label: '/^SpaceMono-Regular\\.[0-9a-f]+\\.ttf$/',
    pattern: /^SpaceMono-Regular\.[0-9a-f]+\.ttf$/,
  },
  {
    label: '/^FontAwesome\\.[0-9a-f]+\\.ttf$/',
    pattern: /^FontAwesome\.[0-9a-f]+\.ttf$/,
  },
  {
    label: '/^stars\\.[0-9a-f]+\\.jpeg$/',
    pattern: /^stars\.[0-9a-f]+\.jpeg$/,
  },
];

function compareUrls(a, b) {
  if (a.url < b.url) {
    return -1;
  }
  if (a.url > b.url) {
    return 1;
  }
  return 0;
}

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Returns `{ url, bytes }[]` for the exported shell, sorted by `url`.
 *
 * `dist/index.html` maps to `/` and every other file maps to `/` plus its
 * dist-relative path. Throws when a shell piece is missing or duplicated.
 */
function discoverShell(distDir) {
  const entries = [];
  const add = (full) => {
    const relative = path.relative(distDir, full).split(path.sep).join('/');
    const url = relative === 'index.html' ? '/' : `/${relative}`;
    entries.push({ url, bytes: fs.statSync(full).size });
  };

  for (const name of FIXED_FILES) {
    const full = path.join(distDir, name);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      throw new Error(`shell file ${name} is missing from ${distDir}`);
    }
    add(full);
  }

  const iconsDir = path.join(distDir, ICONS_DIR);
  if (!fs.existsSync(iconsDir) || !fs.statSync(iconsDir).isDirectory()) {
    throw new Error(`shell directory ${ICONS_DIR}/ is missing from ${distDir}`);
  }
  const iconFiles = walkFiles(iconsDir);
  if (iconFiles.length === 0) {
    throw new Error(`shell directory ${ICONS_DIR}/ is empty in ${distDir}`);
  }
  for (const full of iconFiles) {
    add(full);
  }

  const entryDir = path.join(distDir, ENTRY_DIR);
  const entryFiles = fs.existsSync(entryDir)
    ? fs
        .readdirSync(entryDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && ENTRY_PATTERN.test(entry.name))
        .map((entry) => path.join(entryDir, entry.name))
    : [];
  if (entryFiles.length !== 1) {
    throw new Error(
      `expected exactly one entry bundle matching ${ENTRY_LABEL} in ` +
        `${entryDir}, found ${entryFiles.length}`,
    );
  }
  add(entryFiles[0]);

  const assetsDir = path.join(distDir, ASSETS_DIR);
  const assetFiles = fs.existsSync(assetsDir) ? walkFiles(assetsDir) : [];
  for (const { label, pattern } of HEAD_PATTERNS) {
    const matches = assetFiles.filter((full) =>
      pattern.test(path.basename(full)),
    );
    if (matches.length !== 1) {
      throw new Error(
        `expected exactly one file matching ${label} under ${assetsDir}, ` +
          `found ${matches.length}`,
      );
    }
    add(matches[0]);
  }

  entries.sort(compareUrls);
  return entries;
}

/**
 * First 12 hex chars of sha256 over `url + ' ' + bytes` for each entry in
 * sorted order, joined by `\n`.
 */
function cacheVersion(entries) {
  const input = entries
    .slice()
    .sort(compareUrls)
    .map((entry) => `${entry.url} ${entry.bytes}`)
    .join('\n');
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 12);
}

/**
 * Replaces the version and precache markers in the template. Throws when a
 * marker is absent, so a template edit cannot silently drop the list.
 */
function renderSw(template, { version, urls }) {
  if (!template.includes(VERSION_MARKER)) {
    throw new Error(`template is missing the version marker ${VERSION_MARKER}`);
  }
  if (!template.includes(PRECACHE_MARKER)) {
    throw new Error(
      `template is missing the precache marker ${PRECACHE_MARKER}`,
    );
  }
  return template
    .split(VERSION_MARKER)
    .join(`'quizzy-${version}'`)
    .split(PRECACHE_MARKER)
    .join(JSON.stringify(urls));
}

/**
 * Discovers the shell, checks the size cap, renders the template and writes
 * `distDir/sw.js`. Returns `{ version, count, bytes }`.
 */
function buildSw({
  distDir,
  maxBytes = SHELL_MAX_BYTES,
  templatePath = DEFAULT_TEMPLATE,
  write = true,
} = {}) {
  const entries = discoverShell(distDir);
  const bytes = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  if (bytes > maxBytes) {
    throw new Error(`shell is ${bytes} bytes, over the ${maxBytes} byte cap`);
  }

  const version = cacheVersion(entries);
  const template = fs.readFileSync(templatePath, 'utf8');
  const rendered = renderSw(template, {
    version,
    urls: entries.map((entry) => entry.url),
  });

  if (write) {
    fs.writeFileSync(path.join(distDir, 'sw.js'), rendered);
  }

  return { version, count: entries.length, bytes };
}

if (require.main === module) {
  try {
    const result = buildSw({ distDir: path.resolve('dist') });
    console.log(
      `[buildSw] precache ${result.count} files, ${result.bytes} bytes, ` +
        `version ${result.version}`,
    );
  } catch (error) {
    console.error(`\nFAILED: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = {
  SHELL_MAX_BYTES,
  discoverShell,
  cacheVersion,
  renderSw,
  buildSw,
};
