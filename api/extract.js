// ============================================================================
//  Arete — Course-material registration endpoint (Vercel)
//  Called right after the browser has uploaded a file to Supabase Storage.
//  Downloads that object, extracts its plain text where it can, and WRITES THE
//  course_materials ROW ITSELF.
//
//  Supported for extraction: .txt (native), .docx (mammoth), .pdf (pdf-parse 2),
//  plus OCR via Gemini for .png/.jpg/.jpeg and scanned PDFs (api/_lib/ocr.js)
//  when GEMINI_API_KEY is set.
//  Anything else still gets a row — just with extracted_text NULL.
//
//  WHY THE SERVER WRITES THE ROW
//  It used to only return the text, and the browser inserted the row. The RLS
//  policy checked `auth.uid() = uploaded_by` and nothing else, so every other
//  column was whatever the client chose to send: any signed-in student could
//  POST straight to PostgREST and file arbitrary `extracted_text` against any
//  course, with no file involved at all. That text is injected into the AI
//  tutor's context for every student who asks about that course
//  (getCourseOutline in _lib/tutorTools.js), and the lookup takes the two most
//  RECENT rows — so a planted row displaced the genuine notes as well.
//
//  Now every security-relevant field is derived here and none is trusted from
//  the body: `uploaded_by` from the verified token, `course_code` and
//  `department` from the catalogue via the uploader's own profile, and
//  `extracted_text` from the bytes actually in storage.
//
//  OWNERSHIP: a caller-scoped database RPC checks storage.objects.owner before
//  and after the service-role download. Storage API reads of public buckets use
//  a superuser and bypass the owner SELECT policy, so info()/download() cannot
//  prove ownership. Only the verified object's bytes enter tutor context.
//
//  SAFETY: every file's bytes are checked before its row is written, and with no
//  row nobody else can open it. A file that carries a program, or whose text is
//  a list of students, is refused and deleted — see _lib/fileSafety.js. A file
//  that could not be downloaded was not checked, so it is not registered.
//
//  The matching migration (20260827010000_materials_server_insert.sql) revokes INSERT from
//  `authenticated`, so the browser cannot write the row at all any more.
// ============================================================================

import { spendAiBudget } from './_lib/budget.js';
import { applyApiHeaders, enforceRateLimit, setRateLimitHeaders, logRequest, denyIfUserRateLimited, enforceUserRateLimit } from './_lib/request-policy.js';
import { ocrAvailable, needsOcr, ocrText, OCR_DAILY_LIMIT } from './_lib/ocr.js';
import { getStudentFromRequest } from './_lib/supabase.js';
import { serviceRoleClient, serviceRoleConfigured } from './_lib/serviceRole.js';
import { captureApiError, captureSignal } from './_lib/sentry.js';
import { findCourseBySlug } from './_lib/courseData.js';
import { inspectFile, inspectText } from './_lib/fileSafety.js';
import { MATERIAL_QUOTA } from '../src/utils/materialQuota.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const BUCKET = 'course-materials';

const RATE_LIMIT = {
  namespace: 'extract',
  limit: 20,
  windowMs: 10 * 60 * 1000,
};

// Cap stored text so it doesn't blow the AI context window.
// getCourseOutline truncates further when injecting into the prompt.
const MAX_TEXT_CHARS = 50_000;

const EXTRACTABLE = new Set(['txt', 'docx', 'pdf']);

// Mirrors ALLOWED_EXT in src/components/CourseMaterials.jsx. Enforced here too:
// the client list is a UX affordance, not a control.
// ZIP and the old Office formats are left out on purpose: see fileSafety.js.
const ALLOWED_EXT = new Set(['pdf', 'docx', 'pptx', 'xlsx', 'txt', 'png', 'jpg', 'jpeg', 'gif']);

// Material paths are "<courseSlug>/<uploadedAtMs>-<rand>.<ext>" (see CourseMaterials.jsx).
// The path timestamp limits future skew; actual age comes from storage.objects.
const FILE_PATH_RE = /^([^/]+)\/(\d+)-[a-z0-9]+\.([a-z0-9]+)$/i;
const MAX_UPLOAD_AGE_MS = 10 * 60 * 1000;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_FUTURE_SKEW_MS = 2 * 60 * 1000;

