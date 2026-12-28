/**
 * Minimal static server for the exported web build in `dist/`.
 *
 * The offline Playwright config starts this after `npm run export:web`, so the
 * browser talks to the real production files and the generated `dist/sw.js`
 * instead of the dev server, which never precaches. Pathname resolution maps
 * `/` to `index.html` and tries the exact file, then `<path>.html`, then
 * `<path>/index.html`. Trailing slashes are served directly rather than
 * redirected, so the spec can exercise the worker's own trailing-slash
 * normalisation.
 *
 * CommonJS with no dependencies on purpose: it runs as a Playwright webServer
 * command, not as app code.
 */

const fs = require('fs');
const http = require('http');
const path = require('path');

const DEFAULT_PORT = 8082;
const ROOT = path.resolve('dist');

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

/**
 * Maps a URL pathname to a file under `root`, or null when nothing exists or
 * the path tries to climb out of the root. The returns keep their trailing
 * slash form out of the filesystem lookup, so `/games/memory/` still resolves
 * to `games/memory.html` without a redirect.
 */
function resolveFile(root, pathname) {
  if (pathname.includes('..')) {
    return null;
  }
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  relative = relative.replace(/^\/+/, '');
  const exact = relative === '' ? 'index.html' : relative;
  const trimmed = exact.replace(/\/+$/, '');
  const candidates = [
    exact,
    trimmed ? `${trimmed}.html` : 'index.html',
    trimmed ? path.join(trimmed, 'index.html') : 'index.html',
  ];
  for (const candidate of candidates) {
    const full = path.resolve(root, candidate);
    if (full !== root && !full.startsWith(root + path.sep)) {
      continue;
    }
    try {
      if (fs.statSync(full).isFile()) {
        return full;
      }
    } catch {
      // Not a file; try the next candidate.
    }
  }
  return null;
}

/** `Cache-Control` for a resolved file: worker, manifest and HTML never go stale. */
function cacheControlFor(file, pathname) {
  if (
    pathname === '/sw.js' ||
    pathname === '/manifest.json' ||
    file.endsWith('.html')
  ) {
    return 'no-cache';
  }
  return null;
}

function createServer(root = ROOT) {
  return http.createServer((req, res) => {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;
    if (pathname.includes('..')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const file = resolveFile(root, pathname);
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const headers = {
      'Content-Type':
        CONTENT_TYPES[path.extname(file).toLowerCase()] ||
        'application/octet-stream',
      'Content-Length': fs.statSync(file).size,
    };
    const cacheControl = cacheControlFor(file, pathname);
    if (cacheControl) {
      headers['Cache-Control'] = cacheControl;
    }

    res.writeHead(200, headers);
    if (method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(file);
    stream.on('error', () => {
      res.destroy();
    });
    stream.pipe(res);
  });
}

if (require.main === module) {
  const port = Number(process.argv[2]) || DEFAULT_PORT;
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
    console.error(
      `[serveDist] FAILED: ${path.join(ROOT, 'index.html')} is missing. ` +
        'Run `npm run export:web` first.',
    );
    process.exit(1);
  }
  const server = createServer(ROOT);
  server.listen(port, () => {
    console.log(`[serveDist] listening on http://localhost:${port}`);
  });
}

module.exports = {
  DEFAULT_PORT,
  CONTENT_TYPES,
  resolveFile,
  createServer,
};
