// ============================================================================
//  Arete — keep the student's own details out of AI prompts
//  Everything a student types goes to an outside AI provider. People paste their
//  assignment header ("Name: …, Reg No: …") along with the code, so the server
//  swaps the signed-in student's OWN details for a label before sending.
//
//  Only the student's own details are matched, plus Nigerian mobile numbers.
//  A general "remove anything like an email" rule would break course work: the
//  HTML and Java listings are full of sample addresses.
// ============================================================================

const MOBILE = /(?<![\w+])(?:\+?234[\s-]?|0)[789][01]\d(?:[\s-]?\d){7}(?!\w)/g;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wholeWord = (source) => new RegExp(`(?<![\\p{L}\\p{N}])${source}(?![\\p{L}\\p{N}])`, 'giu');

/**
 * Build a text cleaner from what the account knows about the student.
 * @param {{ email?: string, fullName?: string, regNumber?: string }} identity
 * @returns {(text: string) => string}
 */
export function buildRedactor({ email, fullName, regNumber } = {}) {
  const rules = [];
  if (email) rules.push([wholeWord(escapeRegExp(email.trim())), '[student email]']);

  // CYB/21/1234 is also written CYB-21-1234, CYB 21 1234 and CYB211234.
  const reg = String(regNumber || '').match(/[\p{L}\p{N}]/gu) || [];
  if (reg.length >= 4 && reg.some((c) => /\d/.test(c))) {
    rules.push([wholeWord(reg.join('[\\s/._-]*')), '[reg number]']);
  }

  // A single name can be an ordinary word (Grace, Java), so only a full name of
  // two or more parts is matched, in the orders people write it.
  const names = String(fullName || '').trim().split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (names.length >= 2) {
    const [first, last] = [names[0], names.at(-1)];
    const orders = [
      names,
      [...names].reverse(),
      [last, ...names.slice(0, -1)], // Okon, Ada Ime
      [...names.slice(1), first], // stored surname first, typed surname last
      [first, last],
      [last, first],
    ].map((parts) => parts.join('[\\s,._-]+'));
    rules.push([wholeWord(`(?:${orders.join('|')})`), '[student name]']);
  }
  rules.push([MOBILE, '[phone number]']);

  return (text) => rules.reduce((out, [pattern, label]) => out.replace(pattern, label), String(text));
}

/** The cleaner for a signed-in student, when the caller has no profile loaded. */
export async function redactorFor(student) {
  const email = student.user.email;
  try {
    const { data, error } = await student.db
      .from('profiles')
      .select('full_name, reg_number')
      .eq('id', student.user.id)
      .maybeSingle();
    if (error) throw error;
    return buildRedactor({ email, fullName: data?.full_name, regNumber: data?.reg_number });
  } catch (err) {
    // Still remove the email and phone numbers rather than refuse to answer.
    console.error('redact: profile lookup failed:', err);
    return buildRedactor({ email });
  }
}
