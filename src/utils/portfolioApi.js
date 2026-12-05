// Reading and saving portfolios in the `portfolios` table (migration
// 20261205000000). Migrations are applied by hand, so every call answers
// `unavailable` — never an error the learner can't act on — when the table or
// function is missing; /portfolio then keeps the draft on the device instead.

import { supabase } from '../lib/supabase';
import { sanitizePortfolio } from './portfolio';

// PostgREST: unknown table/view, unknown function; Postgres: undefined table/function.
const MISSING = new Set(['PGRST205', 'PGRST202', '42P01', '42883']);
const isMissing = (error) => MISSING.has(error?.code) || /schema cache|does not exist/i.test(error?.message || '');

export async function loadOwnPortfolio(userId) {
  if (!supabase || !userId || userId === 'local') return { status: 'unavailable' };
  const { data, error } = await supabase
    .from('portfolios')
    .select('handle, published, hidden, content, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    if (isMissing(error)) return { status: 'unavailable' };
    console.error('portfolio: load failed:', error.message);
    return { status: 'error', message: 'Your saved portfolio could not be loaded. Try again in a moment.' };
  }
  return { status: 'ready', row: data ? { ...data, content: sanitizePortfolio(data.content) } : null };
}

export async function saveOwnPortfolio(userId, { handle, published, content }) {
  if (!supabase || !userId || userId === 'local') return { status: 'unavailable' };
  const { data, error } = await supabase
    .from('portfolios')
    .upsert({ user_id: userId, handle, published, content: sanitizePortfolio(content) }, { onConflict: 'user_id' })
    .select('handle, published, hidden, updated_at')
    .single();
  if (error) {
    if (isMissing(error)) return { status: 'unavailable' };
    if (error.code === '23505') return { status: 'error', message: 'That link name is already taken. Try another.' };
    if (error.code === '23514') return { status: 'error', message: 'Something in the portfolio is too long or the link name is not valid.' };
    console.error('portfolio: save failed:', error.message);
    return { status: 'error', message: 'Your portfolio could not be saved. Try again in a moment.' };
  }
  return { status: 'saved', row: data };
}

export async function fetchPublicPortfolio(handle) {
  if (!supabase) return { status: 'unavailable' };
  const { data, error } = await supabase.rpc('get_public_portfolio', { p_handle: handle });
  if (error) {
    if (isMissing(error)) return { status: 'unavailable' };
    console.error('portfolio: public fetch failed:', error.message);
    return { status: 'error' };
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return { status: 'not_found' };
  return { status: 'ready', handle: row.handle, updatedAt: row.updated_at, content: sanitizePortfolio(row.content) };
}

/**
 * For the data export on /profile: null when the table is not there yet (or
 * the learner has no row). Any other failure throws, like loadCareer() does,
 * so an export never looks complete while silently missing the portfolio.
 */
export async function loadPortfolioForExport(userId) {
  const result = await loadOwnPortfolio(userId);
  if (result.status === 'error') throw new Error('Could not load your portfolio. Please try the export again.');
  return result.status === 'ready' ? result.row : null;
}
