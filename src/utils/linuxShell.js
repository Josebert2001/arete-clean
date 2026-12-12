// A simulated Linux machine for the browser labs (/labs).
//
// Not a VM: a filesystem, users, groups, permissions, sudoers, processes and
// listening sockets held in one plain object, plus a bash-like command line
// (quotes, $VARS, globs, pipes, redirects, && / || / ;) over about fifty
// commands. It was chosen over booting a real kernel in WebAssembly because the
// students it is for are on phones and paid mobile data: this costs nothing to
// download, starts instantly and works offline.
//
// The rule that keeps it honest: a command either behaves the way GNU/Linux
// behaves for the options it supports, or it says plainly that the lab does not
// support it. It never invents a plausible-looking answer. Permission checks are
// real (owner/group/other bits, execute on every parent directory, sticky /tmp,
// root bypass), because several labs are about exactly those.
//
// Pure module: no DOM, no React. runLine() mutates the machine it is given.

import { sha256Hex } from './sha256';

const DEFAULT_MTIME = 'Dec  1 08:00';
const DEFAULT_DATE = 'Sat Dec  5 09:41:07 UTC 2026';
const ELF = '\u007fELF\u0002\u0001\u0001 (compiled program)\n';

// Well-known group ids, so /etc/group and `id` print what Ubuntu prints.
const KNOWN_GIDS = { root: 0, daemon: 1, bin: 2, sys: 3, adm: 4, sudo: 27, 'www-data': 33, shadow: 42, users: 100, nogroup: 65534 };

// Accounts every Ubuntu server has. They appear in /etc/passwd and `ps`, but
// get no home directory in the lab filesystem.
const SYSTEM_USERS = {
  daemon: { uid: 1, home: '/usr/sbin', shell: '/usr/sbin/nologin', system: true },
  bin: { uid: 2, home: '/bin', shell: '/usr/sbin/nologin', system: true },
  sys: { uid: 3, home: '/dev', shell: '/usr/sbin/nologin', system: true },
  'www-data': { uid: 33, home: '/var/www', shell: '/usr/sbin/nologin', system: true },
  sshd: { uid: 110, gid: 65534, home: '/run/sshd', shell: '/usr/sbin/nologin', system: true },
  nobody: { uid: 65534, gid: 65534, home: '/nonexistent', shell: '/usr/sbin/nologin', system: true },
};

// Commands that are programs on disk (so `which`, `ls /usr/bin` and sudoers
// paths agree), as opposed to bash builtins.
const PROGRAMS = [
  'awk', 'base64', 'cat', 'chmod', 'chown', 'cp', 'cut', 'date', 'echo', 'env', 'find', 'grep',
  'groups', 'head', 'hostname', 'id', 'last', 'less', 'ls', 'man', 'mkdir', 'more', 'mv', 'netstat',
  'ps', 'rm', 'sed', 'sha256sum', 'sort', 'ss', 'stat', 'sudo', 'tail', 'tee', 'touch', 'uname',
  'uniq', 'wc', 'which', 'whoami', 'passwd', 'su', 'mount', 'clear', 'kill',
];
const SUID_PROGRAMS = new Set(['sudo', 'passwd', 'su', 'mount']);
const BUILTINS = new Set(['cd', 'pwd', 'history', 'help', 'exit', 'logout', 'export']);

const NO_NETWORK = new Set(['ping', 'curl', 'wget', 'ssh', 'scp', 'nc', 'ncat', 'telnet', 'ftp', 'nmap', 'dig', 'nslookup', 'host']);
const NO_INSTALL = new Set(['apt', 'apt-get', 'yum', 'dnf', 'pip', 'pip3', 'snap', 'npm']);
const EDITORS = new Set(['nano', 'vi', 'vim', 'emacs', 'pico']);

// ─── Paths ──────────────────────────────────────────────────────────────────

export function homeOf(m, user = m.user) {
  return m.users[user]?.home || '/';
}

