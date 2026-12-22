import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LINUX_LAB_MISSIONS, LINUX_LAB_PATHS, checkMissionAnswer } from '../data/linuxLabMissions';

const solved = new Set();
const markComplete = vi.fn((id) => solved.add(id));
vi.mock('../components/useProgress', () => ({
  useProgress: () => ({ isComplete: (id) => solved.has(id), markComplete }),
}));

const reporter = vi.hoisted(() => ({ klass: null, report: null, submitAnswer: null }));
vi.mock('../components/useClassroom', () => ({
  useClassReporter: () => ({ klass: reporter.klass, report: reporter.report, submitAnswer: reporter.submitAnswer, stuck: null, setStuck: vi.fn(), reportFailed: false }),
}));

// A stand-in for v86: records what the page asks of the emulator.
const fakeV86 = vi.hoisted(() => ({ instances: [], fail: false }));
vi.mock('v86', () => ({
  V86: class {
    constructor(options) {
      if (fakeV86.fail) throw new Error('no WebAssembly');
      this.options = options;
      this.listeners = {};
      this.sent = [];
      this.scancodes = [];
      this.keyboard = [];
      this.destroyed = false;
      this.restarted = 0;
      fakeV86.instances.push(this);
    }
    add_listener(name, fn) { (this.listeners[name] ??= []).push(fn); }
    emit(name, value) { for (const fn of this.listeners[name] ?? []) fn(value); }
    keyboard_set_enabled(on) { this.keyboard.push(on); }
    keyboard_send_text(text) { this.sent.push(text); }
    keyboard_send_scancodes(codes) { this.scancodes.push(codes); }
    restart() { this.restarted += 1; }
    destroy() { this.destroyed = true; }
  },
}));

const { default: LinuxLab } = await import('../pages/LinuxLab');

const OVERLAY = join(process.cwd(), 'tools/linux-lab/rootfs-overlay');
const MISSIONS = join(OVERLAY, 'home/student/missions');
const read = (p) => readFileSync(p, 'utf8');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const answerIn = (text) => text.match(/ARETE\{[a-z0-9_]+\}/)[0];

