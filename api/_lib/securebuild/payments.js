// SecureBuild — static checks for Paystack and Flutterwave integrations.
//
// Heuristics over source text, deliberately conservative: each finding says
// what was (or was not) seen in the files we were given, because a backend in
// another repository is invisible here. Nothing is executed. A key found here
// is masked exactly like the secrets scan masks it, and never stored whole.

import { maskSecret } from './secrets.js';

const CODE_EXT = /\.(m?js|cjs|jsx|ts|tsx|php|py|dart|kt|java|swift|rb|go|vue|svelte|html?)$/i;
const ENV_FILE = /(^|\/)\.env(\.[\w.-]+)?$|\.(ya?ml|toml|ini|properties|json)$/i;
const TEST_PATH = /(^|\/)(tests?|__tests__|spec|specs|fixtures?|mocks?|examples?|samples?|docs?)\/|\.(test|spec)\.[a-z]+$/i;
const SKIP_FILES = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|poetry\.lock|Pipfile\.lock)$/i;

// Code that ships to a user's browser or phone.
const CLIENT_EXT = /\.(jsx|tsx|vue|svelte|dart|html?|kt|swift)$/i;
const CLIENT_DIR = /(^|\/)(client|frontend|public|web|www|android|ios|mobile|static)\//i;
const CLIENT_LIB = /@paystack\/inline-js|react-paystack|PaystackPop|flutterwave-react|flutterwave-angular|FlutterwaveCheckout|flutter_paystack|flutterwave_standard/;

