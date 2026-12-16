import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { createUpdateReloader } from '../utils/appUpdate';

// ─── Service-worker registration + update ─────────────────────────────────────
// Registers the SW (registerType 'autoUpdate', see vite.config.js). A new
// release installs and takes over by itself; createUpdateReloader decides when
// the page reloads onto it (at once on a fresh launch, otherwise on the
// student's next move to another screen — never mid-quiz). The only thing left
// to say on screen is the one-time "ready to work offline" notice. Mounts once,
// high in App.jsx, inside the router.

const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000; // hourly
const OFFLINE_NOTICE_MS = 6000;

export default function PWAUpdatePrompt() {
  // Created on first render so it starts watching for the student's first tap
  // from the moment the app loads.
  const [reloader] = useState(() => createUpdateReloader());
  const {
    offlineReady: [offlineReady, setOfflineReady],
  } = useRegisterSW({
    onNeedReload: reloader.onUpdateActivated,
    // Installed apps stay open for days — poll so an update is noticed without
    // waiting for a fresh launch. registration is undefined if support is off.
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      setInterval(() => { registration.update(); }, UPDATE_CHECK_INTERVAL);
    },
  });

  // A screen change is the safe moment to move onto a waiting release.
  // Pathname only: a query or hash change can be a tab inside the same screen.
  const { pathname } = useLocation();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (pathname === lastPath.current) return;
    lastPath.current = pathname;
    reloader.onRouteChange();
  }, [pathname, reloader]);

  // The notice waits for the visitor's first tap, key or scroll. It arrives a
  // few seconds after a first visit, which on a phone is exactly when someone
  // is reading the home page, and it sat over the first card's sign-up link.
  const [interacted, setInteracted] = useState(false);
  useEffect(() => {
    if (!offlineReady || interacted) return undefined;
    const events = ['pointerdown', 'keydown', 'scroll'];
    const onFirst = () => setInteracted(true);
    events.forEach(type => window.addEventListener(type, onFirst, { once: true, passive: true }));
    return () => events.forEach(type => window.removeEventListener(type, onFirst));
  }, [offlineReady, interacted]);

  const visible = offlineReady && interacted;
  useEffect(() => {
    if (!visible) return undefined;
    const t = setTimeout(() => setOfflineReady(false), OFFLINE_NOTICE_MS);
    return () => clearTimeout(t);
  }, [visible, setOfflineReady]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="floating-toast fixed inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[70] mx-auto flex max-w-md items-center gap-3 rounded-xl border border-coffee-200 bg-paper px-4 py-3 shadow-xl animate-fade-in"
    >
      <WifiOff size={16} className="shrink-0 text-moss" aria-hidden="true" />
      <p className="flex-1 text-sm text-coffee-700">Areté is ready to work offline.</p>
      <button
        onClick={() => setOfflineReady(false)}
        aria-label="Dismiss offline notice"
        className="shrink-0 text-coffee-500 transition-colors hover:text-ink"
      >
        <X size={16} />
      </button>
    </div>
  );
}
