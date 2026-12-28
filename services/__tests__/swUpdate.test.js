import {
  shouldShowUpdatePrompt,
  shouldReloadOnControllerChange,
} from '../swUpdate';

describe('shouldShowUpdatePrompt', () => {
  it('shows the update prompt when the worker is installed and a controller exists', () => {
    expect(shouldShowUpdatePrompt('installed', true)).toBe(true);
  });

  it('does not prompt on the first install, when there is no controller', () => {
    expect(shouldShowUpdatePrompt('installed', false)).toBe(false);
  });

  it('does not prompt for an installing or activating worker state', () => {
    expect(shouldShowUpdatePrompt('installing', true)).toBe(false);
    expect(shouldShowUpdatePrompt('activating', true)).toBe(false);
  });
});

describe('shouldReloadOnControllerChange', () => {
  it('reloads on controllerchange after the user pressed reload', () => {
    expect(shouldReloadOnControllerChange(true, false)).toBe(true);
  });

  it('does not reload on controllerchange without a press', () => {
    expect(shouldReloadOnControllerChange(false, false)).toBe(false);
  });

  it('does not reload twice', () => {
    let reloaded = false;
    const first = shouldReloadOnControllerChange(true, reloaded);
    if (first) reloaded = true;
    const second = shouldReloadOnControllerChange(true, reloaded);
    expect(first).toBe(true);
    expect(second).toBe(false);
  });
});
