// ============================================================================
//  Arete — limits shared by every student (Vercel functions)
//
//  The per-student limits bound one account. This bounds all of them together,
//  so many accounts cannot run up the AI bill between them. The counter lives
//  in Postgres and only the service role can charge it (migration
//  20261222050000): students must never be able to call a shared counter
//  directly, or one of them could use up everyone's allowance.
//
//  FAILS OPEN without the service-role key or the migration, like the limiters
//  in request-policy.js. The hard money cap is the one set at the provider.
// ============================================================================

import { AI_DAILY_BUDGET } from '../../src/data/capacity.js';
import { logRequest } from './request-policy.js';
import { serviceRoleClient } from './serviceRole.js';

export function envLimit(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/** Charge one AI request. { allowed, economy }: economy = use the cheap model. */
export async function spendAiBudget() {
  const total = envLimit('AI_DAILY_LIMIT', AI_DAILY_BUDGET.total);
  const strong = envLimit('AI_DAILY_STRONG_LIMIT', AI_DAILY_BUDGET.strong);
  try {
    const db = serviceRoleClient();
    if (!db) return { allowed: true, economy: false };
    const { data, error } = await db.rpc('consume_app_budget', { p_name: 'ai', p_limit: total });
    const row = Array.isArray(data) ? data[0] : data;
    if (error || typeof row?.allowed !== 'boolean') {
      console.error('budget: shared AI counter unavailable, allowing request:', error?.message || 'unexpected reply');
      return { allowed: true, economy: false };
    }
    return { allowed: row.allowed, economy: row.used > strong };
  } catch (err) {
    console.error('budget: shared AI counter threw, allowing request:', err);
    return { allowed: true, economy: false };
  }
}

function secondsToUtcMidnight(now = Date.now()) {
  const day = 86_400_000;
  return Math.max(1, Math.ceil((day - (now % day)) / 1000));
}

/** Writes the 429 for a spent shared limit. */
export function sendAiBudgetSpent(req, res, route) {
  logRequest(req, route, { denied: 'shared_ai_budget' });
  const seconds = secondsToUtcMidnight();
  const hours = Math.ceil(seconds / 3600);
  res.setHeader('Retry-After', String(seconds));
  return res.status(429).json({
    error: `Areté's AI has reached its limit for today, for everyone. It is back in about ${hours} hour${hours === 1 ? '' : 's'}. Your notes, quizzes and practice still work.`,
    kind: 'shared_limit',
  });
}
