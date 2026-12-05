// ============================================================================
//  Arete — SecureBuild router (Vercel)
//  One serverless function for every /api/securebuild/* URL. Handlers live in
//  api/_securebuild/ (underscore folders are not deployed as functions) and are
//  loaded lazily, so the badge SVG does not pay for the scanner's imports.
//  One function because Vercel Hobby caps a deployment at 12; see CLAUDE.md.
//
//  The action comes from the path, never req.query: Vercel merges the dynamic
//  segment into req.query alongside the query string, so ?action= must not be
//  able to pick a different handler.
// ============================================================================

const ROUTES = {
  verify: () => import('../_securebuild/verify.js'),
  scan: () => import('../_securebuild/scan.js'),
  report: () => import('../_securebuild/report.js'),
  badge: () => import('../_securebuild/badge.js'),
  advisor: () => import('../_securebuild/advisor.js'),
  reviews: () => import('../_securebuild/reviews.js'),
};

// A scan can take ~30 s (each check is capped well below this).
export const config = { maxDuration: 60 };

export function actionFromRequest(req) {
  try {
    const { pathname } = new URL(req.url || '', 'http://localhost');
    const match = pathname.match(/^\/api\/securebuild\/([^/]+)\/?$/);
    if (match) return decodeURIComponent(match[1]);
  } catch {
    // Malformed URL or escape sequence — fall through to "no action".
  }
  return null;
}

export default async function handler(req, res) {
  const action = actionFromRequest(req);
  const load = action && Object.hasOwn(ROUTES, action) ? ROUTES[action] : null;
  if (!load) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).json({ error: 'Not found' });
  }
  const { default: routeHandler } = await load();
  return routeHandler(req, res);
}
