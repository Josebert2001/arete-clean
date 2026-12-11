// SecureBuild research export. The column names are fixed — they are what
// security_gap_analysis_v2.py reads — so do not rename or reorder them.
// Rows come from sb_admin_profile_export(): pseudonymous, no user ids.

import { PROFILE_QUESTIONS, profileCsv, profileLabel } from './profileQuestions';

export const CSV_COLUMNS = ['Record_ID', 'Platform', 'Builder_Type', 'Product_Category', 'Query_Topic', 'Prior_Security_Audit'];

// RFC 4180 quoting, plus a leading apostrophe on anything a spreadsheet would
// run as a formula. The values are a fixed vocabulary today; this keeps the
// export safe if that ever changes.
export function csvCell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function profileExportCsv(rows) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const r of Array.isArray(rows) ? rows : []) {
    lines.push([
      r.record_id,
      profileCsv('platform_found', r.platform_found),
      profileCsv('builder_type', r.builder_type),
      profileCsv('product_category', r.product_category),
      profileCsv('main_concern', r.main_concern),
      profileCsv('prior_audit', r.prior_audit),
    ].map(csvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

/** Counts per answer for one question, every option present, in question order. */
export function answerCounts(rows, key) {
  const question = PROFILE_QUESTIONS.find((q) => q.key === key);
  if (!question) return [];
  const counts = new Map(question.options.map((o) => [o.value, 0]));
  for (const r of Array.isArray(rows) ? rows : []) {
    if (counts.has(r?.[key])) counts.set(r[key], counts.get(r[key]) + 1);
  }
  return question.options.map((o) => ({ value: o.value, label: profileLabel(key, o.value), count: counts.get(o.value) }));
}