export function resolvePath(m, p) {
  let path = p === undefined || p === '' ? m.cwd : String(p);
  if (path === '~' || path.startsWith('~/')) path = homeOf(m) + path.slice(1);
  if (!path.startsWith('/')) path = `${m.cwd === '/' ? '' : m.cwd}/${path}`;
  const parts = [];
  for (const seg of path.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return `/${parts.join('/')}`;
}

const parentOf = (path) => (path === '/' ? '/' : path.slice(0, path.lastIndexOf('/')) || '/');
const baseName = (path) => (path === '/' ? '/' : path.slice(path.lastIndexOf('/') + 1));

function childrenOf(m, dir) {
  const out = [];
  for (const path of m.fs.keys()) {
    if (path !== '/' && parentOf(path) === dir) out.push(path);
  }
  return out.sort((a, b) => sortName(baseName(a)).localeCompare(sortName(baseName(b))));
}
// GNU ls in an English locale ignores leading dots and case when sorting.
const sortName = (name) => name.replace(/^\.+/, '').toLowerCase();

// ─── Users and permissions ──────────────────────────────────────────────────

function groupsOf(m, user) {
  if (user === 'root') return ['root'];
  const u = m.users[user];
  return u ? [primaryGroup(user, u), ...(u.groups || [])] : [];
}
function primaryGroup(name, u) {
  if (u.gid === 65534) return 'nogroup';
  return u.primaryGroup || name;
}
function gidOf(m, group) {
  if (group in KNOWN_GIDS) return KNOWN_GIDS[group];
  const owner = m.users[group];
  if (owner) return owner.gid ?? owner.uid;
  if (!(group in m.extraGids)) m.extraGids[group] = 2000 + Object.keys(m.extraGids).length;
  return m.extraGids[group];
}

/** Does `user` have `bit` (4 read, 2 write, 1 execute) on `node`? */
export function can(m, node, bit, user = m.user) {
  if (user === 'root') return bit !== 1 || node.type === 'dir' || (node.mode & 0o111) !== 0;
  let shift = 0;
  if (node.owner === user) shift = 6;
  else if (groupsOf(m, user).includes(node.group)) shift = 3;
  return ((node.mode >> shift) & bit) !== 0;
}

/** Find a node, checking execute permission on every directory above it. */
function lookup(m, path, user) {
  const abs = resolvePath(m, path);
  let walked = '';
  for (const seg of abs.split('/').filter(Boolean)) {
    const dir = m.fs.get(walked || '/');
    if (!dir) return { abs, error: 'No such file or directory' };
    if (dir.type !== 'dir') return { abs, error: 'Not a directory' };
    if (!can(m, dir, 1, user)) return { abs, error: 'Permission denied' };
    walked += `/${seg}`;
  }
  const node = m.fs.get(abs);
  return node ? { abs, node } : { abs, error: 'No such file or directory' };
}

function readFile(m, path, user, cmd) {
  const { abs, node, error } = lookup(m, path, user);
  if (error) return { error: `${cmd}: ${path}: ${error}` };
  if (node.type === 'dir') return { error: `${cmd}: ${path}: Is a directory` };
  if (!can(m, node, 4, user)) return { error: `${cmd}: ${path}: Permission denied` };
  return { abs, node, content: node.content };
}

/** Write or append a file as `user`. Returns an error message or null. */
function writeFile(m, path, content, { append = false, user, cmd = 'bash' }) {
  const abs = resolvePath(m, path);
  if (abs === '/dev/null') return null;
  const existing = lookup(m, path, user);
  if (existing.node) {
    if (existing.node.type === 'dir') return `${cmd}: ${path}: Is a directory`;
    if (!can(m, existing.node, 2, user)) return `${cmd}: ${path}: Permission denied`;
    existing.node.content = append ? existing.node.content + content : content;
    existing.node.mtime = m.now;
    return null;
  }
  const parent = lookup(m, parentOf(abs), user);
  if (parent.error || parent.node.type !== 'dir') return `${cmd}: ${path}: No such file or directory`;
  if (!can(m, parent.node, 2, user) || !can(m, parent.node, 1, user)) return `${cmd}: ${path}: Permission denied`;
  m.fs.set(abs, { type: 'file', owner: user, group: user === 'root' ? 'root' : primaryGroup(user, m.users[user]), mode: 0o644, mtime: m.now, content });
  return null;
}

/** May `user` create or delete entries in the directory holding `abs`? */
function canChangeEntry(m, abs, user) {
  const parent = m.fs.get(parentOf(abs));
  if (!parent || !can(m, parent, 2, user) || !can(m, parent, 1, user)) return false;
  // Sticky directory (/tmp): only the entry's or the directory's owner.
  const node = m.fs.get(abs);
  if (node && (parent.mode & 0o1000) && user !== 'root' && node.owner !== user && parent.owner !== user) return false;
  return true;
}

// ─── Building a machine ─────────────────────────────────────────────────────

/**
 * spec: {
 *   hostname, user,                         — who you are logged in as
 *   users: { name: { uid, groups[], home?, shell?, gecos? } },
 *   sudo: { user: ['ALL'] | ['/usr/bin/cat /var/log/*', …] },
 *   dirs:  { path: { owner, group, mode } },
 *   files: { path: 'content' | { content, owner, group, mode, mtime } },
 *   processes: [{ pid, user, cpu, mem, cmd, start?, time? }],
 *   listening: [{ proto, local, pid, name }],
 *   last, motd, date, now
 * }
 */
export function createMachine(spec = {}) {
  const users = { root: { uid: 0, home: '/root', shell: '/bin/bash' }, ...SYSTEM_USERS };
  for (const [name, u] of Object.entries(spec.users || {})) {
    users[name] = { home: `/home/${name}`, shell: '/bin/bash', groups: [], ...u };
  }
  const user = spec.user || 'student';
  if (!users[user]) users[user] = { uid: 1000, home: `/home/${user}`, shell: '/bin/bash', groups: [] };

  const m = {
    hostname: spec.hostname || 'lab',
    user,
    cwd: users[user].home,
    prevCwd: null,
    users,
    sudoers: spec.sudo || {},
    fs: new Map(),
    processes: (spec.processes || []).map((p) => ({ start: '08:00', time: '0:00', tty: '?', stat: 'S', ...p })),
    listening: spec.listening || [],
    history: [],
    userStack: [],
    lastCode: 0,
    extraGids: {},
    lastText: spec.last || '',
    date: spec.date || DEFAULT_DATE,
    now: spec.now || 'Dec  5 09:41',
    motd: spec.motd || '',
  };

  const dir = (path, meta = {}) => m.fs.set(path, { type: 'dir', owner: 'root', group: 'root', mode: 0o755, mtime: DEFAULT_MTIME, ...meta });
  for (const d of ['/', '/bin', '/dev', '/etc', '/etc/cron.d', '/home', '/opt', '/run', '/srv', '/usr', '/usr/bin', '/usr/local', '/usr/local/bin', '/usr/sbin', '/var', '/var/log', '/var/www']) dir(d);
  dir('/root', { mode: 0o700 });
  dir('/tmp', { mode: 0o1777 });
  m.fs.set('/dev/null', { type: 'file', owner: 'root', group: 'root', mode: 0o666, mtime: DEFAULT_MTIME, content: '' });
  for (const [name, u] of Object.entries(users)) {
    if (name !== 'root' && !u.system) dir(u.home, { owner: name, group: primaryGroup(name, u), mode: 0o750 });
  }
  for (const name of PROGRAMS) {
    m.fs.set(`/usr/bin/${name}`, { type: 'file', owner: 'root', group: 'root', mode: SUID_PROGRAMS.has(name) ? 0o4755 : 0o755, mtime: 'Apr  8  2024', content: ELF });
  }

  // Account files are generated from `users` unless the lab supplies its own,
  // so /etc/passwd, /etc/group, `id` and the permission checks always agree.
  const order = Object.entries(users).sort((a, b) => a[1].uid - b[1].uid);
  const passwd = order.map(([name, u]) => `${name}:x:${u.uid}:${u.gid ?? (name === 'root' ? 0 : u.uid)}:${u.gecos || (name === 'root' ? 'root' : '')}:${u.home}:${u.shell}`).join('\n');
  const groupNames = new Set(['root', 'daemon', 'bin', 'sys', 'adm', 'sudo', 'www-data', 'shadow', 'users', 'nogroup']);
  for (const [name, u] of Object.entries(users)) {
    if (u.gid !== 65534) groupNames.add(primaryGroup(name, u));
    for (const g of u.groups || []) groupNames.add(g);
  }
  const group = [...groupNames]
    .map((g) => [g, gidOf(m, g)])
    .sort((a, b) => a[1] - b[1])
    .map(([g, gid]) => {
      const members = Object.entries(users).filter(([, u]) => (u.groups || []).includes(g)).map(([n]) => n);
      return `${g}:x:${gid}:${members.join(',')}`;
    })
    .join('\n');
  const shadow = order.map(([name, u]) => `${name}:${u.system ? '*' : '$y$j9T$' + sha256Hex(name).slice(0, 22) + '$' + sha256Hex(`${name}!`).slice(0, 43)}:20420:0:99999:7:::`).join('\n');
  const defaults = {
    '/etc/passwd': { content: `${passwd}\n` },
    '/etc/group': { content: `${group}\n` },
    '/etc/shadow': { content: `${shadow}\n`, group: 'shadow', mode: 0o640 },
    '/etc/hostname': { content: `${m.hostname}\n` },
    '/etc/os-release': { content: 'PRETTY_NAME="Ubuntu 24.04.1 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nID=ubuntu\n' },
  };

  for (const [path, meta] of Object.entries(spec.dirs || {})) {
    ensureParents(m, path);
    dir(path, meta);
  }
  for (const [path, value] of Object.entries({ ...defaults, ...(spec.files || {}) })) {
    const meta = typeof value === 'string' ? { content: value } : value;
    ensureParents(m, path);
    m.fs.set(path, { type: 'file', owner: 'root', group: 'root', mode: 0o644, mtime: DEFAULT_MTIME, ...meta, content: meta.content ?? '' });
  }
  return m;
}

function ensureParents(m, path) {
  const parts = path.split('/').filter(Boolean);
  let walked = '';
  for (const seg of parts.slice(0, -1)) {
    walked += `/${seg}`;
    if (!m.fs.has(walked)) m.fs.set(walked, { type: 'dir', owner: 'root', group: 'root', mode: 0o755, mtime: DEFAULT_MTIME });
  }
}

// ─── Prompt ─────────────────────────────────────────────────────────────────

export function promptFor(m) {
  const home = homeOf(m);
  const where = m.cwd === home ? '~' : m.cwd.startsWith(`${home}/`) ? `~${m.cwd.slice(home.length)}` : m.cwd;
  return `${m.user}@${m.hostname}:${where}${m.user === 'root' ? '#' : '$'} `;
}

// ─── Tokenizing and parsing ─────────────────────────────────────────────────

const OPERATORS = ['&>', '>>', '&&', '||', '|', ';', '>', '<'];

function tokenize(m, line) {
  const tokens = [];
  let i = 0;
  let word = null;
  const startWord = () => { if (!word) word = { value: '', pattern: '', glob: false, quoted: false }; };
  const literal = (ch) => { startWord(); word.value += ch; word.pattern += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  const endWord = () => { if (word) tokens.push({ type: 'word', ...word }); word = null; };
  const expandVar = (src, at) => {
    // Returns [text, nextIndex] for a $ expression starting at `at`.
    if (src[at + 1] === '?') return [String(m.lastCode), at + 2];
    const braced = src[at + 1] === '{';
    const re = braced ? /^\{([A-Za-z_][A-Za-z0-9_]*)\}/ : /^([A-Za-z_][A-Za-z0-9_]*)/;
    const match = src.slice(at + 1).match(re);
    if (!match) return ['$', at + 1];
    return [envOf(m)[match[1]] ?? '', at + 1 + match[0].length];
  };

  while (i < line.length) {
    const ch = line[i];
    if (ch === ' ' || ch === '\t') { endWord(); i++; continue; }
    // 2> / 2>> / 2>&1: only when a bare, unquoted 2 sits right before the >.
    if (ch === '>' && word && word.pattern === '2' && !word.quoted) {
      const op = ['>&1', '>>', '>'].find((o) => line.startsWith(o, i));
      word = null;
      tokens.push({ type: 'op', value: `2${op}` });
      i += op.length;
      continue;
    }
    const op = OPERATORS.find((o) => line.startsWith(o, i));
    if (op) { endWord(); tokens.push({ type: 'op', value: op }); i += op.length; continue; }
    if (ch === '&') throw new Error('bash: background jobs (&) are not available in this lab');
    if (ch === '\\') { if (i + 1 < line.length) literal(line[i + 1]); i += 2; continue; }
    if (ch === "'") {
      const end = line.indexOf("'", i + 1);
      if (end === -1) throw new Error('bash: unexpected end of line: a single quote was never closed');
      startWord();
      word.quoted = true;
      for (const c of line.slice(i + 1, end)) literal(c);
      i = end + 1;
      continue;
    }
    if (ch === '"') {
      startWord();
      word.quoted = true;
      let j = i + 1;
      while (j < line.length && line[j] !== '"') {
        if (line[j] === '\\' && ['"', '\\', '$'].includes(line[j + 1])) { literal(line[j + 1]); j += 2; continue; }
        if (line[j] === '$') { const [text, next] = expandVar(line, j); for (const c of text) literal(c); j = next; continue; }
        literal(line[j]);
        j++;
      }
      if (j >= line.length) throw new Error('bash: unexpected end of line: a double quote was never closed');
      i = j + 1;
      continue;
    }
    if (ch === '$') { const [text, next] = expandVar(line, i); for (const c of text) literal(c); i = next; continue; }
    if (ch === '*' || ch === '?') { startWord(); word.value += ch; word.pattern += ch === '*' ? '.*' : '.'; word.glob = true; i++; continue; }
    if (ch === '~' && !word && (line[i + 1] === undefined || line[i + 1] === '/' || line[i + 1] === ' ')) {
      for (const c of homeOf(m)) literal(c);
      i++;
      continue;
    }
    literal(ch);
    i++;
  }
  endWord();
  return tokens;
}

function parse(tokens) {
  const sequence = [];
  let pipeline = [];
  let cmd = { words: [], redirs: [] };
  const syntax = (tok) => new Error(`bash: syntax error near unexpected token \`${tok}'`);
  const closeCmd = (tok) => {
    if (cmd.words.length === 0) throw syntax(tok);
    pipeline.push(cmd);
    cmd = { words: [], redirs: [] };
  };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'word') { cmd.words.push(t); continue; }
    if (['>', '>>', '<', '2>', '2>>', '&>'].includes(t.value)) {
      const target = tokens[i + 1];
      if (!target || target.type !== 'word') throw syntax(target ? target.value : 'newline');
      cmd.redirs.push({ op: t.value, target: target.value });
      i++;
      continue;
    }
    if (t.value === '2>&1') { cmd.redirs.push({ op: '2>&1' }); continue; }
    if (t.value === '|') { closeCmd('|'); continue; }
    // && || ;
    closeCmd(t.value);
    sequence.push({ pipeline, next: t.value });
    pipeline = [];
  }
  if (cmd.words.length) pipeline.push(cmd);
  else if (pipeline.length) throw syntax('newline');
  if (pipeline.length) sequence.push({ pipeline, next: null });
  else if (sequence.length && sequence.at(-1).next !== ';') throw syntax('newline');
  return sequence;
}

/** Expand one word's glob (last path segment only, like most real use). */
function expandGlob(m, word) {
  if (!word.glob) return [word.value];
  const slash = word.value.lastIndexOf('/');
  const dirPart = slash === -1 ? '' : word.value.slice(0, slash + 1);
  if (/[*?]/.test(dirPart)) return [word.value];
  const segPattern = word.pattern.slice(word.pattern.lastIndexOf('/') + 1);
  const re = new RegExp(`^${segPattern}$`);
  const dirAbs = resolvePath(m, dirPart || '.');
  const dirNode = lookup(m, dirAbs, m.user).node;
  if (!dirNode || dirNode.type !== 'dir' || !can(m, dirNode, 4)) return [word.value];
  const showHidden = word.value.slice(slash + 1).startsWith('.');
  const matches = childrenOf(m, dirAbs)
    .map(baseName)
    .filter((name) => re.test(name) && (showHidden || !name.startsWith('.')))
    .map((name) => dirPart + name);
  return matches.length ? matches : [word.value];
}

// ─── Running a line ─────────────────────────────────────────────────────────

/**
 * Run one command line typed at the prompt.
 * Returns { out, err, code, clear } — out/err are the text to show.
 */
