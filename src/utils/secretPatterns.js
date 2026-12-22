// Keys that must never reach a browser. Used by scripts/check-bundle-secrets.mjs
// at the end of every build. GitHub's scanning reads the repository, so it
// cannot see the likelier slip: a secret saved in Vercel under a VITE_ name,
// which Vite then copies into the public JavaScript.
//
// AIza… (Google) is matched too. If the Drive picker ever ships its public
// VITE_GOOGLE_API_KEY, exempt that one value here, not the pattern.
export const SERVER_ONLY_VARS = [
  'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PAT', 'CRON_SECRET', 'PAYSTACK_SECRET_KEY',
  'GOOGLE_CLIENT_SECRET', 'GROQ_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY', 'OPENROUTER_API_KEY',
  'JDOODLE_CLIENT_SECRET', 'JUDGE0_AUTH_TOKEN', 'SENTRY_AUTH_TOKEN',
];

const PATTERNS = [
  ['Supabase secret key', /\bsb_secret_[\w-]{16,}/],
  ['Supabase access token', /\bsbp_[a-f0-9]{30,}/],
  ['Paystack secret key', /\bsk_(?:live|test)_[a-zA-Z0-9]{20,}/],
  ['Groq key', /\bgsk_[A-Za-z0-9]{30,}/],
  ['OpenRouter key', /\bsk-or-v1-[a-f0-9]{30,}/],
  ['Google API key', /\bAIza[\w-]{35}/],
  ['Google client secret', /\bGOCSPX-[\w-]{20,}/],
  ['private key', /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----\s*[A-Za-z0-9+/]{40,}/],
];

function isServiceRoleJwt(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).role === 'service_role';
  } catch {
    return false; // Not a JWT after all, so not a Supabase key.
  }
}

/** Names of the secrets found in `text`. Never returns the values. */
export function findSecrets(text, env = {}) {
  const found = PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);
  if ((text.match(/\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? []).some(isServiceRoleJwt)) {
    found.push('Supabase service_role key');
  }
  // The VITE_ spelling too: that is the name the slip described above uses.
  for (const name of SERVER_ONLY_VARS.flatMap((n) => [n, `VITE_${n}`])) {
    // Short values would match ordinary words.
    if (env[name]?.length >= 12 && text.includes(env[name])) found.push(name);
  }
  return found;
}
