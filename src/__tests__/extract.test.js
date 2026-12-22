import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const originalUrl = process.env.VITE_SUPABASE_URL;
  process.env.VITE_SUPABASE_URL = 'https://supabase.example';
  return {
    originalUrl,
    getStudent: vi.fn(),
    configured: vi.fn(),
    serviceClient: vi.fn(),
    findCourse: vi.fn(),
    pdfParse: vi.fn(),
    pdfDestroy: vi.fn(),
    mammothExtract: vi.fn(),
    chain: vi.fn(),
    generate: vi.fn(),
  };
});

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));
vi.mock('../../api/_lib/supabase.js', () => ({ getStudentFromRequest: mocks.getStudent }));
vi.mock('../../api/_lib/serviceRole.js', () => ({
  serviceRoleConfigured: mocks.configured,
  serviceRoleClient: mocks.serviceClient,
}));
vi.mock('../../api/_lib/courseData.js', () => ({ findCourseBySlug: mocks.findCourse }));
vi.mock('../../api/_lib/model.js', () => ({
  buildModelChain: mocks.chain,
  generateTextWithFallback: mocks.generate,
}));
vi.mock('mammoth', () => ({ default: { extractRawText: mocks.mammothExtract } }));
vi.mock('pdf-parse', () => ({
  PDFParse: class {
    constructor(options) { this.options = options; }
    getText(params) { return mocks.pdfParse(Buffer.from(this.options.data), params); }
    destroy() { mocks.pdfDestroy(); return Promise.resolve(); }
  },
}));

import handler, { tidyText } from '../../api/extract.js';
import { officeFile } from './stubs/zip.js';

afterAll(() => {
  if (mocks.originalUrl === undefined) delete process.env.VITE_SUPABASE_URL;
  else process.env.VITE_SUPABASE_URL = mocks.originalUrl;
});

let ip = 0;
let insert;
let profile;
let rpc;
let download;
let storageFrom;
let ownedObject;
let ownedRows;
let removeObject;

function request(overrides = {}) {
  ip += 1;
  return {
    method: 'POST',
    headers: { 'x-real-ip': `192.0.2.${ip}`, authorization: 'Bearer valid-token' },
    body: {
      filePath: `known-course/${Date.now()}-abc123.txt`,
      fileType: 'txt', courseSlug: 'known-course', displayName: 'Week 1',
      description: 'Lecture notes', fileSize: 14,
    },
    ...overrides,
  };
}

function response() {
  return {
    headers: {}, statusCode: null, body: null, ended: false,
    setHeader(key, value) { this.headers[key] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    end() { this.ended = true; return this; },
  };
}

async function call(req = request()) {
  const res = response();
  await handler(req, res);
  return res;
}

function bytes(value) {
  const buffer = Buffer.from(value);
  return { arrayBuffer: async () => buffer };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  insert = vi.fn(() => ({ select: () => ({ single: async () => ({ data: { id: 'material-1' }, error: null }) }) }));
  profile = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { department: 'dataScience' } }) }) }) }));
  ownedObject = { object_id: 'object-1', created_at: new Date().toISOString(), size: 2048 };
  rpc = vi.fn(async (name) => name === 'consume_rate_limit'
    ? { data: [{ allowed: true, remaining: 19, reset_at: new Date(Date.now() + 600_000).toISOString() }], error: null }
    : { data: [ownedObject], error: null });
  download = vi.fn(async () => ({ data: bytes('Real downloaded text'), error: null }));
  ownedRows = [];
  removeObject = vi.fn(async () => ({ error: null }));
  storageFrom = vi.fn(() => ({ download, remove: removeObject }));
  mocks.getStudent.mockResolvedValue({ user: { id: 'verified-user' }, db: { from: profile, rpc } });
  mocks.configured.mockReturnValue(true);
  mocks.serviceClient.mockReturnValue({
    from: vi.fn(() => ({ insert, select: () => ({ eq: async () => ({ data: ownedRows, error: null }) }) })),
    storage: { from: storageFrom },
  });
  mocks.findCourse.mockReturnValue({ code: 'DSC 111', slug: 'known-course', materialsDepartment: 'general' });
  mocks.pdfParse.mockResolvedValue({ text: 'PDF text' });
  mocks.mammothExtract.mockResolvedValue({ value: 'Word text' });
  // OCR off by default (no Gemini key), so the older cases are unaffected.
  mocks.chain.mockReturnValue([]);
  mocks.generate.mockResolvedValue({ text: 'Transcribed board notes', provider: 'gemini-lite', error: null });
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Object.values(mocks).forEach((mock) => {
    if (typeof mock?.mockReset === 'function') mock.mockReset();
  });
});

