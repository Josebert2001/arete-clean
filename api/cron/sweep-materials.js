import { applyApiHeaders, enforceRateLimit, setRateLimitHeaders } from '../_lib/request-policy.js';
import { serviceRoleClient, serviceRoleConfigured } from '../_lib/serviceRole.js';

const BUCKET = 'course-materials';
const MAX_OBJECTS = 200;
const MAX_FOLDERS = 200;
const BATCH = 50;
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT = { namespace: 'sweep-materials', limit: 3, windowMs: 60 * 60 * 1000 };

// SecureBuild uploads are deleted by the scan that reads them. Anything still
// there an hour later belongs to a scan that crashed or was never started, so
// it goes — none of it is meant to be kept. Folders are "<uid>/".
const SB_BUCKET = 'securebuild-uploads';
const SB_MIN_AGE_MS = 60 * 60 * 1000;

export async function sweepSecureBuildUploads(db, now = Date.now()) {
  const store = db.storage.from(SB_BUCKET);
  const { data: folders, error } = await store.list('', { limit: MAX_FOLDERS });
  // Bucket missing (migration not applied) or listing failed: report, do not fail the cron.
  if (error) return { removed: 0, error: 'Could not list SecureBuild uploads.' };
  let removed = 0;
  for (const folder of folders ?? []) {
    if (folder.id) continue;
    const { data: objects, error: listError } = await store.list(folder.name, { limit: 100, sortBy: { column: 'created_at', order: 'asc' } });
    if (listError) return { removed, error: 'Could not list SecureBuild uploads.' };
    const stale = (objects ?? [])
      .filter((o) => o.id && Date.parse(o.created_at) < now - SB_MIN_AGE_MS)
      .map((o) => `${folder.name}/${o.name}`);
    if (stale.length) {
      const { error: removeError } = await store.remove(stale);
      if (removeError) return { removed, error: 'Could not remove SecureBuild uploads.' };
      removed += stale.length;
    }
  }
  return { removed, error: null };
}

// SecureBuild PDF reports are kept while their sb_reports row exists. That row
// goes with its project (ON DELETE CASCADE), and so with a deleted account, but
// storage objects do not follow rows — so a report whose row is gone is removed
// here, within a day. Paths are "<uid>/<projectId>/<type>-<ms>.pdf". The hour's
// grace covers the moment between the upload and the row insert.
const SB_REPORTS_BUCKET = 'securebuild-reports';
// The work cap counts list requests, not objects: reports with a row are kept
// for as long as the row lives, so a cap on objects seen would stop at the same
// early folders every day and never reach a deleted account's files. Each run
// starts at a different owner folder and pages through every project folder.
const SB_REPORTS_MAX_LISTS = 60;
const PAGE = 100;

export async function sweepSecureBuildReports(db, now = Date.now()) {
  const store = db.storage.from(SB_REPORTS_BUCKET);
  const failed = (removed, what) => ({ removed, error: `Could not ${what} SecureBuild reports.` });
  const { data: entries, error } = await store.list('', { limit: MAX_FOLDERS });
  if (error) return failed(0, 'list');
  let lists = 1;
  let removed = 0;
  const owners = (entries ?? []).filter((o) => !o.id);
  const first = owners.length ? Math.floor(now / 86_400_000) % owners.length : 0;
  for (let k = 0; k < owners.length && lists < SB_REPORTS_MAX_LISTS; k += 1) {
    const owner = owners[(first + k) % owners.length];
    const { data: projects, error: projectError } = await store.list(owner.name, { limit: PAGE });
    lists += 1;
    if (projectError) return failed(removed, 'list');
    for (const project of projects ?? []) {
      if (project.id) continue;
      const folder = `${owner.name}/${project.name}`;
      for (let offset = 0; lists < SB_REPORTS_MAX_LISTS; offset += PAGE) {
        const { data: objects, error: listError } = await store.list(folder, { limit: PAGE, offset, sortBy: { column: 'created_at', order: 'asc' } });
        lists += 1;
        if (listError) return failed(removed, 'list');
        const old = (objects ?? [])
          .filter((o) => o.id && Date.parse(o.created_at) < now - SB_MIN_AGE_MS)
          .map((o) => `${folder}/${o.name}`);
        for (let i = 0; i < old.length; i += BATCH) {
          const paths = old.slice(i, i + BATCH);
          const { data: rows, error: lookupError } = await db.from('sb_reports').select('storage_path').in('storage_path', paths);
          if (lookupError) return failed(removed, 'check');
          const kept = new Set((rows ?? []).map((r) => r.storage_path));
          const orphans = paths.filter((p) => !kept.has(p));
          if (orphans.length) {
            const { error: removeError } = await store.remove(orphans);
            if (removeError) return failed(removed, 'remove');
            removed += orphans.length;
          }
        }
        if ((objects?.length ?? 0) < PAGE) break;
      }
    }
  }
  return { removed, error: null };
}

export default async function handler(req, res) {
  applyApiHeaders(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.CRON_SECRET || !serviceRoleConfigured()) {
    return res.status(503).json({ error: 'Material sweep is not configured.' });
  }
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const limit = enforceRateLimit(req, RATE_LIMIT);
  setRateLimitHeaders(res, limit);
  if (!limit.allowed) return res.status(429).json({ error: 'Sweep rate limit reached.' });

  const db = serviceRoleClient();
  const store = db.storage.from(BUCKET);
  const { data: folders, error: folderError } = await store.list('', { limit: MAX_FOLDERS });
  if (folderError) return res.status(503).json({ error: 'Could not list material folders.' });

  let scanned = 0;
  let removed = 0;
  const cutoff = Date.now() - MIN_AGE_MS;
  // Rotate the page across days so a folder with many registered files cannot
  // permanently hide later orphaned objects behind the per-run work cap.
  const pageOffset = (Math.floor(Date.now() / 86_400_000) % 100) * 100;
  for (const folder of folders ?? []) {
    if (scanned >= MAX_OBJECTS) break;
    if (folder.id) continue;
    const pageOptions = {
      limit: Math.min(MAX_OBJECTS - scanned, 100), offset: pageOffset,
      sortBy: { column: 'created_at', order: 'asc' },
    };
    let { data: objects, error: listError } = await store.list(folder.name, pageOptions);
    if (!listError && !objects?.length && pageOffset) {
      ({ data: objects, error: listError } = await store.list(folder.name, { ...pageOptions, offset: 0 }));
    }
    if (listError) return res.status(503).json({ error: 'Could not list material objects.', scanned, removed });
    scanned += objects?.length ?? 0;
    const oldPaths = (objects ?? [])
      .filter(object => object.id && Date.parse(object.created_at) < cutoff)
      .map(object => `${folder.name}/${object.name}`);
    for (let i = 0; i < oldPaths.length; i += BATCH) {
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
  const securebuild = await sweepSecureBuildUploads(db);
  if (securebuild.error) console.error(securebuild.error);
  const reports = await sweepSecureBuildReports(db);
  if (reports.error) console.error(reports.error);
  return res.status(200).json({ scanned, removed, securebuildRemoved: securebuild.removed, securebuildReportsRemoved: reports.removed });
}
