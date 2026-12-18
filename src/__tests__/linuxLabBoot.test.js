// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { LINUX_LAB_MISSIONS } from '../data/linuxLabMissions';

// Boots the real committed image (public/linux-lab/arete-lab.bin) in v86 under
// Node and solves every mission the way a student would, through the serial
// console. This is what proves the image students download works: that it
// boots, logs the student in as a normal user, and that each mission's answer
// is really on the machine and really checks against the page's hash.
//
// The page drives the VGA screen and keyboard; this drives the serial line
// (the image starts a login shell on both). Boots in about 4 s.

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const file = (p) => { const b = readFileSync(join(ROOT, p)); return { buffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };

let emulator;
let output = '';

function waitFor(predicate, ms, what) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (predicate(output)) { clearInterval(timer); resolve(); }
      else if (Date.now() - started > ms) { clearInterval(timer); reject(new Error(`timed out waiting for ${what}\n---\n${output.slice(-1500)}`)); }
    }, 25);
  });
}

const PROMPT = 'student@arete-lab:';
async function run(command) {
  const id = Math.random().toString(36).slice(2);
  // The command is echoed back, sometimes twice (the tty echoes input typed
  // before the shell reads it, then the shell's line editor redraws it), so
  // the echo must never contain the marker the shell prints. The quotes are
  // in the echo only: the shell joins them into the marker.
  const typed = `__done_${id}""__`;
  const marker = `__done_${id}__`;
  const from = output.length;
  emulator.serial0_send(`${command}; echo ${typed}\n`);
  // Wait for the printed marker, then for the next prompt, so the following
  // command is never typed while this one is still finishing.
  await waitFor((o) => {
    const at = o.indexOf(marker, from);
    return at !== -1 && o.indexOf(PROMPT, at) !== -1;
  }, 30000, command);
  const end = output.indexOf(marker, from);
  const chunk = output.slice(from, end);
  // Skip every echoed copy of the command (however the terminal wrapped it)
  // up to the end of the line holding the last one; keep what was printed.
  const lastEcho = chunk.lastIndexOf(typed);
  const body = chunk.slice(chunk.indexOf('\n', lastEcho) + 1);
  // eslint-disable-next-line no-control-regex
  return body.replace(/\x1b\[[0-9;]*m/g, '').replace(/\r/g, '').trim();
}

beforeAll(async () => {
  const { V86 } = await import('v86');
  emulator = new V86({
    wasm_path: require.resolve('v86/build/v86.wasm'),
    bios: file('public/linux-lab/seabios.bin'),
    vga_bios: file('public/linux-lab/vgabios.bin'),
    bzimage: file('public/linux-lab/arete-lab.bin'),
    cmdline: 'console=ttyS0 loglevel=1',
    memory_size: 64 * 1024 * 1024,
    autostart: true,
    disable_speaker: true,
  });
  emulator.add_listener('serial0-output-byte', (b) => { output += String.fromCharCode(b); });
  await waitFor((o) => o.trimEnd().endsWith('$') && o.includes(PROMPT), 90000, 'the login prompt');
  // A wide terminal, so long commands are not wrapped in the echo.
  await run('stty cols 500');
}, 120000);

afterAll(() => emulator?.destroy());

describe('Linux Lab image', { timeout: 30000 }, () => {
  it('logs the student in as an ordinary user, not root', async () => {
    expect(await run('id -u')).toBe('1000');
    expect(await run('whoami')).toBe('student');
    expect(await run('pwd')).toBe('/home/student');
  });

  it('has no network card: every interface is virtual (lo, and the kernel\'s sit0 tunnel stub)', async () => {
    expect(await run('ls /sys/class/net')).toContain('lo');
    // A real card has a `device` link to its hardware; virtual ones do not.
    expect(await run('ls -d /sys/class/net/*/device 2>/dev/null | wc -l')).toBe('0');
    expect(await run('ping -c1 -W1 8.8.8.8 >/dev/null 2>&1 && echo reached || echo unreachable')).toBe('unreachable');
  });

  it('keeps root-only files closed to the student', async () => {
    expect(await run('cat /etc/shadow 2>&1')).toMatch(/Permission denied/);
  });

  it('ships the mission README and the tools the hints name', async () => {
    expect(await run('head -1 missions/README')).toBe('Arete Linux Lab missions');
    for (const tool of ['ls', 'find', 'grep', 'sort', 'uniq', 'chmod', 'base64', 'sha256sum', 'cut', 'head']) {
      expect(await run(`command -v ${tool}`), tool).not.toBe('');
    }
  });

  const answers = {};

  it('mission 1: the hidden file is only visible with ls -a', async () => {
    expect(await run('ls missions/01-hidden')).not.toContain('.answer');
    expect(await run('ls -a missions/01-hidden')).toContain('.answer');
    answers['hidden-files'] = await run('cat missions/01-hidden/.answer');
  });

  it('mission 2: find locates the backup belonging to another account', async () => {
    expect(await run('find / -name "*.bak" 2>/dev/null')).toBe('/opt/backup/payroll-2026.bak');
    expect(await run('stat -c %U /opt/backup/payroll-2026.bak')).toBe('backup');
    answers['find-backup'] = (await run('grep -o "ARETE{[a-z_]*}" /opt/backup/payroll-2026.bak'));
  });

  it('mission 3: counting failed logins names one IP', async () => {
    const top = await run('grep Failed missions/03-logs/auth.log | grep -o "from [0-9.]*" | sort | uniq -c | sort -rn | head -2');
    const [first, second] = top.split('\n').map((l) => l.trim().split(/\s+/));
    expect(Number(first[0])).toBeGreaterThan(Number(second[0]));
    answers['auth-log'] = first[2];
  });

  it('mission 4: the script is unreadable until chmod, then prints the answer', async () => {
    expect(await run('stat -c %a missions/04-permissions/run-me.sh')).toBe('0');
    expect(await run('cat missions/04-permissions/run-me.sh 2>&1')).toMatch(/Permission denied/);
    const out = await run('chmod 700 missions/04-permissions/run-me.sh && ./missions/04-permissions/run-me.sh');
    answers.permissions = out.match(/ARETE\{[a-z_]+\}/)[0];
  });

  it('mission 5: base64 -d decodes the message', async () => {
    answers.base64 = await run('base64 -d missions/05-encoded/message.txt');
  });

  it('mission 6: exactly one download fails its checksum', async () => {
    const out = await run('cd missions/06-integrity && sha256sum -c SHA256SUMS 2>/dev/null; cd');
    const failed = out.split('\n').filter((l) => l.endsWith(': FAILED')).map((l) => l.replace(': FAILED', ''));
    expect(failed).toHaveLength(1);
    answers.integrity = failed[0];
  });

  // --- Paths added after the first six --------------------------------------
  const M = 'missions';
  const ANSWER = /ARETE\{[a-z_]+\}/;

  it('mission 7: ls -lS puts the largest file first', async () => {
    answers['largest-file'] = (await run(`ls -S ${M}/07-largest | head -1`));
  });

  it('mission 8: grep -r finds the one file holding a key', async () => {
    const hits = await run(`grep -r api_key ${M}/08-haystack`);
    expect(hits.split('\n')).toHaveLength(1);
    answers['grep-haystack'] = hits.match(ANSWER)[0];
  });

  it('mission 9: grep -c counts the admins', async () => {
    answers['count-admins'] = await run(`grep -c ",admin$" ${M}/09-count/users.csv`);
  });

  it('mission 10: diff shows exactly one changed line', async () => {
    const out = await run(`diff ${M}/10-diff/settings.old ${M}/10-diff/settings.new | grep "^+[^+]"`);
    expect(out.split('\n')).toHaveLength(1);
    answers['diff-configs'] = out.match(ANSWER)[0];
  });

  it('mission 11: two layers of tar unpack to the note', async () => {
    const out = await run(`cd ${M}/11-archive && tar -xzf delivery.tar.gz && cd delivery && tar -xf inner.tar && cat parcel/note.txt; cd`);
    answers['nested-archive'] = out.match(ANSWER)[0];
  });

  it('mission 12: one account besides root has user number 0', async () => {
    const out = await run("awk -F: '$3 == 0 && $1 != \"root\" { print $1 }' /etc/passwd");
    expect(out.split('\n')).toHaveLength(1);
    answers['uid-zero'] = out;
  });

  it('mission 13: exactly one setuid file, and it is owned by root', async () => {
    const out = await run('find / -perm -4000 -type f 2>/dev/null');
    expect(out.split('\n')).toHaveLength(1);
    expect(await run(`stat -c %U ${out}`)).toBe('root');
    answers.setuid = out;
  });

  it('mission 14: exactly one world-writable file in the system folders', async () => {
    const out = await run('find /etc /opt /usr -type f -perm -002 2>/dev/null');
    expect(out.split('\n')).toHaveLength(1);
    answers['world-writable'] = out;
  });

  it('missions 15–17: the web log names one scanner, its find, and a visitor count', async () => {
    const log = `${M}/15-web/access.log`;
    const top = await run(`grep " 404 " ${log} | cut -d" " -f1 | sort | uniq -c | sort -rn | head -2`);
    const [first, second] = top.split('\n').map((l) => l.trim().split(/\s+/));
    expect(Number(first[0])).toBeGreaterThan(Number(second[0]));
    answers['web-scanner'] = first[1];
    const found = await run(`grep "^${first[1]} " ${log} | grep '" 200 ' | cut -d" " -f7`);
    expect(found.split('\n')).toHaveLength(1);
    answers['web-found'] = found;
    answers['unique-ips'] = await run(`cut -d" " -f1 ${log} | sort -u | wc -l`);
  });

  it('mission 18: one outside address logged in', async () => {
    const out = await run(`grep Accepted ${M}/03-logs/auth.log | grep -v "from 10.0.0." | grep -o "from [0-9.]*" | sort -u`);
    expect(out.split('\n')).toHaveLength(1);
    answers['outside-login'] = out.replace('from ', '');
  });

  it('mission 19: the token is only readable through ps', async () => {
    expect(await run('cat /opt/svc/syncd 2>&1')).toMatch(/Permission denied/);
    answers['process-args'] = (await run('ps | grep syncd | grep -v grep')).match(ANSWER)[0];
  });

  it("mission 20: one of root's cron jobs runs every minute", async () => {
    const out = await run("grep '^\\* \\* \\* \\* \\*' /etc/crontabs/root | awk '{ print $6 }'");
    expect(out.split('\n')).toHaveLength(1);
    answers['cron-job'] = out;
  });

  it('mission 21: one TCP port is listening', async () => {
    const out = await run("netstat -tln | grep LISTEN | awk '{ print $4 }'");
    expect(out.split('\n')).toHaveLength(1);
    answers['listening-port'] = out.split(':').pop();
  });

  it('missions 22–25: hex, ROT13, a cracked hash and strings', async () => {
    answers.hex = await run(`xxd -r -p ${M}/22-hex/message.hex`);
    answers.rot13 = await run(`tr "A-Za-z" "N-ZA-Mn-za-m" < ${M}/23-rot13/note.txt`);
    const cracked = await run(`cd ${M}/24-hash && while read w; do echo "$(echo -n "$w" | sha256sum) $w"; done < wordlist.txt | grep "$(cat hash.txt)"; cd`);
    expect(cracked.split('\n')).toHaveLength(1);
    answers['crack-hash'] = cracked.trim().split(/\s+/).pop();
    answers.strings = (await run(`strings ${M}/25-strings/firmware.bin | grep ARETE`)).match(ANSWER)[0];
  }, 120000);

  it("every answer found on the machine matches the page's hash", () => {
    for (const mission of LINUX_LAB_MISSIONS) {
      expect(answers[mission.id], mission.id).toBeTruthy();
      expect(sha(answers[mission.id]), mission.id).toBe(mission.answerHash);
    }
  });
});