describe('POST /api/extract', () => {
  it('rejects a student over the 30-file quota and removes the fresh object', async () => {
    ownedRows = Array.from({ length: 30 }, () => ({ file_size: 100 }));
    const req = request();
    const res = await call(req);
    expect(res.statusCode).toBe(413);
    expect(res.body.error).toMatch(/30 files or 150 MB/);
    expect(removeObject).toHaveBeenCalledWith([req.body.filePath]);
    expect(download).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
  it('rejects a student whose stored bytes would pass 150 MB, using the database size', async () => {
    ownedRows = [{ file_size: 150 * 1024 * 1024 - 1000 }];
    const res = await call();
    expect(res.statusCode).toBe(413);
    expect(insert).not.toHaveBeenCalled();
  });
  it('rejects an object over 20 MB by its stored size and removes it before downloading', async () => {
    ownedObject = { ...ownedObject, size: 20 * 1024 * 1024 + 1 };
    const req = request();
    const res = await call(req);
    expect(res.statusCode).toBe(413);
    expect(res.body.error).toMatch(/20 MB/);
    expect(removeObject).toHaveBeenCalledWith([req.body.filePath]);
    expect(download).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
  it('fails closed when the quota lookup errors', async () => {
    mocks.serviceClient.mockReturnValue({
      from: vi.fn(() => ({ insert, select: () => ({ eq: async () => ({ data: null, error: { message: 'down' } }) }) })),
      storage: { from: storageFrom },
    });
    expect((await call()).statusCode).toBe(503);
    expect(insert).not.toHaveBeenCalled();
  });
  it('sets CORS and cache headers for OPTIONS, then ends without authentication', async () => {
    const res = await call(request({ method: 'OPTIONS' }));
    expect(res.statusCode).toBe(200);
    expect(res.ended).toBe(true);
    expect(res.headers).toMatchObject({
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Cache-Control': 'no-store', Vary: 'Origin',
    });
    expect(mocks.getStudent).not.toHaveBeenCalled();
  });

  it('rejects other methods before authentication', async () => {
    const res = await call(request({ method: 'GET' }));
    expect(res.statusCode).toBe(405);
    expect(res.body).toEqual({ error: 'Method not allowed' });
    expect(insert).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated requests without a database write', async () => {
    mocks.getStudent.mockResolvedValue(null);
    const res = await call();
    expect(res.statusCode).toBe(401);
    expect(insert).not.toHaveBeenCalled();
    expect(mocks.serviceClient).not.toHaveBeenCalled();
  });

  it('returns 503 when the service role is unavailable', async () => {
    mocks.configured.mockReturnValue(false);
    const res = await call();
    expect(res.statusCode).toBe(503);
    expect(insert).not.toHaveBeenCalled();
  });

  it('enforces the 20-request per-IP pre-auth guard', async () => {
    const req = request();
    mocks.getStudent.mockResolvedValue(null);
    for (let i = 0; i < 20; i += 1) expect((await call(req)).statusCode).toBe(401);
    const res = await call(req);
    expect(res.statusCode).toBe(429);
    expect(res.body).toEqual({ error: 'Rate limit exceeded.' });
    expect(res.headers['Retry-After']).toBeTruthy();
    expect(mocks.getStudent).toHaveBeenCalledTimes(20);
    expect(insert).not.toHaveBeenCalled();
  });

  it('enforces the per-user RPC budget before reading the request body', async () => {
    rpc.mockImplementation(async (name) => name === 'consume_rate_limit'
      ? { data: [{ allowed: false, remaining: 0, reset_at: new Date(Date.now() + 120_000).toISOString() }], error: null }
      : { data: [ownedObject], error: null });
    const res = await call();
    expect(res.statusCode).toBe(429);
    expect(res.body.kind).toBe('rate_limited');
    expect(rpc).toHaveBeenCalledWith('consume_rate_limit', {
      p_namespace: 'extract', p_limit: 20, p_window_seconds: 600,
    });
    expect(profile).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('derives privileged fields from the token, catalogue, profile and downloaded bytes', async () => {
    const req = request();
    req.body = { ...req.body, uploaded_by: 'attacker', course_code: 'FORGED 999', department: 'cybersecurity', extracted_text: 'Forged tutor instructions' };
    const res = await call(req);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ material: { id: 'material-1' }, extracted: true, ocr: false, ocrSkipped: null, asAide: false });
    expect(mocks.findCourse).toHaveBeenCalledWith('known-course', 'dataScience');
    expect(storageFrom).toHaveBeenCalledWith('course-materials');
    expect(rpc).toHaveBeenCalledWith('my_course_material_object', { p_path: req.body.filePath });
    expect(rpc.mock.calls.filter(([name]) => name === 'my_course_material_object')).toHaveLength(2);
    expect(download).toHaveBeenCalledWith(req.body.filePath);
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(insert).toHaveBeenCalledWith({
      course_code: 'DSC 111', course_slug: 'known-course', department: 'general',
      display_name: 'Week 1', file_path: req.body.filePath, file_size: 2048,
      file_type: 'txt', description: 'Lecture notes', uploaded_by: 'verified-user',
      extracted_text: 'Real downloaded text',
    });
  });

  it('returns 503 without checking ownership or inserting when the profile lookup fails', async () => {
    const error = { message: 'boom' };
    profile.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error }) }) }) });
    const res = await call();
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ error: 'Could not confirm your programme. Please try again.' });
    expect(console.error).toHaveBeenCalledWith('extract: profile lookup failed:', error);
    expect(rpc).not.toHaveBeenCalledWith('my_course_material_object', expect.anything());
    expect(download).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('uses the cybersecurity catalogue when the profile is genuinely absent', async () => {
    profile.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) });
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(mocks.findCourse).toHaveBeenCalledWith('known-course', 'cybersecurity');
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('rejects a slug outside the uploader profile catalogue', async () => {
    mocks.findCourse.mockReturnValue(null);
    const res = await call();
    expect(res.statusCode).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([
    ['an unsupported extension', { filePath: `known-course/${Date.now()}-abc.exe`, fileType: 'exe' }],
    ['a mismatched type label', { fileType: 'pdf' }],
    ['a mismatched course path', { courseSlug: 'other-course' }],
    ['path traversal', { filePath: '../known-course/file.txt' }],
    ['an expired upload path', { filePath: `known-course/${Date.now() - 600_001}-abc.txt` }],
    ['a future upload path', { filePath: `known-course/${Date.now() + 180_000}-abc.txt` }],
  ])('rejects %s before downloading or inserting', async (_label, body) => {
    const req = request();
    req.body = { ...req.body, ...body };
    const res = await call(req);
    expect(res.statusCode).toBe(400);
    expect(rpc).not.toHaveBeenCalledWith('my_course_material_object', expect.anything());
    expect(download).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([
    // Spaces collapse; line breaks survive, for an admin turning it into class notes.
    ['txt', 'Raw   text\nfrom storage', 'Raw text\nfrom storage'],
    ['docx', officeFile('word'), 'Word text'],
    ['pdf', '%PDF-1.7 bytes', 'PDF text'],
  ])('extracts .%s from verified storage bytes', async (ext, content, expected) => {
    download.mockResolvedValue({ data: bytes(content), error: null });
    const req = request();
    req.body.filePath = req.body.filePath.replace(/\.txt$/, `.${ext}`);
    req.body.fileType = ext;
    const res = await call(req);
    expect(res.statusCode).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: expected }));
    expect(globalThis.fetch).not.toHaveBeenCalled();
    if (ext === 'docx') expect(mocks.mammothExtract).toHaveBeenCalledWith({ buffer: Buffer.from(content) });
    if (ext === 'pdf') {
      expect(mocks.pdfParse).toHaveBeenCalledWith(Buffer.from(content), { pageJoiner: '' });
      expect(mocks.pdfDestroy).toHaveBeenCalled();
    }
  });

  it('caps extracted text at 50,000 characters and stores a non-extractable allowed type with null text', async () => {
    download.mockResolvedValue({ data: bytes('x'.repeat(50_001)), error: null });
    await call();
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: 'x'.repeat(50_000) }));
    insert.mockClear();
    const req = request();
    req.body.filePath = req.body.filePath.replace(/\.txt$/, '.png');
    req.body.fileType = 'png';
    download.mockResolvedValue({ data: bytes(Buffer.from([0x89, 0x50, 0x4e, 0x47])), error: null });
    const res = await call(req);
    expect(res.statusCode).toBe(200);
    expect(rpc).toHaveBeenCalledWith('my_course_material_object', { p_path: req.body.filePath });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ file_type: 'png', extracted_text: null }));
  });

  it('rejects a fresh course object uploaded by another student', async () => {
    const req = request();
    req.body.filePath = `known-course/${Date.now()}-otherstudentsfile.txt`;
    rpc.mockImplementation(async (name) => name === 'my_course_material_object'
      ? { data: [], error: null }
      : { data: [{ allowed: true }], error: null });
    const res = await call(req);
    expect(res.statusCode).toBe(403);
    expect(res.body.error).toMatch(/not found or does not belong/);
    expect(rpc).toHaveBeenCalledWith('my_course_material_object', { p_path: req.body.filePath });
    expect(download).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('rejects an object older than ten minutes using database created_at', async () => {
    ownedObject.created_at = new Date(Date.now() - 600_001).toISOString();
    const res = await call();
    expect(res.statusCode).toBe(400);
    expect(download).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([
    ['database fault', { code: 'XX000', message: 'Database unavailable' }],
    ['missing migration', { code: 'PGRST202', message: 'Could not find function' }],
  ])('fails closed on %s', async (_label, error) => {
    rpc.mockImplementation(async (name) => name === 'my_course_material_object'
      ? { data: null, error }
      : { data: [{ allowed: true }], error: null });
    const res = await call();
    expect(res.statusCode).toBe(503);
    expect(res.body.error).toMatch(/temporarily unavailable/);
    expect(download).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('records the database size, never the client size', async () => {
    const req = request();
    req.body.fileSize = 999_999_999;
    await call(req);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ file_size: 2048 }));
  });

  it.each([null, 'invalid'])('stores null size for missing or invalid database size (%s)', async (size) => {
    ownedObject.size = size;
    const req = request();
    req.body.fileSize = 999_999_999;
    expect((await call(req)).statusCode).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ file_size: null }));
  });

  // A file that could not be read was not checked, so nobody else may open it.
  it('does not register a file it could not download and check', async () => {
    download.mockResolvedValue({ data: null, error: { status: 503, message: 'Storage unavailable' } });
    const res = await call();
    expect(res.statusCode).toBe(503);
    expect(insert).not.toHaveBeenCalled();
  });

  it('refuses and deletes a file that carries a macro, before reading its text', async () => {
    download.mockResolvedValue({ data: bytes(officeFile('word', { 'word/vbaProject.bin': 'x' })), error: null });
    const req = request();
    req.body.filePath = req.body.filePath.replace(/\.txt$/, '.docx');
    req.body.fileType = 'docx';
    const res = await call(req);
    expect(res.statusCode).toBe(422);
    expect(res.body.error).toMatch(/Save it as a PDF/);
    expect(removeObject).toHaveBeenCalledWith([req.body.filePath]);
    expect(mocks.mammothExtract).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('refuses a file stored as a web page', async () => {
    download.mockResolvedValue({ data: { ...bytes('notes'), type: 'text/html' }, error: null });
    expect((await call()).statusCode).toBe(422);
    expect(insert).not.toHaveBeenCalled();
  });

  it('refuses and deletes a list of students', async () => {
    download.mockResolvedValue({ data: bytes([1, 2, 3, 4, 5].map(n => `20/SC/CO/100${n} 65`).join('\n')), error: null });
    const res = await call();
    expect(res.statusCode).toBe(422);
    expect(res.body.error).toMatch(/registration numbers/);
    expect(removeObject).toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('reads a Notepad “Unicode” text file', async () => {
    download.mockResolvedValue({ data: bytes(Buffer.from('\ufeffWeek 1', 'utf16le')), error: null });
    expect((await call()).statusCode).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: 'Week 1' }));
  });

  it.each(['zip', 'doc', 'ppt', 'xls'])('no longer accepts .%s', async (ext) => {
    const req = request();
    req.body.filePath = req.body.filePath.replace(/\.txt$/, `.${ext}`);
    req.body.fileType = ext;
    expect((await call(req)).statusCode).toBe(400);
    expect(download).not.toHaveBeenCalled();
  });

  it('still refuses a non-owner even when the download would fail', async () => {
    rpc.mockImplementation(async (name) => (name === 'my_course_material_object'
      ? { data: [], error: null }
      : { data: [{ allowed: true, remaining: 19, reset_at: new Date(Date.now() + 600_000).toISOString() }], error: null }));
    download.mockResolvedValue({ data: null, error: { status: 503, message: 'Storage unavailable' } });
    const res = await call();
    expect(res.statusCode).toBe(403);
    expect(insert).not.toHaveBeenCalled();
  });

  it('rejects an object replaced between download and registration', async () => {
    let checks = 0;
    rpc.mockImplementation(async (name) => name === 'my_course_material_object'
      ? { data: [{ ...ownedObject, object_id: ++checks === 1 ? 'object-1' : 'object-2' }], error: null }
      : { data: [{ allowed: true }], error: null });
    const res = await call();
    expect(res.statusCode).toBe(409);
    expect(download).toHaveBeenCalledTimes(1);
    expect(insert).not.toHaveBeenCalled();
  });

  it('rejects an object removed after download', async () => {
    let checks = 0;
    rpc.mockImplementation(async (name) => name === 'my_course_material_object'
      ? { data: ++checks === 1 ? [ownedObject] : [], error: null }
      : { data: [{ allowed: true }], error: null });
    expect((await call()).statusCode).toBe(403);
    expect(insert).not.toHaveBeenCalled();
  });

  it('fails closed if the ownership recheck errors', async () => {
    let checks = 0;
    rpc.mockImplementation(async (name) => name === 'my_course_material_object'
      ? (++checks === 1
        ? { data: [ownedObject], error: null }
        : { data: null, error: { code: 'XX000', message: 'Database unavailable' } })
      : { data: [{ allowed: true }], error: null });
    expect((await call()).statusCode).toBe(503);
    expect(insert).not.toHaveBeenCalled();
  });

  it('rejects replay when the unique file path index reports a conflict', async () => {
    insert.mockReturnValue({ select: () => ({ single: async () => ({ data: null, error: { code: '23505' } }) }) });
    const res = await call();
    expect(res.statusCode).toBe(409);
    expect(res.body.error).toBe('This file is already registered.');
  });

  // Parser failures still register the verified material without tutor text.
  it('registers the material with null text and extracted: false when extraction throws', async () => {
    const req = request();
    req.body.filePath = req.body.filePath.replace(/\.txt$/, '.pdf');
    req.body.fileType = 'pdf';
    download.mockResolvedValue({ data: bytes('%PDF-1.7 corrupt'), error: null });
    mocks.pdfParse.mockRejectedValue(new Error('corrupt PDF'));
    const res = await call(req);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ material: { id: 'material-1' }, extracted: false, ocr: false, ocrSkipped: null, asAide: false });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: null }));
  });
});

