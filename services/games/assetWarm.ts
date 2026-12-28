/**
 * Warms the memory and puzzle photographs into the service worker's cache the
 * first time the games hub is opened online on the web.
 *
 * The shell is precached at install (tree D1); the 24 game photos are too
 * large for that, so they are fetched one at a time while the browser is idle
 * once a controlling worker exists. A failure is ignored: the next photo is
 * still warmed, and the game itself falls back to the network or the bundle.
 * The module holds no React, no SVG and no translated string so a jest test can
 * import it directly.
 */

import { Image, Platform } from 'react-native';

import { MEMORY_PHOTOS } from './memoryDeck';
import { PUZZLE_IMAGES } from './puzzleTiles';

/** What a `require` handle resolves to: at most a URI string. */
type ResolvedSource = { uri?: string } | null | undefined;

/** How one asset handle becomes a source. Injected so a test can hold it. */
type Resolver = (handle: number) => ResolvedSource;

const defaultResolve: Resolver = (handle) => {
  // On the web Metro exports an image `require()` as `{ uri, width, height }`,
  // so the handle is already a resolved source and `Image` has no
  // `resolveAssetSource` there. On native the handle is a numeric asset id.
  const source = handle as unknown as ResolvedSource;
  if (source && typeof source === 'object' && typeof source.uri === 'string') {
    return source;
  }
  if (typeof Image.resolveAssetSource === 'function') {
    return Image.resolveAssetSource(handle as unknown as number);
  }
  return null;
};

/** Options on `warmGameAssets`, all with real defaults, for tests. */
export interface WarmGameAssetsOptions {
  platform?: string;
  urls?: string[];
  fetchImpl?: typeof fetch;
  swReady?: Promise<unknown>;
  idle?: (callback: () => void) => unknown;
}

/** True once a warm run has been scheduled this session. */
let warmed = false;

/**
 * The unique non-empty URIs of the 24 bundled memory and puzzle photos, in
 * deck order. On native a handle may resolve to no URI, so the list can come
 * back empty; the caller only runs on the web.
 */
export function gamePhotoUrls(resolve: Resolver = defaultResolve): string[] {
  const handles = [
    ...Object.values(MEMORY_PHOTOS),
    ...Object.values(PUZZLE_IMAGES),
  ];
  const urls: string[] = [];
  for (const handle of handles) {
    let source: ResolvedSource;
    try {
      source = resolve(handle);
    } catch {
      continue;
    }
    const uri = source?.uri;
    if (typeof uri === 'string' && uri.length > 0 && !urls.includes(uri)) {
      urls.push(uri);
    }
  }
  return urls;
}

/** Defer to browser idle time, falling back to the next tick. */
function defaultIdle(callback: () => void): unknown {
  if (typeof requestIdleCallback === 'function') {
    return requestIdleCallback(callback);
  }
  return setTimeout(callback, 0);
}

/**
 * Fetch every game photo once, sequentially, through the service worker's
 * cache. Resolves whether it warmed or skipped; never rejects. Any early
 * return leaves the session unmarked so a later hub focus retries.
 */
export async function warmGameAssets(
  options: WarmGameAssetsOptions = {},
): Promise<void> {
  const {
    platform = Platform.OS,
    urls,
    fetchImpl = fetch,
    swReady,
    idle = defaultIdle,
  } = options;

  if (platform !== 'web' || warmed) {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const container =
    typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
  if (!container || !container.controller) {
    return;
  }
  try {
    await (swReady ?? container.ready);
  } catch {
    return;
  }
  if (!container.controller) {
    return;
  }

  await new Promise<void>((resolveIdle) => {
    idle(() => {
      warmed = true;
      resolveIdle();
    });
  });

  const list = urls ?? gamePhotoUrls();
  let failed = 0;
  for (const url of list) {
    try {
      await fetchImpl(url, { credentials: 'same-origin' });
    } catch {
      failed += 1;
    }
  }
  if (failed > 0) {
    console.warn(`assetWarm: ${failed} game photo(s) failed to warm`);
  }
}
