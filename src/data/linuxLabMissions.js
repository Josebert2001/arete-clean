// The missions inside the Linux Lab image (public/linux-lab/arete-lab.bin,
// built by tools/linux-lab/build.sh from tools/linux-lab/rootfs-overlay/).
// Only the SHA-256 of each trimmed, case-sensitive answer is here, the same
// way security rooms store flags. Mission ids are stored in progress
// (`linux-lab-v1`), so add new ones, never rename.
//
// If you change an answer inside the image, change its hash here too:
// linuxLab.test.js checks every hash against the files in rootfs-overlay/.

export const LINUX_LAB_PROGRESS_KEY = 'linux-lab-v1';

// Short paths the missions are grouped into on the page. Order is teaching
// order; a mission's `path` names one of these ids.
export const LINUX_LAB_PATHS = [
  { id: 'files', title: 'Find your way around files' },
  { id: 'permissions', title: 'Users and permissions' },
  { id: 'logs', title: 'Read the logs' },
  { id: 'system', title: 'What the machine is doing' },
  { id: 'encoding', title: 'Encoding and hashes' },
];

export const LINUX_LAB_MISSIONS = [
  {
    id: 'hidden-files',
    path: 'files',
    title: 'Hidden files',
    skill: 'ls -a',
    brief: 'In missions/01-hidden, the answer is in a file that plain ls does not show.',
    hint: 'Files whose names start with a dot are hidden. ls -a shows them; cat prints one.',
    answerHash: 'c00b18202fdaff9b9b7502d02612c291613a4180e355bc5d56ffbc58714e33a7',
  },
  {
    id: 'find-backup',
    path: 'files',
    title: 'Find a file',
    skill: 'find',
    brief: 'Someone left a backup file ending in .bak somewhere on the machine. The answer is inside it.',
    hint: 'find / -name "*.bak" 2>/dev/null searches everywhere and hides the "permission denied" noise.',
    answerHash: 'a08f86930b162037ce0b12c5289511397a24c28e143c76ddba32274fd4220c67',
  },
  {
    id: 'auth-log',
    path: 'logs',
    title: 'Read the logs',
    skill: 'grep, sort, uniq',
    brief: 'missions/03-logs/auth.log records SSH logins. Which IP address has the most failed password attempts? Type the IP.',
    hint: 'grep Failed auth.log | grep -o "from [0-9.]*" | sort | uniq -c | sort -rn | head',
    answerHash: '66f7f18e40b7e46461fd304bba7ea4459128372316ce79cc6691f3d1f454bb78',
  },
  {
    id: 'permissions',
    path: 'permissions',
    title: 'Permissions',
    skill: 'chmod',
    brief: 'missions/04-permissions/run-me.sh is yours, but nobody can read or run it. Fix that, then run it.',
    hint: 'ls -l shows ---------- for no permissions. chmod 700 run-me.sh gives you read, write and run; then ./run-me.sh',
    answerHash: '4c74b345f9afb82a5330dba8e916478035ab2803c261c0402945b328f579cdb3',
  },
  {
    id: 'base64',
    path: 'encoding',
    title: 'Encoding is not encryption',
    skill: 'base64',
    brief: 'missions/05-encoded/message.txt is only encoded. Decode it.',
    hint: 'base64 -d message.txt',
    answerHash: '2a25fdfcbdf7bb0be705b1c4742e5e07fb2e556291cf2653a9dcc002fb1d2a86',
  },
  {
    id: 'integrity',
    path: 'encoding',
    title: 'Spot the tampered download',
    skill: 'sha256sum',
    brief: 'missions/06-integrity holds three downloads and the checksums the vendor published. Which file was tampered with? Type its file name.',
    hint: 'Inside the folder, sha256sum -c SHA256SUMS checks every file against its published checksum.',
    answerHash: 'bbcbdca65d8b954f2bf8d2d9e2dfc43e909d8e9ddd23d9922bf8d99f5eb5a778',
  },
  {
    id: 'largest-file',
    path: 'files',
    title: 'The biggest file',
    skill: 'ls -lS',
    brief: 'missions/07-largest holds six files. Which one is the largest? Type its name.',
    hint: 'ls -lS sorts by size, biggest first. ls -lh shows sizes people can read.',
    answerHash: 'e278aaf68f179468ec52069f8a0116e4a1eb611e86b8e51d38c1c23b0db031a6',
  },
  {
    id: 'grep-haystack',
    path: 'files',
    title: 'Search inside files',
    skill: 'grep -r',
    brief: 'One of the 40 files in missions/08-haystack holds an API key. Find the key.',
    hint: 'grep -r searches every file in a folder: grep -r api_key missions/08-haystack',
    answerHash: 'e594c0652379cab58c5cd3c534bdef84e73fede93b6a49b8b2d1754e0dcd1078',
  },
  {
    id: 'count-admins',
    path: 'files',
    title: 'Count matching lines',
    skill: 'grep -c',
    brief: 'missions/09-count/users.csv lists accounts. How many have the role admin? Type the number.',
    hint: 'The role is the last field. grep -c ",admin$" users.csv counts the lines that end in ,admin',
    answerHash: '7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451',
  },
  {
    id: 'diff-configs',
    path: 'files',
    title: 'What changed?',
    skill: 'diff',
    brief: 'missions/10-diff has the old and new versions of a settings file. One line changed. What is the new value?',
    hint: 'diff settings.old settings.new prints only the lines that differ: a line starting - is the old one, + the new one.',
    answerHash: 'e4d593f296fa0307fa3ec05f1b1bc70cd0af160fee0fbeaf1a08ce1f8b416806',
  },
  {
    id: 'nested-archive',
    path: 'files',
    title: 'Unpack an archive',
    skill: 'tar',
    brief: 'missions/11-archive/delivery.tar.gz is an archive inside an archive. Unpack both layers and read the note.',
    hint: 'tar -xzf delivery.tar.gz unpacks a .tar.gz. Then cd delivery and tar -xf inner.tar for the next layer.',
    answerHash: 'eb8da3c159dd45125db35ca7e3e866da47f064134757cef37404a6de6f4238cd',
  },
  {
    id: 'uid-zero',
    path: 'permissions',
    title: 'A second root',
    skill: '/etc/passwd',
    brief: 'Root is user number 0 and can do anything. One other account in /etc/passwd also has user number 0. Name it.',
    hint: 'Fields in /etc/passwd are split by colons; the third is the user number. awk -F: \'$3 == 0\' /etc/passwd',
    answerHash: '8a91421fa4440dee7e2404db5eae3a4b4a0cd0a8f21f8310a8e0c8650c5a2737',
  },
  {
    id: 'setuid',
    path: 'permissions',
    title: 'Runs as its owner',
    skill: 'find -perm',
    brief: 'One program on this machine has the setuid bit, so it runs with its owner\'s power whoever starts it. Type its full path.',
    hint: 'find / -perm -4000 -type f 2>/dev/null lists files with the setuid bit. ls -l shows it as an s.',
    answerHash: '0bbcabc28a220596b36807f4209f2f9ec5f16ea84509020972d76ba28c8e917d',
  },
  {
    id: 'world-writable',
    path: 'permissions',
    title: 'Anyone can edit it',
    skill: 'find -perm',
    brief: 'A script that root runs every night can be changed by any user. Find it and type its full path.',
    hint: 'find /etc /opt /usr -type f -perm -002 lists files everyone may write to.',
    answerHash: 'a142f69893bdbe1fc8dd6201d1d7aeab5438b8fabf710d3be0ae468d5034f660',
  },
  {
    id: 'web-scanner',
    path: 'logs',
    title: 'Spot the scanner',
    skill: 'grep, cut, uniq',
    brief: 'missions/15-web/access.log is a web server log. Scanners ask for pages that do not exist (status 404). Which IP got the most 404s?',
    hint: 'grep " 404 " access.log | cut -d" " -f1 | sort | uniq -c | sort -rn | head',
    answerHash: '358555f8efe69044ca09351dc1f5f369ab6d038e04150faff9d70c84ca226961',
  },
  {
    id: 'web-found',
    path: 'logs',
    title: 'What did it find?',
    skill: 'grep',
    brief: 'In the same log, the scanner from the last mission found one page that really exists (status 200). Which path?',
    hint: 'grep the scanner\'s IP, then grep that for " 200 ". The path comes after GET.',
    answerHash: 'b2e6707b733fa53a84538d2c1ebb7a90ac75db234887fe3cb69780a5128267b8',
  },
  {
    id: 'unique-ips',
    path: 'logs',
    title: 'How many visitors?',
    skill: 'sort -u, wc -l',
    brief: 'How many different IP addresses appear in missions/15-web/access.log? Type the number.',
    hint: 'cut -d" " -f1 access.log | sort -u | wc -l',
    answerHash: '4523540f1504cd17100c4835e85b7eefd49911580f8efff0599a8f283be6b9e3',
  },
  {
    id: 'outside-login',
    path: 'logs',
    title: 'A login from outside',
    skill: 'grep -v',
    brief: 'In missions/03-logs/auth.log, office machines are 10.0.0.something. Which address outside the office logged in successfully?',
    hint: 'grep Accepted auth.log | grep -v "from 10.0.0."',
    answerHash: '3c19caf6bea06a841c708662c521cf6e530639f07edaf69ae349eb549a0e3b44',
  },
  {
    id: 'process-args',
    path: 'system',
    title: 'Running processes',
    skill: 'ps',
    brief: 'A service called syncd is running. You cannot read its file, but its token is on its command line. Find it.',
    hint: 'ps lists every running process with the command that started it. ps | grep syncd',
    answerHash: '0146490416de822ac9668576db71666323892cbf7d5b529e0d58eea4aa382c2f',
  },
  {
    id: 'cron-job',
    path: 'system',
    title: 'Scheduled tasks',
    skill: 'cron',
    brief: 'Attackers stay on a machine by scheduling their program to run again and again. Root\'s schedule is in /etc/crontabs/root. Which script runs every minute? Type its full path.',
    hint: 'Five stars (* * * * *) means every minute of every hour of every day.',
    answerHash: '56bb59d7d8f58737d237727a25837ee6accfb33d470d257a1cd72b277b371f01',
  },
  {
    id: 'listening-port',
    path: 'system',
    title: 'Who is listening?',
    skill: 'netstat',
    brief: 'Something on this machine is waiting for network connections. Which TCP port is it listening on?',
    hint: 'netstat -tln lists listening TCP ports. The port is after the last colon of the local address.',
    answerHash: '79f06f8fde333461739f220090a23cb2a79f6d714bee100d0e4b4af249294619',
  },
  {
    id: 'hex',
    path: 'encoding',
    title: 'Hex is just bytes',
    skill: 'xxd',
    brief: 'missions/22-hex/message.hex is a message written as hexadecimal. Turn it back into text.',
    hint: 'Every two hex digits are one byte. xxd -r -p message.hex reverses a plain hex dump.',
    answerHash: 'a1f5382a22e2c406a6abf960b71c0f8a87308e2d54a2a481c3a6d82e007a841d',
  },
  {
    id: 'rot13',
    path: 'encoding',
    title: 'ROT13',
    skill: 'tr',
    brief: 'missions/23-rot13/note.txt has every letter moved 13 places along the alphabet. Move them back.',
    hint: 'tr "A-Za-z" "N-ZA-Mn-za-m" < note.txt. Doing ROT13 twice gives the original.',
    answerHash: '8cbdd2d455906263d2ab14c49aa44f45bff41421c1d8c52aa3476fcb72f421cb',
  },
  {
    id: 'crack-hash',
    path: 'encoding',
    title: 'Crack a weak password',
    skill: 'sha256sum, while read',
    brief: 'missions/24-hash/hash.txt is the SHA-256 of a password, and wordlist.txt lists common passwords. Which word is it?',
    hint: 'Hash every word and look for a match: while read w; do echo "$(echo -n "$w" | sha256sum) $w"; done < wordlist.txt | grep "$(cat hash.txt)"',
    answerHash: '8907ae536b89aed72bf418f8689c51fbc7fec9f8c5a3c8b53ba6e69460ec31c6',
  },
  {
    id: 'strings',
    path: 'encoding',
    title: 'Text inside a binary',
    skill: 'strings',
    brief: 'missions/25-strings/firmware.bin is a binary file, so cat prints noise. Find the readable answer inside it.',
    hint: 'strings prints every run of readable characters in a file. strings firmware.bin | grep ARETE',
    answerHash: '7058e8e44f500e8752e0960470fe84b2e8e371c92e15d511a4d875a4abc9408e',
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
