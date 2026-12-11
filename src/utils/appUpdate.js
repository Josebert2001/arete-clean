// How the installed app takes a new release.
//
// The service worker updates itself (registerType 'autoUpdate' in
// vite.config.js): a new deploy installs, takes over at once, and the page
// must then reload to run the new code. Reloading the moment that happens is
// vite-plugin-pwa's default, and it would throw away a student's half-finished
// quiz — `Quiz.jsx` keeps the attempt in React state only. So:
//
// - hidden page, or nothing touched yet since it loaded → reload now. This is
//   the common case: the app has just been opened, the update check runs on
//   that launch, and the student sees the new version a second or two later.
// - otherwise → reload on the student's next move to another screen. Leaving a
//   screen throws its state away anyway, so the reload costs nothing there.
//   NOT when the page is hidden: phones keep a backgrounded app alive, and a
//   student who checks another app mid-quiz expects to come back to it.
export function createUpdateReloader({ doc = document, reload = () => window.location.reload() } = {}) {
  let interacted = false;
  const markInteracted = () => { interacted = true; };
  for (const type of ['pointerdown', 'keydown']) {
    doc.addEventListener(type, markInteracted, { once: true, capture: true });
  }

  let pending = false;
  return {
    // The service worker has activated a new release.
    onUpdateActivated() {
      if (doc.visibilityState === 'hidden' || !interacted) {
        reload();
        return;
      }
      pending = true;
    },
    // The student moved to another screen (the router has already pushed the
    // new URL, so the reload lands on it).
    onRouteChange() {
      if (pending) reload();
    },
  };
}

const STALE_CHUNK_KEY = 'arete-stale-chunk-reload';
const STALE_CHUNK_WINDOW_MS = 30_000;

// Between a new release taking over and the page reloading (the student's
// next screen change), the page still runs the old build. If that change opens
// a screen it has not loaded yet, the old chunk's file no longer exists on the
// server and Vite fires
// `vite:preloadError`. Reloading picks up the new build. One reload per 30 s at
// most: if the chunk is still missing after a reload, the error is real (or the
// student is offline) and must surface rather than loop.
export function recoverFromStaleChunk(event, {
  storage = window.sessionStorage,
  reload = () => window.location.reload(),
  now = Date.now(),
} = {}) {
  let last = 0;
  try {
    last = Number(storage.getItem(STALE_CHUNK_KEY)) || 0;
  } catch {
    // Storage blocked (private mode, a sandboxed frame): without a record of
    // the last attempt a reload could loop, so let the error surface instead.
    return false;
  }
  if (now - last < STALE_CHUNK_WINDOW_MS) return false;
  try {
    storage.setItem(STALE_CHUNK_KEY, String(now));
  } catch {
    return false;
  }
  event.preventDefault();
  reload();
  return true;
}
