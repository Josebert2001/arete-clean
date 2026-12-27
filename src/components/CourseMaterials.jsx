import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import {
  Upload, FileText, Image as ImageIcon, Download,
  X, CheckCircle2, AlertCircle, Loader2, Paperclip, Trash2, BadgeCheck,
} from 'lucide-react';
import { supabase, isConfigured, getAccessToken } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { MATERIAL_QUOTA } from '../utils/materialQuota';
import { rateLimitMessage } from '../utils/rateLimitMessage';

const BUCKET = 'course-materials';
const MAX_MB = 20;
const MAX_BYTES = MAX_MB * 1024 * 1024;
// Extension → the type the file is stored (and later opened) as. Named here
// rather than taken from the device, which often sends none or an unusual one.
// ZIP and the old Office formats are refused: they can carry a program that
// api/_lib/fileSafety.js could not check for.
const FILE_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
};
const ALLOWED_EXT = new Set(Object.keys(FILE_TYPES));
const CONVERT_FIRST = { doc: 'Word', ppt: 'PowerPoint', xls: 'Excel' };

function refusedTypeMessage(fileExt) {
  if (CONVERT_FIRST[fileExt]) return `Old ${CONVERT_FIRST[fileExt]} files (.${fileExt}) can hide a virus. Open it, save it as a PDF or .${fileExt}x, and upload that.`;
  if (fileExt === 'zip') return 'ZIP files can hide a virus. Upload the files inside it one by one.';
  return `File type .${fileExt} is not allowed. Use PDF, Word, PowerPoint, Excel, text or a photo.`;
}

function fmtSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

function ext(name) {
  return (name ?? '').split('.').pop().toLowerCase();
}

function FileIcon({ type, className }) {
  const imgTypes = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
  if (imgTypes.includes(type)) return <ImageIcon className={className} />;
  return <FileText className={className} />;
}

// Build the download link from the storage path, never from a stored URL —
// a DB row's file_url could be tampered with to point anywhere (or be a
// javascript: URL), while a bucket path can only resolve inside our bucket.
//
// The bucket is private (migration 20261110000000): a file opens through a
// short-lived signed link that only a signed-in student can mint, and only for
// a material that is registered and not hidden. The public URL is the fallback
// for a database where that migration has not been applied yet — there the
// bucket is still public and signing someone else's file is refused. Once the
// bucket is private the fallback simply stops resolving, which is the point.
const MATERIAL_COLUMNS = 'id, display_name, file_path, file_size, file_type, description, uploaded_at, uploaded_by_me';

// Academic-aide uploads first, then a course rep's (the badge reps carried
// before aides took over the notes), otherwise keeping the newest-first order
// the query returned (Array.prototype.sort is stable).
const sharedRank = (m) => (m.uploaded_as_aide ? 2 : m.uploaded_as_rep ? 1 : 0);
function sharedFirst(list) {
  return [...list].sort((a, b) => sharedRank(b) - sharedRank(a));
}

// Each badge column arrives in a hand-applied migration — uploaded_as_rep in
// 20261203000000, uploaded_as_aide in 20261203050000 — and a select naming a
// missing column fails outright. Try the newest set first and drop one each
// time the database says a column is missing.
const BADGE_COLUMN_SETS = ['uploaded_as_rep, uploaded_as_aide', 'uploaded_as_rep', ''];

// What the uploader is told about a photo or scan after registration
// (api/extract.js reports `ocr` / `ocrSkipped`). Nothing for an ordinary file.
function ocrNote(payload) {
  if (payload?.ocr) return 'We read the text in your photo or scan, so the AI Tutor can use it for this course.';
  if (payload?.ocrSkipped === 'daily_limit') return 'You have reached today’s limit for reading photos and scans, so the AI Tutor will not see this file’s text.';
  return '';
}

function materialUrl(filePath, signedUrls) {
  if (!filePath) return null;
  return signedUrls?.[filePath] || supabase.storage.from(BUCKET).getPublicUrl(filePath).data.publicUrl;
}

// Long enough to outlast a study session with the page left open; short enough
// that a link pasted into a group chat stops working the same day.
const SIGNED_URL_TTL_SECONDS = 6 * 60 * 60;