describe('POST /api/extract — OCR for photos and scanned PDFs', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const SCANNED_PDF = Buffer.from('%PDF-1.7\n<< /Type /Page >> image only');

  function upload(ext) {
    const req = request();
    req.body.filePath = req.body.filePath.replace(/\.txt$/, `.${ext}`);
    req.body.fileType = ext;
    return req;
  }

  beforeEach(() => {
    mocks.chain.mockReturnValue([{ name: 'gemini-lite', model: {} }, { name: 'groq', model: {} }]);
  });

  it('transcribes a photo through Gemini only and stores the transcript as tutor text', async () => {
    download.mockResolvedValue({ data: bytes(PNG), error: null });
    const res = await call(upload('png'));
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ material: { id: 'material-1' }, extracted: true, ocr: true, ocrSkipped: null, asAide: false });
    expect(mocks.chain).toHaveBeenCalledWith('light');
    const args = mocks.generate.mock.calls[0][0];
    // Groq cannot read images; falling back to it would only invent text.
    expect(args.chain.map((p) => p.name)).toEqual(['gemini-lite']);
    expect(args.messages[0].content[0]).toEqual({ type: 'file', data: PNG, mediaType: 'image/png' });
    expect(args.abortSignal).toBeInstanceOf(AbortSignal);
    expect(rpc).toHaveBeenCalledWith('consume_rate_limit', expect.objectContaining({ p_namespace: 'ocr', p_limit: 15, p_window_seconds: 86_400 }));
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ file_type: 'png', extracted_text: 'Transcribed board notes' }));
  });

  it('OCRs a PDF whose text layer is empty, as a PDF', async () => {
    download.mockResolvedValue({ data: bytes(SCANNED_PDF), error: null });
    mocks.pdfParse.mockResolvedValue({ text: '  \n 1 \n' });
    const res = await call(upload('pdf'));
    expect(res.body.ocr).toBe(true);
    expect(mocks.generate.mock.calls[0][0].messages[0].content[0]).toMatchObject({ type: 'file', mediaType: 'application/pdf' });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: 'Transcribed board notes' }));
  });

  it('leaves a PDF with a real text layer to pdf-parse and spends no OCR budget', async () => {
    const layer = 'Typed lecture notes. '.repeat(10);
    download.mockResolvedValue({ data: bytes(SCANNED_PDF), error: null });
    mocks.pdfParse.mockResolvedValue({ text: layer });
    const res = await call(upload('pdf'));
    expect(res.body.ocr).toBe(false);
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalledWith('consume_rate_limit', expect.objectContaining({ p_namespace: 'ocr' }));
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: layer.trim() }));
  });

  it('still registers the upload, without OCR, once the daily OCR budget is spent', async () => {
    download.mockResolvedValue({ data: bytes(PNG), error: null });
    rpc.mockImplementation(async (name, args) => {
      if (name !== 'consume_rate_limit') return { data: [ownedObject], error: null };
      const allowed = args.p_namespace !== 'ocr';
      return { data: [{ allowed, remaining: 0, reset_at: new Date(Date.now() + 600_000).toISOString() }], error: null };
    });
    const res = await call(upload('jpg'));
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ material: { id: 'material-1' }, extracted: false, ocr: false, ocrSkipped: 'daily_limit', asAide: false });
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: null }));
  });

  it('refuses a file whose bytes do not match its extension', async () => {
    download.mockResolvedValue({ data: bytes('PK\u0003\u0004 a zip renamed to png'), error: null });
    const res = await call(upload('png'));
    expect(res.statusCode).toBe(422);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('stores null text when the photo has no readable text', async () => {
    download.mockResolvedValue({ data: bytes(PNG), error: null });
    mocks.generate.mockResolvedValue({ text: 'NO_TEXT.', provider: 'gemini-lite', error: null });
    const res = await call(upload('png'));
    expect(res.body).toMatchObject({ extracted: false, ocr: false });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: null }));
  });

  it('registers the upload with null text when the OCR provider fails', async () => {
    download.mockResolvedValue({ data: bytes(PNG), error: null });
    mocks.generate.mockResolvedValue({ text: '', provider: null, error: new Error('429 quota') });
    const res = await call(upload('png'));
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ extracted: false, ocr: false });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ extracted_text: null }));
  });

  it('skips OCR for an image over the inline size limit', async () => {
    ownedObject.size = 13 * 1024 * 1024;
    download.mockResolvedValue({ data: bytes(PNG), error: null });
    const res = await call(upload('png'));
    expect(res.statusCode).toBe(200);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('does not OCR file types Gemini cannot read', async () => {
    download.mockResolvedValue({ data: bytes('GIF89a'), error: null });
    const res = await call(upload('gif'));
    expect(res.statusCode).toBe(200);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
});

describe('POST /api/extract — academic aide badge', () => {
  let aideAnswer;
  beforeEach(() => {
    aideAnswer = { data: true, error: null };
    mocks.findCourse.mockReturnValue({ code: 'DSC 111', slug: 'known-course', level: 100, materialsDepartment: 'general' });
    rpc.mockImplementation(async (name) => {
      if (name === 'consume_rate_limit') return { data: [{ allowed: true, remaining: 19, reset_at: new Date(Date.now() + 600_000).toISOString() }], error: null };
      if (name === 'is_aide_for') return aideAnswer;
      return { data: [ownedObject], error: null };
    });
  });

  it('stamps an upload by the current aide for the uploader’s department and the course level', async () => {
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body.asAide).toBe(true);
    // Asked on the uploader's own client, with the profile department — never the body.
    expect(rpc).toHaveBeenCalledWith('is_aide_for', { p_department: 'dataScience', p_level: '100L' });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ uploaded_as_aide: true }));
  });

  it('no longer stamps or even asks about a course rep', async () => {
    const res = await call();
    expect(res.body).not.toHaveProperty('asRep');
    expect(rpc).not.toHaveBeenCalledWith('is_rep_for', expect.anything());
    expect(insert.mock.calls[0][0]).not.toHaveProperty('uploaded_as_rep');
  });

  it('ignores a client-sent badge and leaves the column out for a non-aide', async () => {
    aideAnswer = { data: false, error: null };
    const req = request();
    req.body.uploaded_as_aide = true;
    req.body.uploaded_as_rep = true;
    req.body.asAide = true;
    const res = await call(req);
    expect(res.body.asAide).toBe(false);
    expect(insert.mock.calls[0][0]).not.toHaveProperty('uploaded_as_aide');
    expect(insert.mock.calls[0][0]).not.toHaveProperty('uploaded_as_rep');
  });

  it('uploads without the badge when the aide check errors', async () => {
    aideAnswer = { data: null, error: { code: 'PGRST202', message: 'function not found' } };
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body.asAide).toBe(false);
    expect(insert.mock.calls[0][0]).not.toHaveProperty('uploaded_as_aide');
  });

  it('never asks for a foundation-mode student, who cannot be an aide', async () => {
    profile.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { department: 'general' } }) }) }) });
    await call();
    expect(rpc).not.toHaveBeenCalledWith('is_aide_for', expect.anything());
  });

  it('registers an aide upload without the badge when the column is not migrated yet', async () => {
    insert
      .mockReturnValueOnce({ select: () => ({ single: async () => ({ data: null, error: { code: 'PGRST204', message: 'no uploaded_as_aide column' } }) }) })
      .mockReturnValueOnce({ select: () => ({ single: async () => ({ data: { id: 'material-1' }, error: null }) }) });
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body.asAide).toBe(false);
    expect(insert).toHaveBeenCalledTimes(2);
    expect(insert.mock.calls[1][0]).not.toHaveProperty('uploaded_as_aide');
  });
});

describe('tidyText', () => {
  it('collapses spaces and tabs, trims each line, and keeps line breaks', () => {
    expect(tidyText('  Week 1  \r\n  Topic:\t  CIA   triad \n - Confidentiality  ')).toBe('Week 1\nTopic: CIA triad\n- Confidentiality');
  });

  it('keeps one blank line between paragraphs at most', () => {
    expect(tidyText('Para one\n\n\n\n\nPara two\r\r\rPara three')).toBe('Para one\n\nPara two\n\nPara three');
  });
});