const MAX_DISPLAY_NAME = 200;
const MAX_DESCRIPTION = 200;

// Names come from the student's own filesystem and the description is free text;
// both are shown to other students AND fed to the tutor as a note header, so
// strip control characters and collapse whitespace before storing. The tutor's
// own defanging (sanitizeLabel in _lib/tutorTools.js) still runs on read — this
// is the write-side half of the same job.
function cleanLabel(value, max) {
  return String(value ?? '')
    // eslint-disable-next-line no-control-regex -- strip control chars before storing
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

// Collapse runs of spaces and tabs, but keep line breaks (at most one blank
// line in a row). A course rep's upload can be published as class notes, and
// an admin correcting OCR text cannot work on one 50,000-character line; the
// tutor's sanitizeNoteBody() keeps newlines too.
export function tidyText(raw) {
  return String(raw)
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default async function handler(req, res) {
  applyApiHeaders(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const rateLimit = enforceRateLimit(req, RATE_LIMIT);
  setRateLimitHeaders(res, rateLimit);
  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
    return res.status(429).json({ error: 'Rate limit exceeded.' });
  }

  const student = await getStudentFromRequest(req);
  if (!student) {
    return res.status(401).json({ error: 'Sign in required.' });
  }

  // Per-student budget, shared across instances — this endpoint now writes rows
  // that every other student's tutor may read, so uncapped it is a spam channel.
  if (await denyIfUserRateLimited(req, res, student, RATE_LIMIT, {
    route: 'extract',
    message: 'You have uploaded a lot of materials just now. Please wait a few minutes and try again.',
  })) return;

  const { filePath, fileType, courseSlug, displayName, description } = req.body || {};

  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).json({ error: 'filePath required.' });
  }
  if (filePath.includes('..') || filePath.startsWith('/')) {
    return res.status(400).json({ error: 'Invalid file path.' });
  }
  const pathMatch = filePath.match(FILE_PATH_RE);
  const pathTimestamp = Number(pathMatch?.[2]);
  if (!pathMatch || !Number.isSafeInteger(pathTimestamp)
    || Date.now() - pathTimestamp > MAX_UPLOAD_AGE_MS
    || pathTimestamp - Date.now() > MAX_FUTURE_SKEW_MS) {
    return res.status(400).json({ error: 'File path is missing or no longer fresh — register right after upload.' });
  }

  // The extension in the path is what the object actually is; `fileType` is a
  // label the client sent. They must agree, or a student could have a .txt
  // extracted and then filed as something else entirely.
  const pathExt = pathMatch[3].toLowerCase();
  if (typeof fileType !== 'string' || fileType.toLowerCase() !== pathExt) {
    return res.status(400).json({ error: 'File type does not match the uploaded file.' });
  }
  if (!ALLOWED_EXT.has(pathExt)) {
    return res.status(400).json({ error: `File type .${pathExt} is not allowed.` });
  }

  // The upload path's first segment is the course slug the file was stored
  // under; requiring it to match the claimed course stops a row pointing at a
  // file filed somewhere else in the bucket.
  if (typeof courseSlug !== 'string' || courseSlug !== pathMatch[1]) {
    return res.status(400).json({ error: 'Course does not match the uploaded file path.' });
  }

  if (!serviceRoleConfigured() || !SUPABASE_URL) {
    console.error('extract: SUPABASE_SERVICE_ROLE_KEY is not set — cannot register uploads');
    await captureSignal('uploads-not-configured', { route: 'extract' });
    return res.status(503).json({ error: 'Uploads are not available right now. Please try again later.' });
  }

  // The uploader's own department decides which catalogue the slug is resolved
  // against and therefore which materials pool the row lands in. Read from their
  // profile under their own RLS, never from the request body.
  let departmentSlug = 'cybersecurity';
  try {
    const { data, error } = await student.db
      .from('profiles')
      .select('department')
      .eq('id', student.user.id)
      .maybeSingle();
    if (error) {
      console.error('extract: profile lookup failed:', error);
      return res.status(503).json({ error: 'Could not confirm your programme. Please try again.' });
    }
    if (data?.department) departmentSlug = data.department;
  } catch (err) {
    console.error('extract: profile lookup failed:', err);
    return res.status(503).json({ error: 'Could not confirm your programme. Please try again.' });
  }

  const course = findCourseBySlug(courseSlug, departmentSlug);
  if (!course) {
    logRequest(req, 'extract', { denied: 'unknown_course', courseSlug });
    return res.status(400).json({ error: 'That course is not in your programme’s catalogue.' });
  }

  let objectInfo;
  try {
    objectInfo = await student.db.rpc('my_course_material_object', { p_path: filePath });
  } catch (err) {
    console.error('extract: ownership RPC failed:', err);
    return res.status(503).json({ error: 'Uploads are temporarily unavailable. Please try again later.' });
  }
  if (objectInfo?.error) {
    console.error('extract: ownership RPC failed:', objectInfo.error);
    await captureApiError(objectInfo.error, { route: 'extract', phase: 'ownership' });
    return res.status(503).json({ error: 'Uploads are temporarily unavailable. Please try again later.' });
  }
  const ownedObject = objectInfo?.data?.[0];
  if (Array.isArray(objectInfo?.data) && !ownedObject) {
    logRequest(req, 'extract', { denied: 'file_not_owned_or_missing', filePath });
    return res.status(403).json({ error: 'This upload was not found or does not belong to you.' });
  }
  if (!ownedObject?.object_id || !ownedObject.created_at) {
    console.error('extract: ownership RPC returned invalid object');
    return res.status(503).json({ error: 'Uploads are temporarily unavailable. Please try again later.' });
  }
  const createdAt = Date.parse(ownedObject.created_at);
  if (!Number.isFinite(createdAt)) {
    console.error('extract: ownership RPC returned invalid creation time');
    return res.status(503).json({ error: 'Uploads are temporarily unavailable. Please try again later.' });
  }
  if (Date.now() - createdAt > MAX_UPLOAD_AGE_MS) {
    return res.status(400).json({ error: 'File path is missing or no longer fresh — register right after upload.' });
  }

  const db = serviceRoleClient();

  // The byte length comes from storage's own metadata for the owned object —
  // a caller-controlled fileSize must never decide the size cap or the quota.
  const storedSize = ownedObject.size;
  const size = (typeof storedSize === 'number' || typeof storedSize === 'string')
    && storedSize !== '' && Number.isSafeInteger(Number(storedSize)) && Number(storedSize) >= 0
    ? Number(storedSize) : null;
  if (size !== null && size > MAX_FILE_BYTES) {
    const { error: removeError } = await db.storage.from(BUCKET).remove([filePath]);
    if (removeError) console.error('extract: oversized object cleanup failed:', removeError);
    return res.status(413).json({ error: 'File is too large. Maximum is 20 MB.' });
  }

  // Per-student quota, checked before any download so a student at the cap
  // costs no extraction work. The rejected object is the caller's own (proven
  // above), so removing it cannot touch anyone else's file.
  const { data: owned, error: quotaError } = await db.from('course_materials')
    .select('file_size').eq('uploaded_by', student.user.id);
  if (quotaError) {
    console.error('extract: quota lookup failed:', quotaError);
    return res.status(503).json({ error: 'Could not check your upload quota. Please try again.' });
  }
  const usedBytes = (owned ?? []).reduce((sum, row) => sum + (Number(row.file_size) || 0), 0);
  if ((owned ?? []).length >= MATERIAL_QUOTA.maxFiles || usedBytes + (size || 0) > MATERIAL_QUOTA.maxBytes) {
    const { error: removeError } = await db.storage.from(BUCKET).remove([filePath]);
    if (removeError) console.error('extract: quota-rejected object cleanup failed:', removeError);
    return res.status(413).json({ error: `Upload quota reached: ${MATERIAL_QUOTA.maxFiles} files or 150 MB per student. Remove an older file before uploading again.` });
  }

  // Deletes a refused upload. The object is the caller's own (proven above).
  const refuseUpload = async ({ reason, message }) => {
    logRequest(req, 'extract', { denied: `unsafe_file_${reason}`, filePath });
    const { error: removeError } = await db.storage.from(BUCKET).remove([filePath]);
    if (removeError) console.error('extract: refused object cleanup failed:', removeError);
    return res.status(422).json({ error: message });
  };

  // Every file is read, because every file is checked. The bytes come through
  // the service-role client; which object they belong to is pinned by the
  // object_id re-check below.
  let buffer;
  let contentType;
  try {
    const { data, error } = await db.storage.from(BUCKET).download(filePath);
    if (error || !data) throw error || new Error('storage returned no object');
    contentType = data.type;
    buffer = Buffer.from(await data.arrayBuffer());
  } catch (err) {
    console.error('extract: download failed:', err);
    return res.status(503).json({ error: 'Your file could not be checked just now. Please upload it again.' });
  }
  const unsafe = inspectFile(buffer, pathExt, contentType);
  if (unsafe) return refuseUpload(unsafe);

  // Extraction is best-effort: a corrupt PDF or an unreadable .docx must still
  // leave the student with a material row pointing at their file, just without
  // tutor text.
  let text = null;
  const ocrConfigured = ocrAvailable();
  if (EXTRACTABLE.has(pathExt)) {
    try {
      if (pathExt === 'txt') {
        // Notepad's "Unicode" files are UTF-16 and start with a byte-order mark.
        const encoding = buffer[0] === 0xff && buffer[1] === 0xfe ? 'utf-16le'
          : buffer[0] === 0xfe && buffer[1] === 0xff ? 'utf-16be' : 'utf-8';
        text = new TextDecoder(encoding).decode(buffer);
      } else if (pathExt === 'docx') {
        // Imported here rather than at module scope: mammoth measures ~630ms to
        // load, and the txt and pdf branches never touch it.
        const { default: mammoth } = await import('mammoth');
        text = (await mammoth.extractRawText({ buffer })).value;
      } else if (pathExt === 'pdf') {
        // Lazy for the same reason as mammoth, and so a failure to load the
        // parser on a given runtime costs the tutor text, not the upload.
        const { PDFParse } = await import('pdf-parse');
        const parser = new PDFParse({ data: new Uint8Array(buffer) });
        try {
          // No "-- 1 of 9 --" page markers: this text is tutor context.
          text = (await parser.getText({ pageJoiner: '' })).text;
        } finally {
          await parser.destroy();
        }
      }
    } catch (err) {
      console.error('extract: text extraction failed:', err);
      text = null;
    }
  }

  // OCR when the file had no usable text layer: always for a photo, and for a
  // PDF whose layer came back (near-)empty, i.e. a scan. Budgeted per student
  // per day; past the budget the upload is still registered, just without OCR.
  let ocrUsed = false;
  let ocrSkipped = null;
  if (ocrConfigured && needsOcr(pathExt, text, size)) {
    const budget = await enforceUserRateLimit(student, OCR_DAILY_LIMIT);
    if (budget.allowed && (await spendAiBudget()).allowed) {
      const transcript = await ocrText(buffer, pathExt);
      if (transcript) {
        text = transcript;
        ocrUsed = true;
      }
    } else {
      ocrSkipped = 'daily_limit';
    }
  }

  // Checked on the whole text, before it is cut to what the tutor stores.
  const listsStudents = inspectText(text);
  if (listsStudents) return refuseUpload(listsStudents);

  if (text) {
    text = tidyText(text).slice(0, MAX_TEXT_CHARS) || null;
  }

  const name = cleanLabel(displayName, MAX_DISPLAY_NAME) || `Material.${pathExt}`;
  const desc = cleanLabel(description, MAX_DESCRIPTION) || null;

  let rechecked;
  try {
    rechecked = await student.db.rpc('my_course_material_object', { p_path: filePath });
  } catch (err) {
    console.error('extract: ownership recheck failed:', err);
    return res.status(503).json({ error: 'Uploads are temporarily unavailable. Please try again later.' });
  }
  if (rechecked?.error || !Array.isArray(rechecked?.data)) {
    console.error('extract: ownership recheck failed:', rechecked?.error || 'invalid response');
    return res.status(503).json({ error: 'Uploads are temporarily unavailable. Please try again later.' });
  }
  if (!rechecked.data[0]) {
    logRequest(req, 'extract', { denied: 'file_not_owned_or_missing_after_download', filePath });
    return res.status(403).json({ error: 'This upload was not found or does not belong to you.' });
  }
  if (rechecked.data[0].object_id !== ownedObject.object_id) {
    logRequest(req, 'extract', { denied: 'file_changed_after_download', filePath });
    return res.status(409).json({ error: 'This upload changed while it was being registered. Please upload it again.' });
  }

  // Academic-aide badge. Asked on the uploader's OWN token, so is_aide_for()
  // sees their auth.uid() and the current academic session — nothing here
  // comes from the body. An aide is appointed for a department + level, so the
  // badge needs both: the uploader's profile department (which also chose the
  // catalogue the course was found in) and the course's own catalogue level.
  // Fails closed: the badge is a trust claim and puts the upload in the
  // class-notes review queue, so any doubt means no badge, never a failed
  // upload. Course reps no longer get a badge: their uploads are ordinary
  // student uploads (migration 20261203050000_academic_aides.sql).
  let uploadedAsAide = false;
  if (departmentSlug !== 'general' && Number.isInteger(course.level)) {
    try {
      const { data, error } = await student.db.rpc('is_aide_for', {
        p_department: departmentSlug,
        p_level: `${course.level}L`,
      });
      if (error) console.error('extract: aide check failed, uploading without the badge:', error);
      else uploadedAsAide = data === true;
    } catch (err) {
      console.error('extract: aide check failed, uploading without the badge:', err);
    }
  }

  // Service-role, because `authenticated` no longer has INSERT on this table —
  // that revocation is the whole point. Every value below is either derived here
  // or already sanitised; nothing is passed through from the body untouched.
  const row = {
    course_code: course.code,
    course_slug: course.slug,
    department: course.materialsDepartment,
    display_name: name,
    file_path: filePath,
    file_size: size,
    file_type: pathExt,
    description: desc,
    uploaded_by: student.user.id,
    extracted_text: text,
  };
  // Only sent when TRUE: the column defaults to FALSE, so an ordinary upload
  // never depends on 20261203050000_academic_aides.sql having been applied.
  if (uploadedAsAide) row.uploaded_as_aide = true;
  const insertRow = (values) => db
    .from('course_materials')
    .insert(values)
    .select('id, display_name, file_path, file_size, file_type, description, uploaded_at')
    .single();

  let { data: inserted, error: insertError } = await insertRow(row);
  // An aide's upload on a database without the badge column yet: register the
  // file without the badge rather than refusing it. PGRST204 is PostgREST's
  // "column not in the schema cache".
  if (insertError && uploadedAsAide && (insertError.code === 'PGRST204' || insertError.code === '42703')) {
    const { uploaded_as_aide: _badge, ...withoutBadge } = row;
    uploadedAsAide = false;
    ({ data: inserted, error: insertError } = await insertRow(withoutBadge));
  }

  if (insertError) {
    if (insertError.code === '23505') {
      return res.status(409).json({ error: 'This file is already registered.' });
    }
    console.error('extract: course_materials insert failed:', insertError);
    await captureApiError(insertError, { route: 'extract', phase: 'insert' });
    return res.status(500).json({ error: 'Could not save the material. Please try again.' });
  }

  return res.status(200).json({ material: inserted, extracted: Boolean(text), ocr: ocrUsed, ocrSkipped, asAide: uploadedAsAide });
}
