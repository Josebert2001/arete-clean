// Free-plan sizes and the shared AI limits, read by the server (api/_lib) and
// the admin page. A leaf module with no imports, like plans.js.

// Supabase free plan, https://supabase.com/pricing (checked 22 December 2026).
export const FREE_PLAN_BYTES = Object.freeze({
  database: 500 * 1024 * 1024,
  storage: 1024 * 1024 * 1024,
});

// Every student together, per UTC day. Past `strong` the AI features carry on
// with the cheaper model; past `total` they stop until the next day. Override
// with AI_DAILY_STRONG_LIMIT and AI_DAILY_LIMIT in Vercel. These bound the app's
// own calls; the hard money cap is still the one set at Google and Groq.
export const AI_DAILY_BUDGET = Object.freeze({ strong: 500, total: 1500 });

// Warn at this share of a limit, while there is still time to act.
export const WARN_AT = 0.8;

/** The free-plan limits a capacity reading is close to, as [{ name, share }]. */
export function nearLimits(capacity) {
  return [
    { name: 'database', share: Number(capacity?.database_bytes) / FREE_PLAN_BYTES.database },
    { name: 'storage', share: Number(capacity?.storage_bytes) / FREE_PLAN_BYTES.storage },
  ].filter((item) => item.share >= WARN_AT);
}
