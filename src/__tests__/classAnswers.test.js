import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { securityModules } from '../data/securityModules';
import { LINUX_LAB_MISSIONS } from '../data/linuxLabMissions';
import { LINUX_LAB_TASK_ID } from '../utils/classTasks';

// The database checks class flags against its own copy of the hashes. A room
// added, or an answer changed, without a new migration would show every right
// answer on a tutor's board as "not checked".
const dir = resolve(__dirname, '../../supabase/migrations');

function databaseHashes() {
  const hashes = {};
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(resolve(dir, file), 'utf8');
    for (const [, block] of sql.matchAll(/INSERT INTO public\.class_answers[^;]*?VALUES([^;]*);/g)) {
      for (const [, module, step, hash] of block.matchAll(/\('([a-z0-9-]+)', '([a-z0-9-]+)', '([0-9a-f]{64})'\)/g)) {
        hashes[`${module}#${step}`] = hash;
      }
    }
  }
  return hashes;
}

it('has the current hash of every flag and lab mission in the database', () => {
  const expected = Object.fromEntries([
    ...securityModules.filter((m) => m.challenge).map((m) => [`${m.id}#flag`, m.challenge.flagHash]),
    ...LINUX_LAB_MISSIONS.map((m) => [`${LINUX_LAB_TASK_ID}#${m.id}`, m.answerHash]),
  ]);
  expect(databaseHashes()).toEqual(expected);
});

describe('step keys', () => {
  it('never lets a lab mission be mistaken for a room flag', () => {
    expect(LINUX_LAB_MISSIONS.map((m) => m.id)).not.toContain('flag');
  });
});
