import { describe, expect, it } from 'vitest';
import { LINUX_LABS, answerMatches, buildLabWriteup, labTaskId } from '../data/linuxLabs';
import { createMachine, runLine } from '../utils/linuxShell';
import { PATHWAYS } from '../data/careerPathways';

// Real tools exit non-zero for ordinary reasons (find and grep on unreadable
// directories, sha256sum -c on a mismatch), so a solution is only broken when
// the lab itself could not run it.
function runSolution(m, cmd) {
  const r = runLine(m, cmd);
  expect(r.err, cmd).not.toMatch(/command not found|syntax error|isn't supported|can't run|this lab supports/);
  return r;
}

describe('linux labs data', () => {
  it('has unique lab ids and unique task ids within each lab', () => {
    const ids = LINUX_LABS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const lab of LINUX_LABS) {
      const taskIds = lab.tasks.map((t) => t.id);
      expect(new Set(taskIds).size, lab.id).toBe(taskIds.length);
    }
  });

  it('gives every task exactly one way to be checked, a hint and a solution', () => {
    for (const lab of LINUX_LABS) {
      expect(lab.pathways.length, lab.id).toBeGreaterThan(0);
      for (const pathway of lab.pathways) expect(PATHWAYS.map((p) => p.id)).toContain(pathway);
      for (const task of lab.tasks) {
        const where = `${lab.id}#${task.id}`;
        expect(Boolean(task.check) !== (task.answer !== undefined), `${where}: answer XOR check`).toBe(true);
        expect(task.hint, where).toBeTruthy();
        expect(task.solution?.length, where).toBeGreaterThan(0);
      }
    }
  });

  it('builds a fresh machine every time, so Reset really resets', () => {
    for (const lab of LINUX_LABS) expect(lab.machine()).not.toBe(lab.machine());
  });
});

describe.each(LINUX_LABS.map((lab) => [lab.id, lab]))('%s is solvable', (_id, lab) => {
  for (const task of lab.tasks) {
    it(`${task.id}: the solution works and nothing is done before it`, () => {
      const m = createMachine(lab.machine());
      if (task.check) {
        expect(task.check(m), 'already satisfied on a fresh machine').toBe(false);
        for (const cmd of task.solution) runSolution(m, cmd);
        expect(task.check(m)).toBe(true);
      } else {
        let output = '';
        for (const cmd of task.solution) output += runSolution(m, cmd).out;
        const accepted = Array.isArray(task.answer) ? task.answer : [task.answer];
        const where = `output of ${task.solution.join(' ; ')}`;
        if (task.match === 'set' && !task.reasoned) for (const item of accepted) expect(output, where).toContain(item);
        else if (!task.reasoned) expect(accepted.some((a) => output.includes(a)), `${where}\n${output}`).toBe(true);
        expect(answerMatches(task, task.match === 'set' ? accepted.join(', ') : accepted[0])).toBe(true);
        expect(answerMatches(task, 'definitely-not-it')).toBe(false);
      }
    });
  }
});

describe('specific lab facts', () => {
  const lab = (id) => LINUX_LABS.find((l) => l.id === id);

  it('counts are exact, not just contained in the output', () => {
    const m = createMachine(lab('lx-ssh-bruteforce').machine());
    expect(runLine(m, 'grep "Failed password" /var/log/auth.log | wc -l').out).toBe('74\n');
    const top = runLine(m, "grep \"Failed password\" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -nr").out;
    expect(top.split('\n')[0].trim()).toBe('61 203.0.113.45');
    const web = createMachine(lab('lx-web-logs').machine());
    expect(runLine(web, "awk '$9 == 404' /var/log/nginx/access.log | wc -l").out).toBe('18\n');
    const fin = createMachine(lab('lx-access-review').machine());
    expect(runLine(fin, 'grep -v -E "nologin|false" /etc/passwd | wc -l').out).toBe('8\n');
    const app = createMachine(lab('lx-config-audit').machine());
    expect(runLine(app, 'grep -v "^#" /etc/ssh/sshd_config | grep -v "^$" | wc -l').out).toBe('12\n');
  });

  it('the SSH audit honours sshd\'s first-value-wins rule', () => {
    const l = lab('lx-config-audit');
    const fixAll = l.tasks.find((t) => t.id === 'fix-all');
    const m = createMachine(l.machine());
    runLine(m, 'cp /etc/ssh/sshd_config ~/sshd_config.proposed');
    for (const line of ['PermitRootLogin no', 'PasswordAuthentication no', 'MaxAuthTries 4', 'X11Forwarding no']) {
      runLine(m, `echo "${line}" >> ~/sshd_config.proposed`);
    }
    expect(fixAll.check(m)).toBe(false);
  });

  it('the auditor cannot change the live accounts or config', () => {
    const m = createMachine(lab('lx-config-audit').machine());
    expect(runLine(m, "sed -i 's/yes/no/' /etc/ssh/sshd_config").err).toContain('Permission denied');
    const fin = createMachine(lab('lx-access-review').machine());
    expect(runLine(fin, 'sudo -l').err).toContain('may not run sudo');
  });

  it('containment needs sudo, and the evidence must be the real hash', () => {
    const l = lab('lx-suspicious-process');
    const m = createMachine(l.machine());
    expect(runLine(m, 'kill 4242').err).toContain('Operation not permitted');
    runLine(m, 'echo 0000 > ~/evidence.txt');
    expect(l.tasks.find((t) => t.id === 'evidence').check(m)).toBe(false);
  });

  it('the privilege escalation needs the wildcard, not a direct path', () => {
    const m = createMachine(lab('lx-privesc-sudo').machine());
    expect(runLine(m, 'cat /root/proof.txt').err).toContain('Permission denied');
    expect(runLine(m, 'sudo cat /root/proof.txt').err).toContain('not allowed');
  });
});

describe('answerMatches', () => {
  const task = (answer, match) => ({ answer, match });
  it('ignores case and spacing by default, honours exact and set', () => {
    expect(answerMatches(task('LANTERN'), '  lantern ')).toBe(true);
    expect(answerMatches(task('/home/student', 'exact'), '/home/Student')).toBe(false);
    expect(answerMatches(task(['amaka', 'chidi'], 'set'), 'Chidi, amaka')).toBe(true);
    expect(answerMatches(task(['amaka', 'chidi'], 'set'), 'chidi')).toBe(false);
    expect(answerMatches(task(['amaka', 'chidi'], 'set'), 'chidi amaka bola')).toBe(false);
    expect(answerMatches(task('x'), '')).toBe(false);
  });
});

describe('buildLabWriteup', () => {
  it('calls itself a self-reported record, never a certificate', () => {
    const lab = LINUX_LABS[0];
    const text = buildLabWriteup(lab, [labTaskId(lab, lab.tasks[0])], 'my notes');
    expect(text).toMatch(/self-reported record/i);
    expect(text).toMatch(/not a certificate/i);
    expect(text).toContain('1. [x]');
    expect(text).toContain('2. [ ]');
    expect(text).toContain('my notes');
  });
});
