import { applyApiHeaders, enforceRateLimit, setRateLimitHeaders } from '../_lib/request-policy.js';
import { runCapacityCheck } from '../_lib/capacity.js';
import { serviceRoleClient, serviceRoleConfigured } from '../_lib/serviceRole.js';
import { captureApiError, captureCronRun, captureSignal } from '../_lib/sentry.js';

const BUCKET = 'course-materials';
// Listing is cheap, deleting is not: read up to 5,000 files a day, delete up to
// 200. Anything past either cap is reached on a later day (see the rotation).
const MAX_SCANNED = 5_000;
const MAX_REMOVED = 200;
const MAX_FOLDERS = 1_000;
const PAGE = 1_000;
const BATCH = 50;
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT = { namespace: 'sweep-materials', limit: 3, windowMs: 60 * 60 * 1000 };

// Runs the sweep, then reports how it went: nobody is watching at 3 AM, and
// this job answered 503 every night for weeks before anyone looked.
export default async function handler(req, res) {
  const configured = Boolean(process.env.CRON_SECRET && serviceRoleConfigured());
  try {
    await sweep(req, res);
  } catch (err) {
    console.error('sweep-materials failed:', err);
    await captureApiError(err, { route: 'sweep-materials' });
    if (!res.headersSent) res.status(500).json({ error: 'Material sweep failed.' });
  }
  if (req.method !== 'GET') return;
  if (!configured) return captureSignal('sweep-not-configured', { route: 'sweep-materials' });
  if (res.statusCode === 401) return captureSignal('cron-bad-secret', { route: 'sweep-materials' });
  if (res.statusCode === 429) return;
  await captureCronRun('sweep-materials', '0 3 * * *', res.statusCode === 200);
}

async function sweep(req, res) {
  applyApiHeaders(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.CRON_SECRET || !serviceRoleConfigured()) {
    // The names go to the server log only. Without this the daily run failed
    // quietly, and nothing said which setting was missing.
    const missing = [!process.env.CRON_SECRET && 'CRON_SECRET', !serviceRoleConfigured() && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean);
    console.error(`sweep-materials: not running, set in Vercel: ${missing.join(', ')}`);
    return res.status(503).json({ error: 'Material sweep is not configured.' });
  }
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const limit = enforceRateLimit(req, RATE_LIMIT);
  setRateLimitHeaders(res, limit);
  if (!limit.allowed) return res.status(429).json({ error: 'Sweep rate limit reached.' });

  const db = serviceRoleClient();
  await runCapacityCheck(db);
  const store = db.storage.from(BUCKET);
  const { data: folders, error: folderError } = await store.list('', { limit: MAX_FOLDERS });
  if (folderError) return res.status(503).json({ error: 'Could not list material folders.' });

  let scanned = 0;
  let removed = 0;
  const cutoff = Date.now() - MIN_AGE_MS;
  // Start at a different course each day, so that a cap reached early in the
  // list can never hide the same courses for good.
  const courses = (folders ?? []).filter(folder => !folder.id);
  const day = Math.floor(Date.now() / 86_400_000);
  const start = courses.length ? day % courses.length : 0;
  const ordered = [...courses.slice(start), ...courses.slice(0, start)];

  // And read from the other end on alternate days, for a course too big for one run.
  const newestFirst = day % 2 === 1;

  for (const folder of ordered) {
    if (scanned >= MAX_SCANNED || removed >= MAX_REMOVED) break;
    // Read the whole folder before deleting any of it: a delete shifts the
    // pages after it and would skip files.
    const oldPaths = [];
    for (let offset = 0; scanned < MAX_SCANNED;) {
      const { data: objects, error: listError } = await store.list(folder.name, {
        limit: PAGE, offset, sortBy: { column: 'created_at', order: newestFirst ? 'desc' : 'asc' },
      });
      if (listError) return res.status(503).json({ error: 'Could not list material objects.', scanned, removed });
      if (!objects?.length) break;
      scanned += objects.length;
      offset += objects.length;
      for (const object of objects) {
        if (object.id && Date.parse(object.created_at) < cutoff) oldPaths.push(`${folder.name}/${object.name}`);
      }
    }
    for (let i = 0; i < oldPaths.length && removed < MAX_REMOVED; i += BATCH) {
      const paths = oldPaths.slice(i, i + BATCH);
      const { data: registered, error: lookupError } = await db.from('course_materials')
        .select('file_path').in('file_path', paths);
      if (lookupError) return res.status(503).json({ error: 'Could not check material registrations.', scanned, removed });
      const known = new Set((registered ?? []).map(row => row.file_path));
      const orphans = paths.filter(path => !known.has(path));
      if (orphans.length) {
        const { error: removeError } = await store.remove(orphans);
        if (removeError) return res.status(503).json({ error: 'Could not remove orphaned materials.', scanned, removed });
        removed += orphans.length;
      }
    }
  }
  return res.status(200).json({ scanned, removed });
}
