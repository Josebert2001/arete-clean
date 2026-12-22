// ============================================================================
//  Arete — safety checks on an uploaded course material, before it is listed
//  Used by api/extract.js only. Pure functions over the bytes: no network, and
//  nothing is sent to an outside scanning service.
//
//  This is NOT an antivirus. It refuses the ways a shared document normally
//  carries a program — a renamed file, macros, ActiveX, a packaged attachment,
//  a remote template, a PDF that runs script or opens a file — and leaves
//  ordinary notes, slides and scans alone. ZIP and the old Office formats
//  (.doc, .ppt, .xls) are not accepted at all: a ZIP can hold anything, and the
//  old formats cannot be told apart from their macro-carrying form cheaply.
//
//  Every refusal tells the student what to do next, because the usual cause is
//  an honest file with something odd in it.
// ============================================================================

import { inflateRawSync, inflateSync } from 'node:zlib';

const MAX_ENTRIES = 10_000;
const MAX_UNPACKED_BYTES = 300 * 1024 * 1024;
const MAX_PART_BYTES = 60 * 1024 * 1024;

const OOXML_ROOT = { docx: 'word/', pptx: 'ppt/', xlsx: 'xl/' };

// What storage may hold as a file's declared type. The uploader's browser sets
// it and storage sends it back on open, so HTML or SVG here would be a page
// running from a trusted-looking link. octet-stream (the default when a phone
// does not know the type) only ever downloads.
const SAFE_CONTENT_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain', 'image/png', 'image/jpeg', 'image/jpg', 'image/gif',
  'application/octet-stream',
]);

const MESSAGES = {
  type: 'This file is labelled as a type we do not accept. Refresh the page and upload it again.',
  mismatch: 'This file’s contents do not match its name. Open it, save it again as a PDF or a photo, and upload that.',
  damaged: 'This file is damaged or password-protected, so it could not be checked. Save a copy without a password and upload that.',
  active: 'This file contains a macro, an attached file or a link to an outside template, which can carry a virus. Save it as a PDF and upload that instead.',
  pdf: 'This PDF contains a script or an attached file, which can carry a virus. Print it to a new PDF and upload that instead.',
  students: 'This file seems to list students’ registration numbers. Remove them and upload it again: files here are open to other students.',
};

const refuse = (reason) => ({ reason, message: MESSAGES[reason] });

function startsWith(buffer, bytes, at = 0) {
  return bytes.every((b, i) => buffer[at + i] === b);
}

