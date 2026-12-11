// POST /api/securebuild/report  { projectId, type: 'audit' | 'ndpa' | 'wizard', scanId? }
// Builds a PDF from what the builder can already read (through their own RLS
// client, so a report can never include someone else's scan), stores it in
// the private securebuild-reports bucket, and answers with a 10-minute signed
// download link. No student policy exists on that bucket: this link is the
// only way in.

import { guard, loadOwnProject, audit, UUID_RE } from './common.js';
import { buildAuditPdf, buildNdpaPdf, buildWizardPdf } from '../_lib/securebuild/pdf.js';

const IP_LIMIT = { namespace: 'sb-report', limit: 20, windowMs: 10 * 60 * 1000 };
const USER_LIMIT = { namespace: 'sb-report', limit: 30, windowMs: 60 * 60 * 1000 };
const BUCKET = 'securebuild-reports';
export const LINK_SECONDS = 600;

export function reportFileName(projectName, type, date = new Date()) {
  const slug = String(projectName ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'project';
  const kind = { ndpa: 'ndpa-readiness', wizard: 'audit-fix-plan' }[type] ?? 'security-report';
  return `${slug}-${kind}-${date.toISOString().slice(0, 10)}.pdf`;
}

async function loadScan(db, projectId, scanId) {
  let query = db
    .from('sb_scans')
    .select('id, status, sources, target_host, score, grade, created_at, finished_at')
    .eq('project_id', projectId)
    .eq('status', 'done');
  if (scanId) query = query.eq('id', scanId);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(1);
  if (error) return { error };
  return { scan: data?.[0] ?? null };
}

// Everything the wizard's fix plan is built from, read through the builder's
// own RLS client: both checklists, their saved progress, and the latest
// finished scan with its findings.
async function wizardInputs(db, projectId) {
  const [answerRes, progressRes, scanRes] = await Promise.all([
    db.from('sb_checklist_answers').select('checklist, item_key, answer').eq('project_id', projectId),
    db.from('sb_wizard_progress').select('current_step, completed_steps, threat_model').eq('project_id', projectId).maybeSingle(),
    loadScan(db, projectId, null),
  ]);
  const error = answerRes.error || progressRes.error || scanRes.error;
  if (error) return { error };
  const byList = { wizard: {}, payments: {}, iot: {} };
  for (const r of answerRes.data ?? []) if (byList[r.checklist]) byList[r.checklist][r.item_key] = r.answer;
  let findings = [];
  if (scanRes.scan) {
    const { data, error: findError } = await db
      .from('sb_findings')
      .select('id, finding_key, severity, title, evidence_masked, status')
      .eq('scan_id', scanRes.scan.id)
      .limit(500);
    if (findError) return { error: findError };
    findings = data ?? [];
  }
  return { answers: byList.wizard, paymentAnswers: byList.payments, iotAnswers: byList.iot, findings, scan: scanRes.scan, progress: progressRes.data ?? {} };
}

export default async function report(req, res) {
  const ctx = await guard(req, res, { route: 'securebuild/report', ipLimit: IP_LIMIT, userLimit: USER_LIMIT });
  if (!ctx) return;
  const { student, svc } = ctx;

  const { projectId, type, scanId } = req.body || {};
  if (!['audit', 'ndpa', 'wizard'].includes(type)) return res.status(400).json({ error: 'Unknown report type.' });
  if (scanId != null && (typeof scanId !== 'string' || !UUID_RE.test(scanId))) return res.status(400).json({ error: 'Unknown scan.' });

  const { project, error, status } = await loadOwnProject(student, projectId);
  if (!project) return res.status(status).json({ error });

  const generatedAt = new Date();
  let pdf;
  let reportScanId = null;
  try {
    if (type === 'audit') {
      const { scan, error: scanError } = await loadScan(student.db, project.id, scanId);
      if (scanError) {
        console.error('SecureBuild report scan lookup failed:', scanError.message);
        return res.status(500).json({ error: 'Could not load that scan.' });
      }
      if (!scan) return res.status(404).json({ error: 'Run a check first: there is no finished scan to report on.' });
      const { data: findings, error: findError } = await student.db
        .from('sb_findings')
        .select('id, finding_key, severity, title, evidence_masked, location, detail, status')
        .eq('scan_id', scan.id)
        .limit(500);
      if (findError) {
        console.error('SecureBuild report findings lookup failed:', findError.message);
        return res.status(500).json({ error: 'Could not load the findings for that scan.' });
      }
      reportScanId = scan.id;
      pdf = await buildAuditPdf({ project, scan, findings: findings ?? [], generatedAt });
    } else if (type === 'wizard') {
      const built = await wizardInputs(student.db, project.id);
      if (built.error) {
        console.error('SecureBuild report wizard lookup failed:', built.error.message);
        return res.status(500).json({ error: 'Could not load your audit answers.' });
      }
      reportScanId = built.scan?.id ?? null;
      pdf = await buildWizardPdf({ project, ...built, generatedAt });
    } else {
      const { data: rows, error: ndpaError } = await student.db
        .from('sb_ndpa_responses')
        .select('item_key, answer, note')
        .eq('project_id', project.id);
      if (ndpaError) {
        console.error('SecureBuild report NDPA lookup failed:', ndpaError.message);
        return res.status(500).json({ error: 'Could not load your checklist answers.' });
      }
      const responses = Object.fromEntries((rows ?? []).map((r) => [r.item_key, { answer: r.answer, note: r.note ?? '' }]));
      pdf = await buildNdpaPdf({ project, responses, generatedAt });
    }
  } catch (err) {
    console.error('SecureBuild report build failed:', err?.message ?? err);
    return res.status(500).json({ error: 'Could not build the PDF. Please try again.' });
  }

  const path = `${student.user.id}/${project.id}/${type}-${generatedAt.getTime()}.pdf`;
  const { error: upError } = await svc.storage.from(BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: false });
  if (upError) {
    console.error('SecureBuild report upload failed:', upError.message);
    return res.status(500).json({ error: 'Could not save the report. Has the SecureBuild migration been applied?' });
  }

  const { error: rowError } = await svc.from('sb_reports').insert({
    project_id: project.id, scan_id: reportScanId, type, storage_path: path,
  });
  if (rowError) console.error('SecureBuild report row insert failed:', rowError.message);

  const fileName = reportFileName(project.name, type, generatedAt);
  const { data: signed, error: signError } = await svc.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS, { download: fileName });
  if (signError || !signed?.signedUrl) {
    console.error('SecureBuild report link failed:', signError?.message ?? 'no URL');
    return res.status(500).json({ error: 'The report was saved but the download link failed. Please try again.' });
  }

  await audit(svc, { userId: student.user.id, projectId: project.id, action: 'report', target: type, outcome: 'generated' });
  return res.status(200).json({ url: signed.signedUrl, fileName, expiresIn: LINK_SECONDS });
}