export function runLine(m, rawLine) {
  const line = String(rawLine ?? '').replace(/\r/g, '');
  if (!line.trim()) return { out: '', err: '', code: 0 };
  m.history.push(line);
  let sequence;
  try {
    sequence = parse(tokenize(m, line));
  } catch (e) {
    m.lastCode = 2;
    return { out: '', err: `${e.message}\n`, code: 2 };
  }
  let out = '';
  let err = '';
  let code = 0;
  let clear = false;
  let skip = false;
  for (const step of sequence) {
    if (!skip) {
      const r = runPipeline(m, step.pipeline);
      out += r.out;
      err += r.err;
      code = r.code;
      m.lastCode = code;
      if (r.clear) { clear = true; out = ''; err = ''; }
    }
    skip = (step.next === '&&' && code !== 0) || (step.next === '||' && code === 0);
  }
  return { out, err, code, clear };
}

function runPipeline(m, pipeline) {
  let stdin = null;
  let err = '';
  let last = { out: '', err: '', code: 0 };
  for (let index = 0; index < pipeline.length; index++) {
    const cmd = pipeline[index];
    const isLast = index === pipeline.length - 1;
    const argv = cmd.words.flatMap((w) => expandGlob(m, w));
    let input = stdin;
    let outFile = null;
    let errFile = null;
    let mergeErr = false;
    let refused = null;
    for (const r of cmd.redirs) {
      if (r.op === '<') {
        const f = readFile(m, r.target, m.user, 'bash');
        if (f.error) { refused = f.error; break; }
        input = f.content;
      } else if (r.op === '>' || r.op === '>>') outFile = { path: r.target, append: r.op === '>>' };
      else if (r.op === '&>') { outFile = { path: r.target, append: false }; mergeErr = true; }
      else if (r.op === '2>' || r.op === '2>>') errFile = { path: r.target, append: r.op === '2>>' };
      else if (r.op === '2>&1') mergeErr = true;
    }
    // bash opens its files before running the command, so a refused redirect
    // means the command never runs.
    for (const f of [outFile, errFile]) {
      if (!f || refused) continue;
      refused = writeFile(m, f.path, '', { append: true, user: m.user });
    }
    if (refused) {
      last = { out: '', err: '', code: 1 };
      err += `${refused}\n`;
      stdin = '';
      continue;
    }
    const piped = !isLast || Boolean(outFile);
    const result = execArgv(m, argv, { stdin: input, piped, user: m.user });
    let out = result.out || '';
    let cmdErr = result.err || '';
    if (mergeErr) { out += cmdErr; cmdErr = ''; }
    if (errFile) { writeFile(m, errFile.path, cmdErr, { append: errFile.append, user: m.user }); cmdErr = ''; }
    if (outFile) { writeFile(m, outFile.path, out, { append: outFile.append, user: m.user }); out = ''; }
    err += cmdErr;
    stdin = out;
    last = { ...result, out };
  }
  return { out: last.out, err, code: last.code, clear: last.clear };
}

function execArgv(m, argv, ctx) {
  const [name, ...args] = argv;
  if (!name) return ok('');
  const run = COMMANDS[name];
  if (run) return run({ ...ctx, m, args, name });
  if (name.includes('/')) return runPath(m, name, ctx.user);
  if (NO_NETWORK.has(name)) return fail(`${name}: this lab machine has no network access. Everything you need is already on it.`, 1);
  if (NO_INSTALL.has(name)) return fail(`${name}: installing software is switched off in this lab.`, 1);
  if (EDITORS.has(name)) return fail(`${name}: interactive editors aren't available here. Read files with cat or less, and change them with sed -i or echo … > file.`, 1);
  return fail(`${name}: command not found`, 127, 'bash');
}

function runPath(m, path, user) {
  const { node, error } = lookup(m, path, user);
  if (error) return fail(`${path}: ${error}`, 127, 'bash');
  if (node.type === 'dir') return fail(`${path}: Is a directory`, 126, 'bash');
  if (!can(m, node, 1, user)) return fail(`${path}: Permission denied`, 126, 'bash');
  return fail(`${path}: this lab doesn't run programs. Read it with cat to see what it would do.`, 126, 'bash');
}

const ok = (out = '', code = 0) => ({ out, err: '', code });
function fail(message, code = 1, prefix = '') {
  return { out: '', err: `${prefix ? `${prefix}: ` : ''}${message}\n`, code };
}
const joinOut = (lines) => (lines.length ? `${lines.join('\n')}\n` : '');
export const toLines = (text) => {
  if (!text) return [];
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
};

/** Parse short options. `withValue` lists letters that take an argument. */
function parseOpts(args, withValue = '', { numericShorthand = false } = {}) {
  const flags = new Set();
  const values = {};
  const rest = [];
  let done = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (done || !a.startsWith('-') || a === '-') { rest.push(a); continue; }
    if (a === '--') { done = true; continue; }
    if (a.startsWith('--')) { flags.add(a); continue; }
    if (numericShorthand && /^-\d+$/.test(a)) { values.n = a.slice(1); continue; }
    for (let j = 1; j < a.length; j++) {
      const f = a[j];
      if (withValue.includes(f)) {
        values[f] = a.slice(j + 1) || args[++i];
        break;
      }
      flags.add(f);
    }
  }
  return { flags, values, rest };
}

/** Read named files (or stdin) for a filter command. */
function gather(ctx, files, cmd) {
  if (files.length === 0) return { parts: [{ name: '(standard input)', content: ctx.stdin ?? '' }], errors: [] };
  const parts = [];
  const errors = [];
  for (const f of files) {
    if (f === '-') { parts.push({ name: '(standard input)', content: ctx.stdin ?? '' }); continue; }
    const r = readFile(ctx.m, f, ctx.user, cmd);
    if (r.error) errors.push(r.error);
    else parts.push({ name: f, content: r.content });
  }
  return { parts, errors };
}
const withErrors = (out, errors, code) => ({ out, err: errors.length ? `${errors.join('\n')}\n` : '', code: errors.length ? Math.max(code, 1) : code });

function envOf(m) {
  return {
    HOME: homeOf(m), USER: m.user, LOGNAME: m.user, PWD: m.cwd, OLDPWD: m.prevCwd || '',
    HOSTNAME: m.hostname, SHELL: '/bin/bash', LANG: 'en_US.UTF-8',
    PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
  };
}

// ─── Regular expressions (grep / sed) ───────────────────────────────────────

/** Translate a POSIX basic regex to a JavaScript one. */
function breToJs(pattern) {
  let out = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '\\' && i + 1 < pattern.length) {
      const n = pattern[++i];
      out += '(){}|+?'.includes(n) ? n : `\\${n}`;
    } else if ('(){}|+?'.includes(c)) out += `\\${c}`;
    else out += c;
  }
  return out;
}
function buildRegex(pattern, { extended, fixed, ignoreCase, word, global = false }) {
  let src = fixed ? pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : extended ? pattern : breToJs(pattern);
  // POSIX classes students meet in tutorials.
  src = src.replace(/\[:digit:\]/g, '0-9').replace(/\[:alpha:\]/g, 'A-Za-z').replace(/\[:alnum:\]/g, 'A-Za-z0-9').replace(/\[:space:\]/g, '\\s').replace(/\[:upper:\]/g, 'A-Z').replace(/\[:lower:\]/g, 'a-z');
  if (word) src = `\\b(?:${src})\\b`;
  return new RegExp(src, `${ignoreCase ? 'i' : ''}${global ? 'g' : ''}`);
}

// ─── ls helpers ─────────────────────────────────────────────────────────────

export function modeString(node) {
  const m = node.mode;
  const bits = (shift, special, ch) => {
    const r = m & (4 << shift) ? 'r' : '-';
    const w = m & (2 << shift) ? 'w' : '-';
    const x = m & (1 << shift);
    const s = m & special;
    return r + w + (s ? (x ? ch : ch.toUpperCase()) : x ? 'x' : '-');
  };
  return (node.type === 'dir' ? 'd' : '-') + bits(6, 0o4000, 's') + bits(3, 0o2000, 's') + bits(0, 0o1000, 't');
}
const sizeOf = (node) => (node.type === 'dir' ? 4096 : new TextEncoder().encode(node.content).length);
const human = (n) => (n < 1024 ? String(n) : `${(n / 1024).toFixed(n < 10240 ? 1 : 0)}K`);

// ─── awk (a deliberately small subset) ──────────────────────────────────────

function awkProgram(src) {
  const tokens = [];
  const re = /\s*(?:(\$\(\s*NF\s*-\s*\d+\s*\))|(\$NF\b)|(\$\d+)|(\bNF\b|\bNR\b)|(\d+(?:\.\d+)?)|("(?:[^"\\]|\\.)*")|(\/(?:[^/\\]|\\.)*\/)|(==|!=|>=|<=|!~|&&|\|\||[<>~{},;!])|(\bprint\b|\bBEGIN\b|\bEND\b))/y;
  let pos = 0;
  while (pos < src.length) {
    if (/^\s*$/.test(src.slice(pos))) break;
    re.lastIndex = pos;
    const mt = re.exec(src);
    if (!mt) throw new Error(`awk: this lab supports a small part of awk — fields ($1, $NF, $(NF-1)), conditions (==, !=, <, >, ~, &&) and print. It can't run: ${src.slice(pos).trim().slice(0, 30)}`);
    pos = re.lastIndex;
    const [, nfMinus, nf, field, special, num, str, regex, op, kw] = mt;
    if (nfMinus) tokens.push({ t: 'field', nfMinus: Number(nfMinus.match(/\d+/)[0]) });
    else if (nf) tokens.push({ t: 'field', nfMinus: 0 });
    else if (field) tokens.push({ t: 'field', n: Number(field.slice(1)) });
    else if (special) tokens.push({ t: 'var', name: special });
    else if (num) tokens.push({ t: 'num', value: Number(num) });
    else if (str) tokens.push({ t: 'str', value: JSON.parse(str) });
    else if (regex) tokens.push({ t: 're', value: regex.slice(1, -1) });
    else if (op) tokens.push({ t: 'op', value: op });
    else tokens.push({ t: 'kw', value: kw });
  }
  if (tokens.some((t) => t.t === 'kw' && t.value !== 'print')) {
    throw new Error('awk: BEGIN and END blocks aren\'t supported in this lab. To count lines, pipe into wc -l.');
  }
  const open = tokens.findIndex((t) => t.value === '{');
  const patternTokens = open === -1 ? tokens : tokens.slice(0, open);
  let actionTokens = null;
  if (open !== -1) {
    const close = tokens.findIndex((t) => t.value === '}');
    if (close === -1) throw new Error('awk: syntax error: missing }');
    actionTokens = tokens.slice(open + 1, close).filter((t) => t.value !== ';');
    if (actionTokens.length && !(actionTokens[0].t === 'kw' && actionTokens[0].value === 'print')) {
      throw new Error('awk: this lab only supports print inside { }');
    }
    actionTokens = actionTokens.slice(1);
  }
  return { pattern: patternTokens, action: actionTokens };
}

