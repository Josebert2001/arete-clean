// Turn an uploaded file into the text files the code checks read.
// A .zip is unpacked in memory with fflate under hard limits (entry count,
// per-file and total uncompressed size, compression ratio), skipping folders
// that are never the builder's own code. Nothing touches the disk.

import { unzipSync } from 'fflate';

export const LIMITS = {
  maxUploadBytes: 20 * 1024 * 1024,
  maxEntries: 5000,
  maxFileBytes: 1024 * 1024,
  maxTotalBytes: 60 * 1024 * 1024,
  maxRatio: 200,
};

const SKIP_DIRS = /(^|\/)(node_modules|\.git|vendor|dist|build|\.next|\.nuxt|coverage|__pycache__|\.venv|venv|Pods|\.gradle|\.dart_tool|\.pio)\//;
const BINARY_EXT = /\.(png|jpe?g|gif|webp|ico|svg|pdf|zip|gz|tgz|rar|7z|jar|class|so|dll|exe|bin|woff2?|ttf|otf|eot|mp[34]|mov|avi|wav|ogg|psd|apk|aab|ipa|db|sqlite)$/i;

export class ArchiveError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ArchiveError';
  }
}

function isZip(buf) {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05) && (buf[3] === 0x04 || buf[3] === 0x06);
}

// Keep a NUL-free, UTF-8 view; a file with NUL bytes in its head is binary.
function toText(bytes) {
  const head = bytes.subarray(0, 1024);
  if (head.includes(0)) return null;
  return Buffer.from(bytes).toString('utf8');
}

/**
 * @param {Buffer} buf       the uploaded bytes
 * @param {string} name      the original file name (used only to classify it)
 * @returns {{ files: Array<{ path: string, text: string }>, skipped: number }}
 */
export function readUpload(buf, name = 'upload') {
  if (!buf || buf.length === 0) throw new ArchiveError('The file is empty.');
  if (buf.length > LIMITS.maxUploadBytes) throw new ArchiveError('The file is larger than 20 MB.');
  const safeName = String(name).split(/[\\/]/).pop().slice(0, 120) || 'upload';

  if (!isZip(buf)) {
    if (/\.zip$/i.test(safeName)) throw new ArchiveError('That file is not a valid ZIP archive.');
    const text = toText(buf);
    if (text === null) throw new ArchiveError('That file is not text. Upload a .zip of your code, package-lock.json, composer.lock or requirements.txt.');
    return { files: [{ path: safeName, text }], skipped: 0 };
  }

  let entries = 0;
  let total = 0;
  let skipped = 0;
  let unpacked;
  try {
    unpacked = unzipSync(new Uint8Array(buf.buffer, buf.byteOffset, buf.length), {
      filter(file) {
        entries += 1;
        if (entries > LIMITS.maxEntries) throw new ArchiveError(`The archive has more than ${LIMITS.maxEntries} files. Leave out node_modules and build folders.`);
        if (file.name.endsWith('/') || SKIP_DIRS.test(file.name) || BINARY_EXT.test(file.name) || file.name.includes('..')) { skipped += 1; return false; }
        if (file.originalSize > LIMITS.maxFileBytes) { skipped += 1; return false; }
        if (file.size > 0 && file.originalSize / file.size > LIMITS.maxRatio) throw new ArchiveError('The archive looks like a zip bomb and was refused.');
        total += file.originalSize;
        if (total > LIMITS.maxTotalBytes) throw new ArchiveError('The archive unpacks to more than 60 MB of code.');
        return true;
      },
    });
  } catch (err) {
    if (err instanceof ArchiveError) throw err;
    throw new ArchiveError('That ZIP archive could not be read.');
  }

  const files = [];
  for (const [path, bytes] of Object.entries(unpacked)) {
    // Sizes in a ZIP header can lie; check what actually came out.
    if (bytes.length > LIMITS.maxFileBytes) { skipped += 1; continue; }
    const text = toText(bytes);
    if (text === null) { skipped += 1; continue; }
    files.push({ path: path.slice(0, 250), text });
  }
  return { files, skipped };
}
