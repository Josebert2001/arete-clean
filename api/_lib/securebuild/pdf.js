// ============================================================================
//  SecureBuild — PDF reports (pdf-lib, no network, no fonts to fetch).
//  The standard Helvetica fonts only encode WinAnsi, so every string goes
//  through toWinAnsi() first: one unsupported character (an arrow, the naira
//  sign, an emoji in a project name) would otherwise throw and lose the report.
// ============================================================================

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { findingInfo, SEVERITY_ORDER, SEVERITY_LABEL } from '../../../src/data/securebuild/findings.js';
import { GRADE_MEANING, severityCounts } from '../../../src/data/securebuild/score.js';
import {
  NDPA_ITEMS, NDPA_DISCLAIMER, ndpaScore, ndpaLevel, ndpaProgress,
} from '../../../src/data/securebuild/ndpaChecklist.js';
import {
  THREAT_QUESTIONS, WIZARD_STEPS, PRIORITY_LABEL, WIZARD_DISCLAIMER, buildFixPlan, cleanThreatModel, cleanCompleted, entrySourceLabel,
} from '../../../src/data/securebuild/auditWizard.js';
import { SITE_URL } from '../../../src/data/siteMeta.js';

// WinAnsi = Latin-1 printable plus these from the 0x80–0x9F block.
const WINANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const SUBSTITUTE = {
  '→': '->', '←': '<-', '≥': '>=', '≤': '<=', '≠': '!=', '✓': 'v', '✔': 'v', '✗': 'x',
  '₦': 'NGN ', '\u00a0': ' ', '\u2009': ' ', '\u202f': ' ', '\u2011': '-', '\u2212': '-',
};

export function toWinAnsi(input) {
  let out = '';
  for (const ch of String(input ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '  ')) {
    const code = ch.codePointAt(0);
    if (ch === '\n' || (code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff) || WINANSI_EXTRA.includes(ch)) out += ch;
    else if (Object.hasOwn(SUBSTITUTE, ch)) out += SUBSTITUTE[ch];
    else if (code < 0x20 || code === 0x7f) out += ' ';
    else out += '?';
  }
  return out;
}

const INK = rgb(0.13, 0.11, 0.1);
const MUTED = rgb(0.42, 0.36, 0.31);
const RUST = rgb(0.66, 0.25, 0.16);
const MOSS = rgb(0.29, 0.42, 0.26);
const RULE = rgb(0.85, 0.8, 0.74);
const SEVERITY_COLOUR = { critical: RUST, high: RUST, medium: rgb(0.78, 0.45, 0.14), low: MUTED, info: MUTED };

const PAGE = { w: 595.28, h: 841.89, margin: 50 }; // A4

