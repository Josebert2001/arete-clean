// Scoring shared by the weighted Yes/No/Not sure checklists (payments, IoT).
// Only "Yes" counts as in place; "No", "Not sure" and unanswered do not.

const ANSWERED = ['yes', 'no', 'not_sure'];
const obj = (a) => (a && typeof a === 'object' && !Array.isArray(a) ? a : {});

/** { inPlace, answered, total, score 0–100 (weighted) } — never NaN. */
export function checklistScore(items, answers) {
  const list = Array.isArray(items) ? items : [];
  const a = obj(answers);
  const total = list.reduce((s, i) => s + i.weight, 0);
  const got = list.reduce((s, i) => s + (a[i.key] === 'yes' ? i.weight : 0), 0);
  return {
    inPlace: list.filter((i) => a[i.key] === 'yes').length,
    answered: list.filter((i) => ANSWERED.includes(a[i.key])).length,
    total: list.length,
    score: total > 0 ? Math.round((100 * got) / total) : 0,
  };
}

/** What to fix first: a "No" before a "Not sure" before unanswered, heaviest first within each. */
export function checklistGaps(items, answers) {
  const a = obj(answers);
  const rank = (k) => ({ no: 0, not_sure: 1 }[a[k]] ?? 2);
  return (Array.isArray(items) ? items : [])
    .filter((i) => a[i.key] !== 'yes')
    .sort((x, y) => rank(x.key) - rank(y.key) || y.weight - x.weight);
}