// What a student finds on the machine, worked out the way they would.
function realAnswers() {
  const failures = {};
  for (const line of read(join(MISSIONS, '03-logs/auth.log')).split('\n')) {
    const m = line.match(/Failed password .* from ([0-9.]+)/);
    if (m) failures[m[1]] = (failures[m[1]] || 0) + 1;
  }
  const ranked = Object.entries(failures).sort((a, b) => b[1] - a[1]);

  const sums = read(join(MISSIONS, '06-integrity/SHA256SUMS')).trim().split('\n').map((l) => l.split(/\s+/));
  const tampered = sums.filter(([hash, file]) =>
    sha(readFileSync(join(MISSIONS, '06-integrity', file))) !== hash).map(([, file]) => file);

  // Missions 7–25, worked out from the same files.
  const dir = (d) => join(MISSIONS, d);
  const largest = readdirSync(dir('07-largest'))
    .map((f) => [f, statSync(join(dir('07-largest'), f)).size]).sort((a, b) => b[1] - a[1]);
  const keyFiles = readdirSync(dir('08-haystack')).filter((f) => read(join(dir('08-haystack'), f)).includes('api_key'));
  const oldLines = new Set(read(join(dir('10-diff'), 'settings.old')).split('\n'));
  const changed = read(join(dir('10-diff'), 'settings.new')).split('\n').filter((l) => !oldLines.has(l));
  // A tar member's data starts 512 bytes after its header; names sit at offset 0.
  const tarFile = (buf, name) => {
    for (let at = 0; at + 512 <= buf.length;) {
      const n = buf.toString('latin1', at, at + 100).replace(/\0.*$/s, '');
      const size = parseInt(buf.toString('latin1', at + 124, at + 136).replace(/\0.*$/s, '').trim() || '0', 8);
      if (n === name) return buf.subarray(at + 512, at + 512 + size);
      at += 512 + Math.ceil(size / 512) * 512;
    }
    return null;
  };
  const outer = gunzipSync(readFileSync(join(dir('11-archive'), 'delivery.tar.gz')));
  const note = tarFile(tarFile(outer, 'delivery/inner.tar'), 'parcel/note.txt').toString();
  const passwd = read(join(OVERLAY, 'etc/passwd')).trim().split('\n').map((l) => l.split(':'));
  const uid0 = passwd.filter((f) => f[2] === '0' && f[0] !== 'root').map((f) => f[0]);
  const web = read(join(dir('15-web'), 'access.log')).trim().split('\n').map((l) => l.split(' '));
  const notFound = {};
  for (const f of web) if (f[8] === '404') notFound[f[0]] = (notFound[f[0]] || 0) + 1;
  const scanners = Object.entries(notFound).sort((a, b) => b[1] - a[1]);
  const scannerHits = web.filter((f) => f[0] === scanners[0][0] && f[8] === '200').map((f) => f[6]);
  const outside = [...new Set(read(join(MISSIONS, '03-logs/auth.log')).split('\n')
    .filter((l) => l.includes('Accepted') && !l.includes('from 10.0.0.'))
    .map((l) => l.match(/from ([0-9.]+)/)[1]))];
  const rcS = read(join(OVERLAY, 'etc/init.d/rcS'));
  const everyMinute = read(join(OVERLAY, 'etc/crontabs/root')).split('\n')
    .filter((l) => l.startsWith('* * * * *')).map((l) => l.split(/\s+/)[5]);
  const rot13 = (t) => t.replace(/[A-Za-z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
  const target = read(join(dir('24-hash'), 'hash.txt')).trim();
  const cracked = read(join(dir('24-hash'), 'wordlist.txt')).trim().split('\n').filter((w) => sha(w) === target);
  const firmware = readFileSync(join(dir('25-strings'), 'firmware.bin')).toString('latin1');

  return {
    ranked,
    tampered,
    unique: { largest, keyFiles, changed, uid0, scanners, scannerHits, outside, everyMinute, cracked },
    answers: {
      'largest-file': largest[0][0],
      'grep-haystack': answerIn(read(join(dir('08-haystack'), keyFiles[0]))),
      'count-admins': String(read(join(dir('09-count'), 'users.csv')).split('\n').filter((l) => l.endsWith(',admin')).length),
      'diff-configs': answerIn(changed.join('\n')),
      'nested-archive': answerIn(note),
      'uid-zero': uid0[0],
      setuid: '/opt/tools/netcheck',
      'world-writable': '/opt/backup/nightly.sh',
      'web-scanner': scanners[0][0],
      'web-found': scannerHits[0],
      'unique-ips': String(new Set(web.map((f) => f[0])).size),
      'outside-login': outside[0],
      'process-args': answerIn(rcS),
      'cron-job': everyMinute[0],
      'listening-port': rcS.match(/nc -ll -p (\d+)/)[1],
      hex: Buffer.from(read(join(dir('22-hex'), 'message.hex')).trim(), 'hex').toString(),
      rot13: rot13(read(join(dir('23-rot13'), 'note.txt')).trim()),
      'crack-hash': cracked[0],
      strings: answerIn(firmware),
      'hidden-files': answerIn(read(join(MISSIONS, '01-hidden/.answer'))),
      'find-backup': answerIn(read(join(OVERLAY, 'opt/backup/payroll-2026.bak'))),
      'auth-log': ranked[0][0],
      permissions: answerIn(read(join(MISSIONS, '04-permissions/run-me.sh'))),
      base64: answerIn(Buffer.from(read(join(MISSIONS, '05-encoded/message.txt')), 'base64').toString()),
      integrity: tampered[0],
    },
  };
}

describe('Linux Lab missions match the image', () => {
  const { ranked, tampered, answers } = realAnswers();

  it('every mission hash is the hash of the answer inside the image', () => {
    for (const m of LINUX_LAB_MISSIONS) {
      expect(sha(answers[m.id]), m.id).toBe(m.answerHash);
    }
  });

  it('has exactly one answer per puzzle, so the question is fair', () => {
    expect(ranked[0][1]).toBeGreaterThan(ranked[1][1]);
    expect(tampered).toHaveLength(1);
    const { largest, keyFiles, changed, uid0, scanners, scannerHits, outside, everyMinute, cracked } = realAnswers().unique;
    expect(largest[0][1]).toBeGreaterThan(largest[1][1]);
    expect(keyFiles).toHaveLength(1);
    expect(changed.filter(Boolean)).toHaveLength(1);
    expect(uid0).toHaveLength(1);
    expect(scanners[0][1]).toBeGreaterThan(scanners[1][1]);
    expect(scannerHits).toHaveLength(1);
    expect(outside).toHaveLength(1);
    expect(everyMinute).toHaveLength(1);
    expect(cracked).toHaveLength(1);
  });

  it('puts every mission on a known path, and every path has missions', () => {
    const ids = new Set(LINUX_LAB_PATHS.map((p) => p.id));
    for (const m of LINUX_LAB_MISSIONS) expect(ids.has(m.path), m.id).toBe(true);
    for (const p of LINUX_LAB_PATHS) expect(LINUX_LAB_MISSIONS.some((m) => m.path === p.id), p.id).toBe(true);
  });

  it('mission ids are unique', () => {
    expect(new Set(LINUX_LAB_MISSIONS.map((m) => m.id)).size).toBe(LINUX_LAB_MISSIONS.length);
  });

  it('every mission folder named in the README exists in the image', () => {
    const dirs = readdirSync(MISSIONS);
    for (const d of ['01-hidden', '03-logs', '04-permissions', '05-encoded', '06-integrity', '07-largest',
      '08-haystack', '09-count', '10-diff', '11-archive', '15-web', '22-hex', '23-rot13', '24-hash', '25-strings']) {
      expect(dirs).toContain(d);
    }
  });

  it('checks answers trimmed and case-sensitive', async () => {
    const m = LINUX_LAB_MISSIONS.find((x) => x.id === 'base64');
    expect(await checkMissionAnswer(m, `  ${answers.base64} `)).toBe(true);
    expect(await checkMissionAnswer(m, answers.base64.toLowerCase())).toBe(false);
  });
});

describe('LinuxLab page', () => {
  beforeEach(() => {
    solved.clear();
    markComplete.mockClear();
    reporter.klass = null;
    reporter.report = vi.fn(async () => true);
    reporter.submitAnswer = vi.fn(async () => true);
  });

  const renderPage = () => render(<MemoryRouter><LinuxLab /></MemoryRouter>);

  it('downloads nothing until the student presses Start', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /start linux/i })).toBeInTheDocument();
    expect(screen.getByText(/about 5 MB/)).toBeInTheDocument();
    expect(screen.getByText('0 of 25 solved')).toBeInTheDocument();
  });

  it('says Start costs no data once every lab file is cached', async () => {
    const cached = new Set();
    vi.stubGlobal('caches', { match: async (url) => (cached.has(url) ? {} : undefined) });
    try {
      const first = renderPage();
      await waitFor(() => expect(screen.getByText(/about 5 MB/)).toBeInTheDocument());
      first.unmount();

      // One file short is not saved: Start would still download it.
      const { LINUX_LAB_FILES } = await import('../utils/linuxLabCache');
      LINUX_LAB_FILES.slice(1).forEach((u) => cached.add(u));
      const second = renderPage();
      await new Promise((r) => setTimeout(r, 0));
      expect(screen.queryByText(/Saved on this device/)).not.toBeInTheDocument();
      second.unmount();

      cached.add(LINUX_LAB_FILES[0]);
      renderPage();
      expect(await screen.findByText(/Saved on this device: starting uses no data/)).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('marks a mission solved on the right answer and says so on a wrong one', async () => {
    renderPage();
    const input = screen.getByLabelText('Answer for mission 3');
    fireEvent.change(input, { target: { value: '10.0.0.12' } });
    fireEvent.submit(input.closest('form'));
    expect(await screen.findByText(/Not that one/)).toBeInTheDocument();
    expect(markComplete).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: realAnswers().answers['auth-log'] } });
    fireEvent.submit(input.closest('form'));
    await waitFor(() => expect(markComplete).toHaveBeenCalledWith('auth-log'));
  });

  it('reports to an open class: the mission solved, and a wrong answer as a count only', async () => {
    reporter.klass = { id: 'c1', title: 'Tuesday tutorial', tutor: 'Mr Okon', messages: [] };
    renderPage();
    expect(screen.getByText(/Mr Okon can see which missions you solve/)).toBeInTheDocument();
    expect(screen.getByText(/Never what you type into the Linux machine/)).toBeInTheDocument();

    const input = screen.getByLabelText('Answer for mission 5');
    fireEvent.change(input, { target: { value: 'not-it' } });
    fireEvent.submit(input.closest('form'));
    await waitFor(() => expect(reporter.report).toHaveBeenCalledWith('flag_wrong'));
    expect(JSON.stringify(reporter.report.mock.calls)).not.toContain('not-it');

    fireEvent.change(input, { target: { value: realAnswers().answers.base64 } });
    fireEvent.submit(input.closest('form'));
    await waitFor(() => expect(reporter.submitAnswer).toHaveBeenCalledWith('base64', realAnswers().answers.base64, 'step'));
    expect(reporter.report).not.toHaveBeenCalledWith('flag_solved');
  });

  it('tells the class when the last mission is solved', async () => {
    reporter.klass = { id: 'c1', title: 'Tuesday tutorial', tutor: 'Mr Okon', messages: [] };
    for (const m of LINUX_LAB_MISSIONS) if (m.id !== 'integrity') solved.add(m.id);
    renderPage();
    const input = screen.getByLabelText('Answer for mission 6');
    fireEvent.change(input, { target: { value: realAnswers().answers.integrity } });
    fireEvent.submit(input.closest('form'));
    await waitFor(() => expect(reporter.report).toHaveBeenCalledWith('flag_solved'));
  });

  it('sends nothing when the lab is not a class task', async () => {
    renderPage();
    const input = screen.getByLabelText('Answer for mission 5');
    fireEvent.change(input, { target: { value: realAnswers().answers.base64 } });
    fireEvent.submit(input.closest('form'));
    await waitFor(() => expect(markComplete).toHaveBeenCalledWith('base64'));
    expect(reporter.report).not.toHaveBeenCalled();
  });
});

