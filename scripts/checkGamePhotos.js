/**
 * Re-checks every committed game photo against the manifest that names it.
 *
 * `node scripts/checkGamePhotos.js` walks the three photo directories, audits
 * each file and prints one line per photo, then each set's total against its
 * own ceiling. `--credits` prints the `## Photos` block of
 * `THIRD-PARTY-NOTICES.md` and nothing else, so pasting it over that block
 * cannot delete the Twemoji notice above it.
 *
 * A file that fails is deleted and fetched again. There is no `--force`.
 */

const fs = require('fs');
const path = require('path');

const {
  PHOTOS,
  PHOTO_DIRECTORIES,
  SET_MAX_BYTES,
  auditPhoto,
  creditsLine,
} = require('./gamePhotos');

const ROOT = path.join(__dirname, '..');

function kib(bytes) {
  return `${(bytes / 1024).toFixed(2)} KiB`;
}

/** The notices block, from `## Photos` down: the licence once, then the files. */
function creditsSection() {
  const photos = PHOTOS.slice().sort((a, b) =>
    `${a.directory}/${a.file}`.localeCompare(`${b.directory}/${b.file}`),
  );
  const licence = photos[0];
  const intro = [
    'Bundled from Unsplash under the Unsplash License,',
    `${licence.licenceUrl}. Each file is the CDN's own crop at the pixel size`,
    'its board shows, and nothing else was changed. Attribution is a courtesy',
    'under that licence; every photographer is named anyway.',
  ];

  const lines = [
    '## Photos',
    '',
    ...intro,
    '',
    ...photos.map((photo) => creditsLine(photo)),
    '',
  ];

  return lines.join('\n');
}

function readPhoto(entry) {
  const full = path.join(ROOT, entry.directory, entry.file);
  if (!fs.existsSync(full)) {
    throw new Error(
      `${entry.directory}/${entry.file} is in the manifest but not on disk`,
    );
  }
  return fs.readFileSync(full);
}

/** A file nobody's manifest entry claims would otherwise ship unaudited. */
function checkNoStrays(manifestFiles) {
  const strays = [];
  for (const directory of PHOTO_DIRECTORIES) {
    const full = path.join(ROOT, directory);
    if (!fs.existsSync(full)) {
      continue;
    }
    for (const name of fs.readdirSync(full).sort()) {
      if (!manifestFiles.has(`${directory}/${name}`)) {
        strays.push(`${directory}/${name}`);
      }
    }
  }
  if (strays.length > 0) {
    throw new Error(
      `file(s) with no manifest entry: ${strays.join(', ')}. ` +
        'A downloaded body is not a photo until the manifest names it',
    );
  }
}

function auditAll() {
  const manifestFiles = new Set(
    PHOTOS.map((entry) => `${entry.directory}/${entry.file}`),
  );
  checkNoStrays(manifestFiles);

  const sorted = PHOTOS.slice().sort((a, b) =>
    `${a.directory}/${a.file}`.localeCompare(`${b.directory}/${b.file}`),
  );

  let total = 0;
  const perSet = new Map();
  for (const entry of sorted) {
    const facts = auditPhoto(entry, readPhoto(entry));
    total += facts.bytes;
    perSet.set(
      entry.directory,
      (perSet.get(entry.directory) ?? 0) + facts.bytes,
    );
    const name = `${entry.directory}/${entry.file}`.padEnd(36);
    const size = String(facts.bytes).padStart(7);
    console.log(
      `${name} ${facts.format} ${facts.width}x${facts.height} ${size} B  ` +
        entry.photographer,
    );
  }

  // One ceiling per set: three boards of three different sizes.
  for (const directory of PHOTO_DIRECTORIES) {
    const bytes = perSet.get(directory) ?? 0;
    const ceiling = SET_MAX_BYTES[directory];
    if (bytes > ceiling) {
      throw new Error(
        `${directory} is ${bytes} bytes (${kib(bytes)}), over its ` +
          `${ceiling} byte ceiling`,
      );
    }
  }

  console.log(`\n${sorted.length} files, ${total} bytes (${kib(total)})`);
  for (const directory of PHOTO_DIRECTORIES) {
    const bytes = perSet.get(directory) ?? 0;
    console.log(
      `${directory.padEnd(24)} ${String(bytes).padStart(9)} bytes ` +
        `(ceiling ${SET_MAX_BYTES[directory]})`,
    );
  }
  return total;
}

function main(argv) {
  if (argv.includes('--credits')) {
    process.stdout.write(creditsSection());
    return 0;
  }

  try {
    auditAll();
  } catch (error) {
    console.error(`\nFAILED: ${error.message}`);
    return 1;
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
