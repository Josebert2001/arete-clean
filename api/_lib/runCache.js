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
// Java's Set.of and Map.of, and Python's sets, come out in a different order on each run.
const JAVA_UNORDERED = /\b(set|map)\s*\.\s*(of|ofEntries|copyOf)\b/i;
const PYTHON_STRING = /'''[\s\S]*?'''|"""[\s\S]*?"""|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g;
const PYTHON_SET = /set\s*\(|\{[^{}:]*,[^{}:]*\}|\{[^{}]*\bfor\b|\.(keys|items)\s*\(\s*\)\s*[&|^-]/;
// A printed object shows its address: Foo@1b6d3586 in Java, "at 0x7f…" in Python.
const ADDRESS = /@[0-9a-f]{5,8}\b|0x[0-9a-f]{6,}/i;

function canVary(language, source) {
  if (VARIES.test(source)) return true;
  if (language === 'java') return JAVA_UNORDERED.test(source);
  return language.startsWith('python') && PYTHON_SET.test(source.replace(PYTHON_STRING, "''"));
}

export function runKey({ language, versionIndex, source, stdin }) {
  if (canVary(language, source)) return null;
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
  // A runner timeout says nothing about the program, and an address changes every run.
  if (/jdoodle|timeout|timed out/i.test(result.output) || ADDRESS.test(result.output) || Buffer.byteLength(JSON.stringify(result)) > MAX_RESULT_BYTES) return;
  try {
    const { error } = await db.from(TABLE)
      .upsert({ run_hash: key, result, created_at: new Date().toISOString() }, { onConflict: 'run_hash' });
    if (error) console.error('runCache: save failed:', error.message);
  } catch (err) {
    console.error('runCache: save threw:', err);
  }
}
