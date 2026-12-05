// GET /api/securebuild/badge?id=<badge uuid>  → image/svg+xml
// The embeddable badge. Public and read-only: it reads the sb_badges_public
// view (public badges only) with the anon key. It says what was checked and
// when — "passed automated passive checks" — never "secure" or "certified".
// An expired badge still renders, greyed out and saying so, so a stale embed
// tells the truth instead of breaking.

import { enforceRateLimit, logRequest } from '../_lib/request-policy.js';
import { anonClient } from '../_lib/supabase.js';
import { UUID_RE } from './common.js';

const IP_LIMIT = { namespace: 'sb-badge', limit: 300, windowMs: 10 * 60 * 1000 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const COLOUR = { current: '#4a6b42', expired: '#8a7f75', none: '#8a7f75', label: '#2a2420' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Verdana-ish at 11px averages ~6.6px a character; good enough for a pill.
const textWidth = (s) => Math.ceil(String(s).length * 6.6) + 14;

function monthYear(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** @param {{ grade?: string, issued_at?: string, current?: boolean } | null} badge */
export function badgeSvg(badge) {
  const label = 'SecureBuild';
  let message;
  let tone;
  let aria;
  if (!badge) {
    message = 'no current badge';
    tone = 'none';
    aria = 'SecureBuild: no current badge';
  } else if (!badge.current) {
    message = `expired · checked ${monthYear(badge.issued_at)}`;
    tone = 'expired';
    aria = `SecureBuild: badge expired, last checked ${monthYear(badge.issued_at)}`;
  } else {
    message = `Grade ${badge.grade} · checked ${monthYear(badge.issued_at)}`;
    tone = 'current';
    aria = `SecureBuild: passed automated passive checks with grade ${badge.grade}, checked ${monthYear(badge.issued_at)}`;
  }
  const lw = textWidth(label);
  const mw = textWidth(message);
  const w = lw + mw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(aria)}">`
    + `<title>${esc(aria)}</title>`
    + `<rect width="${lw}" height="20" rx="3" fill="${COLOUR.label}"/>`
    + `<rect x="${lw}" width="${mw}" height="20" rx="3" fill="${COLOUR[tone]}"/>`
    + `<rect x="${lw - 3}" width="6" height="20" fill="${COLOUR[tone]}"/>`
    + '<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">'
    + `<text x="${lw / 2}" y="14" text-anchor="middle">${esc(label)}</text>`
    + `<text x="${lw + mw / 2}" y="14" text-anchor="middle">${esc(message)}</text>`
    + '</g></svg>';
}

function send(res, status, svg, maxAge) {
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', maxAge ? `public, max-age=${maxAge}, s-maxage=${maxAge}` : 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // The SVG has no script; this keeps it that way if it is opened directly.
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  return res.status(status).send(svg);
}

export default async function badge(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const rate = enforceRateLimit(req, IP_LIMIT);
  if (!rate.allowed) {
    logRequest(req, 'securebuild/badge', { denied: 'ip_rate_limit' });
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return send(res, 429, badgeSvg(null), 0);
  }

  let id = null;
  try {
    id = new URL(req.url || '', 'http://localhost').searchParams.get('id');
  } catch {
    id = null;
  }
  if (!id || !UUID_RE.test(id)) return send(res, 404, badgeSvg(null), 0);

  const db = anonClient();
  if (!db) return send(res, 503, badgeSvg(null), 0);
  const { data, error } = await db
    .from('sb_badges_public')
    .select('grade, issued_at, current')
    .eq('id', id)
    .maybeSingle();
  if (error) {
    console.error('SecureBuild badge lookup failed:', error.message);
    return send(res, 503, badgeSvg(null), 0);
  }
  if (!data) return send(res, 404, badgeSvg(null), 300);
  // An hour of caching: a badge made private can stay visible that long.
  return send(res, 200, badgeSvg(data), 3600);
}
