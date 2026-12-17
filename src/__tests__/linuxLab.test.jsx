import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LINUX_LAB_MISSIONS, checkMissionAnswer } from '../data/linuxLabMissions';

const solved = new Set();
const markComplete = vi.fn((id) => solved.add(id));
vi.mock('../components/useProgress', () => ({
  useProgress: () => ({ isComplete: (id) => solved.has(id), markComplete }),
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

  return {
    ranked,
    tampered,
    answers: {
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
  });

  it('mission ids are unique', () => {
    expect(new Set(LINUX_LAB_MISSIONS.map((m) => m.id)).size).toBe(LINUX_LAB_MISSIONS.length);
  });

  it('every mission folder named in the README exists in the image', () => {
    const dirs = readdirSync(MISSIONS);
    for (const d of ['01-hidden', '03-logs', '04-permissions', '05-encoded', '06-integrity']) {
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
  beforeEach(() => { solved.clear(); markComplete.mockClear(); });

  const renderPage = () => render(<MemoryRouter><LinuxLab /></MemoryRouter>);

  it('downloads nothing until the student presses Start', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /start linux/i })).toBeInTheDocument();
    expect(screen.getByText(/about 5 MB/)).toBeInTheDocument();
    expect(screen.getByText('0 of 6 solved')).toBeInTheDocument();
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
});
