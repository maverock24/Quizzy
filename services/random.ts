/**
 * The app's one random source for anything a test needs to reproduce: a dealt
 * quiz, a memory board, a spelling rack. Every service that takes a random
 * source defaults to `random` here, so a seed set once reaches all of them
 * without a call site changing, and with no seed every draw is `Math.random`.
 *
 * No imports, no React, no storage library: a spec seeds it by writing a key
 * before the page loads, and the module reads that key on its first draw.
 */

/** The key a spec writes before the page loads. Not read by any app screen. */
export const RANDOM_SEED_STORAGE_KEY = 'quizzy_random_seed';

/**
 * A delegate, not a captured reference: patching `Math.random` after the first
 * draw still governs every later one, which is what the two specs that keep
 * their patch rely on.
 */
const mathRandom = (): number => Math.random();

/** A seed set through `setRandomSeed` wins over storage on the next draw. */
let pendingSeed: number | null = null;

/** Resolved once and reused: one page load is one stream. */
let resolvedSource: (() => number) | null = null;

/** `null` for anything that cannot be a seed, so a bad value cannot half-pin. */
function toSeed(seed: string | number | null | undefined): number | null {
  if (seed === null || seed === undefined) {
    return null;
  }
  const parsed = typeof seed === 'number' ? seed : Number.parseInt(seed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * `null` on native, where there is no window, and on blocked or private-mode
 * storage, which can throw on access. Both mean no seed rather than an error.
 */
function storedSeed(): number | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return toSeed(window.localStorage.getItem(RANDOM_SEED_STORAGE_KEY));
  } catch (e) {
    return null;
  }
}

function resolveSource(): () => number {
  if (resolvedSource) {
    return resolvedSource;
  }
  const seed = pendingSeed ?? storedSeed();
  resolvedSource = seed === null ? mathRandom : randomFromSeed(seed);
  return resolvedSource;
}

/** The app's random source. Delegates to `Math.random` unless a seed is set. */
export function random(): number {
  return resolveSource()();
}

/**
 * Pin the source to `seed`, or clear it with `null`. Clearing also forgets the
 * resolved source, so the next draw re-reads storage: that is what a test's
 * `afterEach` needs to get the unpinned app back.
 */
export function setRandomSeed(seed: string | number | null): void {
  pendingSeed = toSeed(seed);
  resolvedSource = null;
}

/**
 * A fresh generator for `seed`, and no module state at all: a test or a spec
 * can compute the order a seed deals without pinning the running app.
 * Mulberry32: 32 bits of state, one multiply-and-shift round, uniform enough
 * for a deal and short enough to keep identical in node and in a browser.
 */
export function randomFromSeed(seed: string | number): () => number {
  let state = (toSeed(seed) ?? 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A copy of `items` in a new order, dealt by `source`. Fisher-Yates. */
export function shuffleArray<T>(
  items: T[],
  source: () => number = random,
): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(source() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
