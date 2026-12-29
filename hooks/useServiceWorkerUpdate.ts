import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  shouldReloadOnControllerChange,
  shouldShowUpdatePrompt,
} from '@/services/swUpdate';

const RELOAD_FALLBACK_MS = 3000;

export const useServiceWorkerUpdate = () => {
  const [updateReady, setUpdateReady] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const applyingRef = useRef(false);
  const reloadedRef = useRef(false);
  const controllerListenerRef = useRef<(() => void) | null>(null);
  const reloadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || process.env.NODE_ENV !== 'production') {
      return;
    }
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const container = navigator.serviceWorker;
    let cancelled = false;
    let registration: ServiceWorkerRegistration | null = null;
    let installingWorker: ServiceWorker | null = null;
    let installingStateChange: (() => void) | null = null;

    const handleStateChange = () => {
      if (cancelled || !installingWorker) return;
      if (
        shouldShowUpdatePrompt(
          installingWorker.state,
          Boolean(container.controller),
        )
      ) {
        waitingWorkerRef.current = installingWorker;
        setUpdateReady(true);
      }
    };

    const trackWorker = (worker: ServiceWorker | null) => {
      if (!worker) return;
      if (installingWorker && installingStateChange) {
        installingWorker.removeEventListener(
          'statechange',
          installingStateChange,
        );
      }
      installingWorker = worker;
      installingStateChange = handleStateChange;
      installingWorker.addEventListener('statechange', installingStateChange);
      handleStateChange();
    };

    const handleUpdateFound = () => {
      trackWorker(registration?.installing ?? null);
    };

    container
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (cancelled) return;
        registration = reg;
        registrationRef.current = reg;
        if (reg.waiting && container.controller) {
          waitingWorkerRef.current = reg.waiting;
          setUpdateReady(true);
        }
        trackWorker(reg.installing);
        reg.addEventListener('updatefound', handleUpdateFound);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (registration) {
        registration.removeEventListener('updatefound', handleUpdateFound);
      }
      if (installingWorker && installingStateChange) {
        installingWorker.removeEventListener(
          'statechange',
          installingStateChange,
        );
      }
      if (controllerListenerRef.current) {
        container.removeEventListener(
          'controllerchange',
          controllerListenerRef.current,
        );
        controllerListenerRef.current = null;
      }
      if (reloadTimeoutRef.current) {
        clearTimeout(reloadTimeoutRef.current);
        reloadTimeoutRef.current = null;
      }
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (Platform.OS !== 'web' || process.env.NODE_ENV !== 'production') {
      return;
    }
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const container = navigator.serviceWorker;
    const registration = registrationRef.current;
    const worker = waitingWorkerRef.current || registration?.waiting;
    if (!worker) return;

    const reloadOnce = () => {
      if (
        !shouldReloadOnControllerChange(
          applyingRef.current,
          reloadedRef.current,
        )
      ) {
        return;
      }
      reloadedRef.current = true;
      if (reloadTimeoutRef.current) {
        clearTimeout(reloadTimeoutRef.current);
        reloadTimeoutRef.current = null;
      }
      location.reload();
    };

    applyingRef.current = true;

    if (!controllerListenerRef.current) {
      const listener = () => reloadOnce();
      controllerListenerRef.current = listener;
      container.addEventListener('controllerchange', listener);
    }

    worker.postMessage({ type: 'SKIP_WAITING' });

    if (reloadTimeoutRef.current) {
      clearTimeout(reloadTimeoutRef.current);
    }
    reloadTimeoutRef.current = setTimeout(reloadOnce, RELOAD_FALLBACK_MS);
  }, []);

  return { updateReady, applyUpdate };
};