function awkValue(tok, fields, nr) {
  if (tok.t === 'field') {
    const index = tok.n !== undefined ? tok.n : fields.length - tok.nfMinus;
    if (index === 0) return fields.line;
    return fields[index - 1] ?? '';
  }
  if (tok.t === 'var') return tok.name === 'NF' ? fields.length : nr;
  return tok.value;
}
const looksNumeric = (v) => typeof v === 'number' || (/^\s*-?\d+(\.\d+)?\s*$/.test(v) && v !== '');

function awkMatches(pattern, fields, nr) {
  if (pattern.length === 0) return true;
  // Split on && / || (left to right, no precedence beyond that).
  let result = null;
  let joiner = null;
  let i = 0;
  while (i < pattern.length) {
    let value;
    let negate = false;
    if (pattern[i].value === '!') { negate = true; i++; }
    const a = pattern[i];
    if (a.t === 're') { value = new RegExp(a.value).test(fields.line); i++; }
    else {
      const op = pattern[i + 1];
      const b = pattern[i + 2];
      if (!op || op.t !== 'op' || ['&&', '||'].includes(op.value)) {
        // A bare value: true when non-empty / non-zero.
        const v = awkValue(a, fields, nr);
        value = looksNumeric(v) ? Number(v) !== 0 : v !== '';
        i++;
      } else {
        const left = awkValue(a, fields, nr);
        if (op.value === '~' || op.value === '!~') {
          const hit = new RegExp(b.value).test(String(left));
          value = op.value === '~' ? hit : !hit;
        } else {
          const right = awkValue(b, fields, nr);
          const numeric = looksNumeric(left) && looksNumeric(right);
          const l = numeric ? Number(left) : String(left);
          const r = numeric ? Number(right) : String(right);
          value = { '==': l === r, '!=': l !== r, '>': l > r, '<': l < r, '>=': l >= r, '<=': l <= r }[op.value];
        }
        i += 3;
      }
    }
    if (negate) value = !value;
    result = joiner === null ? value : joiner === '&&' ? result && value : result || value;
    if (i < pattern.length) { joiner = pattern[i].value; i++; }
  }
  return result;
}

function awkPrint(action, fields, nr) {
  if (!action || action.length === 0) return fields.line;
  const groups = [[]];
  for (const tok of action) {
    if (tok.value === ',') groups.push([]);
    else groups.at(-1).push(tok);
  }
  return groups.map((g) => g.map((t) => awkValue(t, fields, nr)).join('')).join(' ');
}

// ─── find helpers ───────────────────────────────────────────────────────────

function parsePerm(spec) {
  let mode = 'exact';
  let s = spec;
  if (s.startsWith('-')) { mode = 'all'; s = s.slice(1); }
  else if (s.startsWith('/')) { mode = 'any'; s = s.slice(1); }
  if (/^[0-7]{3,4}$/.test(s)) return { mode, bits: parseInt(s, 8) };
  const sym = s.match(/^([ugoa]*)[+=]([rwxst]+)$/);
  if (!sym) return null;
  return { mode: mode === 'exact' ? 'all' : mode, bits: symbolicBits(sym[1] || 'a', sym[2]) };
}
function symbolicBits(who, perms) {
  let bits = 0;
  const targets = who.includes('a') ? 'ugo' : who;
  for (const p of perms) {
    if (p === 's') { if (targets.includes('u')) bits |= 0o4000; if (targets.includes('g')) bits |= 0o2000; continue; }
    if (p === 't') { bits |= 0o1000; continue; }
    const v = { r: 4, w: 2, x: 1 }[p];
    if (targets.includes('u')) bits |= v << 6;
    if (targets.includes('g')) bits |= v << 3;
    if (targets.includes('o')) bits |= v;
  }
  return bits;
}
const globToRegex = (glob, flags = '') => new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, flags);

// ─── sed ────────────────────────────────────────────────────────────────────

function parseSed(script, extended) {
  const s = script.trim();
  const sub = s.match(/^(?:(\d+)|\/((?:[^/\\]|\\.)*)\/)?s(.)/);
  if (sub) {
    const delim = sub[3];
    const body = s.slice(sub[0].length);
    const parts = [];
    let cur = '';
    for (let i = 0; i < body.length; i++) {
      if (body[i] === '\\' && body[i + 1] === delim) { cur += delim; i++; continue; }
      if (body[i] === delim) { parts.push(cur); cur = ''; continue; }
      cur += body[i];
    }
    parts.push(cur);
    if (parts.length !== 3) throw new Error(`sed: -e expression #1: unterminated \`s' command`);
    const [find, replace, flags] = parts;
    if (!/^[gip]*$/.test(flags)) throw new Error(`sed: -e expression #1: unknown option to \`s'`);
    return {
      kind: 's',
      address: sub[1] ? { line: Number(sub[1]) } : sub[2] !== undefined ? { re: buildRegex(sub[2], { extended }) } : null,
      re: buildRegex(find, { extended, ignoreCase: flags.includes('i'), global: flags.includes('g') }),
      replace: replace.replace(/\$/g, '$$$$').replace(/\\([1-9])/g, '$$$1').replace(/(^|[^\\])&/g, '$1$$&').replace(/\\&/g, '&').replace(/\\n/g, '\n'),
      print: flags.includes('p'),
    };
  }
  const cmd = s.match(/^(?:(\d+)|\/((?:[^/\\]|\\.)*)\/)?([dp])$/);
  if (cmd) {
    return {
      kind: cmd[3],
      address: cmd[1] ? { line: Number(cmd[1]) } : cmd[2] !== undefined ? { re: buildRegex(cmd[2], { extended }) } : null,
    };
  }
  throw new Error('sed: this lab supports s/find/replace/[g], /pattern/d, Nd and with -n, p');
}

// ─── Commands ───────────────────────────────────────────────────────────────

const MAN = {
  awk: 'awk — pick fields out of lines. awk \'{print $1}\'  ·  awk -F: \'$3 == 0 {print $1}\' /etc/passwd  ·  $NF is the last field, $(NF-1) the one before.',
  base64: 'base64 — encode, or decode with -d.  echo aGk= | base64 -d',
  cat: 'cat — print files. -n numbers the lines.',
  cd: 'cd — change directory. cd with no argument goes home; cd - goes back; cd .. goes up.',
  chmod: 'chmod — change permissions. Octal: chmod 640 file (owner rw, group r, others nothing). Symbolic: chmod o-w file, chmod u+x file.',
  chown: 'chown — change owner (root only). chown alice:staff file',
  cp: 'cp — copy a file. cp source destination',
  cut: 'cut — pick columns. cut -d: -f1,7 /etc/passwd',
  find: 'find — search for files. find / -name "*.sh" -type f  ·  find / -perm -4000 2>/dev/null  ·  find /home -user alice  ·  -maxdepth N',
  grep: 'grep — search text. -i ignore case · -v invert · -c count · -n line numbers · -r recurse · -l file names only · -o only the match · -E extended regex · -w whole words',
  head: 'head — first lines. head -n 5 file',
  id: 'id — your user id, group id and groups.',
  kill: 'kill — stop a process by PID. kill 1234  ·  kill -9 1234',
  last: 'last — recent logins.',
  ls: 'ls — list a directory. -l long format · -a include hidden files · -h human sizes · -d the directory itself',
  mkdir: 'mkdir — make a directory. -p makes parents too.',
  mv: 'mv — move or rename.',
  ps: 'ps — processes. ps aux shows every process with its owner, CPU and memory.',
  rm: 'rm — delete. -r for directories, -f to ignore missing files.',
  sed: 'sed — edit text. sed \'s/old/new/g\' file  ·  sed -i edits the file in place  ·  sed \'/pattern/d\' deletes matching lines',
  sha256sum: 'sha256sum — file hashes. sha256sum -c list.txt checks files against a saved list.',
  sort: 'sort — sort lines. -n numeric · -r reverse · -u unique · -k N sort on field N · -t sets the field separator',
  ss: 'ss — sockets. ss -tlnp lists listening TCP ports and (as root) the process behind each.',
  stat: 'stat — a file\'s permissions, owner and times.',
  sudo: 'sudo — run a command as root, if the sudoers file allows it. sudo -l lists what you may run.',
  tail: 'tail — last lines. tail -n 20 file',
  tee: 'tee — copy input to a file and to the screen. -a appends.',
  uniq: 'uniq — collapse repeated adjacent lines. -c counts them. Sort first!',
  wc: 'wc — count. -l lines · -w words · -c bytes',
};

