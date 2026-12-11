// POST /api/securebuild/scan
//   { projectId, url?: boolean, upload?: { path, name }, repo?: boolean, consent: true }
//
// Runs the passive checks the builder asked for, stores the scan and its
// findings on the service role, and answers with the score. Order:
//   guard → load own project → consent → daily cap (fails CLOSED) →
//   re-prove ownership for a URL scan → create the scan row → checks →
//   findings + score → delete the upload whatever happened → audit.

import { guard, loadOwnProject, audit } from './common.js';
import { parseTarget } from '../_lib/securebuild/host.js';
import { verifyOwnership } from '../_lib/securebuild/verifyOwnership.js';
import { runSiteChecks } from '../_lib/securebuild/checks/site.js';
import { readUpload, ArchiveError } from '../_lib/securebuild/archive.js';
import { scanSecrets } from '../_lib/securebuild/secrets.js';
import { scanPayments } from '../_lib/securebuild/payments.js';
import { scanIot } from '../_lib/securebuild/iot.js';
import { collectDependencies } from '../_lib/securebuild/lockfiles.js';
import { checkVulnerabilities } from '../_lib/securebuild/osv.js';
import { downloadPublicRepo, RepoError } from '../_lib/securebuild/github.js';
import { findingInfo } from '../../src/data/securebuild/findings.js';
import { scoreFindings, gradeFor, badgeEligible, BADGE_MAX_AGE_DAYS } from '../../src/data/securebuild/score.js';

const IP_LIMIT = { namespace: 'sb-scan', limit: 10, windowMs: 10 * 60 * 1000 };
const USER_LIMIT = { namespace: 'sb-scan', limit: 30, windowMs: 24 * 60 * 60 * 1000 };
export const SCANS_PER_PROJECT_PER_DAY = 5;
const UPLOAD_BUCKET = 'securebuild-uploads';

export function uploadPathAllowed(path, userId) {
  return typeof path === 'string'
    && path.length < 120
    && path.startsWith(`${userId}/`)
    && /^[0-9a-f-]{36}\/[0-9]+-[a-z0-9]+\.(zip|json|txt)$/.test(path);
}

// End every current badge of a project now (a later site check did not earn
// one, or ownership lapsed). Logged, not thrown: the scan result still stands.
// A badge issued at or after `at` (a scan running alongside this one) is left
// alone: it is newer than this result, and sb_badges' CHECK (expires_at >
// issued_at) would refuse the whole update for it.
async function expireBadges(svc, projectId, at) {
  const { error } = await svc.from('sb_badges').update({ expires_at: at })
    .eq('project_id', projectId).gt('expires_at', at).lt('issued_at', at);
  if (error) console.error('SecureBuild badge expiry failed:', error.message);
}

/** Stamp catalogue data onto raw check results. */
export function toRows(scanId, checkType, raw) {
  return raw.map((f) => {
    const info = findingInfo(f.key);
    return {
      scan_id: scanId,
      check_type: checkType,
      finding_key: f.key,
      severity: f.severity ?? info.severity,
      title: String(f.title ?? info.title).slice(0, 200),
      evidence_masked: f.evidence ? String(f.evidence).slice(0, 1000) : null,
      location: f.location ? String(f.location).slice(0, 300) : null,
      detail: f.detail ?? {},
      owasp_ref: info.owasp ?? null,
      module_link: info.learn?.path ?? null,
    };
  });
}

async function codeChecks(buffer, name) {
  const { files, skipped } = readUpload(buffer, name);
  const secrets = scanSecrets(files);
  const payments = scanPayments(files);
  const iot = scanIot(files);
  const deps = collectDependencies(files);
  let vulns = [];
  if (deps.packages.length) {
    try {
      vulns = await checkVulnerabilities(deps.packages);
    } catch (err) {
      console.error('SecureBuild OSV lookup failed:', err.message);
      vulns = [{ key: 'scan.check_failed', evidence: 'The dependency check could not reach OSV.dev. Try again later.', detail: { check: 'dependencies' } }];
    }
  }
  return {
    secrets,
    payments,
    iot,
    deps: [...vulns, ...deps.notes],
    summary: { files: files.length, skipped, packages: deps.packages.length, lockfiles: deps.sources.slice(0, 10) },
  };
}