describe('LinuxLab machine controls', () => {
  beforeEach(() => {
    fakeV86.instances.length = 0;
    fakeV86.fail = false;
    reporter.klass = null;
  });

  const startMachine = async () => {
    const view = render(<MemoryRouter><LinuxLab /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /start linux/i }));
    await waitFor(() => expect(fakeV86.instances).toHaveLength(1));
    return { view, emu: fakeV86.instances[0] };
  };

  it('boots the committed image from this site, with no network card and the keyboard off', async () => {
    const { emu } = await startMachine();
    expect(emu.options.bzimage).toEqual({ url: '/linux-lab/arete-lab.bin' });
    expect(emu.options.bios).toEqual({ url: '/linux-lab/seabios.bin' });
    expect(emu.options.vga_bios).toEqual({ url: '/linux-lab/vgabios.bin' });
    expect(emu.options.wasm_path).toMatch(/v86.*\.wasm/);
    expect(emu.options.net_device).toBeUndefined();
    expect(emu.options.network_relay_url).toBeUndefined();
    expect(emu.options.screen.container).toBeInstanceOf(HTMLElement);
    expect(emu.keyboard).toEqual([false]);
  });

  it('shows download progress across all files, then the screen once started', async () => {
    const { emu } = await startMachine();
    act(() => emu.emit('download-progress', { file_index: 1, file_count: 4, lengthComputable: true, loaded: 50, total: 100 }));
    expect(screen.getByRole('status')).toHaveTextContent('downloading 38%');
    act(() => emu.emit('emulator-started'));
    expect(screen.getByLabelText(/Linux screen/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /start linux/i })).not.toBeInTheDocument();
  });

  it('gives the machine the keyboard only while its screen has focus', async () => {
    const { emu } = await startMachine();
    act(() => emu.emit('emulator-started'));
    // Booting focuses the screen, so the student can type at once.
    const screenEl = screen.getByLabelText(/Linux screen/);
    expect(document.activeElement).toBe(screenEl);
    expect(emu.keyboard.at(-1)).toBe(true);
    fireEvent.blur(screenEl);
    expect(emu.keyboard.at(-1)).toBe(false);
    fireEvent.focus(screenEl);
    expect(emu.keyboard.at(-1)).toBe(true);
  });

  it('sends a typed command with Enter, and Ctrl+C as key presses, from the phone box', async () => {
    const { emu } = await startMachine();
    act(() => emu.emit('emulator-started'));
    const box = screen.getByLabelText('Command to send to Linux');
    fireEvent.change(box, { target: { value: 'ls -a' } });
    fireEvent.submit(box.closest('form'));
    expect(emu.sent).toEqual(['ls -a\n']);
    expect(box).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Ctrl+C' }));
    expect(emu.scancodes).toEqual([[0x1d, 0x2e, 0xae, 0x9d]]);
    fireEvent.click(screen.getByRole('button', { name: /Restart/ }));
    expect(emu.restarted).toBe(1);
  });

  it('says so, and offers a retry, when a file fails to download', async () => {
    const { emu } = await startMachine();
    act(() => emu.emit('download-error', { file_name: 'arete-lab.bin' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/could not start/);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('says so when the browser cannot run the emulator', async () => {
    fakeV86.fail = true;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<MemoryRouter><LinuxLab /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /start linux/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not start/);
    errorSpy.mockRestore();
  });

  it('stops the machine when the student leaves the page', async () => {
    const { view, emu } = await startMachine();
    view.unmount();
    expect(emu.destroyed).toBe(true);
  });
});
