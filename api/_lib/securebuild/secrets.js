// Secrets and database-exposure hints in source code, gitleaks-style.
//
// A found secret is NEVER stored or logged. A finding carries the file, the
// line number, the kind of secret and a masked form (a short prefix, then
// dots, then the last two characters) — enough to recognise which key it is,
// useless to anyone reading the report.

const KNOWN_PREFIX = /^(?:FLWSECK_TEST-|FLWPUBK_TEST-|FLWSECK-|FLWPUBK-|github_pat_|AIza|AKIA|ASIA|gh[pousr]_|xox[abpr]-|SG\.)/;

export function maskSecret(value) {
  const s = String(value);
  if (s.length <= 8) return '••••';
  // Show only a key's fixed, public prefix: a known one, else a short word
  // ending in "_" or "-" (sk_live_, xoxb-). A greedy match used to run on into
  // the random part of keys without one ("AIzaSyAbCdEfGh_" showed 8 random
  // characters).
  const prefix = (s.match(KNOWN_PREFIX)?.[0]
    ?? s.match(/^[A-Za-z]{1,5}[_-](?:[A-Za-z]{1,5}[_-])?/)?.[0]
    ?? s.slice(0, 4)).slice(0, 13);
  return `${prefix}••••••${s.slice(-2)}`;
}

// scheme://user:password@host/db → scheme://••••:••••@host
export function maskConnectionString(value) {
  const m = String(value).match(/^([a-z+]+):\/\/[^@\s]*@([^/\s:?'"]+)/i);
  return m ? `${m[1]}://••••:••••@${m[2]}` : '••••';
}

function decodeJwtPayload(token) {
  try {
    const part = token.split('.')[1];
    return JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

export const SECRET_RULES = [
  { key: 'secrets.paystack_live', re: /\bsk_live_[0-9a-zA-Z]{20,}\b/g },
  { key: 'secrets.paystack_test', re: /\bsk_test_[0-9a-zA-Z]{20,}\b/g },
  { key: 'secrets.flutterwave_test', re: /\bFLWSECK_TEST-[0-9a-zA-Z]{12,}-X\b/g },
  { key: 'secrets.flutterwave_live', re: /\bFLWSECK-[0-9a-zA-Z]{12,}-X\b/g },
  { key: 'secrets.aws_key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { key: 'secrets.private_key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g, mask: () => '-----BEGIN … PRIVATE KEY----- (contents not stored)' },
  { key: 'secrets.github_token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/g },
  { key: 'secrets.slack_token', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
  { key: 'secrets.google_api_key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  {
    key: 'secrets.supabase_service_role',
    re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    // Only the service-role JWT is a secret; the anon key is meant to ship.
    accept: (m) => decodeJwtPayload(m)?.role === 'service_role',
    mask: () => 'eyJ…(service_role JWT, not stored)',
  },
  {
    key: 'db.connection_string',
    re: /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|mariadb|redis|rediss|amqp):\/\/[^\s:'"@/]+:[^\s'"@/]{3,}@[^\s'"<>]+/gi,
    // Skip obvious placeholders like user:password@localhost or ${DB_PASSWORD}.
    accept: (m) => !/[:/](?:password|pass|pwd|secret|changeme|xxx+|\*+|<[^>]+>)@/i.test(m) && !/\$\{|\{\{|%s/.test(m),
    mask: maskConnectionString,
  },
];

const FIREBASE_FILE = /(^|\/)(firestore\.rules|storage\.rules|database\.rules\.json|[^/]*\.rules)$/i;
const FIREBASE_OPEN = [
  /allow\s+(?:read\s*,\s*write|write\s*,\s*read|read|write)\s*:\s*if\s+true\s*;/i,
  /"\.(?:read|write)"\s*:\s*(?:true|"true")/i,
];

// Files that never hold the builder's own secrets but match patterns by shape.
const SKIP_SECRET_FILES = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|poetry\.lock|Pipfile\.lock|\.secrets\.baseline)$/i;

const MAX_FINDINGS = 50;

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

/** @param {Array<{ path, text }>} files */
export function scanSecrets(files) {
  const findings = [];
  const seen = new Set();
  for (const { path, text } of files) {
    if (findings.length >= MAX_FINDINGS) break;
    if (SKIP_SECRET_FILES.test(path)) continue;

    for (const rule of SECRET_RULES) {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(text)) !== null) {
        const value = m[0];
        if (rule.accept && !rule.accept(value)) continue;
        // One finding per kind per file is enough to act on.
        const dedupe = `${rule.key}|${path}`;
        if (seen.has(dedupe)) continue;
        seen.add(dedupe);
        const line = lineOf(text, m.index);
        findings.push({
          key: rule.key,
          location: `${path}:${line}`,
          evidence: `Found in ${path} on line ${line}: ${(rule.mask ?? maskSecret)(value)}`,
          detail: { file: path, line },
        });
        if (findings.length >= MAX_FINDINGS) break;
      }
    }

    if (FIREBASE_FILE.test(path)) {
      for (const re of FIREBASE_OPEN) {
        const m = re.exec(text);
        if (m && !seen.has(`firebase|${path}`)) {
          seen.add(`firebase|${path}`);
          const line = lineOf(text, m.index);
          findings.push({
            key: 'db.firebase_open_rules',
            location: `${path}:${line}`,
            evidence: `${path} line ${line}: ${m[0].trim().slice(0, 80)}`,
            detail: { file: path, line },
          });
        }
      }
    }
  }
  return findings;
}
