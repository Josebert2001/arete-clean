import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PWAUpdatePrompt from '../components/PWAUpdatePrompt';
import { createUpdateReloader, recoverFromStaleChunk } from '../utils/appUpdate';

// The `virtual:pwa-register/react` module only exists when vite-plugin-pwa is
// in the build (it isn't in vitest.config.js), so we mock it and record the
// options the component registers with.
const state = vi.hoisted(() => ({ offlineReady: false, options: null }));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options) => {
    state.options = options;
    return {
      offlineReady: [state.offlineReady, vi.fn()],
      needRefresh: [false, vi.fn()],
      updateServiceWorker: vi.fn(),
    };
  },
}));

describe('PWAUpdatePrompt', () => {
  beforeEach(() => {
    state.offlineReady = false;
    state.options = null;
  });

  it('updates by itself: no "new version" banner, and a reload handler is registered', () => {
    const { container } = render(<PWAUpdatePrompt />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByText(/new version/i)).toBeNull();
    expect(typeof state.options.onNeedReload).toBe('function');
  });

  it('still tells the student once that the app works offline', () => {
    state.offlineReady = true;
    render(<PWAUpdatePrompt />);
    expect(screen.getByText(/ready to work offline/i)).toBeInTheDocument();
  });
});

describe('createUpdateReloader', () => {
  const setVisibility = (value) => {
    Object.defineProperty(document, 'visibilityState', { value, configurable: true });
  };

  beforeEach(() => setVisibility('visible'));

  it('reloads at once when the app has just been opened and not touched', () => {
    const reload = vi.fn();
    createUpdateReloader({ reload })();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads at once when the page is hidden', () => {
    const reload = vi.fn();
    const onUpdate = createUpdateReloader({ reload });
    document.dispatchEvent(new Event('pointerdown'));
    setVisibility('hidden');
    onUpdate();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not interrupt a student who is using the page: waits until it is hidden', () => {
    const reload = vi.fn();
    const onUpdate = createUpdateReloader({ reload });
    document.dispatchEvent(new Event('pointerdown'));

    onUpdate();
    onUpdate();
    expect(reload).not.toHaveBeenCalled();

    document.dispatchEvent(new Event('visibilitychange'));
    expect(reload).not.toHaveBeenCalled();

    setVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('recoverFromStaleChunk', () => {
  const memoryStorage = () => {
    const data = new Map();
    return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  };

  it('reloads onto the new build and stops the error from surfacing', () => {
    const event = new Event('vite:preloadError', { cancelable: true });
    const reload = vi.fn();
    expect(recoverFromStaleChunk(event, { storage: memoryStorage(), reload, now: 100_000 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('reloads at most once per 30 seconds, so a missing chunk cannot loop', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    recoverFromStaleChunk(new Event('x', { cancelable: true }), { storage, reload, now: 100_000 });

    const again = new Event('x', { cancelable: true });
    expect(recoverFromStaleChunk(again, { storage, reload, now: 110_000 })).toBe(false);
    expect(again.defaultPrevented).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    expect(recoverFromStaleChunk(new Event('x', { cancelable: true }), { storage, reload, now: 131_000 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('lets the error surface when storage is unavailable', () => {
    const storage = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} };
    const reload = vi.fn();
    expect(recoverFromStaleChunk(new Event('x', { cancelable: true }), { storage, reload })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
