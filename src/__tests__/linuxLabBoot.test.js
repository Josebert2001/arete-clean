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

  it("every answer found on the machine matches the page's hash", () => {
    for (const mission of LINUX_LAB_MISSIONS) {
      expect(answers[mission.id], mission.id).toBeTruthy();
      expect(sha(answers[mission.id]), mission.id).toBe(mission.answerHash);
    }
  });
});
