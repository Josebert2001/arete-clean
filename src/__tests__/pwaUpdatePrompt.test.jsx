import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Link } from 'react-router-dom';
import PWAUpdatePrompt from '../components/PWAUpdatePrompt';
import { createUpdateReloader, recoverFromStaleChunk } from '../utils/appUpdate';

// The `virtual:pwa-register/react` module only exists when vite-plugin-pwa is
// in the build (it isn't in vitest.config.js), so we mock it and record the
// options the component registers with.
const state = vi.hoisted(() => ({ offlineReady: false, options: null, reload: null }));

// jsdom will not let a test replace window.location.reload, so the reloader the
// component creates gets a recorded reload instead. Calls that pass their own
// `reload` (the unit tests below) are left alone.
vi.mock('../utils/appUpdate', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    createUpdateReloader: (opts = {}) => actual.createUpdateReloader({ ...opts, reload: opts.reload ?? (() => state.reload?.()) }),
  };
});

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
    const { container } = render(<MemoryRouter><PWAUpdatePrompt /></MemoryRouter>);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByText(/new version/i)).toBeNull();
    expect(typeof state.options.onNeedReload).toBe('function');
  });

  it('moves onto a waiting release when the student changes screen, not before', () => {
    const reload = vi.fn();
    state.reload = reload;
    render(
      <MemoryRouter initialEntries={['/courses/cyb-224']}>
        <PWAUpdatePrompt />
        <Link to="/courses/cyb-224?tab=practice">Practice tab</Link>
        <Link to="/courses">All courses</Link>
      </MemoryRouter>,
    );
    document.dispatchEvent(new Event('pointerdown')); // the student is using the page
    state.options.onNeedReload();
    expect(reload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Practice tab')); // same screen, another tab
    expect(reload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('All courses'));
    expect(reload).toHaveBeenCalledTimes(1);
    state.reload = null;
  });

  it('still tells the student once that the app works offline, after their first interaction', () => {
    state.offlineReady = true;
    render(<MemoryRouter><PWAUpdatePrompt /></MemoryRouter>);
    // Not over the page a visitor has only just started reading.
    expect(screen.queryByText(/ready to work offline/i)).not.toBeInTheDocument();
    fireEvent.pointerDown(window);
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
    createUpdateReloader({ reload }).onUpdateActivated();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads at once when the page is hidden', () => {
    const reload = vi.fn();
    const reloader = createUpdateReloader({ reload });
    document.dispatchEvent(new Event('pointerdown'));
    setVisibility('hidden');
    reloader.onUpdateActivated();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not interrupt a student who is using the page, even when they switch apps', () => {
    const reload = vi.fn();
    const reloader = createUpdateReloader({ reload });
    document.dispatchEvent(new Event('pointerdown'));
    reloader.onUpdateActivated();
    expect(reload).not.toHaveBeenCalled();

    // Checking another app mid-quiz: a backgrounded page must come back intact.
    setVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(reload).not.toHaveBeenCalled();

    reloader.onRouteChange();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('ignores screen changes while no release is waiting', () => {
    const reload = vi.fn();
    createUpdateReloader({ reload }).onRouteChange();
    expect(reload).not.toHaveBeenCalled();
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
