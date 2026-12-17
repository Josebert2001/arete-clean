// The six missions inside the Linux Lab image (public/linux-lab/arete-lab.bin,
// built by tools/linux-lab/build.sh from tools/linux-lab/rootfs-overlay/).
// Only the SHA-256 of each trimmed, case-sensitive answer is here, the same
// way security rooms store flags. Mission ids are stored in progress
// (`linux-lab-v1`), so add new ones, never rename.
//
// If you change an answer inside the image, change its hash here too:
// linuxLab.test.js checks every hash against the files in rootfs-overlay/.

export const LINUX_LAB_PROGRESS_KEY = 'linux-lab-v1';

export const LINUX_LAB_MISSIONS = [
  {
    id: 'hidden-files',
    title: 'Hidden files',
    skill: 'ls -a',
    brief: 'In missions/01-hidden, the answer is in a file that plain ls does not show.',
    hint: 'Files whose names start with a dot are hidden. ls -a shows them; cat prints one.',
    answerHash: 'c00b18202fdaff9b9b7502d02612c291613a4180e355bc5d56ffbc58714e33a7',
  },
  {
    id: 'find-backup',
    title: 'Find a file',
    skill: 'find',
    brief: 'Someone left a backup file ending in .bak somewhere on the machine. The answer is inside it.',
    hint: 'find / -name "*.bak" 2>/dev/null searches everywhere and hides the "permission denied" noise.',
    answerHash: 'a08f86930b162037ce0b12c5289511397a24c28e143c76ddba32274fd4220c67',
  },
  {
    id: 'auth-log',
    title: 'Read the logs',
    skill: 'grep, sort, uniq',
    brief: 'missions/03-logs/auth.log records SSH logins. Which IP address has the most failed password attempts? Type the IP.',
    hint: 'grep Failed auth.log | grep -o "from [0-9.]*" | sort | uniq -c | sort -rn | head',
    answerHash: '66f7f18e40b7e46461fd304bba7ea4459128372316ce79cc6691f3d1f454bb78',
  },
  {
    id: 'permissions',
    title: 'Permissions',
    skill: 'chmod',
    brief: 'missions/04-permissions/run-me.sh is yours, but nobody can read or run it. Fix that, then run it.',
    hint: 'ls -l shows ---------- for no permissions. chmod 700 run-me.sh gives you read, write and run; then ./run-me.sh',
    answerHash: '4c74b345f9afb82a5330dba8e916478035ab2803c261c0402945b328f579cdb3',
  },
  {
    id: 'base64',
    title: 'Encoding is not encryption',
    skill: 'base64',
    brief: 'missions/05-encoded/message.txt is only encoded. Decode it.',
    hint: 'base64 -d message.txt',
    answerHash: '2a25fdfcbdf7bb0be705b1c4742e5e07fb2e556291cf2653a9dcc002fb1d2a86',
  },
  {
    id: 'integrity',
    title: 'Spot the tampered download',
    skill: 'sha256sum',
    brief: 'missions/06-integrity holds three downloads and the checksums the vendor published. Which file was tampered with? Type its file name.',
    hint: 'Inside the folder, sha256sum -c SHA256SUMS checks every file against its published checksum.',
    answerHash: 'bbcbdca65d8b954f2bf8d2d9e2dfc43e909d8e9ddd23d9922bf8d99f5eb5a778',
  },
];

export async function sha256Hex(text) {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// true = right, false = wrong, null = this browser cannot check (no Web Crypto).
export async function checkMissionAnswer(mission, answer) {
  const hash = await sha256Hex(String(answer).trim());
  if (hash === null) return null;
  return hash === mission.answerHash;
}
