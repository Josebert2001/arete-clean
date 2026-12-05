import { describe, expect, it } from 'vitest';
import { completeLine, createMachine, promptFor, runLine } from '../utils/linuxShell';
import { sha256Hex } from '../utils/sha256';

function machine(extra = {}) {
  return createMachine({
    hostname: 'web01',
    user: 'analyst',
    users: { analyst: { uid: 1001, groups: ['adm'] }, deploy: { uid: 1002 } },
    files: {
      '/home/analyst/notes.txt': { content: 'alpha\nbeta\ngamma\nbeta\n', owner: 'analyst', group: 'analyst' },
      '/home/analyst/.secret': { content: 'hidden\n', owner: 'analyst', group: 'analyst' },
      '/var/log/auth.log': { content: 'a from 10.0.0.1 port 1 ssh2\nb from 10.0.0.2 port 2 ssh2\nc from 10.0.0.1 port 3 ssh2\n', group: 'adm', mode: 0o640 },
      '/root/flag.txt': { content: 'ROOTFLAG\n', mode: 0o600 },
      '/home/deploy/key': { content: 'k\n', owner: 'deploy', group: 'deploy', mode: 0o600 },
    },
    ...extra,
  });
}
const run = (m, line) => runLine(m, line);

describe('navigation and listing', () => {
  it('starts in the home directory with a bash-style prompt', () => {
    const m = machine();
    expect(run(m, 'pwd').out).toBe('/home/analyst\n');
    expect(promptFor(m)).toBe('analyst@web01:~$ ');
    run(m, 'cd /var/log');
    expect(promptFor(m)).toBe('analyst@web01:/var/log$ ');
    run(m, 'cd -');
    expect(m.cwd).toBe('/home/analyst');
  });

  it('hides dotfiles unless -a and prints one name per line into a pipe', () => {
    const m = machine();
    expect(run(m, 'ls').out).toBe('notes.txt\n');
    expect(run(m, 'ls -a').out).toContain('.secret');
    expect(run(m, 'ls -a | wc -l').out).toBe('4\n');
  });

  it('prints permission strings in long format', () => {
    const m = machine();
    expect(run(m, 'ls -l /var/log/auth.log').out).toMatch(/^-rw-r----- 1 root adm \d+ Dec {2}1 08:00 \/var\/log\/auth.log\n$/);
    expect(run(m, 'ls -ld /tmp').out).toMatch(/^drwxrwxrwt /);
    expect(run(m, 'ls -l /usr/bin/sudo').out).toMatch(/^-rwsr-xr-x /);
  });
});

describe('permissions', () => {
  it('reads a file through group membership and refuses one it cannot', () => {
    const m = machine();
    expect(run(m, 'cat /var/log/auth.log').out).toContain('10.0.0.2');
    expect(run(m, 'cat /root/flag.txt').err).toBe('cat: /root/flag.txt: Permission denied\n');
    expect(run(m, 'cat /home/deploy/key').err).toContain('Permission denied');
    expect(run(m, 'cd /root').err).toBe('bash: cd: /root: Permission denied\n');
  });

  it('chmod works octal and symbolic, only for the owner', () => {
    const m = machine();
    run(m, 'chmod 700 notes.txt');
    expect(m.fs.get('/home/analyst/notes.txt').mode).toBe(0o700);
    run(m, 'chmod go+r,u-x notes.txt');
    expect(m.fs.get('/home/analyst/notes.txt').mode).toBe(0o644);
    expect(run(m, 'chmod 777 /var/log/auth.log').err).toContain('Operation not permitted');
  });

  it('refuses to create files where the user has no write access', () => {
    const m = machine();
    expect(run(m, 'echo hi > /etc/x').err).toBe('bash: /etc/x: Permission denied\n');
    expect(m.fs.has('/etc/x')).toBe(false);
    run(m, 'echo hi > out.txt && echo again >> out.txt');
    expect(m.fs.get('/home/analyst/out.txt').content).toBe('hi\nagain\n');
  });
});

describe('text tools', () => {
  it('pipes grep, awk, sort and uniq the way log triage does', () => {
    const m = machine();
    const r = run(m, "grep from /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -nr");
    expect(r.out).toBe('      2 10.0.0.1\n      1 10.0.0.2\n');
  });

  it('supports grep flags', () => {
    const m = machine();
    expect(run(m, 'grep -c beta notes.txt').out).toBe('2\n');
    expect(run(m, 'grep -n gamma notes.txt').out).toBe('3:gamma\n');
    expect(run(m, 'grep -vi BETA notes.txt').out).toBe('alpha\ngamma\n');
    expect(run(m, 'grep -oE "10\\.0\\.0\\.[0-9]+" /var/log/auth.log | sort -u').out).toBe('10.0.0.1\n10.0.0.2\n');
    expect(run(m, 'grep nothing notes.txt').code).toBe(1);
  });

  it('reports unreadable files during a recursive grep and lets 2>/dev/null hide them', () => {
    const m = machine();
    const r = run(m, 'grep -r ROOTFLAG /');
    expect(r.err).toContain("grep: /root: Permission denied");
    expect(run(m, 'grep -r ROOTFLAG / 2>/dev/null').err).toBe('');
  });

  it('counts with wc and cuts fields', () => {
    const m = machine();
    expect(run(m, 'wc -l notes.txt').out).toBe('4 notes.txt\n');
    expect(run(m, 'cat notes.txt | wc -l').out).toBe('4\n');
    expect(run(m, 'cut -d: -f1 /etc/passwd | head -n 1').out).toBe('root\n');
    expect(run(m, "awk -F: '$3 == 1001 {print $1}' /etc/passwd").out).toBe('analyst\n');
  });

  it('edits with sed, in place only with write permission', () => {
    const m = machine();
    expect(run(m, "sed 's/beta/BETA/g' notes.txt").out).toBe('alpha\nBETA\ngamma\nBETA\n');
    run(m, "sed -i '/beta/d' notes.txt");
    expect(m.fs.get('/home/analyst/notes.txt').content).toBe('alpha\ngamma\n');
    expect(run(m, "sed -i 's/a/b/' /etc/passwd").err).toContain('Permission denied');
  });

  it('hashes files with sha256sum and checks a list', () => {
    const m = machine();
    expect(run(m, 'sha256sum notes.txt').out).toBe(`${sha256Hex('alpha\nbeta\ngamma\nbeta\n')}  notes.txt\n`);
    run(m, 'sha256sum notes.txt > sums.txt');
    expect(run(m, 'sha256sum -c sums.txt').out).toBe('notes.txt: OK\n');
    run(m, 'echo changed >> notes.txt');
    const r = run(m, 'sha256sum -c sums.txt');
    expect(r.out).toBe('notes.txt: FAILED\n');
    expect(r.err).toContain('1 computed checksum did NOT match');
  });

  it('round-trips base64', () => {
    const m = machine();
    expect(run(m, 'echo hello | base64').out).toBe('aGVsbG8K\n');
    expect(run(m, 'echo aGVsbG8K | base64 -d').out).toBe('hello\n');
  });
});

