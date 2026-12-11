// ============================================================================
//  SecureBuild — shared request guard for every signed-in action.
//  Order matters and matches the rest of api/: method → per-IP limit (cheap,
//  pre-auth) → token → per-student limit (binding) → service role present.
// ============================================================================

import {
  applyApiHeaders, enforceRateLimit, setRateLimitHeaders, logRequest, denyIfUserRateLimited,
} from '../_lib/request-policy.js';
import { getStudentFromRequest } from '../_lib/supabase.js';
import { serviceRoleClient, serviceRoleConfigured } from '../_lib/serviceRole.js';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Returns { student, svc } or null once it has answered the request itself.
 * @param {{ route: string, ipLimit: object, userLimit: object, needsServiceRole?: boolean }} opts
 */
export async function guard(req, res, { route, ipLimit, userLimit, needsServiceRole = true }) {
  applyApiHeaders(res);
  if (req.method === 'OPTIONS') { res.status(200).end(); return null; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return null; }

  const rate = enforceRateLimit(req, ipLimit);
  setRateLimitHeaders(res, rate);
  if (!rate.allowed) {
    logRequest(req, route, { denied: 'ip_rate_limit' });
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    res.status(429).json({ error: 'Too many requests from this device. Please wait a few minutes.', kind: 'rate_limited' });
    return null;
  }

  const student = await getStudentFromRequest(req);
  if (!student) {
    res.status(401).json({ error: 'Please sign in to use SecureBuild.', kind: 'unauthorized' });
    return null;
  }

  if (await denyIfUserRateLimited(req, res, student, userLimit, {
    route,
    message: 'You have reached the SecureBuild limit for now. Please try again later.',
  })) return null;

  if (needsServiceRole && !serviceRoleConfigured()) {
    res.status(503).json({ error: 'SecureBuild is not fully set up on this server yet (missing service key).', kind: 'not_configured' });
    return null;
  }
  return { student, svc: needsServiceRole ? serviceRoleClient() : null };
}

/** Load a project the caller owns, through their own RLS client. */
export async function loadOwnProject(student, projectId) {
  if (typeof projectId !== 'string' || !UUID_RE.test(projectId)) return { error: 'Unknown project.', status: 400 };
  const { data, error } = await student.db
    .from('sb_projects')
    .select('id, owner_id, name, type, category, url, repo_url, verify_token, verified, verified_host, verify_method, verified_at')
    .eq('id', projectId)
    .maybeSingle();
  if (error) {
    console.error('SecureBuild project lookup failed:', error.message);
    return { error: 'Could not load that project. Has the SecureBuild migration been applied?', status: 500 };
  }
  if (!data || data.owner_id !== student.user.id) return { error: 'Unknown project.', status: 404 };
  return { project: data };
}

/** Append to sb_audit_events. A failed write is logged, never fatal. */
export async function audit(svc, { userId, projectId = null, action, target = null, outcome }) {
  if (!svc) return;
  const { error } = await svc.from('sb_audit_events').insert({
    user_id: userId,
    project_id: projectId,
    action,
    target: target ? String(target).slice(0, 300) : null,
    outcome: String(outcome).slice(0, 300),
  });
  if (error) console.error('SecureBuild audit write failed:', error.message);
}
