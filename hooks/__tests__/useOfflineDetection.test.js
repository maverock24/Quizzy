import * as React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Platform } from 'react-native';
import { useOfflineDetection } from '../useOfflineDetection';

describe('useOfflineDetection', () => {
  let originalOS;
  let originalOnLine;
  let originalAddDescriptor;
  let originalRemoveDescriptor;
  let listeners;
  let addEventListener;
  let removeEventListener;

  beforeEach(() => {
    originalOS = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'web',
      configurable: true,
      writable: true,
    });

    originalOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    Object.defineProperty(navigator, 'onLine', {
      value: true,
      configurable: true,
    });

    originalAddDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'addEventListener',
    );
    originalRemoveDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'removeEventListener',
    );
    listeners = new Map();
    addEventListener = jest.fn((type, handler) => {
      const handlers = listeners.get(type) ?? [];
      handlers.push(handler);
      listeners.set(type, handlers);
    });
    removeEventListener = jest.fn((type, handler) => {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((entry) => entry !== handler),
      );
    });
    window.addEventListener = addEventListener;
    window.removeEventListener = removeEventListener;
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      value: originalOS,
      configurable: true,
      writable: true,
    });
    if (originalOnLine) {
      Object.defineProperty(navigator, 'onLine', originalOnLine);
    } else {
      delete navigator.onLine;
    }
    if (originalAddDescriptor) {
      Object.defineProperty(window, 'addEventListener', originalAddDescriptor);
    } else {
      delete window.addEventListener;
    }
    if (originalRemoveDescriptor) {
      Object.defineProperty(
        window,
        'removeEventListener',
        originalRemoveDescriptor,
      );
    } else {
      delete window.removeEventListener;
    }
  });

  const dispatch = (type) => {
    const event = new Event(type);
    for (const handler of listeners.get(type) ?? []) {
      handler(event);
    }
  };

  it('subscribes once, follows offline then online, and resets wasOffline', () => {
    let latest;
    const Harness = () => {
      latest = useOfflineDetection();
      return null;
    };

    let tree;
    act(() => {
      tree = renderer.create(React.createElement(Harness));
    });

    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'online'),
    ).toHaveLength(1);
    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'offline'),
    ).toHaveLength(1);

    act(() => dispatch('offline'));
    expect(latest.isOnline).toBe(false);

    act(() => dispatch('online'));
    expect(latest.isOnline).toBe(true);
    expect(latest.wasOffline).toBe(true);

    act(() => latest.resetWasOffline());
    expect(latest.wasOffline).toBe(false);

    act(() => tree.unmount());
    expect(
      removeEventListener.mock.calls.filter(([type]) => type === 'online'),
    ).toHaveLength(1);
    expect(
      removeEventListener.mock.calls.filter(([type]) => type === 'offline'),
    ).toHaveLength(1);
  });
});
