// Saved results for identical programs, so a class running the same example
// spends one of the code runner's shared daily runs instead of one each. Stores
// a hash of the program and its output, never the code or who ran it. Any
// failure just means the program is run for real.

import { createHash } from 'node:crypto';
import { serviceRoleClient } from './serviceRole.js';

const TABLE = 'code_run_cache';
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_RESULT_BYTES = 30_000;
// A program whose output can differ between runs must really run every time.
const VARIES = /rand|time|date|clock|uuid|secret|nonce|thread|fork|async|getpid|hash|id\s*\(|%p|&\w+\s*\)|environ|getenv|socket|instant/i;

export function runKey({ language, versionIndex, source, stdin }) {
  if (VARIES.test(source)) return null;
  return createHash('sha256').update(JSON.stringify([language, versionIndex, source, stdin])).digest('hex');
}

export async function readRun(key) {
  const db = key && serviceRoleClient();
  if (!db) return null;
  try {
    const { data, error } = await db.from(TABLE).select('result')
      .eq('run_hash', key).gt('created_at', new Date(Date.now() - MAX_AGE_MS).toISOString()).maybeSingle();
    if (error) console.error('runCache: read failed:', error.message);
    return data?.result ?? null;
  } catch (err) {
    console.error('runCache: read threw:', err);
    return null;
  }
}

export async function saveRun(key, result) {
  const db = key && serviceRoleClient();
  if (!db) return;
  // A runner timeout says nothing about the program.
  if (/jdoodle|timeout|timed out/i.test(result.output) || Buffer.byteLength(JSON.stringify(result)) > MAX_RESULT_BYTES) return;
  try {
    const { error } = await db.from(TABLE)
      .upsert({ run_hash: key, result, created_at: new Date().toISOString() }, { onConflict: 'run_hash' });
    if (error) console.error('runCache: save failed:', error.message);
  } catch (err) {
    console.error('runCache: save threw:', err);
  }
}
