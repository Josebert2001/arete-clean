// POST /api/securebuild/verify  { projectId, method?: 'dns' | 'file' | 'any' }
// Checks the project's DNS TXT record or well-known file and, on success,
// records the verification on the service role (the browser cannot write it).

import { guard, loadOwnProject, audit } from './common.js';
import { parseTarget } from '../_lib/securebuild/host.js';
import { verifyOwnership } from '../_lib/securebuild/verifyOwnership.js';

const IP_LIMIT = { namespace: 'sb-verify', limit: 20, windowMs: 10 * 60 * 1000 };
const USER_LIMIT = { namespace: 'sb-verify', limit: 30, windowMs: 60 * 60 * 1000 };

export default async function verify(req, res) {
  const ctx = await guard(req, res, { route: 'securebuild/verify', ipLimit: IP_LIMIT, userLimit: USER_LIMIT });
  if (!ctx) return;
  const { student, svc } = ctx;

  const { projectId, method = 'any' } = req.body || {};
  if (!['dns', 'file', 'any'].includes(method)) return res.status(400).json({ error: 'Unknown verification method.' });

  const { project, error, status } = await loadOwnProject(student, projectId);
  if (!project) return res.status(status).json({ error });

  const target = parseTarget(project.url);
  if (!target.ok) return res.status(400).json({ error: target.error });

  const result = await verifyOwnership(target.host, project.verify_token, method);

  if (result.verified) {
    const { data: saved, error: writeError } = await svc
      .from('sb_projects')
      .update({
        verified: true,
        verified_host: target.host,
        verify_method: result.method,
        verified_at: new Date().toISOString(),
      })
      .eq('id', project.id)
      .eq('owner_id', student.user.id)
      // Only if the URL (and so the token) has not changed while we checked.
      .eq('verify_token', project.verify_token)
      .select('id');
    if (writeError) {
      console.error('SecureBuild verify write failed:', writeError.message);
      return res.status(500).json({ error: 'Verified, but saving it failed. Please try again.' });
    }
    // Nothing matched: the URL, and so the token, changed while we checked.
    if (!Array.isArray(saved) || saved.length !== 1) {
      return res.status(409).json({ error: 'The project\'s website address changed while we checked, so it was not verified. Verify it again.', kind: 'url_changed' });
    }
  }

  await audit(svc, {
    userId: student.user.id,
    projectId: project.id,
    action: 'verify',
    target: target.host,
    outcome: result.verified ? `verified via ${result.method}` : 'not verified',
  });

  return res.status(200).json({
    verified: result.verified,
    method: result.method,
    host: target.host,
    attempts: result.attempts.map(({ method: m, ok, detail }) => ({ method: m, ok, detail })),
  });
}
