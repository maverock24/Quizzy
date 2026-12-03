/**
 * Re-checks every committed game photo against the manifest that names it.
 *
 * `node scripts/checkGamePhotos.js` walks the two photo directories, audits
 * each file and prints one line per photo, then the set total against the
 * 2.1 MB ceiling. `--credits` prints the photos section of
 * `THIRD-PARTY-NOTICES.md`, so no URL in that file is retyped by hand.
 *
 * A file that fails is deleted and fetched again. There is no `--force`.
 */

const fs = require('fs');
const path = require('path');

const {
  PHOTOS,
  PHOTO_DIRECTORIES,
  TOTAL_MAX_BYTES,
  auditPhoto,
  creditsLine,
} = require('./gamePhotos');

const ROOT = path.join(__dirname, '..');

function kib(bytes) {
  return `${(bytes / 1024).toFixed(2)} KiB`;
}

/** The notices block: the licence stated once, then one line per file. */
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
    '# Third-party notices',
    '',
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
  for (const entry of sorted) {
    const facts = auditPhoto(entry, readPhoto(entry));
    total += facts.bytes;
    const name = `${entry.directory}/${entry.file}`.padEnd(36);
    const size = String(facts.bytes).padStart(7);
    console.log(
      `${name} ${facts.format} ${facts.width}x${facts.height} ${size} B  ` +
        entry.photographer,
    );
  }

  if (total > TOTAL_MAX_BYTES) {
    throw new Error(
      `the set is ${total} bytes (${kib(
        total,
      )}), over its ${TOTAL_MAX_BYTES} ` + 'byte ceiling',
    );
  }

  console.log(
    `\n${sorted.length} files, ${total} bytes (${kib(total)}), ceiling ` +
      `${TOTAL_MAX_BYTES} bytes`,
  );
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