/** Break text into lines that fit `width`, splitting over-long tokens (URLs, keys). */
export function wrapText(text, font, size, width) {
  const lines = [];
  for (const para of toWinAnsi(text).split('\n')) {
    let line = '';
    for (const word of para.split(/ +/)) {
      let w = word;
      while (font.widthOfTextAtSize(w, size) > width) {
        let cut = w.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > width) cut -= 1;
        if (line) { lines.push(line); line = ''; }
        lines.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      const next = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(next, size) > width) { lines.push(line); line = w; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

// A tiny cursor-based writer: adds pages as it runs out of room and stamps
// every page with the footer once the document is finished.
async function writer(title) {
  const doc = await PDFDocument.create();
  doc.setTitle(toWinAnsi(title));
  doc.setProducer('Arete SecureBuild');
  doc.setCreator('Arete SecureBuild');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const width = PAGE.w - 2 * PAGE.margin;
  let page;
  let y;

  const newPage = () => {
    page = doc.addPage([PAGE.w, PAGE.h]);
    y = PAGE.h - PAGE.margin;
  };
  newPage();

  const need = (h) => { if (y - h < PAGE.margin + 20) newPage(); };

  const text = (str, { size = 10, font = regular, color = INK, gap = 4, indent = 0 } = {}) => {
    const lines = wrapText(str, font, size, width - indent);
    const lh = size * 1.35;
    for (const line of lines) {
      need(lh);
      page.drawText(line, { x: PAGE.margin + indent, y: y - size, size, font, color });
      y -= lh;
    }
    y -= gap;
  };

  const rule = () => {
    need(12);
    page.drawLine({ start: { x: PAGE.margin, y: y - 4 }, end: { x: PAGE.w - PAGE.margin, y: y - 4 }, thickness: 0.6, color: RULE });
    y -= 14;
  };

  const space = (h) => { y -= h; };
  const keepTogether = (h) => need(h);

  const finish = async (footer) => {
    const pages = doc.getPages();
    pages.forEach((p, i) => {
      const f = toWinAnsi(`${footer}  ·  Page ${i + 1} of ${pages.length}`);
      p.drawText(f, { x: PAGE.margin, y: PAGE.margin / 2, size: 7.5, font: regular, color: MUTED });
    });
    return doc.save();
  };

  return { text, rule, space, keepTogether, finish, fonts: { regular, bold, mono } };
}

const day = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'unknown date' : d.toISOString().slice(0, 10);
};
const SOURCE_LABEL = { url: 'live website', upload: 'uploaded code', repo: 'public GitHub repository' };

export const AUDIT_DISCLAIMER = 'This report records the results of SecureBuild\'s automated, passive checks on the date shown. It is not a penetration test, a certification or a guarantee of security: it cannot find every weakness, and new ones appear as code and dependencies change. Arete is independent and is not run or endorsed by the University of Uyo.';

/**
 * @param {{ project: object, scan: object, findings: object[], generatedAt?: Date }} input
 * @returns {Promise<Uint8Array>}
 */
export async function buildAuditPdf({ project, scan, findings, generatedAt = new Date() }) {
  const w = await writer(`SecureBuild security report — ${project?.name ?? 'project'}`);
  const { bold, mono } = w.fonts;
  const list = (Array.isArray(findings) ? findings : [])
    .slice()
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
  const counts = severityCounts(list);
  const score = Number.isFinite(scan?.score) ? scan.score : null;
  const sources = (Array.isArray(scan?.sources) ? scan.sources : []).map((s) => SOURCE_LABEL[s] ?? s).join(', ') || 'not recorded';

  w.text('SECUREBUILD SECURITY REPORT', { size: 9, font: bold, color: RUST, gap: 6 });
  w.text(project?.name ?? 'Untitled project', { size: 22, font: bold, gap: 8 });
  w.text(`Checked: ${sources}${scan?.target_host ? ` (${scan.target_host})` : ''}`, { color: MUTED, gap: 2 });
  w.text(`Scan date: ${day(scan?.finished_at ?? scan?.created_at)}   ·   Report generated: ${day(generatedAt)}`, { color: MUTED, gap: 10 });
  w.rule();

  w.text(score === null ? 'No score recorded for this scan.' : `Score ${score}/100   ·   Grade ${scan.grade ?? '-'}`, { size: 18, font: bold, color: score !== null && score >= 75 ? MOSS : RUST, gap: 4 });
  if (scan?.grade && GRADE_MEANING[scan.grade]) w.text(GRADE_MEANING[scan.grade], { gap: 6 });
  w.text(SEVERITY_ORDER.map((s) => `${SEVERITY_LABEL[s]}: ${counts[s]}`).join('   ·   '), { color: MUTED, gap: 4 });
  w.text('How the score works: start at 100; each critical finding costs 25, high 10, medium 4, low 1. A ≥ 90, B 75–89, C 60–74, D 40–59, F below 40.', { size: 8.5, color: MUTED, gap: 10 });
  w.rule();

  if (list.length === 0) {
    w.text('No problems were found by these checks.', { font: bold, gap: 4 });
    w.text('That is a good sign, not a guarantee: run the checks again after every significant release.', { gap: 10 });
  }

  list.forEach((f, i) => {
    const info = findingInfo(f.finding_key);
    w.keepTogether(90);
    w.text(`${i + 1}. [${SEVERITY_LABEL[f.severity] ?? 'Info'}]  ${f.title || info.title}${f.status && f.status !== 'open' ? `  (${f.status === 'fixed' ? 'marked fixed' : 'risk accepted'})` : ''}`, { size: 11.5, font: bold, color: SEVERITY_COLOUR[f.severity] ?? MUTED, gap: 3 });
    if (f.location) w.text(`Where: ${f.location}`, { size: 9, color: MUTED, gap: 2 });
    w.text(info.explain, { gap: 3 });
    if (f.evidence_masked) w.text(`What we saw: ${f.evidence_masked}`, { size: 8.5, font: mono, color: MUTED, gap: 3 });
    const vulns = Array.isArray(f.detail?.vulns) ? f.detail.vulns.slice(0, 5) : [];
    for (const v of vulns) w.text(`- ${v.aliases?.[0] ?? v.id}: ${v.summary ?? ''}${v.fixed ? ` (fixed in ${v.fixed})` : ''}`, { size: 8.5, indent: 10, gap: 1 });
    if (info.steps?.length) {
      w.text('How to fix it:', { size: 9.5, font: bold, gap: 1 });
      info.steps.forEach((s, n) => w.text(`${n + 1}. ${s}`, { size: 9.5, indent: 10, gap: 1 }));
    }
    const refs = [info.owasp ? `OWASP: ${info.owasp}` : '', info.learn?.path ? `Learn: ${info.learn.label ? `${info.learn.label}, ` : ''}${SITE_URL}${info.learn.path}` : ''].filter(Boolean).join('   ·   ');
    if (refs) w.text(refs, { size: 8.5, color: MUTED, gap: 2 });
    w.space(8);
  });

  w.rule();
  w.text('Code examples for React, Node/Express, Django, Laravel and Flutter are on each finding in your SecureBuild dashboard.', { size: 9, color: MUTED, gap: 6 });
  w.text(AUDIT_DISCLAIMER, { size: 8.5, color: MUTED });
  return w.finish(`SecureBuild report · ${project?.name ?? ''} · ${day(generatedAt)}`);
}

const ANSWER_LABEL = { yes: 'Yes', no: 'No', not_sure: 'Not sure' };

/**
 * @param {{ project: object, responses: Record<string, { answer: string, note?: string }>, generatedAt?: Date }} input
 */
export async function buildNdpaPdf({ project, responses, generatedAt = new Date() }) {
  const w = await writer(`NDPA readiness report — ${project?.name ?? 'project'}`);
  const { bold } = w.fonts;
  const r = responses && typeof responses === 'object' ? responses : {};
  const answers = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v?.answer]));
  const score = ndpaScore(answers);
  const level = ndpaLevel(score);
  const { answered, total } = ndpaProgress(answers);

  w.text('NDPA 2023 READINESS REPORT (SELF-ASSESSED)', { size: 9, font: bold, color: RUST, gap: 6 });
  w.text(project?.name ?? 'Untitled project', { size: 22, font: bold, gap: 8 });
  w.text(`Generated ${day(generatedAt)} from the answers given in SecureBuild. ${answered} of ${total} questions answered.`, { color: MUTED, gap: 10 });
  w.rule();
  w.text(`Readiness ${score}/100   ·   ${level.label}`, { size: 18, font: bold, color: score >= 85 ? MOSS : RUST, gap: 4 });
  w.text('Each question carries a weight; only "Yes" earns its weight. "Not sure" counts as a gap until it is checked.', { size: 8.5, color: MUTED, gap: 10 });
  w.rule();

  NDPA_ITEMS.forEach((item, i) => {
    const resp = r[item.key];
    const ans = ANSWER_LABEL[resp?.answer] ?? 'Not answered';
    w.keepTogether(60);
    w.text(`${i + 1}. ${item.title}`, { size: 11, font: bold, gap: 2 });
    w.text(`Answer: ${ans}   ·   ${item.ref}`, { size: 9.5, font: bold, color: resp?.answer === 'yes' ? MOSS : RUST, gap: 2 });
    if (resp?.note) w.text(`Note: ${resp.note}`, { size: 9.5, color: MUTED, gap: 2 });
    if (resp?.answer !== 'yes') {
      w.text(item.explain, { size: 9.5, gap: 2 });
      w.text(`Example: ${item.example}`, { size: 9.5, color: MUTED, gap: 2 });
    }
    w.space(6);
  });

  w.rule();
  w.text(`Templates for a privacy policy, consent wording and breach notices are in SecureBuild: ${SITE_URL}/securebuild`, { size: 9, color: MUTED, gap: 6 });
  w.text(NDPA_DISCLAIMER, { size: 8.5, font: bold, color: MUTED, gap: 2 });
  w.text('These answers are the builder\'s own; SecureBuild has not checked them.', { size: 8.5, color: MUTED });
  return w.finish(`SecureBuild NDPA readiness · ${project?.name ?? ''} · ${day(generatedAt)} · Guidance, not legal advice`);
}