const COMMANDS = {
  pwd: ({ m }) => ok(`${m.cwd}\n`),

  cd({ m, args, user }) {
    let target = args[0];
    if (args.length > 1) return fail('cd: too many arguments', 1, 'bash');
    if (target === undefined || target === '~') target = homeOf(m);
    if (target === '-') {
      if (!m.prevCwd) return fail('cd: OLDPWD not set', 1, 'bash');
      target = m.prevCwd;
    }
    const { abs, node, error } = lookup(m, target, user);
    if (error) return fail(`cd: ${args[0] ?? target}: ${error}`, 1, 'bash');
    if (node.type !== 'dir') return fail(`cd: ${args[0]}: Not a directory`, 1, 'bash');
    if (!can(m, node, 1, user)) return fail(`cd: ${args[0]}: Permission denied`, 1, 'bash');
    m.prevCwd = m.cwd;
    m.cwd = abs;
    return ok(args[0] === '-' ? `${abs}\n` : '');
  },

  ls({ m, args, user, piped }) {
    const { flags, rest } = parseOpts(args);
    const long = flags.has('l');
    const all = flags.has('a');
    const almost = flags.has('A');
    const one = flags.has('1') || piped;
    const targets = rest.length ? rest : ['.'];
    const errors = [];
    const blocks = [];
    const fileEntries = [];
    const dirTargets = [];
    for (const t of targets) {
      const { abs, node, error } = lookup(m, t, user);
      if (error) { errors.push(`ls: cannot access '${t}': ${error}`); continue; }
      if (node.type === 'dir' && !flags.has('d')) dirTargets.push({ t, abs, node });
      else fileEntries.push({ name: t, node });
    }
    const render = (entries) => {
      if (!long) return entries.map((e) => e.name).join(one ? '\n' : '  ');
      const rows = entries.map((e) => [modeString(e.node), e.node.type === 'dir' ? '2' : '1', e.node.owner, e.node.group, flags.has('h') ? human(sizeOf(e.node)) : String(sizeOf(e.node)), e.node.mtime, e.name]);
      const width = (i) => Math.max(...rows.map((r) => r[i].length));
      return rows.map((r) => `${r[0]} ${r[1].padStart(width(1))} ${r[2].padEnd(width(2))} ${r[3].padEnd(width(3))} ${r[4].padStart(width(4))} ${r[5]} ${r[6]}`).join('\n');
    };
    if (fileEntries.length) blocks.push(render(fileEntries));
    for (const { t, abs, node } of dirTargets) {
      if (!can(m, node, 4, user)) { errors.push(`ls: cannot open directory '${t}': Permission denied`); continue; }
      let entries = childrenOf(m, abs).map((p) => ({ name: baseName(p), node: m.fs.get(p) }));
      if (!all && !almost) entries = entries.filter((e) => !e.name.startsWith('.'));
      if (all) entries = [{ name: '.', node }, { name: '..', node: m.fs.get(parentOf(abs)) }, ...entries];
      const header = targets.length > 1 ? `${t}:\n` : '';
      const total = long ? `total ${entries.reduce((s, e) => s + Math.ceil(sizeOf(e.node) / 4096) * 4, 0)}\n` : '';
      const body = entries.length ? render(entries) : '';
      blocks.push(`${header}${total}${body}`.replace(/\n$/, ''));
    }
    const out = blocks.filter((b) => b !== '').join('\n\n');
    return withErrors(out ? `${out}\n` : '', errors, errors.length ? 2 : 0);
  },

  cat({ args, ...ctx }) {
    const { flags, rest } = parseOpts(args);
    const { parts, errors } = gather(ctx, rest, 'cat');
    let text = parts.map((p) => p.content).join('');
    if (flags.has('n')) text = joinOut(toLines(text).map((l, i) => `${String(i + 1).padStart(6)}\t${l}`));
    return withErrors(text, errors, 0);
  },

  less: (ctx) => COMMANDS.cat(ctx),
  more: (ctx) => COMMANDS.cat(ctx),

  echo({ args }) {
    let newline = true;
    let interpret = false;
    const words = [...args];
    while (/^-[neE]+$/.test(words[0] || '')) {
      const f = words.shift();
      if (f.includes('n')) newline = false;
      if (f.includes('e')) interpret = true;
    }
    let text = words.join(' ');
    if (interpret) text = text.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    return ok(text + (newline ? '\n' : ''));
  },

  head: (ctx) => headTail(ctx, 'head'),
  tail: (ctx) => headTail(ctx, 'tail'),

  grep({ args, m, user, stdin }) {
    const { flags, values, rest } = parseOpts(args, 'em', { numericShorthand: false });
    const pattern = values.e ?? rest.shift();
    if (pattern === undefined) return fail('Usage: grep [OPTION]... PATTERNS [FILE]...', 2);
    let re;
    try {
      re = buildRegex(pattern, { extended: flags.has('E'), fixed: flags.has('F'), ignoreCase: flags.has('i'), word: flags.has('w') });
    } catch {
      return fail(`grep: invalid regular expression: ${pattern}`, 2);
    }
    const recursive = flags.has('r') || flags.has('R');
    const errors = [];
    let parts = [];
    if (recursive) {
      const roots = rest.length ? rest : ['.'];
      for (const root of roots) {
        const { abs, error } = lookup(m, root, user);
        if (error) { errors.push(`grep: ${root}: ${error}`); continue; }
        const walk = (path, display) => {
          const n = m.fs.get(path);
          if (n.type === 'file') {
            if (path === '/dev/null') return;
            if (!can(m, n, 4, user)) errors.push(`grep: ${display}: Permission denied`);
            else parts.push({ name: display, content: n.content });
            return;
          }
          if (!can(m, n, 4, user) || !can(m, n, 1, user)) { errors.push(`grep: ${display}: Permission denied`); return; }
          for (const child of childrenOf(m, path)) walk(child, `${display === '/' ? '' : display.replace(/\/$/, '')}/${baseName(child)}`);
        };
        walk(abs, root);
      }
    } else {
      const g = gather({ m, user, stdin }, rest, 'grep');
      parts = g.parts;
      errors.push(...g.errors);
    }
    const showName = !flags.has('h') && (flags.has('H') || recursive || rest.length > 1);
    const out = [];
    let matched = false;
    for (const part of parts) {
      let count = 0;
      const lines = toLines(part.content);
      for (let i = 0; i < lines.length; i++) {
        const hit = re.test(lines[i]) !== flags.has('v');
        if (!hit) continue;
        matched = true;
        count++;
        if (flags.has('c') || flags.has('l') || flags.has('q')) continue;
        const prefix = `${showName ? `${part.name}:` : ''}${flags.has('n') ? `${i + 1}:` : ''}`;
        if (flags.has('o') && !flags.has('v')) {
          const g = new RegExp(re.source, `${re.flags}g`);
          for (const mt of lines[i].matchAll(g)) if (mt[0]) out.push(prefix + mt[0]);
        } else out.push(prefix + lines[i]);
      }
      if (flags.has('l') && count) out.push(part.name);
      if (flags.has('c')) out.push(`${showName ? `${part.name}:` : ''}${count}`);
    }
    if (flags.has('q')) return { out: '', err: '', code: matched ? 0 : 1 };
    const result = withErrors(joinOut(out), flags.has('s') ? [] : errors, matched ? 0 : 1);
    // GNU grep exits 2 whenever a file could not be read, matched or not.
    if (errors.length) result.code = 2;
    return result;
  },

  wc({ args, ...ctx }) {
    const { flags, rest } = parseOpts(args);
    const { parts, errors } = gather(ctx, rest, 'wc');
    const pick = ['l', 'w', 'c'].filter((f) => flags.has(f));
    const which = pick.length ? pick : ['l', 'w', 'c'];
    const count = (text) => ({ l: (text.match(/\n/g) || []).length, w: text.split(/\s+/).filter(Boolean).length, c: new TextEncoder().encode(text).length });
    const rows = parts.map((p) => ({ name: rest.length ? p.name : '', counts: count(p.content) }));
    if (rows.length > 1) rows.push({ name: 'total', counts: rows.reduce((t, r) => ({ l: t.l + r.counts.l, w: t.w + r.counts.w, c: t.c + r.counts.c }), { l: 0, w: 0, c: 0 }) });
    const width = rest.length === 0 && which.length > 1 ? 7 : Math.max(...rows.flatMap((r) => which.map((f) => String(r.counts[f]).length)));
    const out = rows.map((r) => {
      const nums = which.length === 1 && rows.length === 1 ? [String(r.counts[which[0]])] : which.map((f) => String(r.counts[f]).padStart(width));
      return `${nums.join(' ')}${r.name ? ` ${r.name}` : ''}`;
    });
    return withErrors(joinOut(out), errors, 0);
  },

  sort({ args, ...ctx }) {
    const { flags, values, rest } = parseOpts(args, 'kt');
    const { parts, errors } = gather(ctx, rest, 'sort');
    const lines = parts.flatMap((p) => toLines(p.content));
    const sep = values.t;
    let keyFrom = null;
    let keyTo = null;
    if (values.k) {
      const km = values.k.match(/^(\d+)[a-z]*(?:,(\d+)[a-z]*)?$/);
      if (!km) return fail(`sort: invalid number at field start: invalid count at start of '${values.k}'`, 2);
      keyFrom = Number(km[1]);
      keyTo = km[2] ? Number(km[2]) : null;
      if (/n/.test(values.k)) flags.add('n');
      if (/r/.test(values.k)) flags.add('r');
    }
    const keyOf = (line) => {
      if (!keyFrom) return line;
      const fields = sep !== undefined ? line.split(sep) : line.trim().split(/\s+/);
      return fields.slice(keyFrom - 1, keyTo ?? undefined).join(sep ?? ' ');
    };
    const numeric = flags.has('n');
    const cmp = (a, b) => {
      const ka = keyOf(a);
      const kb = keyOf(b);
      let c;
      if (numeric) {
        const na = parseFloat(ka) || 0;
        const nb = parseFloat(kb) || 0;
        c = na - nb;
      } else c = ka < kb ? -1 : ka > kb ? 1 : 0;
      if (c === 0 && !flags.has('u')) c = a < b ? -1 : a > b ? 1 : 0;
      return flags.has('r') ? -c : c;
    };
    let sorted = [...lines].sort(cmp);
    if (flags.has('u')) sorted = sorted.filter((l, i) => i === 0 || cmp(sorted[i - 1], l) !== 0);
    return withErrors(joinOut(sorted), errors, 0);
  },

  uniq({ args, ...ctx }) {
    const { flags, rest } = parseOpts(args);
    const { parts, errors } = gather(ctx, rest.slice(0, 1), 'uniq');
    const lines = parts.flatMap((p) => toLines(p.content));
    const runs = [];
    for (const l of lines) {
      const same = runs.length && (flags.has('i') ? runs.at(-1).line.toLowerCase() === l.toLowerCase() : runs.at(-1).line === l);
      if (same) runs.at(-1).n++;
      else runs.push({ line: l, n: 1 });
    }
    const kept = runs.filter((r) => (flags.has('d') ? r.n > 1 : flags.has('u') ? r.n === 1 : true));
    return withErrors(joinOut(kept.map((r) => (flags.has('c') ? `${String(r.n).padStart(7)} ${r.line}` : r.line))), errors, 0);
  },

  cut({ args, ...ctx }) {
    const { flags, values, rest } = parseOpts(args, 'dfc');
    if (!values.f && !values.c) return fail('cut: you must specify a list of bytes, characters, or fields', 1);
    const list = (spec, max) => {
      const picks = new Set();
      for (const part of spec.split(',')) {
        const r = part.match(/^(\d*)-(\d*)$/);
        if (r) { for (let i = Number(r[1] || 1); i <= Number(r[2] || max); i++) picks.add(i); }
        else if (/^\d+$/.test(part)) picks.add(Number(part));
      }
      return [...picks].sort((a, b) => a - b);
    };
    const { parts, errors } = gather(ctx, rest, 'cut');
    const delim = values.d ?? '\t';
    const out = parts.flatMap((p) => toLines(p.content)).flatMap((line) => {
      if (values.c) return [list(values.c, line.length).map((i) => line[i - 1] ?? '').join('')];
      if (!line.includes(delim)) return flags.has('s') ? [] : [line];
      const fields = line.split(delim);
      return [list(values.f, fields.length).map((i) => fields[i - 1]).filter((f) => f !== undefined).join(delim)];
    });
    return withErrors(joinOut(out), errors, 0);
  },

  awk({ args, ...ctx }) {
    const { values, rest } = parseOpts(args, 'F');
    const src = rest.shift();
    if (src === undefined) return fail("usage: awk [-F fs] 'program' [file ...]", 2);
    let program;
    try { program = awkProgram(src); } catch (e) { return fail(e.message, 2); }
    const { parts, errors } = gather(ctx, rest, 'awk');
    const fs = values.F === '\\t' ? '\t' : values.F;
    const out = [];
    let nr = 0;
    for (const line of parts.flatMap((p) => toLines(p.content))) {
      nr++;
      const fields = fs !== undefined && fs !== ' ' ? line.split(fs) : line.trim().split(/\s+/).filter(Boolean);
      fields.line = line;
      try {
        if (awkMatches(program.pattern, fields, nr)) out.push(awkPrint(program.action, fields, nr));
      } catch {
        return fail('awk: invalid regular expression in program', 2);
      }
    }
    return withErrors(joinOut(out), errors, 0);
  },

  find({ m, args, user }) {
    const starts = [];
    let i = 0;
    while (i < args.length && !args[i].startsWith('-') && args[i] !== '!' && args[i] !== '(') starts.push(args[i++]);
    if (starts.length === 0) starts.push('.');
    const tests = [];
    let maxDepth = Infinity;
    let minDepth = 0;
    let negate = false;
    while (i < args.length) {
      const a = args[i++];
      const val = args[i];
      if (a === '!' || a === '-not') { negate = true; continue; }
      const need = () => { if (val === undefined) throw new Error(`find: missing argument to \`${a}'`); i++; return val; };
      let test;
      try {
        if (a === '-name' || a === '-iname') { const re = globToRegex(need(), a === '-iname' ? 'i' : ''); test = (p) => re.test(baseName(p.path)); }
        else if (a === '-path') { const re = globToRegex(need()); test = (p) => re.test(p.display); }
        else if (a === '-type') { const t = need(); if (!['f', 'd'].includes(t)) throw new Error(`find: this lab supports -type f and -type d`); test = (p) => (t === 'd') === (p.node.type === 'dir'); }
        else if (a === '-user') { const u = need(); test = (p) => p.node.owner === u; }
        else if (a === '-group') { const g = need(); test = (p) => p.node.group === g; }
        else if (a === '-perm') {
          const spec = parsePerm(need());
          if (!spec) throw new Error(`find: invalid mode \`${val}'`);
          test = (p) => {
            const mode = p.node.mode & 0o7777;
            if (spec.mode === 'all') return (mode & spec.bits) === spec.bits;
            if (spec.mode === 'any') return (mode & spec.bits) !== 0;
            return mode === spec.bits;
          };
        } else if (a === '-empty') test = (p) => (p.node.type === 'dir' ? childrenOf(m, p.path).length === 0 : p.node.content === '');
        else if (a === '-maxdepth') { maxDepth = Number(need()); continue; }
        else if (a === '-mindepth') { minDepth = Number(need()); continue; }
        else if (a === '-print') continue;
        else if (a === '-exec' || a === '-execdir' || a === '-delete') throw new Error(`find: ${a} isn't supported in this lab. Pipe the paths into another command, or run it on each path yourself.`);
        else throw new Error(`find: unknown predicate \`${a}'`);
      } catch (e) {
        return fail(e.message, 1);
      }
      tests.push(negate ? (p) => !test(p) : test);
      negate = false;
    }
    const out = [];
    const errors = [];
    for (const start of starts) {
      const { abs, node, error } = lookup(m, start, user);
      if (error) { errors.push(`find: '${start}': ${error}`); continue; }
      const walk = (path, display, n, depth) => {
        if (depth >= minDepth && tests.every((t) => t({ path, display, node: n }))) out.push(display);
        if (n.type !== 'dir' || depth >= maxDepth) return;
        if (!can(m, n, 4, user) || !can(m, n, 1, user)) { errors.push(`find: '${display}': Permission denied`); return; }
        for (const child of childrenOf(m, path)) walk(child, `${display === '/' ? '' : display.replace(/\/$/, '')}/${baseName(child)}`, m.fs.get(child), depth + 1);
      };
      walk(abs, start, node, 0);
    }
    return withErrors(joinOut(out), errors, 0);
  },

  chmod({ m, args, user }) {
    const [modeArg, ...files] = args.filter((a) => a !== '-R' && a !== '-v');
    if (!modeArg || files.length === 0) return fail(`chmod: missing operand`, 1);
    const errors = [];
    for (const f of files) {
      const { node, error } = lookup(m, f, user);
      if (error) { errors.push(`chmod: cannot access '${f}': ${error}`); continue; }
      if (user !== 'root' && node.owner !== user) { errors.push(`chmod: changing permissions of '${f}': Operation not permitted`); continue; }
      const next = applyMode(node.mode, modeArg);
      if (next === null) return fail(`chmod: invalid mode: '${modeArg}'`, 1);
      node.mode = next;
    }
    return withErrors('', errors, 0);
  },

  chown({ m, args, user }) {
    const { rest } = parseOpts(args);
    const [spec, ...files] = rest;
    if (!spec || files.length === 0) return fail('chown: missing operand', 1);
    const [owner, group] = spec.split(':');
    if (owner && !m.users[owner]) return fail(`chown: invalid user: '${spec}'`, 1);
    const errors = [];
    for (const f of files) {
      const { node, error } = lookup(m, f, user);
      if (error) { errors.push(`chown: cannot access '${f}': ${error}`); continue; }
      if (user !== 'root') { errors.push(`chown: changing ownership of '${f}': Operation not permitted`); continue; }
      if (owner) node.owner = owner;
      if (group) node.group = group;
    }
    return withErrors('', errors, 0);
  },

  touch({ m, args, user }) {
    const { rest } = parseOpts(args);
    if (!rest.length) return fail('touch: missing file operand', 1);
    const errors = [];
    for (const f of rest) {
      const { node } = lookup(m, f, user);
      if (node) {
        if (user !== 'root' && node.owner !== user && !can(m, node, 2, user)) errors.push(`touch: cannot touch '${f}': Permission denied`);
        else node.mtime = m.now;
        continue;
      }
      const problem = writeFile(m, f, '', { user, cmd: 'touch' });
      if (problem) errors.push(problem.replace(/^touch: (.*): (.*)$/, "touch: cannot touch '$1': $2"));
    }
    return withErrors('', errors, 0);
  },

  mkdir({ m, args, user }) {
    const { flags, rest } = parseOpts(args);
    if (!rest.length) return fail('mkdir: missing operand', 1);
    const errors = [];
    for (const d of rest) {
      const abs = resolvePath(m, d);
      const chain = flags.has('p') ? abs.split('/').filter(Boolean).map((_, i, a) => `/${a.slice(0, i + 1).join('/')}`) : [abs];
      for (const path of chain) {
        if (m.fs.has(path)) {
          if (!flags.has('p')) errors.push(`mkdir: cannot create directory '${d}': File exists`);
          continue;
        }
        const parent = lookup(m, parentOf(path), user);
        if (parent.error) { errors.push(`mkdir: cannot create directory '${d}': No such file or directory`); break; }
        if (!can(m, parent.node, 2, user) || !can(m, parent.node, 1, user)) { errors.push(`mkdir: cannot create directory '${d}': Permission denied`); break; }
        m.fs.set(path, { type: 'dir', owner: user, group: user === 'root' ? 'root' : primaryGroup(user, m.users[user]), mode: 0o755, mtime: m.now });
      }
    }
    return withErrors('', errors, 0);
  },

  rm({ m, args, user }) {
    const { flags, rest } = parseOpts(args);
    if (!rest.length) return fail('rm: missing operand', 1);
    const errors = [];
    for (const f of rest) {
      const { abs, node, error } = lookup(m, f, user);
      if (error) { if (!flags.has('f')) errors.push(`rm: cannot remove '${f}': ${error}`); continue; }
      if (abs === '/') { errors.push("rm: it is dangerous to operate recursively on '/'"); continue; }
      if (node.type === 'dir' && !flags.has('r') && !flags.has('R')) { errors.push(`rm: cannot remove '${f}': Is a directory`); continue; }
      if (!canChangeEntry(m, abs, user)) { errors.push(`rm: cannot remove '${f}': ${(m.fs.get(parentOf(abs)).mode & 0o1000) ? 'Operation not permitted' : 'Permission denied'}`); continue; }
      for (const path of [...m.fs.keys()]) if (path === abs || path.startsWith(`${abs}/`)) m.fs.delete(path);
      if (m.cwd === abs || m.cwd.startsWith(`${abs}/`)) m.cwd = parentOf(abs);
    }
    return withErrors('', errors, 0);
  },

  cp({ m, args, user }) {
    const { flags, rest } = parseOpts(args);
    if (flags.has('r') || flags.has('R')) return fail('cp: copying directories isn\'t supported in this lab; copy files one at a time.', 1);
    if (rest.length < 2) return fail(`cp: missing destination file operand after '${rest[0] ?? ''}'`, 1);
    const dest = rest.pop();
    const destNode = lookup(m, dest, user).node;
    if (rest.length > 1 && destNode?.type !== 'dir') return fail(`cp: target '${dest}' is not a directory`, 1);
    const errors = [];
    for (const src of rest) {
      const r = readFile(m, src, user, 'cp');
      if (r.error) { errors.push(r.error.replace(/^cp: (.*): (.*)$/, "cp: cannot stat '$1': $2").replace(/cannot stat '(.*)': Permission denied/, "cannot open '$1' for reading: Permission denied")); continue; }
      const target = destNode?.type === 'dir' ? `${resolvePath(m, dest)}/${baseName(r.abs)}` : dest;
      const existed = Boolean(lookup(m, target, user).node);
      const problem = writeFile(m, target, r.content, { user, cmd: 'cp' });
      if (problem) { errors.push(problem.replace(/^cp: (.*): (.*)$/, "cp: cannot create regular file '$1': $2")); continue; }
      if (!existed) m.fs.get(resolvePath(m, target)).mode = r.node.mode & 0o777;
    }
    return withErrors('', errors, 0);
  },

  mv({ m, args, user }) {
    const { rest } = parseOpts(args);
    if (rest.length !== 2) return fail('mv: this lab moves one file or directory at a time: mv source destination', 1);
    const [src, dest] = rest;
    const s = lookup(m, src, user);
    if (s.error) return fail(`mv: cannot stat '${src}': ${s.error}`, 1);
    const d = lookup(m, dest, user).node;
    const target = d?.type === 'dir' ? `${resolvePath(m, dest)}/${baseName(s.abs)}` : resolvePath(m, dest);
    if (!canChangeEntry(m, s.abs, user)) return fail(`mv: cannot move '${src}': Permission denied`, 1);
    const tp = lookup(m, parentOf(target), user).node;
    if (!tp || !can(m, tp, 2, user) || !can(m, tp, 1, user)) return fail(`mv: cannot move '${src}' to '${dest}': Permission denied`, 1);
    for (const path of [...m.fs.keys()]) {
      if (path === s.abs || path.startsWith(`${s.abs}/`)) {
        const node = m.fs.get(path);
        m.fs.delete(path);
        m.fs.set(target + path.slice(s.abs.length), node);
      }
    }
    return ok();
  },

  whoami: ({ user }) => ok(`${user}\n`),
  id({ m, args, user }) {
    const who = args.find((a) => !a.startsWith('-')) || user;
    if (!m.users[who]) return fail(`id: '${who}': no such user`, 1);
    const groups = groupsOf(m, who).map((g) => `${gidOf(m, g)}(${g})`);
    const u = m.users[who];
    return ok(`uid=${u.uid}(${who}) gid=${gidOf(m, groupsOf(m, who)[0])}(${groupsOf(m, who)[0]}) groups=${groups.join(',')}\n`);
  },
  groups: ({ m, args, user }) => {
    const who = args[0] || user;
    if (!m.users[who]) return fail(`groups: '${who}': no such user`, 1);
    return ok(`${args[0] ? `${who} : ` : ''}${groupsOf(m, who).join(' ')}\n`);
  },
  hostname: ({ m }) => ok(`${m.hostname}\n`),
  uname: ({ m, args }) => ok(args.includes('-a') ? `Linux ${m.hostname} 6.8.0-49-generic #49-Ubuntu SMP PREEMPT_DYNAMIC x86_64 x86_64 x86_64 GNU/Linux\n` : 'Linux\n'),
  date: ({ m }) => ok(`${m.date}\n`),
  env: ({ m }) => ok(joinOut(Object.entries(envOf(m)).map(([k, v]) => `${k}=${v}`))),
  export: () => ok(),

  ps({ m, args, user }) {
    const full = args.some((a) => /a|e|x/.test(a));
    const shellPid = 4100;
    const own = [
      { pid: shellPid, user, cpu: 0, mem: 0.1, cmd: '-bash', tty: 'pts/0', stat: 'Ss', start: '09:30', time: '0:00' },
      { pid: shellPid + 77, user, cpu: 0, mem: 0.0, cmd: `ps ${args.join(' ')}`.trim(), tty: 'pts/0', stat: 'R+', start: '09:41', time: '0:00' },
    ];
    if (!full) return ok(joinOut(['    PID TTY          TIME CMD', ...own.map((p) => `${String(p.pid).padStart(7)} pts/0    00:00:00 ${p.cmd.split(' ')[0].replace(/^-/, '')}`)]));
    const all = [...m.processes, ...own].sort((a, b) => a.pid - b.pid);
    if (args.some((a) => a.includes('-ef') || a === '-e' || a === '-f')) {
      return ok(joinOut(['UID          PID    PPID  C STIME TTY          TIME CMD', ...all.map((p) => `${p.user.padEnd(8).slice(0, 8)} ${String(p.pid).padStart(7)} ${String(p.ppid ?? 1).padStart(7)} ${String(Math.round(p.cpu)).padStart(2)} ${p.start.padEnd(5)} ${(p.tty || '?').padEnd(8)} 00:${String(p.time).padStart(5, '0')} ${p.cmd}`)]));
    }
    return ok(joinOut([
      'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND',
      ...all.map((p) => `${p.user.padEnd(8).slice(0, 8)} ${String(p.pid).padStart(7)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${String(Math.round(4000 + p.mem * 80000)).padStart(6)} ${String(Math.round(1000 + p.mem * 40000)).padStart(5)} ${(p.tty || '?').padEnd(8)} ${(p.stat || 'S').padEnd(4)} ${p.start.padStart(5)} ${String(p.time).padStart(6)} ${p.cmd}`),
    ]));
  },

  kill({ m, args, user }) {
    const pids = args.filter((a) => /^\d+$/.test(a));
    if (!pids.length) return fail('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid', 2, 'bash');
    const errors = [];
    for (const pid of pids) {
      const p = m.processes.find((x) => String(x.pid) === pid);
      if (!p) { errors.push(`bash: kill: (${pid}) - No such process`); continue; }
      if (user !== 'root' && p.user !== user) { errors.push(`bash: kill: (${pid}) - Operation not permitted`); continue; }
      m.processes = m.processes.filter((x) => x !== p);
    }
    return withErrors('', errors, 0);
  },

  sudo(ctx) {
    const { m, args, user } = ctx;
    const rules = m.sudoers[user];
    if (user === 'root') return execArgv(m, args.filter((a) => a !== '-n'), ctx);
    if (args[0] === '-l') {
      if (!rules || !rules.length) return fail(`Sorry, user ${user} may not run sudo on ${m.hostname}.`, 1);
      return ok(`Matching Defaults entries for ${user} on ${m.hostname}:\n    env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin\\:/sbin\\:/bin\n\nUser ${user} may run the following commands on ${m.hostname}:\n${rules.map((r) => `    (root) NOPASSWD: ${r}`).join('\n')}\n`);
    }
    if (!rules || !rules.length) return fail(`${user} is not in the sudoers file.  This incident will be reported.`, 1);
    let rest = args;
    if (['-i', '-s'].includes(rest[0]) || (['su', 'bash', 'sh'].includes(rest[0]) && rest.length <= 2)) {
      if (!rules.includes('ALL')) return fail(`Sorry, user ${user} is not allowed to execute '/bin/bash' as root on ${m.hostname}.`, 1);
      m.userStack.push({ user: m.user, cwd: m.cwd });
      m.user = 'root';
      m.cwd = '/root';
      return ok();
    }
    rest = rest.filter((a, i) => !(i === 0 && a === '-n'));
    if (!rest.length) return fail('usage: sudo -l | sudo command', 1);
    let [name, ...cmdArgs] = rest;
    if (name.startsWith('/') && PROGRAMS.includes(baseName(name))) name = baseName(name);
    if (BUILTINS.has(name)) return fail(`sudo: ${name}: command not found`, 1);
    const path = PROGRAMS.includes(name) ? `/usr/bin/${name}` : name;
    const line = [path, ...cmdArgs].join(' ');
    const allowed = rules.some((rule) => rule === 'ALL' || globToRegex(rule).test(line));
    if (!allowed) return fail(`Sorry, user ${user} is not allowed to execute '${line}' as root on ${m.hostname}.`, 1);
    return execArgv(m, [name, ...cmdArgs], { ...ctx, user: 'root' });
  },

  su: () => fail('su: Authentication failure (this lab has no passwords — use sudo if you are allowed to)', 1),
  passwd: () => fail('passwd: changing passwords is switched off in this lab.', 1),
  mount: () => fail('mount: only root can do that.', 1),

  exit({ m }) {
    const prev = m.userStack.pop();
    if (prev) { m.user = prev.user; m.cwd = prev.cwd; return ok('logout\n'); }
    return fail('There is nowhere to exit to: this is the lab machine. Use "Reset machine" to start again.', 0);
  },
  logout: (ctx) => COMMANDS.exit(ctx),

  history: ({ m }) => ok(joinOut(m.history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`))),
  clear: () => ({ out: '', err: '', code: 0, clear: true }),

  help: () => ok(`Commands in this lab:\n  ${[...Object.keys(COMMANDS)].filter((c) => !['less', 'more', 'logout', 'export', 'su', 'passwd', 'mount'].includes(c)).sort().join('  ')}\nPipes (|), redirects (> >> 2>/dev/null), && and ; work as in bash.\nman <command> gives a one-line reminder. Tab completes file names; ↑ and ↓ recall earlier commands.\n`),
  man({ args }) {
    if (!args[0]) return fail('What manual page do you want?\nFor example, try \'man ls\'.', 1);
    return MAN[args[0]] ? ok(`${MAN[args[0]]}\n`) : fail(`No manual entry for ${args[0]}`, 16);
  },
  which({ args }) {
    const found = args.filter((a) => PROGRAMS.includes(a)).map((a) => `/usr/bin/${a}`);
    return { out: joinOut(found), err: '', code: found.length === args.length ? 0 : 1 };
  },

  ss: (ctx) => sockets(ctx),
  netstat: (ctx) => sockets(ctx),

  last: ({ m }) => ok(m.lastText ? (m.lastText.endsWith('\n') ? m.lastText : `${m.lastText}\n`) : '\nwtmp begins Sun Dec  1 08:00:00 2026\n'),

  base64({ args, ...ctx }) {
    const { flags, rest } = parseOpts(args);
    const { parts, errors } = gather(ctx, rest, 'base64');
    const text = parts.map((p) => p.content).join('');
    if (flags.has('d') || flags.has('--decode')) {
      try {
        const binary = atob(text.replace(/\s+/g, ''));
        return withErrors(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))), errors, 0);
      } catch {
        return fail('base64: invalid input', 1);
      }
    }
    const bytes = new TextEncoder().encode(text);
    const encoded = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
    return withErrors(`${encoded.match(/.{1,76}/g)?.join('\n') ?? ''}\n`, errors, 0);
  },

  sha256sum({ m, args, user, stdin }) {
    const { flags, rest } = parseOpts(args);
    if (flags.has('c')) {
      const list = gather({ m, user, stdin }, rest, 'sha256sum');
      if (list.errors.length) return withErrors('', list.errors, 1);
      const out = [];
      const errors = [];
      let bad = 0;
      for (const line of list.parts.flatMap((p) => toLines(p.content))) {
        const mt = line.match(/^([0-9a-f]{64})\s+\*?(.+)$/);
        if (!mt) continue;
        const r = readFile(m, mt[2], user, 'sha256sum');
        if (r.error) { errors.push(r.error); out.push(`${mt[2]}: FAILED open or read`); bad++; continue; }
        const good = sha256Hex(r.content) === mt[1];
        if (!good) bad++;
        out.push(`${mt[2]}: ${good ? 'OK' : 'FAILED'}`);
      }
      if (bad) errors.push(`sha256sum: WARNING: ${bad} computed checksum${bad === 1 ? '' : 's'} did NOT match`);
      return withErrors(joinOut(out), errors, bad ? 1 : 0);
    }
    const { parts, errors } = gather({ m, user, stdin }, rest, 'sha256sum');
    return withErrors(joinOut(parts.map((p) => `${sha256Hex(p.content)}  ${rest.length ? p.name : '-'}`)), errors, 0);
  },

  sed({ m, args, user, stdin }) {
    const { flags, values, rest } = parseOpts(args, 'e');
    const script = values.e ?? rest.shift();
    if (script === undefined) return fail('Usage: sed [OPTION]... {script} [input-file]...', 1);
    let cmd;
    try { cmd = parseSed(script, flags.has('E') || flags.has('r')); } catch (e) { return fail(e.message, 1); }
    const transform = (text) => {
      const out = [];
      toLines(text).forEach((line, i) => {
        const inAddress = !cmd.address || (cmd.address.line ? cmd.address.line === i + 1 : cmd.address.re.test(line));
        if (cmd.kind === 'd') { if (!inAddress) out.push(line); return; }
        if (cmd.kind === 'p') { if (!flags.has('n')) out.push(line); if (inAddress) out.push(line); return; }
        let next = line;
        if (inAddress) {
          cmd.re.lastIndex = 0;
          const changed = cmd.re.test(line);
          cmd.re.lastIndex = 0;
          next = line.replace(cmd.re, cmd.replace);
          if (!flags.has('n')) out.push(next);
          if (changed && cmd.print) out.push(next);
          return;
        }
        if (!flags.has('n')) out.push(next);
      });
      return joinOut(out);
    };
    if (flags.has('i')) {
      if (!rest.length) return fail('sed: no input files', 1);
      const errors = [];
      for (const f of rest) {
        const r = readFile(m, f, user, 'sed');
        if (r.error) { errors.push(r.error.replace(/^sed: (.*): (.*)$/, "sed: can't read $1: $2")); continue; }
        if (!can(m, r.node, 2, user) || !canChangeEntry(m, r.abs, user)) { errors.push(`sed: couldn't open temporary file ${parentOf(r.abs)}/sedXXXXXX: Permission denied`); continue; }
        r.node.content = transform(r.content);
        r.node.mtime = m.now;
      }
      return withErrors('', errors, 0);
    }
    const { parts, errors } = gather({ m, user, stdin }, rest, 'sed');
    return withErrors(parts.map((p) => transform(p.content)).join(''), errors.map((e) => e.replace(/^sed: (.*): (.*)$/, "sed: can't read $1: $2")), 0);
  },

  stat({ m, args, user }) {
    const files = args.filter((a) => !a.startsWith('-'));
    if (!files.length) return fail('stat: missing operand', 1);
    const out = [];
    const errors = [];
    for (const f of files) {
      const { node, error } = lookup(m, f, user);
      if (error) { errors.push(`stat: cannot statx '${f}': ${error}`); continue; }
      const uid = m.users[node.owner]?.uid ?? 0;
      out.push(
        `  File: ${f}`,
        `  Size: ${sizeOf(node)}\tBlocks: ${Math.ceil(sizeOf(node) / 512)}\tIO Block: 4096   ${node.type === 'dir' ? 'directory' : sizeOf(node) ? 'regular file' : 'regular empty file'}`,
        `Access: (${(node.mode & 0o7777).toString(8).padStart(4, '0')}/${modeString(node)})  Uid: (${String(uid).padStart(5)}/${node.owner.padStart(8)})   Gid: (${String(gidOf(m, node.group)).padStart(5)}/${node.group.padStart(8)})`,
        `Modify: ${node.mtime}`,
      );
    }
    return withErrors(joinOut(out), errors, 0);
  },

  tee({ m, args, user, stdin }) {
    const { flags, rest } = parseOpts(args);
    const errors = [];
    for (const f of rest) {
      const problem = writeFile(m, f, stdin ?? '', { append: flags.has('a'), user, cmd: 'tee' });
      if (problem) errors.push(problem);
    }
    return withErrors(stdin ?? '', errors, 0);
  },
};