export default async function scan(req, res) {
  const ctx = await guard(req, res, { route: 'securebuild/scan', ipLimit: IP_LIMIT, userLimit: USER_LIMIT });
  if (!ctx) return;
  const { student, svc } = ctx;
  const userId = student.user.id;
  const body = req.body || {};
  const upload = body.upload && typeof body.upload === 'object' ? body.upload : null;

  // Delete the uploaded object however this request ends.
  const cleanup = async () => {
    if (!upload || !uploadPathAllowed(upload.path, userId)) return;
    const { error } = await svc.storage.from(UPLOAD_BUCKET).remove([upload.path]);
    if (error) console.error('SecureBuild upload delete failed:', error.message);
  };

  try {
    const { project, error, status } = await loadOwnProject(student, body.projectId);
    if (!project) return res.status(status).json({ error });

    if (body.consent !== true) {
      return res.status(400).json({ error: 'Confirm that you own this product or have written permission to test it.' });
    }
    const wantUrl = body.url === true;
    const wantRepo = body.repo === true;
    if (!wantUrl && !upload && !wantRepo) return res.status(400).json({ error: 'Choose at least one thing to check.' });
    if (upload && !uploadPathAllowed(upload.path, userId)) return res.status(400).json({ error: 'That upload cannot be used.' });
    if (wantRepo && !project.repo_url) return res.status(400).json({ error: 'Add a public GitHub repo to the project first.' });

    let target = null;
    if (wantUrl) {
      target = parseTarget(project.url);
      if (!target.ok) return res.status(400).json({ error: target.error });
      if (!project.verified || project.verified_host !== target.host) {
        return res.status(403).json({ error: 'Prove you own this site before it can be checked.', kind: 'not_verified' });
      }
    }

    // Hard daily cap per project. The row is written first and counted after,
    // so two requests at once cannot both read "4" and both start: each sees
    // the other's row. Fails closed: if we cannot count, we do not scan.
    const sources = [wantUrl && 'url', upload && 'upload', wantRepo && 'repo'].filter(Boolean);
    const { data: scanRow, error: insertError } = await svc.from('sb_scans').insert({
      project_id: project.id,
      requested_by: userId,
      status: 'running',
      sources,
      target_host: target?.host ?? null,
      started_at: new Date().toISOString(),
    }).select('id').single();
    if (insertError) {
      console.error('SecureBuild scan insert failed:', insertError.message);
      return res.status(500).json({ error: 'Could not start the scan.' });
    }
    const giveBack = async () => {
      const { error } = await svc.from('sb_scans').delete().eq('id', scanRow.id);
      if (error) console.error('SecureBuild scan slot release failed:', error.message);
    };

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count, error: countError } = await svc
      .from('sb_scans').select('id', { count: 'exact', head: true })
      .eq('project_id', project.id).gte('created_at', since);
    if (countError) {
      console.error('SecureBuild scan count failed:', countError.message);
      await giveBack();
      return res.status(503).json({ error: 'Could not check your scan allowance. Please try again shortly.' });
    }
    // `count` includes the row just written.
    if ((count ?? 0) > SCANS_PER_PROJECT_PER_DAY) {
      await giveBack();
      await audit(svc, { userId, projectId: project.id, action: 'denied', outcome: 'daily scan cap reached' });
      return res.status(429).json({ error: `Each project can be scanned ${SCANS_PER_PROJECT_PER_DAY} times a day. Try again tomorrow.`, kind: 'scan_cap' });
    }

    let host = null;
    if (wantUrl) {
      // Ownership must still hold now, not just when it was first proved.
      const proof = await verifyOwnership(target.host, project.verify_token, project.verify_method ?? 'any');
      if (!proof.verified) {
        await giveBack();
        // A timeout or a DNS hiccup is not proof the record is gone: keep the
        // verification and ask for a retry, rather than make them verify again.
        if (proof.uncertain) {
          return res.status(503).json({ error: 'We could not reach your verification record just now, so the site was not checked. Your verification is kept — try again in a few minutes.', kind: 'verification_unreachable' });
        }
        await svc.from('sb_projects')
          .update({ verified: false, verified_at: null, verify_method: null, verified_host: null })
          .eq('id', project.id).eq('owner_id', userId);
        await expireBadges(svc, project.id, new Date().toISOString());
        await audit(svc, { userId, projectId: project.id, action: 'denied', target: target.host, outcome: 'verification lapsed' });
        return res.status(409).json({ error: 'Your verification record or file is no longer there, so the site cannot be checked. Add it back and verify again.', kind: 'verification_lapsed' });
      }
      host = target.host;
    }

    const scanId = scanRow.id;

    const rows = [];
    const summary = {};
    const problems = [];

    const jobs = [];
    if (host) {
      jobs.push(runSiteChecks(host).then((raw) => {
        rows.push(...toRows(scanId, 'site', raw));
      }));
    }
    if (upload) {
      jobs.push((async () => {
        const { data: blob, error: dlError } = await svc.storage.from(UPLOAD_BUCKET).download(upload.path);
        if (dlError || !blob) throw new ArchiveError('The uploaded file could not be read. Upload it again.');
        const result = await codeChecks(Buffer.from(await blob.arrayBuffer()), upload.name);
        rows.push(...toRows(scanId, 'secrets', result.secrets), ...toRows(scanId, 'payments', result.payments), ...toRows(scanId, 'iot', result.iot), ...toRows(scanId, 'dependencies', result.deps));
        summary.upload = result.summary;
      })());
    }
    if (wantRepo) {
      jobs.push((async () => {
        const repo = await downloadPublicRepo(project.repo_url);
        const result = await codeChecks(repo.buffer, repo.name);
        rows.push(...toRows(scanId, 'secrets', result.secrets), ...toRows(scanId, 'payments', result.payments), ...toRows(scanId, 'iot', result.iot), ...toRows(scanId, 'dependencies', result.deps));
        summary.repo = { ...result.summary, source: repo.label };
      })());
    }

    const settled = await Promise.allSettled(jobs);
    for (const s of settled) {
      if (s.status === 'rejected') {
        const err = s.reason;
        const friendly = err instanceof ArchiveError || err instanceof RepoError ? err.message : 'Part of the scan failed unexpectedly.';
        if (!(err instanceof ArchiveError || err instanceof RepoError)) console.error('SecureBuild scan job failed:', err?.message ?? err);
        problems.push(friendly);
      }
    }

    // Every requested source failed: record a failed scan, no score.
    if (problems.length === jobs.length) {
      await svc.from('sb_scans').update({ status: 'failed', error: problems.join(' ').slice(0, 500), finished_at: new Date().toISOString() }).eq('id', scanId);
      await audit(svc, { userId, projectId: project.id, action: 'scan', target: host ?? sources.join('+'), outcome: 'failed' });
      return res.status(200).json({ scanId, status: 'failed', error: problems.join(' ') });
    }

    for (const p of problems) {
      rows.push(...toRows(scanId, 'scan', [{ key: 'scan.check_failed', evidence: p }]));
    }

    if (rows.length) {
      const { error: findingsError } = await svc.from('sb_findings').insert(rows);
      if (findingsError) {
        console.error('SecureBuild findings insert failed:', findingsError.message);
        await svc.from('sb_scans').update({ status: 'failed', error: 'Could not save findings.', finished_at: new Date().toISOString() }).eq('id', scanId);
        return res.status(500).json({ error: 'The scan ran but its results could not be saved.' });
      }
    }

    const score = scoreFindings(rows);
    const grade = gradeFor(score);
    const finishedAt = new Date().toISOString();
    await svc.from('sb_scans').update({ status: 'done', score, grade, finished_at: finishedAt }).eq('id', scanId);

    // Badge: grade A/B on a scan that checked the live, verified site, with
    // every check finished — a site that times out must not score 100 by
    // default. A site scan that does not earn one ends the project's current
    // badges, so a badge never vouches for a site a newer check found wanting.
    let badgeId = null;
    const complete = !rows.some((r) => r.finding_key === 'scan.check_failed');
    if (host && complete && badgeEligible({ status: 'done', grade, sources, finished_at: finishedAt })) {
      const { data: badge, error: badgeError } = await svc.from('sb_badges').insert({
        project_id: project.id,
        scan_id: scanId,
        grade,
        host,
        issued_at: finishedAt,
        expires_at: new Date(Date.parse(finishedAt) + BADGE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString(),
      }).select('id').single();
      if (badgeError) console.error('SecureBuild badge insert failed:', badgeError.message);
      else badgeId = badge.id;
    } else if (host) {
      await expireBadges(svc, project.id, finishedAt);
    }

    await audit(svc, { userId, projectId: project.id, action: 'scan', target: host ?? sources.join('+'), outcome: `done: ${score}/${grade}, ${rows.length} findings` });
    return res.status(200).json({ scanId, status: 'done', score, grade, findings: rows.length, badgeId, complete, summary, problems });
  } finally {
    await cleanup();
  }
}