const PRIORITY_COLOUR = { now: RUST, next: SEVERITY_COLOUR.medium, later: MUTED };

/**
 * The audit wizard's fix plan: the builder's threat model, then the plan
 * built by the same buildFixPlan() the page uses.
 * @param {{ project, answers, paymentAnswers, findings, scan, progress, generatedAt? }} input
 */
export async function buildWizardPdf({ project, answers, paymentAnswers, iotAnswers, findings, scan, progress, generatedAt = new Date() }) {
  const w = await writer(`SecureBuild audit fix plan — ${project?.name ?? 'project'}`);
  const { bold } = w.fonts;
  const threat = cleanThreatModel(progress?.threat_model);
  const completed = cleanCompleted(progress?.completed_steps);
  const plan = buildFixPlan({ answers, paymentAnswers, iotAnswers, findings, threat });

  w.text('SECUREBUILD GUIDED AUDIT — FIX PLAN', { size: 9, font: bold, color: RUST, gap: 6 });
  w.text(project?.name ?? 'Untitled project', { size: 22, font: bold, gap: 8 });
  w.text(`Generated ${day(generatedAt)}. ${completed.length} of ${WIZARD_STEPS.length} audit steps marked done.`, { color: MUTED, gap: 2 });
  w.text(scan
    ? `Includes the scan of ${day(scan.finished_at ?? scan.created_at)}${Number.isFinite(scan.score) ? ` (score ${scan.score}/100, grade ${scan.grade ?? '-'})` : ''}.`
    : 'No finished scan yet: this plan is built from the answers alone.', { color: MUTED, gap: 10 });
  w.rule();

  w.text(`${PRIORITY_LABEL.now}: ${plan.counts.now}   ·   ${PRIORITY_LABEL.next}: ${plan.counts.next}   ·   ${PRIORITY_LABEL.later}: ${plan.counts.later}`, { size: 14, font: bold, gap: 4 });
  if (plan.unanswered) w.text(`${plan.unanswered} question${plan.unanswered === 1 ? ' was' : 's were'} not answered and are not in the plan.`, { size: 9, color: MUTED, gap: 4 });
  w.text('Order: scan findings and "No" answers on critical and high items first, then medium items and "Not sure" on important ones, then the rest.', { size: 8.5, color: MUTED, gap: 10 });
  w.rule();

  const asked = THREAT_QUESTIONS.filter((q) => threat[q.key]);
  if (asked.length) {
    w.text('Threat model (your answers)', { size: 13, font: bold, gap: 4 });
    for (const q of asked) {
      const value = q.choice ? (q.choice.find((c) => c.value === threat[q.key])?.label ?? threat[q.key]) : threat[q.key];
      w.text(q.label, { size: 9.5, font: bold, gap: 1 });
      w.text(value, { size: 9.5, indent: 10, gap: 4 });
    }
    w.rule();
  }

  if (!plan.entries.length) {
    w.text('Nothing to fix from these answers and the latest scan.', { font: bold, gap: 4 });
    w.text('That is a good sign, not a guarantee: run the audit and the scan again after every major release.', { gap: 10 });
  }
  for (const p of ['now', 'next', 'later']) {
    const group = plan.entries.filter((e) => e.priority === p);
    if (!group.length) continue;
    w.keepTogether(60);
    w.text(`${PRIORITY_LABEL[p]} (${group.length})`, { size: 14, font: bold, color: PRIORITY_COLOUR[p], gap: 6 });
    group.forEach((e, i) => {
      w.keepTogether(60);
      w.text(`${i + 1}. [${SEVERITY_LABEL[e.severity] ?? 'Info'}] ${e.title}`, { size: 11, font: bold, gap: 1 });
      w.text(entrySourceLabel(e), { size: 8.5, color: MUTED, gap: 2 });
      if (e.why) w.text(e.why, { size: 9.5, gap: 2 });
      if (e.fix) w.text(`Fix: ${e.fix}`, { size: 9.5, gap: 2 });
      if (e.learn?.path) w.text(`Learn: ${e.learn.label}, ${SITE_URL}${e.learn.path}`, { size: 8.5, color: MUTED, gap: 2 });
      w.space(6);
    });
  }

  w.rule();
  w.text(`Wrong and right code for each fix is in SecureBuild: ${SITE_URL}/securebuild`, { size: 9, color: MUTED, gap: 6 });
  w.text(WIZARD_DISCLAIMER, { size: 8.5, color: MUTED });
  return w.finish(`SecureBuild audit fix plan · ${project?.name ?? ''} · ${day(generatedAt)}`);
}
