// The page's side of the Content-Security-Policy's Trusted Types rule
// (`require-trusted-types-for 'script'` in vercel.json).
//
// With that rule on, the browser refuses to turn a plain string into HTML or
// into a script address anywhere in the page: innerHTML, insertAdjacentHTML,
// srcdoc, new Worker(string) and so on all throw. Only values made by one of
// the two policies here pass, and the CSP refuses to let anything create a
// third. So a later mistake that puts student or AI text into innerHTML breaks
// that one spot instead of running a script that could read the session.
//
//   default        used by the browser itself for plain strings. It has no
//                  HTML rule on purpose, so plain-string HTML is refused. It
//                  lets through script addresses the app needs: files on this
//                  site (the service worker) and blob: workers (the Linux Lab
//                  emulator's timer). CSP worker-src and script-src still apply.
//   arete-katex    HTML from KaTeX, which escapes its input. MathText only.
//
// Imported first in main.jsx, before anything can need a policy. Browsers
// without Trusted Types ignore the CSP rule, and everything here is a no-op.

export function allowedScriptUrl(input, base = globalThis.location?.href) {
  let url;
  try { url = new URL(input, base); } catch { return null; }
  // A blob: URL carries the origin of the page that made it.
  return url.origin === new URL(base).origin ? input : null;
}

const factory = globalThis.trustedTypes;

function createPolicy(name, rules) {
  try {
    return factory?.createPolicy?.(name, rules) ?? null;
  } catch (err) {
    // Only when the name is taken or missing from the CSP: a deploy mistake.
    console.error(`trustedTypes: could not create the "${name}" policy:`, err);
    return null;
  }
}

createPolicy('default', {
  createScriptURL: (input) => allowedScriptUrl(input),
});

const katexPolicy = createPolicy('arete-katex', { createHTML: (html) => html });

/** Marks KaTeX's own output as safe to render. Never pass anything else. */
export function trustedKatexHtml(html) {
  return katexPolicy ? katexPolicy.createHTML(html) : html;
}