describe('find', () => {
  it('finds SUID programs and hides permission errors on request', () => {
    const m = machine();
    const r = run(m, 'find / -perm -4000 -type f 2>/dev/null');
    expect(r.out.split('\n')).toEqual(expect.arrayContaining(['/usr/bin/sudo', '/usr/bin/passwd']));
    expect(r.err).toBe('');
    expect(run(m, 'find / -name key').err).toContain("find: '/root': Permission denied");
    expect(run(m, 'find . -name "*.txt"').out).toBe('./notes.txt\n');
  });
});

describe('processes and sudo', () => {
  const spec = {
    sudo: { analyst: ['/usr/bin/cat /var/log/*'] },
    processes: [{ pid: 900, user: 'deploy', cpu: 95.5, mem: 1.2, cmd: '/tmp/x' }],
  };

  it('lists processes and refuses to kill another user\'s', () => {
    const m = machine(spec);
    expect(run(m, 'ps aux | sort -k3 -nr | head -n 1').out).toMatch(/^deploy\s+900\s+95\.5/);
    expect(run(m, 'kill 900').err).toBe('bash: kill: (900) - Operation not permitted\n');
  });

  it('lists sudo rights and enforces them, wildcard included', () => {
    const m = machine(spec);
    expect(run(m, 'sudo -l').out).toContain('(root) NOPASSWD: /usr/bin/cat /var/log/*');
    expect(run(m, 'sudo cat /root/flag.txt').err).toContain('is not allowed to execute');
    expect(run(m, 'sudo kill 900').err).toContain('is not allowed to execute');
    // The classic misconfiguration: the * also matches ../ in the argument.
    expect(run(m, 'sudo cat /var/log/../../root/flag.txt').out).toBe('ROOTFLAG\n');
  });

  it('gives a root shell to a full sudoer and exit returns', () => {
    const m = machine({ sudo: { analyst: ['ALL'] } });
    run(m, 'sudo -i');
    expect(promptFor(m)).toBe('root@web01:~# ');
    expect(run(m, 'cat /root/flag.txt').out).toBe('ROOTFLAG\n');
    run(m, 'exit');
    expect(m.user).toBe('analyst');
  });

  it('refuses sudo to a user with no rules', () => {
    const m = machine();
    expect(run(m, 'sudo cat /root/flag.txt').err).toContain('is not in the sudoers file');
  });
});

describe('the command line itself', () => {
  it('respects quotes, variables, && and ||', () => {
    const m = machine();
    expect(run(m, 'echo "$USER is in $HOME"').out).toBe('analyst is in /home/analyst\n');
    expect(run(m, "echo '$USER'").out).toBe('$USER\n');
    expect(run(m, 'cat missing && echo yes || echo no').out).toBe('no\n');
    expect(run(m, 'echo a; echo b').out).toBe('a\nb\n');
  });

  it('expands globs and reports syntax errors', () => {
    const m = machine();
    run(m, 'touch a.log b.log');
    expect(run(m, 'ls *.log').out).toBe('a.log  b.log\n');
    expect(run(m, 'ls |').err).toContain('syntax error');
    expect(run(m, 'echo "open').err).toContain('never closed');
  });

  it('says plainly what the lab cannot do instead of pretending', () => {
    const m = machine();
    expect(run(m, 'nmap 10.0.0.1').err).toContain('no network access');
    expect(run(m, 'vim notes.txt').err).toContain('editors');
    expect(run(m, 'frobnicate').err).toBe('bash: frobnicate: command not found\n');
    expect(run(m, 'frobnicate').code).toBe(127);
  });

  it('completes commands and paths with Tab', () => {
    const m = machine();
    expect(completeLine(m, 'wh').line).toBe('wh');
    expect(completeLine(m, 'wh').options).toEqual(['which', 'whoami']);
    expect(completeLine(m, 'cat no').line).toBe('cat notes.txt ');
    expect(completeLine(m, 'cd /var/l').line).toBe('cd /var/log/');
  });

  it('keeps generated account files consistent with id', () => {
    const m = machine();
    expect(run(m, 'id').out).toBe('uid=1001(analyst) gid=1001(analyst) groups=1001(analyst),4(adm)\n');
    expect(run(m, 'grep ^adm: /etc/group').out).toBe('adm:x:4:analyst\n');
    expect(run(m, 'ls -l /etc/shadow').out).toMatch(/^-rw-r----- 1 root shadow /);
  });
});
