// How the installed app takes a new release.
//
// The service worker updates itself (registerType 'autoUpdate' in
// vite.config.js): a new deploy installs, takes over at once, and the page
// must then reload to run the new code. Reloading the moment that happens is
// vite-plugin-pwa's default, and it would throw away a student's half-finished
// quiz. So:
//
// - hidden page, or nothing touched yet since it loaded → reload now. This is
//   the common case: the app has just been opened, the update check runs on
//   that launch, and the student sees the new version a second or two later.
// - otherwise → wait until the page is hidden (they switch apps, lock the
//   phone, change tab) and reload then, so they come back to the new version
//   without losing what they were doing.
export function createUpdateReloader({ doc = document, reload = () => window.location.reload() } = {}) {
  let interacted = false;
  const markInteracted = () => { interacted = true; };
  for (const type of ['pointerdown', 'keydown']) {
    doc.addEventListener(type, markInteracted, { once: true, capture: true });
  }

  let waiting = false;
  return function onUpdateActivated() {
    if (doc.visibilityState === 'hidden' || !interacted) {
      reload();
      return;
    }
    if (waiting) return;
    waiting = true;
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState === 'hidden') reload();
    });
  };
}

const STALE_CHUNK_KEY = 'arete-stale-chunk-reload';
const STALE_CHUNK_WINDOW_MS = 30_000;

// Between a new release taking over and the page reloading, the page still
// runs the old build. If it then opens a screen it has not loaded yet, the old
// chunk's file no longer exists on the server and Vite fires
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