function headTail({ args, m, user, stdin }, which) {
  const { flags, values, rest } = parseOpts(args, 'nc', { numericShorthand: true });
  const { parts, errors } = gather({ m, user, stdin }, rest, which);
  const raw = values.n ?? '10';
  const fromStart = which === 'tail' && raw.startsWith('+');
  const n = Math.abs(parseInt(raw, 10));
  if (Number.isNaN(n)) return fail(`${which}: invalid number of lines: '${raw}'`, 1);
  const blocks = parts.map((p) => {
    const lines = toLines(p.content);
    const picked = which === 'head' ? lines.slice(0, n) : fromStart ? lines.slice(n - 1) : lines.slice(Math.max(0, lines.length - n));
    return (parts.length > 1 ? `==> ${p.name} <==\n` : '') + joinOut(picked);
  });
  const note = which === 'tail' && flags.has('f') ? 'tail: following a file live isn\'t possible in this lab; showing the last lines instead.' : null;
  return withErrors(blocks.join(parts.length > 1 ? '\n' : ''), note ? [...errors, note] : errors, 0);
}

function sockets({ m, user }) {
  const rows = m.listening.map((l) => {
    const proc = m.processes.find((p) => p.pid === l.pid);
    const shown = user === 'root' || proc?.user === user;
    return `LISTEN 0      ${l.proto === 'udp' ? '0' : '4096'}   ${l.local.padEnd(20)} ${(l.local.includes('[') ? '[::]:*' : '0.0.0.0:*').padEnd(14)} ${shown && proc ? `users:(("${l.name}",pid=${l.pid},fd=3))` : ''}`.trimEnd();
  });
  const note = user === 'root' ? [] : ['(Not running as root: process names are only shown for your own processes.)'];
  return { out: joinOut(['State  Recv-Q Send-Q Local Address:Port    Peer Address:Port Process', ...rows]), err: note.length ? `${note[0]}\n` : '', code: 0 };
}