const PAYSTACK_USE = /api\.paystack\.co|PaystackPop|react-paystack|@paystack\/|paystack-api|paystack-node|laravel-paystack|pypaystack|paystackapi|flutter_paystack|\bpk_(?:live|test)_|PAYSTACK_(?:SECRET|PUBLIC)(?:_KEY)?/i;
const FLW_USE = /api\.flutterwave\.com|FlutterwaveCheckout|flutterwave-react|flutterwave-angular|flutterwave-node|flutterwave_standard|rave_python|FLWPUBK|FLWSECK|FLW_SECRET|FLUTTERWAVE_SECRET/i;
const PAYSTACK_SERVER = /api\.paystack\.co\/transaction\/initialize|charge\.success|['"]paystack-api['"]|paystack-node|unicodeveloper\/laravel-paystack|pypaystack|paystackapi/i;
const FLW_SERVER = /api\.flutterwave\.com\/v\d\/(payments|transactions)|charge\.completed|flutterwave-node-v3|flutterwave_python|rave_python/i;

const PAYSTACK_VERIFY = /transaction\/verify|\.transaction\.verify\s*\(|Transaction\.verify\s*\(|verifyTransaction|getPaymentData\s*\(|verify_payment|verifyPayment/i;
const FLW_VERIFY = /transactions\/[^\s'"`]*\/verify|verify_by_reference|transactions?\.verify\s*\(|verifyTransaction|verify_payment|verifyPayment/i;

const PAYSTACK_SIG_HEADER = /x-paystack-signature|HTTP_X_PAYSTACK_SIGNATURE/i;
const SHA512_HMAC = /createHmac\(\s*['"`]sha512|hash_hmac\(\s*['"]sha512|hashlib\.sha512|HmacSHA512|Hmac<Sha512>|sha512/i;
const FLW_SIG_HEADER = /verif-hash|HTTP_VERIF_HASH|flutterwave-signature/i;
const SAFE_COMPARE = /timingSafeEqual|hash_equals|compare_digest|constantTimeCompare|ConstantTimeCompare|secureCompare|safeCompare/;

const PUBLIC_SECRET_ENV = /\b(?:VITE_|NEXT_PUBLIC_|REACT_APP_|EXPO_PUBLIC_|NUXT_PUBLIC_|GATSBY_|PUBLIC_)[A-Z0-9_]*(?:PAYSTACK|FLW|FLUTTERWAVE|RAVE)[A-Z0-9_]*SECRET[A-Z0-9_]*\b/;
const SECRET_LITERAL = /\b(sk_(live|test)_[0-9a-zA-Z]{20,}|FLWSECK(_TEST)?-[0-9a-zA-Z]{12,}-X)\b/g;
const PROD_PATH = /(^|[/._-])prod(uction)?([/._-]|$)/i;
const NONPROD_PATH = /(^|[/._-])(dev|development|test|testing|staging|stage|local|example|sample)([/._-]|$)/i;

const MAX_FINDINGS = 30;

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

const firstMatch = (files, re) => {
  for (const f of files) {
    const m = re.exec(f.text);
    if (m) return { file: f, line: lineOf(f.text, m.index) };
  }
  return null;
};

export function isClientFile(path, text = '') {
  return CLIENT_EXT.test(path) || CLIENT_DIR.test(path) || CLIENT_LIB.test(text);
}

/**
 * @param {Array<{ path: string, text: string }>} files
 * @returns {Array<{ key, severity?, location?, evidence, detail }>}
 */
export function scanPayments(files) {
  const all = (Array.isArray(files) ? files : []).filter((f) => f && typeof f.text === 'string' && !SKIP_FILES.test(f.path));
  const code = all.filter((f) => CODE_EXT.test(f.path));
  const live = code.filter((f) => !TEST_PATH.test(f.path)); // handlers in tests/docs are not the product
  const findings = [];
  const push = (f) => { if (findings.length < MAX_FINDINGS) findings.push(f); };

  const usesPaystack = live.some((f) => PAYSTACK_USE.test(f.text));
  const usesFlw = live.some((f) => FLW_USE.test(f.text));

  // ── Webhook signatures ────────────────────────────────────────────────────
  const paystackHook = firstMatch(live.filter((f) => PAYSTACK_USE.test(f.text) || /charge\.success/.test(f.text)), /['"`]charge\.success['"`]/);
  if (paystackHook) {
    const readsHeader = live.some((f) => PAYSTACK_SIG_HEADER.test(f.text));
    const computesHmac = live.some((f) => PAYSTACK_SIG_HEADER.test(f.text) && SHA512_HMAC.test(f.text));
    if (!computesHmac) {
      const where = `${paystackHook.file.path}:${paystackHook.line}`;
      push({
        key: 'payments.webhook_unsigned',
        location: where,
        evidence: readsHeader
          ? `${where} handles "charge.success". The code reads x-paystack-signature but we found no HMAC-SHA512 of the request body to compare it with.`
          : `${where} handles "charge.success", and no file we scanned checks the x-paystack-signature header.`,
        detail: { file: paystackHook.file.path, line: paystackHook.line, provider: 'paystack' },
      });
    }
  }

  const flwHook = firstMatch(live, /['"`]charge\.completed['"`]/);
  if (flwHook && usesFlw && !live.some((f) => FLW_SIG_HEADER.test(f.text))) {
    const where = `${flwHook.file.path}:${flwHook.line}`;
    push({
      key: 'payments.flutterwave_unsigned',
      location: where,
      evidence: `${where} handles Flutterwave's "charge.completed", and no file we scanned checks the verif-hash header.`,
      detail: { file: flwHook.file.path, line: flwHook.line, provider: 'flutterwave' },
    });
  }

  // Signature compared with == instead of a constant-time comparison.
  const COMPARE = /!==?|===?/;
  const SIG_WORD = /signature|verif-hash|\bhash\b|expected/i;
  for (const f of live) {
    if (!(PAYSTACK_SIG_HEADER.test(f.text) || FLW_SIG_HEADER.test(f.text)) || SAFE_COMPARE.test(f.text)) continue;
    const idx = f.text.split('\n').findIndex((l) => SIG_WORD.test(l) && COMPARE.test(l));
    if (idx < 0) continue;
    push({
      key: 'payments.unsafe_signature_compare',
      location: `${f.path}:${idx + 1}`,
      evidence: `${f.path} line ${idx + 1} compares the webhook signature with == / === instead of a constant-time comparison.`,
      detail: { file: f.path, line: idx + 1 },
    });
  }

  // ── Server-side verification ──────────────────────────────────────────────
  const checks = [
    { uses: usesPaystack, server: PAYSTACK_SERVER, verify: PAYSTACK_VERIFY, provider: 'Paystack', endpoint: 'transaction/verify' },
    { uses: usesFlw, server: FLW_SERVER, verify: FLW_VERIFY, provider: 'Flutterwave', endpoint: 'transactions/:id/verify' },
  ];
  for (const c of checks) {
    if (!c.uses || live.some((f) => c.verify.test(f.text))) continue;
    const backendHere = live.some((f) => c.server.test(f.text));
    const seen = firstMatch(live, c.provider === 'Paystack' ? PAYSTACK_USE : FLW_USE);
    push({
      key: 'payments.no_server_verify',
      severity: backendHere ? 'high' : 'medium',
      location: seen ? `${seen.file.path}:${seen.line}` : null,
      evidence: backendHere
        ? `We found ${c.provider} server code but no call to ${c.provider}'s ${c.endpoint} endpoint anywhere in the files we scanned.`
        : `We found ${c.provider} checkout code but no call to ${c.provider}'s ${c.endpoint} endpoint. If your backend is in another repository, check it there.`,
      detail: { provider: c.provider.toLowerCase(), backendInScan: backendHere },
    });
  }

  // ── Secrets where they do not belong ──────────────────────────────────────
  for (const f of all) {
    const m = PUBLIC_SECRET_ENV.exec(f.text);
    if (m) {
      const line = lineOf(f.text, m.index);
      push({
        key: 'payments.secret_env_public',
        location: `${f.path}:${line}`,
        evidence: `${f.path} line ${line} names a payment secret ${m[0]}. That prefix makes the bundler copy the value into the code every visitor downloads.`,
        detail: { file: f.path, line, variable: m[0] },
      });
    }
  }

  const seen = new Set();
  for (const f of all) {
    SECRET_LITERAL.lastIndex = 0;
    let m;
    while ((m = SECRET_LITERAL.exec(f.text)) !== null) {
      const value = m[1];
      const isTest = Boolean(m[2] === 'test' || m[3]);
      const line = lineOf(f.text, m.index);
      const masked = maskSecret(value);
      const add = (key, evidence) => {
        if (seen.has(`${key}|${f.path}`)) return;
        seen.add(`${key}|${f.path}`);
        push({ key, location: `${f.path}:${line}`, evidence, detail: { file: f.path, line } });
      };
      if ((CODE_EXT.test(f.path) || ENV_FILE.test(f.path)) && isClientFile(f.path, f.text)) {
        add('payments.secret_in_client', `${f.path} line ${line} is client or mobile code and holds a payment secret key (${masked}). Everyone who loads the page or installs the app can read it.`);
      }
      if (isTest && PROD_PATH.test(f.path)) {
        add('payments.key_environment_mismatch', `${f.path} line ${line} looks like production configuration but holds a test key (${masked}). Payments would "succeed" without money moving.`);
      } else if (!isTest && NONPROD_PATH.test(f.path) && !PROD_PATH.test(f.path)) {
        add('payments.key_environment_mismatch', `${f.path} line ${line} looks like development, test or example code but holds a live key (${masked}).`);
      }
    }
  }

  return findings;
}