// Phones and chat apps often save one picture format under another's extension,
// and a mislabelled picture is still only a picture.
function isPicture(buffer) {
  return startsWith(buffer, [0x89, 0x50, 0x4e, 0x47])
    || startsWith(buffer, [0xff, 0xd8, 0xff])
    || buffer.subarray(0, 4).toString('latin1') === 'GIF8'
    || (buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP');
}

/** The entries in a ZIP's central directory, or null when it cannot be read. */
function readZip(buffer) {
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) return null;
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  if (count === 0 || count > MAX_ENTRIES) return null;
  const entries = [];
  for (let i = 0; i < count; i += 1) {
    if (at + 46 > buffer.length || buffer.readUInt32LE(at) !== 0x02014b50) return null;
    const nameLength = buffer.readUInt16LE(at + 28);
    entries.push({
      encrypted: (buffer.readUInt16LE(at + 8) & 1) === 1,
      method: buffer.readUInt16LE(at + 10),
      packed: buffer.readUInt32LE(at + 20),
      unpacked: buffer.readUInt32LE(at + 24),
      offset: buffer.readUInt32LE(at + 42),
      name: buffer.subarray(at + 46, at + 46 + nameLength).toString('utf8').replace(/\\/g, '/').replace(/^\//, ''),
    });
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return entries;
}

// Throws on a damaged or oversized part; inspectOffice() treats that as damaged.
// A part must unpack to exactly the size it declares: the total checked against
// MAX_UNPACKED_BYTES is made of declared sizes, so a false one would void it.
function readPart(buffer, entry) {
  if (buffer.readUInt32LE(entry.offset) !== 0x04034b50) throw new Error('bad local header');
  const start = entry.offset + 30 + buffer.readUInt16LE(entry.offset + 26) + buffer.readUInt16LE(entry.offset + 28);
  const data = buffer.subarray(start, start + entry.packed);
  let part = null;
  if (entry.method === 0) part = data;
  else if (entry.method === 8 && entry.unpacked <= MAX_PART_BYTES) {
    part = inflateRawSync(data, { maxOutputLength: Math.max(1, entry.unpacked) });
  }
  if (part?.length !== entry.unpacked) throw new Error('unreadable part');
  return part;
}

const PROGRAM_NAME = /vba(?:project|data)|\/activex\/|\.(?:exe|dll|scr|com|msi|bat|cmd|ps1|vbs?|vbe|jse?|wsf|hta|lnk|jar|docm|dotm|xlsm|xltm|xlam|pptm|potm|ppsm)$/i;
// Every relationship that makes Office load a document from elsewhere. Ordinary
// hyperlinks, pictures and videos are left alone, and so is a template on the
// author's own disk, which most Word files name.
const REMOTE_LOAD = /\/(?:attachedTemplate|oleObject|subDocument|frame)["']/i;
const REMOTE_TARGET = /Target\s*=\s*["']\s*(?:https?:|ftp:|mhtml:|\\\\|file:\/*\\\\|file:\/\/[^/])/i;
// The stream Office uses for a packaged attachment ("double-click to open").
// Embedded equations and charts do not have it.
const OLE_PACKAGE = Buffer.from('Ole10Native', 'utf16le');

function inspectOffice(buffer, ext) {
  try {
    const entries = readZip(buffer);
    if (!entries || entries.some((e) => e.encrypted)) return refuse('damaged');
    if (entries.reduce((sum, e) => sum + e.unpacked, 0) > MAX_UNPACKED_BYTES) return refuse('damaged');
    const names = entries.map((e) => e.name);
    if (!names.includes('[Content_Types].xml') || !names.some((n) => n.startsWith(OOXML_ROOT[ext]))) return refuse('mismatch');
    if (names.some((n) => PROGRAM_NAME.test(n))) return refuse('active');

    for (const entry of entries) {
      const { name } = entry;
      if (name === '[Content_Types].xml') {
        if (/macroEnabled|vbaProject|activeX/i.test(readPart(buffer, entry).toString('utf8'))) return refuse('active');
      } else if (/\.rels$/i.test(name)) {
        const links = readPart(buffer, entry).toString('utf8').match(/<Relationship\b[^>]*>/gi) ?? [];
        if (links.some((link) => REMOTE_LOAD.test(link) && REMOTE_TARGET.test(link))) return refuse('active');
      } else if (/\.bin$/i.test(name) && /\/embeddings\//i.test(name)) {
        if (readPart(buffer, entry).includes(OLE_PACKAGE)) return refuse('active');
      } else if (/^xl\/externalLinks\/[^/]+\.xml$/i.test(name)) {
        if (/<(?:\w+:)?ddeLink\b/i.test(readPart(buffer, entry).toString('utf8'))) return refuse('active');
      } else if (/^word\/(?:document|header\d*|footer\d*)\.xml$/i.test(name)) {
        if (/<(?:\w+:)?instrText[^>]*>\s*DDE(?:AUTO)?\b/i.test(readPart(buffer, entry).toString('utf8'))) return refuse('active');
      } else if (/\.xml$/i.test(name)) {
        // Read only to prove its declared size, before mammoth unpacks it.
        readPart(buffer, entry);
      }
    }
    return null;
  } catch {
    // Unreadable is an answer here, not a fault: a file nobody can check is refused.
    return refuse('damaged');
  }
}

// Whole key/value pairs, never a bare name: "HTML/CSS/JavaScript" is a normal
// thing for a lecture note to say.
const PDF_ACTIVE = /\/S\s*\/(?:JavaScript|Launch)\b|\/Type\s*\/EmbeddedFile\b|\/EmbeddedFiles\b|\/Subtype\s*\/RichMedia\b/;
// A PDF may spell any name with #hex escapes, which is how these get hidden.
const plainNames = (s) => s.replace(/#([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
// "/ObjStm" with any letter written as a #hex escape, matched on the raw text so
// that positions still line up with the buffer.
const OBJECT_STREAM = new RegExp(`/${[...'ObjStm'].map((c) => `(?:${c}|#${c.charCodeAt(0).toString(16)})`).join('')}`, 'gi');

// An encrypted PDF keeps these streams unreadable without its key, so only its
// open parts are checked. Lecture PDFs are often locked against editing, and
// phones and browsers open PDFs in a sandbox, so those are still accepted.
function inspectPdf(buffer) {
  if (!buffer.subarray(0, 1024).includes('%PDF-')) return refuse('mismatch');
  const raw = buffer.toString('latin1');
  const plain = plainNames(raw);
  if (PDF_ACTIVE.test(plain)) return refuse('pdf');
  const encrypted = /\/Encrypt\b/.test(plain);
  // Modern PDFs keep most objects inside compressed "object streams".
  let budget = MAX_UNPACKED_BYTES;
  let stream = -1;
  for (const { index } of raw.matchAll(OBJECT_STREAM)) {
    if (index < stream) continue; // the same stream, named twice
    stream = raw.indexOf('stream', index);
    const end = stream < 0 ? -1 : raw.indexOf('endstream', stream + 6);
    if (end < 0) break;
    let start = stream + 6;
    if (buffer[start] === 0x0d) start += 1;
    if (buffer[start] === 0x0a) start += 1;
    try {
      const objects = inflateSync(buffer.subarray(start, end), { maxOutputLength: Math.max(1, Math.min(budget, MAX_PART_BYTES)) });
      budget -= objects.length;
      if (PDF_ACTIVE.test(plainNames(objects.toString('latin1')))) return refuse('pdf');
    } catch {
      // Too large, or packed in a way no ordinary program uses for these.
      if (!encrypted) return refuse('damaged');
    }
  }
  return null;
}

/**
 * Decide whether an uploaded file may be listed.
 * @param {Buffer} buffer the stored bytes
 * @param {string} ext lower-case extension, already on the allowed list
 * @param {string} [contentType] the type storage will serve the file as
 * @returns {{ reason: string, message: string } | null} null when it may
 */
export function inspectFile(buffer, ext, contentType) {
  const declared = String(contentType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (!SAFE_CONTENT_TYPES.has(declared)) return refuse('type');
  if (OOXML_ROOT[ext]) {
    // A password-protected Office file is stored in the old container format.
    if (startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0])) return refuse('damaged');
    if (!startsWith(buffer, [0x50, 0x4b, 0x03, 0x04])) return refuse('mismatch');
    return inspectOffice(buffer, ext);
  }
  if (ext === 'pdf') return inspectPdf(buffer);
  if (ext === 'txt') {
    const utf16 = startsWith(buffer, [0xff, 0xfe]) || startsWith(buffer, [0xfe, 0xff]);
    return !utf16 && buffer.includes(0) ? refuse('mismatch') : null;
  }
  return isPicture(buffer) ? null : refuse('mismatch');
}

// Registration numbers in the shapes students write them: 20/SC/CO/1234 and
// CYB/21/1234. One or two are a
// cover page; five different ones are a class list, a result sheet or an
// attendance sheet, none of which belongs on a page other students can open.
const REG_NUMBER = /\b(?:\d{2}\s?\/\s?(?:[A-Z]{2,4}\s?\/\s?){1,2}|(?:[A-Z]{2,4}\s?\/\s?){1,2}\d{2}\s?\/\s?)\d{3,5}\b/gi;
const MAX_REG_NUMBERS = 4;

/** Refuse text that reads as a list of students. */
export function inspectText(text) {
  const found = new Set((String(text || '').match(REG_NUMBER) ?? []).map((n) => n.replace(/\s/g, '').toUpperCase()));
  return found.size > MAX_REG_NUMBERS ? refuse('students') : null;
}