function applyMode(current, spec) {
  if (/^[0-7]{1,4}$/.test(spec)) return parseInt(spec, 8);
  let mode = current & 0o7777;
  for (const clause of spec.split(',')) {
    const mt = clause.match(/^([ugoa]*)([+\-=])([rwxst]*)$/);
    if (!mt) return null;
    const who = mt[1] || 'a';
    const bits = symbolicBits(who, mt[3]);
    if (mt[2] === '+') mode |= bits;
    else if (mt[2] === '-') mode &= ~bits;
    else {
      const targets = who.includes('a') ? 'ugo' : who;
      let clearMask = 0;
      if (targets.includes('u')) clearMask |= 0o4700;
      if (targets.includes('g')) clearMask |= 0o2070;
      if (targets.includes('o')) clearMask |= 0o1007;
      mode = (mode & ~clearMask) | bits;
    }
  }
  return mode;
}

// ─── Tab completion ─────────────────────────────────────────────────────────

/** Complete the last word of `line`. Returns { line, options }. */
export function completeLine(m, line) {
  const match = line.match(/(^|[\s|;&<>])([^\s|;&<>]*)$/);
  const word = match ? match[2] : '';
  const before = line.slice(0, line.length - word.length);
  const isCommand = /^\s*(sudo\s+)?$/.test(before) || /[|;&]\s*(sudo\s+)?$/.test(before);
  let candidates;
  if (isCommand && !word.includes('/')) {
    candidates = [...new Set([...Object.keys(COMMANDS), ...BUILTINS])].filter((c) => c.startsWith(word)).sort().map((c) => ({ text: c, dir: false }));
  } else {
    const slash = word.lastIndexOf('/');
    const dirPart = slash === -1 ? '' : word.slice(0, slash + 1);
    const prefix = word.slice(slash + 1);
    const dirAbs = resolvePath(m, dirPart.replace(/^~/, homeOf(m)) || '.');
    const dirNode = lookup(m, dirAbs, m.user).node;
    if (!dirNode || dirNode.type !== 'dir' || !can(m, dirNode, 4)) return { line, options: [] };
    candidates = childrenOf(m, dirAbs)
      .map((p) => ({ name: baseName(p), node: m.fs.get(p) }))
      .filter((e) => e.name.startsWith(prefix) && (prefix.startsWith('.') || !e.name.startsWith('.')))
      .map((e) => ({ text: dirPart + e.name, dir: e.node.type === 'dir', label: e.name + (e.node.type === 'dir' ? '/' : '') }));
  }
  if (candidates.length === 0) return { line, options: [] };
  if (candidates.length === 1) {
    const c = candidates[0];
    return { line: before + c.text + (c.dir ? '/' : ' '), options: [] };
  }
  let common = candidates[0].text;
  for (const c of candidates) while (!c.text.startsWith(common)) common = common.slice(0, -1);
  return { line: before + (common.length > word.length ? common : word), options: candidates.map((c) => c.label || c.text) };
}

/** Read a file as root, for lab checks. Returns null when it does not exist. */
export function fileContent(m, path) {
  const node = m.fs.get(path);
  return node && node.type === 'file' ? node.content : null;
}

export const SUPPORTED_COMMANDS = Object.keys(COMMANDS);