// `department` is the materials pool this course's uploads live in — see
// materialsDepartmentFor() in data/departments.js. Both the listing and the
// insert below are scoped to it, so two departments' distinct courses can share
// a slug without their materials mixing, while genuinely shared courses stay
// pooled across every programme.
export default function CourseMaterials({ courseCode, courseSlug, department }) {
  const { user } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [signedUrls, setSignedUrls] = useState({});
  // The id, not the user object: a new object for the same student must not
  // re-mint every link.
  const userId = user?.id;
  const [fetching, setFetching] = useState(isConfigured);
  const [loadError, setLoadError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [file, setFile] = useState(null);
  const [desc, setDesc] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [doneNote, setDoneNote] = useState('');
  // Two-step delete: the first click arms the confirmation inline, the second
  // performs it. An inline arm rather than window.confirm — a native modal
  // blocks the whole page and looks nothing like the rest of the app.
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [reportAvailable, setReportAvailable] = useState(false);
  const [reportId, setReportId] = useState(null);
  const [reportReason, setReportReason] = useState('wrong');
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportReply, setReportReply] = useState('');
  const [uploadCount, setUploadCount] = useState(null);
  const fileRef = useRef();
  const requestGeneration = useRef(0);
  const currentCourse = useRef({ courseSlug, department });

  useLayoutEffect(() => {
    if (currentCourse.current.courseSlug !== courseSlug || currentCourse.current.department !== department) {
      setFile(null);
      setDesc('');
      setShowForm(false);
      setDone(false);
      setError('');
      setReportId(null);
      setReportReply('');
      if (fileRef.current) fileRef.current.value = '';
    }
    currentCourse.current = { courseSlug, department };
  }, [courseSlug, department]);

  const isCurrentCourse = useCallback((slug, pool) => (
    currentCourse.current.courseSlug === slug && currentCourse.current.department === pool
  ), []);

  // A failed fetch must not fall through to the "No materials yet" empty
  // state: that reads as "nothing has been shared", and a student who
  // believes it re-uploads a file that is already there.
  const load = useCallback(async () => {
    const generation = ++requestGeneration.current;
    setLoadError('');
    setFetching(true);
    // uploaded_by is not selectable — the column grant was revoked in
    // 20260827010000_materials_server_insert.sql so an upload can't be
    // correlated to a student. "Is this mine?" is answered by uploaded_by_me,
    // a boolean the view computes against auth.uid() without exposing the id.
    try {
      const fetchList = (columns) => supabase
        .from('course_materials_visible')
        .select(columns)
        .eq('course_slug', courseSlug)
        .eq('department', department)
        .order('uploaded_at', { ascending: false });
      let data;
      let fetchError;
      for (const badges of BADGE_COLUMN_SETS) {
        ({ data, error: fetchError } = await fetchList(badges ? `${MATERIAL_COLUMNS}, ${badges}` : MATERIAL_COLUMNS));
        if (fetchError?.code !== '42703' && fetchError?.code !== 'PGRST204') break;
      }
      if (generation !== requestGeneration.current || !isCurrentCourse(courseSlug, department)) return;
      setLoadError(fetchError ? 'Could not load shared materials. Check your connection and try again.' : '');
      setMaterials(sharedFirst(data ?? []));
    } catch {
      if (generation !== requestGeneration.current || !isCurrentCourse(courseSlug, department)) return;
      setLoadError('Could not load shared materials. Check your connection and try again.');
      setMaterials([]);
    } finally {
      if (generation === requestGeneration.current && isCurrentCourse(courseSlug, department)) setFetching(false);
    }
  }, [courseSlug, department, isCurrentCourse]);

  useEffect(() => {
    if (!isConfigured) return;
    let active = true;
    void Promise.resolve().then(() => { if (active) load(); });
    return () => {
      active = false;
      requestGeneration.current += 1;
    };
  }, [load]);

  // Mint the signed links for whatever is listed. Failure is not an error state:
  // materialUrl() falls back to the public URL, which is correct wherever the
  // bucket is still public.
  useEffect(() => {
    const paths = materials.map(m => m.file_path).filter(Boolean);
    if (!isConfigured || !userId || !paths.length) return;
    let active = true;
    (async () => {
      try {
        const { data, error: signError } = await supabase.storage.from(BUCKET)
          .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
        if (!active || signError || !Array.isArray(data)) return;
        const next = {};
        for (const row of data) {
          if (row?.path && row.signedUrl && !row.error) next[row.path] = row.signedUrl;
        }
        setSignedUrls(next);
      } catch {
        // Offline or storage unreachable: keep the fallback links.
      }
    })();
    return () => { active = false; };
  }, [materials, userId]);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;
    supabase.rpc('material_reporting_available').then(({ data, error: probeError }) => {
      if (active) setReportAvailable(!probeError && data === true);
    }).catch(() => { if (active) setReportAvailable(false); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase.rpc('my_material_upload_count')
      .then(({ data, error: countError }) => { if (active) setUploadCount(countError ? null : data); })
      .catch(() => { if (active) setUploadCount(null); });
    return () => { active = false; };
  }, [user, done]);

  async function handleReport(e, materialId) {
    e.preventDefault();
    setReportBusy(true);
    setReportReply('');
    try {
      const { data, error: reportError } = await supabase.rpc('report_material', {
        p_material_id: materialId, p_reason: reportReason, p_details: reportDetails.trim() || null,
      });
      if (reportError?.code === 'PGRST202' || reportError?.code === '42883') {
        setReportAvailable(false);
        setReportId(null);
        return;
      }
      const reply = Array.isArray(data) ? data[0] : data;
      setReportReply(reportError ? 'Could not submit the report. Please try again.' : reply?.message || 'Report submitted.');
      if (reply?.ok) { setReportId(null); setReportDetails(''); load(); }
    } catch {
      setReportReply('Could not submit the report. Please try again.');
    } finally {
      setReportBusy(false);
    }
  }

  function handleFilePick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setError('');
    const fileExt = ext(f.name);
    if (!ALLOWED_EXT.has(fileExt)) {
      setError(refusedTypeMessage(fileExt));
      return;
    }
    if (f.size > MAX_BYTES) {
      setError(`File is too large. Maximum is ${MAX_MB} MB.`);
      return;
    }
    setFile(f);
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!user) { setError('Please sign in to upload.'); return; }
    if (!file) { setError('Please select a file.'); return; }
    const uploadCourseSlug = courseSlug;
    const uploadDepartment = department;
    setUploading(true);
    setError('');
    let uploadedPath = null;

    try {
      const fileExt = ext(file.name);
      const path = `${courseSlug}/${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;

      const { error: storageErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, new File([file], file.name, { type: FILE_TYPES[fileExt] }), { contentType: FILE_TYPES[fileExt] });
      if (storageErr) throw storageErr;
      uploadedPath = path;

      // The server writes the course_materials row — the browser no longer can,
      // and must not: it would otherwise be choosing `extracted_text`, which is
      // fed to every student's AI tutor for this course. /api/extract downloads
      // the object we just stored, extracts the text from the real bytes, and
      // derives course_code, the materials pool and uploaded_by itself. Unlike
      // the old extraction step this is NOT optional — if it fails there is no
      // row, so the error has to surface.
      const token = await getAccessToken();
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          filePath: path,
          fileType: fileExt,
          courseSlug,
          displayName: file.name,
          description: desc.trim() || null,
          fileSize: file.size,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(res.status === 429
          ? rateLimitMessage('extract', res.headers.get('Retry-After'))
          : payload.error || 'Could not save the material. Please try again.');
      }

      if (isCurrentCourse(uploadCourseSlug, uploadDepartment)) {
        setDone(true);
        setDoneNote([
          payload?.asAide ? 'It carries your academic aide badge and is listed first. Turn it into class notes from your academic aide page.' : '',
          ocrNote(payload),
        ].filter(Boolean).join(' '));
        setFile(null);
        setDesc('');
        setShowForm(false);
        setTimeout(() => setDone(false), 5000);
        load();
      }
    } catch (err) {
      let cleanupError = null;
      if (uploadedPath) {
        try {
          const { error: removeError } = await supabase.storage.from(BUCKET).remove([uploadedPath]);
          cleanupError = removeError;
        } catch (removeError) { cleanupError = removeError; }
      }
      if (isCurrentCourse(uploadCourseSlug, uploadDepartment)) {
        setError(`${err?.message ?? 'Upload failed. Please try again.'}${cleanupError ? ' The uploaded file could not be cleaned up; please contact support.' : ''}`);
      }
    } finally {
      setUploading(false);
    }
  }

  // Removes a material the signed-in student uploaded: the row first (RLS
  // restricts this to their own, see the DELETE policy), then the object. Order
  // matters — an orphaned row would render a dead download link, whereas an
  // orphaned object is invisible and gets swept separately. A storage failure
  // is therefore not surfaced as an error: the material is already gone from
  // every listing, which is what the student asked for.
  async function handleDelete(material) {
    const deleteCourseSlug = courseSlug;
    const deleteDepartment = department;
    setDeletingId(material.id);
    setError('');
    try {
      const { error: rowErr } = await supabase
        .from('course_materials')
        .delete()
        .eq('id', material.id);
      if (rowErr) throw rowErr;

      await supabase.storage.from(BUCKET).remove([material.file_path]);

      if (isCurrentCourse(deleteCourseSlug, deleteDepartment)) {
        setConfirmId(null);
        setMaterials(prev => prev.filter(m => m.id !== material.id));
        load();
      }
    } catch (err) {
      if (isCurrentCourse(deleteCourseSlug, deleteDepartment)) {
        setError(err?.message ?? 'Could not remove that material. Please try again.');
      }
    } finally {
      setDeletingId(null);
    }
  }

  function closeForm() {
    setShowForm(false);
    setFile(null);
    setDesc('');
    setError('');
  }

  /* ── Not configured ─────────────────────────────────────────────── */
  if (!isConfigured) {
    return (
      <div className="bg-cream border border-dashed border-coffee-300 rounded-xl p-6 flex items-start gap-4">
        <div className="w-9 h-9 rounded-lg bg-coffee-100 flex items-center justify-center shrink-0 mt-0.5">
          <Paperclip size={18} className="text-coffee-500" />
        </div>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="font-display font-bold text-ink">Student Materials</h2>
            <span className="text-xs font-mono px-2 py-0.5 bg-coffee-100 text-coffee-600 rounded-full">Setup required</span>
          </div>
          <p className="text-sm text-coffee-700 leading-relaxed">
            Add{' '}
            <code className="font-mono text-xs bg-coffee-100 px-1 rounded">VITE_SUPABASE_URL</code>
            {' '}and{' '}
            <code className="font-mono text-xs bg-coffee-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>
            {' '}to your environment variables to enable student file uploads.
          </p>
        </div>
      </div>
    );
  }

  /* ── Configured ─────────────────────────────────────────────────── */
  return (
    <div className="space-y-6">

      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display font-bold text-ink flex items-center gap-2">
            <Paperclip size={16} className="text-coffee-700" />
            Student Materials
          </h2>
          <p className="mt-1 text-xs text-coffee-600">Shared by students; lecturers and Areté have not checked these files, and they may be wrong.</p>
          {!fetching && (
            <p className="text-xs text-coffee-600 mt-0.5">
              {materials.length === 0
                ? 'Notes, slides & past questions shared by students — click any to open'
                : `${materials.length} file${materials.length !== 1 ? 's' : ''} shared by students · click any to open`}
            </p>
          )}
        </div>
        {!showForm && (
          user ? (
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-cream transition-colors hover:bg-coffee-700 sm:self-start"
            >
              <Upload size={13} />
              Upload
            </button>
          ) : (
            <p className="text-xs text-coffee-600 sm:self-center">
              Sign in (top right) to upload materials
            </p>
          )
        )}
      </div>

      {/* Success banner */}
      {done && (
        <div className="flex items-center gap-2 px-4 py-3 bg-moss/10 border border-moss/20 rounded-lg text-sm text-moss font-medium">
          <CheckCircle2 size={15} />
          <span>
            Material uploaded and now visible to all students in {courseCode}.
            {doneNote && <span className="block mt-0.5 font-normal text-coffee-700">{doneNote}</span>}
          </span>
        </div>
      )}

      {/* Upload form */}
      {showForm && (
        <form onSubmit={handleUpload} className="bg-paper border border-coffee-200 rounded-xl p-5 space-y-4">
          {uploadCount !== null && <p className="text-xs text-coffee-600">{uploadCount} of {MATERIAL_QUOTA.maxFiles} uploads used</p>}
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-ink text-sm">Upload a Material</h3>
            <button
              type="button"
              onClick={closeForm}
              className="text-coffee-400 hover:text-ink transition-colors"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>

          {/* File picker */}
          {!file ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full border-2 border-dashed border-coffee-200 hover:border-coffee-400 rounded-xl p-8 text-center transition-colors group"
            >
              <Upload size={26} className="mx-auto mb-2 text-coffee-300 group-hover:text-coffee-600 transition-colors" />
              <p className="text-sm font-medium text-coffee-700 group-hover:text-ink transition-colors">
                Click to select a file
              </p>
              <p className="text-xs text-coffee-600 mt-1">
                PDF, DOCX, PPTX, XLSX, TXT, photos · Max {MAX_MB} MB
              </p>
            </button>
          ) : (
            <div className="flex items-center gap-3 px-4 py-3 bg-coffee-50 border border-coffee-200 rounded-xl">
              <FileText size={18} className="text-coffee-700 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink truncate">{file.name}</p>
                <p className="text-xs text-coffee-600">{fmtSize(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-coffee-400 hover:text-ink transition-colors shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            className="sr-only"
            onChange={handleFilePick}
            accept=".pdf,.docx,.pptx,.xlsx,.txt,.png,.jpg,.jpeg,.gif"
          />

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-coffee-700 mb-1.5">
              Description{' '}
              <span className="text-coffee-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={desc}
              onChange={e => setDesc(e.target.value)}
              placeholder={`e.g. Week 5 lecture notes on ${courseCode} — covers exam topics`}
              maxLength={200}
              rows={2}
              className="w-full px-3 py-2 text-sm bg-cream border border-coffee-200 rounded-lg text-ink placeholder:text-coffee-400 focus:outline-none focus:border-coffee-400 resize-none"
            />
          </div>

          <p className="text-xs leading-relaxed text-coffee-700">
            Other students can open this file. Leave out names with registration numbers, results, phone
            numbers and ID cards, and share only what you are allowed to share.
          </p>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 text-sm text-rust">
              <AlertCircle size={14} className="shrink-0" />
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={uploading || !file}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-ink text-cream text-sm font-semibold rounded-lg hover:bg-coffee-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <Upload size={14} />
                Upload to {courseCode}
              </>
            )}
          </button>
        </form>
      )}

      {/* Materials list */}
      {fetching ? (
        <div className="space-y-3">
          {[0, 1].map(i => (
            <div key={i} className="bg-paper border border-coffee-100 rounded-xl p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="w-9 h-9 bg-coffee-100 rounded-lg shrink-0" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="h-3 bg-coffee-100 rounded w-2/3" />
                  <div className="h-2.5 bg-coffee-50 rounded w-1/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : loadError && materials.length === 0 ? (
        <div role="alert" className="text-center py-14">
          <AlertCircle size={32} className="mx-auto mb-3 text-rust" />
          <p className="font-display font-bold text-ink mb-1">Couldn&apos;t load materials</p>
          <p className="text-sm text-coffee-600 mb-5">{loadError}</p>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 text-sm font-medium px-4 py-2 border border-coffee-300 rounded-lg text-coffee-700 hover:border-ink hover:text-ink transition-colors"
          >
            Try again
          </button>
        </div>
      ) : materials.length === 0 && !showForm ? (
        <div className="text-center py-14">
          <Paperclip size={32} className="mx-auto mb-3 text-coffee-200" />
          <p className="font-display font-bold text-ink mb-1">No materials yet</p>
          <p className="text-sm text-coffee-600 mb-5">
            Be the first to share a resource for {courseCode}.
          </p>
          {user ? (
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium px-4 py-2 border border-coffee-300 rounded-lg text-coffee-700 hover:border-ink hover:text-ink transition-colors"
            >
              <Upload size={13} />
              Upload a material
            </button>
          ) : (
            <p className="text-xs text-coffee-600">Sign in (top right) to upload materials.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {materials.map(m => (
            // A div, not an anchor: the Remove control below has to be a sibling
            // of the link rather than nested inside it — a button inside an <a>
            // is invalid markup and swallows the click on some browsers.
            <div
              key={m.id}
              className="group flex h-full flex-col rounded-xl border border-coffee-200 bg-paper p-4 transition-all hover:border-ink hover:shadow-sm"
            >
              <a
                href={materialUrl(m.file_path, signedUrls)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 flex-col"
              >
                {/* Top row — icon + type badge */}
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-coffee-100 transition-colors group-hover:bg-ink/5">
                    <FileIcon type={m.file_type} className="h-4 w-4 text-coffee-600 group-hover:text-ink" />
                  </div>
                  <span className="rounded-full bg-coffee-100 px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-coffee-600">
                    {m.file_type}
                  </span>
                </div>

                {/* Name + description */}
                <p className="text-sm font-semibold leading-snug text-ink line-clamp-2">{m.display_name}</p>
                {m.uploaded_as_aide || m.uploaded_as_rep ? (
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-moss">
                    <BadgeCheck size={12} aria-hidden="true" />
                    <span>
                      <span className="font-semibold">{m.uploaded_as_aide ? 'Shared by an academic aide' : 'Shared by a course rep'}</span>
                      {' · not reviewed by a lecturer'}
                    </span>
                  </span>
                ) : (
                  <span className="mt-1 text-[11px] text-rust">Student upload · not reviewed</span>
                )}
                {m.description && (
                  <p className="mt-1 text-xs leading-relaxed text-coffee-600 line-clamp-2">
                    {m.description}
                  </p>
                )}

                {/* Footer — meta + open affordance, pinned to bottom */}
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <span className="font-mono text-[11px] text-coffee-500">
                    {m.file_size ? `${fmtSize(m.file_size)} · ` : ''}{timeAgo(m.uploaded_at)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-coffee-600 transition-colors group-hover:text-ink">
                    <Download size={11} />
                    Open
                  </span>
                </div>
              </a>

              {/* Only on the student's own uploads — uploaded_by_me is computed
                  in the database so the uploader's id never reaches the client. */}
              {m.uploaded_by_me && (
                <div className="mt-3 border-t border-coffee-100 pt-2.5">
                  {confirmId === m.id ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-coffee-600">Remove this file?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          disabled={deletingId === m.id}
                          className="rounded px-2 py-1 text-[11px] font-medium text-coffee-600 transition-colors hover:text-ink disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          disabled={deletingId === m.id}
                          className="inline-flex items-center gap-1 rounded bg-rust px-2 py-1 text-[11px] font-semibold text-cream transition-opacity hover:opacity-90 disabled:opacity-50"
                        >
                          {deletingId === m.id && <Loader2 size={10} className="animate-spin" />}
                          {deletingId === m.id ? 'Removing…' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(m.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-coffee-500 transition-colors hover:text-rust"
                    >
                      <Trash2 size={11} />
                      Remove
                    </button>
                  )}
                </div>
              )}
              {!m.uploaded_by_me && reportAvailable && (
                <div className="mt-3 border-t border-coffee-100 pt-2.5">
                  {reportId === m.id ? (
                    <form onSubmit={e => handleReport(e, m.id)} className="space-y-2">
                      <label htmlFor={`reason-${m.id}`} className="block text-xs text-coffee-700">Reason for report</label>
                      <select id={`reason-${m.id}`} value={reportReason} onChange={e => setReportReason(e.target.value)} className="w-full rounded border border-coffee-300 bg-paper p-2 text-xs">
                        <option value="wrong">Wrong information</option><option value="offensive">Offensive</option>
                        <option value="copyright">Copyright</option><option value="personal_info">Personal information</option>
                        <option value="spam">Spam</option><option value="other">Harmful file or something else</option>
                      </select>
                      <label htmlFor={`details-${m.id}`} className="block text-xs text-coffee-700">Details (optional)</label>
                      <textarea id={`details-${m.id}`} maxLength={500} value={reportDetails} onChange={e => setReportDetails(e.target.value)} className="w-full rounded border border-coffee-300 bg-paper p-2 text-xs" />
                      <div className="flex gap-2"><button type="submit" disabled={reportBusy} className="text-xs font-medium text-rust">Submit report</button><button type="button" onClick={() => setReportId(null)} className="text-xs text-coffee-600">Cancel</button></div>
                    </form>
                  ) : <button type="button" onClick={() => { setReportId(m.id); setReportReply(''); }} className="text-xs text-coffee-600 hover:text-rust">Report</button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {reportReply && <p role="status" className="text-xs text-coffee-700">{reportReply}</p>}
    </div>
  );
}
