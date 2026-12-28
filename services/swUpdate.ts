/**
 * Pure guards for the service worker update prompt.
 *
 * A new worker that reaches `installed` while the page already has a
 * controller is an update worth prompting for. On a first visit there is no
 * controller yet, and the new worker's `clients.claim()` fires
 * `controllerchange`; the reload guard keeps that first visit from reloading.
 */

export function shouldShowUpdatePrompt(
  workerState: string,
  hasController: boolean,
): boolean {
  return workerState === 'installed' && hasController;
}

export function shouldReloadOnControllerChange(
  applying: boolean,
  reloaded: boolean,
): boolean {
  return applying && !reloaded;
}
