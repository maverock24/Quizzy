/**
 * Audits the bundled RevK playing-card SVG set.
 *
 * `node scripts/checkCardDeck.js` checks that the 56 expected files exist and
 * nothing else, that every file is a self-contained SVG with no script, image,
 * filter or mask, that no xlink:href points at a remote URL, that every
 * viewBox shares one aspect ratio, and that the set stays under 900,000 bytes.
 * It prints `56 cards, <bytes> bytes, aspect <ratio>` on success.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DECK_DIR = path.join(ROOT, 'components/games/cards/art');
const MAX_BYTES = 900000;
const ASPECT_TOLERANCE = 0.01;

const RANKS = [
  'a',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'j',
  'q',
  'k',
];
const SUITS = ['s', 'h', 'd', 'c'];

function expectedFiles() {
  const names = [];
  for (const rank of RANKS) {
    for (const suit of SUITS) {
      names.push(`${rank}${suit}.svg`);
    }
  }
  names.push('1j.svg', '2j.svg', '1b.svg', '2b.svg');
  return names.sort();
}

function viewBoxRatio(text) {
  const match = text.match(
    /\bviewBox\s*=\s*["']\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/,
  );
  if (!match) {
    return null;
  }
  const width = Number(match[3]);
  const height = Number(match[4]);
  if (!(width > 0) || !(height > 0)) {
    return null;
  }
  return width / height;
}

function main() {
  const errors = [];

  if (!fs.existsSync(DECK_DIR)) {
    console.error(`missing directory: ${DECK_DIR}`);
    process.exitCode = 1;
    return;
  }

  const expected = expectedFiles();
  const actual = fs.readdirSync(DECK_DIR).sort();
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);

  const missing = expected.filter((name) => !actualSet.has(name));
  const extra = actual.filter((name) => !expectedSet.has(name));

  if (missing.length > 0) {
    errors.push(`missing files: ${missing.join(', ')}`);
  }
  if (extra.length > 0) {
    errors.push(`extra files: ${extra.join(', ')}`);
  }
  if (missing.length > 0 || extra.length > 0) {
    for (const error of errors) {
      console.error(error);
    }
    process.exitCode = 1;
    return;
  }

  let totalBytes = 0;
  let aspect = null;

  for (const name of expected) {
    const text = fs.readFileSync(path.join(DECK_DIR, name), 'utf8');
    totalBytes += Buffer.byteLength(text, 'utf8');

    if (!text.includes('<svg')) {
      errors.push(`${name}: no <svg> element`);
    }
    if (/<(?:script|image|filter|mask)\b/i.test(text)) {
      errors.push(
        `${name}: contains a forbidden element (script, image, filter or mask)`,
      );
    }
    if (/xlink:href\s*=\s*["'][^"']*https?:\/\//i.test(text)) {
      errors.push(`${name}: xlink:href points at a remote URL`);
    }

    const ratio = viewBoxRatio(text);
    if (ratio === null) {
      errors.push(`${name}: missing or invalid viewBox`);
    } else if (aspect === null) {
      aspect = ratio;
    } else if (Math.abs(ratio - aspect) > ASPECT_TOLERANCE) {
      errors.push(
        `${name}: viewBox aspect ${ratio.toFixed(
          4,
        )} differs from ${aspect.toFixed(4)}`,
      );
    }
  }

  if (totalBytes > MAX_BYTES) {
    errors.push(`total size ${totalBytes} bytes exceeds ${MAX_BYTES} bytes`);
  }

  if (errors.length > 0) {
    for (const error of errors) {
      console.error(error);
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    `${expected.length} cards, ${totalBytes} bytes, aspect ${aspect.toFixed(
      4,
    )}`,
  );
}

main();
