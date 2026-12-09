// Runs in <head> before first paint. Loaded as an external same-origin script
// so it satisfies the strict CSP (script-src 'self') without an inline-script
// hash. Must stay render-blocking (no async/defer) so both classes below land
// before anything is drawn.
(function () {
  var root = document.documentElement;

  // 1. Theme: apply the saved/system theme, to avoid a flash of the wrong one.
  try {
    var stored = localStorage.getItem('arete-theme');
    var dark = stored
      ? stored === 'dark'
      : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (dark) {
      root.classList.add('dark');
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', '#000000');
    }
  } catch (e) { /* storage or matchMedia unavailable: keep the light theme */ }

  // 2. Prerendered markup (scripts/prerender.mjs) is a signed-out visitor's copy
  //    of one URL, written into the page so search engines and slow phones get
  //    content before the JavaScript runs. Show it only when it is that visitor
  //    and that URL:
  //    - dist/index.html, the copy for "/", is also the file served for every
  //      route that has no file of its own, so /lab or /premium would otherwise
  //      open on the home page and then change into a different page;
  //    - a signed-in student would see the signed-out page (sign-in buttons
  //      and all) before their own dashboard or course replaced it.
  //    `skip-prerender` hides the parts marked data-prerender (index.css); the
  //    navigation bar stays, so the app's frame is there while it loads.
  try {
    var page = root.getAttribute('data-prerendered');
    if (page !== null) {
      var here = location.pathname.replace(/\/+$/, '') || '/';
      var signedIn = false;
      // Supabase keeps the session under sb-<project-ref>-auth-token.
      for (var i = 0; i < localStorage.length; i++) {
        if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) { signedIn = true; break; }
      }
      if (here !== page || signedIn) root.classList.add('skip-prerender');
    }
  } catch (e) {
    // Storage blocked: we cannot tell whether this visitor is signed in. The
    // URL check needs no storage, so still hide a page written for another URL.
    try {
      var p = root.getAttribute('data-prerendered');
      if (p !== null && (location.pathname.replace(/\/+$/, '') || '/') !== p) root.classList.add('skip-prerender');
    } catch (e2) { /* nothing more to do; the app replaces the markup on load */ }
  }
})();
