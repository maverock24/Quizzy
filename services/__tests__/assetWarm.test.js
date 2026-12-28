const originalNavigator = Object.getOwnPropertyDescriptor(
  globalThis,
  'navigator',
);

function setNavigator(value) {
  Object.defineProperty(globalThis, 'navigator', {
    value,
    configurable: true,
    writable: true,
  });
}

function onlineController() {
  return { controller: {}, ready: Promise.resolve() };
}

/** Flush pending microtasks so `warmGameAssets` reaches the idle wait. */
async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

beforeEach(() => {
  jest.resetModules();
});

afterEach(() => {
  jest.restoreAllMocks();
  if (originalNavigator) {
    Object.defineProperty(globalThis, 'navigator', originalNavigator);
  } else {
    delete globalThis.navigator;
  }
});

describe('gamePhotoUrls', () => {
  it('gamePhotoUrls lists one url per memory and puzzle photo, 24 unique urls', () => {
    const { gamePhotoUrls } = require('../games/assetWarm');
    let next = 0;
    const urls = gamePhotoUrls(() => ({
      uri: `https://example.test/photo-${next++}.jpg`,
    }));

    expect(urls).toHaveLength(24);
    expect(new Set(urls).size).toBe(24);
  });

  it('gamePhotoUrls drops a handle whose source has no uri', () => {
    const { gamePhotoUrls } = require('../games/assetWarm');
    let call = 0;
    const urls = gamePhotoUrls(() => {
      call += 1;
      if (call === 1) return null;
      if (call === 2) return { uri: '' };
      if (call === 3) return { uri: 'https://example.test/kept.jpg' };
      return {};
    });

    expect(urls).toEqual(['https://example.test/kept.jpg']);
  });
});

describe('warmGameAssets', () => {
  it('warmGameAssets does nothing on native', async () => {
    const { warmGameAssets } = require('../games/assetWarm');
    setNavigator({ onLine: true, serviceWorker: onlineController() });
    const fetchImpl = jest.fn(() => Promise.resolve());
    const idle = jest.fn((callback) => callback());

    await warmGameAssets({
      platform: 'ios',
      urls: ['https://example.test/a.jpg'],
      fetchImpl,
      idle,
    });

    expect(idle).not.toHaveBeenCalled();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('warmGameAssets waits for the idle callback before fetching', async () => {
    const { warmGameAssets } = require('../games/assetWarm');
    setNavigator({ onLine: true, serviceWorker: onlineController() });
    const fetchImpl = jest.fn(() => Promise.resolve());
    let deferred;
    const idle = jest.fn((callback) => {
      deferred = callback;
    });

    const work = warmGameAssets({
      platform: 'web',
      urls: ['https://example.test/a.jpg'],
      fetchImpl,
      idle,
    });
    await flush();

    expect(idle).toHaveBeenCalledTimes(1);
    expect(fetchImpl).not.toHaveBeenCalled();

    deferred();
    await work;

    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('warmGameAssets fetches every photo once after the worker is ready', async () => {
    const { warmGameAssets } = require('../games/assetWarm');
    setNavigator({ onLine: true, serviceWorker: onlineController() });
    const fetchImpl = jest.fn(() => Promise.resolve());
    const urls = [
      'https://example.test/a.jpg',
      'https://example.test/b.jpg',
      'https://example.test/c.jpg',
    ];

    await warmGameAssets({
      platform: 'web',
      urls,
      fetchImpl,
      idle: (callback) => callback(),
    });

    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual(urls);
    for (const [, init] of fetchImpl.mock.calls) {
      expect(init).toEqual({ credentials: 'same-origin' });
    }
  });

  it('warmGameAssets skips the work when offline and retries on the next call', async () => {
    const { warmGameAssets } = require('../games/assetWarm');
    const navigator = { onLine: false, serviceWorker: onlineController() };
    setNavigator(navigator);
    const fetchImpl = jest.fn(() => Promise.resolve());
    const idle = jest.fn((callback) => callback());
    const options = {
      platform: 'web',
      urls: ['https://example.test/a.jpg'],
      fetchImpl,
      idle,
    };

    await warmGameAssets(options);
    expect(idle).not.toHaveBeenCalled();
    expect(fetchImpl).not.toHaveBeenCalled();

    navigator.onLine = true;
    await warmGameAssets(options);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('warmGameAssets ignores a failed photo and fetches the rest', async () => {
    const { warmGameAssets } = require('../games/assetWarm');
    setNavigator({ onLine: true, serviceWorker: onlineController() });
    const fetchImpl = jest.fn((url) =>
      url.endsWith('b.jpg')
        ? Promise.reject(new Error('offline mid-warm'))
        : Promise.resolve(),
    );
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const urls = [
      'https://example.test/a.jpg',
      'https://example.test/b.jpg',
      'https://example.test/c.jpg',
    ];

    await expect(
      warmGameAssets({
        platform: 'web',
        urls,
        fetchImpl,
        idle: (callback) => callback(),
      }),
    ).resolves.toBeUndefined();

    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual(urls);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warmGameAssets does nothing without a service worker controller', async () => {
    const { warmGameAssets } = require('../games/assetWarm');
    setNavigator({
      onLine: true,
      serviceWorker: { controller: null, ready: Promise.resolve() },
    });
    const fetchImpl = jest.fn(() => Promise.resolve());
    const idle = jest.fn((callback) => callback());

    await warmGameAssets({
      platform: 'web',
      urls: ['https://example.test/a.jpg'],
      fetchImpl,
      idle,
    });

    expect(idle).not.toHaveBeenCalled();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('a second call in the same session issues no fetches', async () => {
    const { warmGameAssets } = require('../games/assetWarm');
    setNavigator({ onLine: true, serviceWorker: onlineController() });
    const firstFetch = jest.fn(() => Promise.resolve());
    const secondFetch = jest.fn(() => Promise.resolve());
    const options = {
      platform: 'web',
      urls: ['https://example.test/a.jpg'],
      idle: (callback) => callback(),
    };

    await warmGameAssets({ ...options, fetchImpl: firstFetch });
    await warmGameAssets({ ...options, fetchImpl: secondFetch });

    expect(firstFetch).toHaveBeenCalledTimes(1);
    expect(secondFetch).not.toHaveBeenCalled();
  });
});
