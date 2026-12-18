import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { currentAcademicSession } from '../utils/academicSession';

/**
 * Answers "is the signed-in user a lecturer, and which courses do they teach?"
 *
 * This decides what the UI SHOWS. It is not the security boundary — every read
 * and write is independently enforced by row-level security in the database,
 * so a student who forces the lecturer screen open still sees and writes
 * nothing.
 *
 * Roles live in `user_roles` (not on `profiles`) because the existing profile
 * policy lets a student edit their own row — a role column there would be
 * self-assignable. `user_roles` has a read-own policy and no write policy, so a
 * role can only be granted from the Supabase dashboard.
 *
 * status is always one of: 'loading' | 'ready' | 'error'. Handle 'error', or a
 * failed request leaves the page spinning forever.
 */
export function useLecturer() {
  const { user, authLoading } = useAuth();
  const [status, setStatus]       = useState('loading');
  const [role, setRole]           = useState(null);
  const [offerings, setOfferings] = useState([]);
  const [repScope, setRepScope]   = useState(null);
  const [repError, setRepError]   = useState(false);
  const [aideScope, setAideScope] = useState(null);
  const [aideError, setAideError] = useState(false);
  const [isClassTutor, setIsClassTutor] = useState(false);

  // Guards against a stale response landing after a newer call started —
  // e.g. one user signs out and another signs in on a shared/kiosk browser
  // before the first call's Promise.all resolves. Without this, that stale
  // response can overwrite the new user's role/offerings with the previous
  // user's.
  const loadToken = useRef(0);

  const load = useCallback(async () => {
    const token = ++loadToken.current;

    if (!supabase || !user) {
      if (token !== loadToken.current) return;
      setRole(null);
      setOfferings([]);
      setRepScope(null);
      setRepError(false);
      setAideScope(null);
      setAideError(false);
      setIsClassTutor(false);
      setStatus('ready');
      return;
    }
    setStatus('loading');

    // Four reads at once: the user's role, the offerings they're linked to
    // (joined to the offering details the console needs to show), and whether
    // they are a course rep or an academic aide. Reps and aides live in their
    // own tables, not user_roles — see migration 20260925000000 for why.
    const [roleRes, offerRes, repRes, aideRes, tutorRes] = await Promise.all([
      supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
      supabase
        .from('offering_lecturers')
        .select('offering_id, course_offerings(id, course_code, course_title, department, level, academic_session)')
        .eq('lecturer_id', user.id),
      supabase.from('course_reps').select('department, level, academic_session').eq('user_id', user.id).maybeSingle(),
      supabase.from('academic_aides').select('department, level, academic_session').eq('user_id', user.id).maybeSingle(),
      // An approved class tutor (migration 20261218000000) may run tutorial
      // classes without being staff. Read-own only.
      supabase.from('class_tutors').select('user_id').eq('user_id', user.id).maybeSingle(),
    ]);

    if (token !== loadToken.current) return;
    // The rep lookup is optional for everyone but a rep, so its failure must
    // not put lecturers and admins behind "could not check your access". A
    // missing table (migration not run yet) just means nobody is a rep; any
    // other failure is surfaced as repError, which only /rep reads.
    const repTableMissing = repRes.error && ['42P01', 'PGRST205'].includes(repRes.error.code);
    let scope = repRes.data ?? null;
    let repLookupError = repRes.error;
    if (repRes.error?.code === '42703' || repRes.error?.code === 'PGRST204') {
      // The frontend may arrive before the hand-applied terms migration.
      const legacy = await supabase.from('course_reps').select('department, level').eq('user_id', user.id).maybeSingle();
      if (token !== loadToken.current) return;
      scope = legacy.data ?? null;
      repLookupError = legacy.error;
    }
    if (roleRes.error || offerRes.error) {
      setStatus('error');
      return;
    }

    // Flatten the joined rows into a plain list of offerings.
    const list = (offerRes.data ?? [])
      .map(r => r.course_offerings)
      .filter(Boolean);

    setRole(roleRes.data?.role ?? null);
    setOfferings(list);
    setRepScope(repLookupError ? null : scope && {
      ...scope,
      active: !scope.academic_session || scope.academic_session === currentAcademicSession(),
    });
    setRepError(!!repLookupError && !repTableMissing);
    // Same rule for aides (migration 20261203050000): a missing table means
    // nobody is an aide yet; any other failure is aideError, read by /aide only.
    const aideTableMissing = aideRes?.error && ['42P01', 'PGRST205'].includes(aideRes.error.code);
    const aide = aideRes?.error ? null : aideRes?.data ?? null;
    setAideScope(aide && { ...aide, active: aide.academic_session === currentAcademicSession() });
    setAideError(!!aideRes?.error && !aideTableMissing);
    // Optional for everyone: a missing table or a failed read just hides
    // "Run a Class" from a tutor until the next load. The database decides
    // anyway — every tutor_* function checks can_run_classes() itself.
    if (tutorRes?.error && !['42P01', 'PGRST205'].includes(tutorRes.error.code)) {
      console.error('Class tutor lookup failed', tutorRes.error);
    }
    setIsClassTutor(!tutorRes?.error && !!tutorRes?.data);
    setStatus('ready');
  }, [user]);

  useEffect(() => {
    if (authLoading) return;   // wait for sign-in to settle, or we query as nobody
    (async () => { await load(); })();
  }, [authLoading, load]);

  return {
    status,
    role,
    offerings,
    isLecturer: role === 'lecturer' || role === 'admin',
    isClassTutor,      // approved by an admin to run classes; not staff
    // Who may open /classroom/teach: same rule as can_run_classes().
    canRunClasses: role === 'lecturer' || role === 'admin' || isClassTutor,
    repScope,          // { department, level, academic_session?, active } or null
    repError,          // the rep lookup itself failed (not "not a rep")
    aideScope,         // { department, level, academic_session, active } or null
    aideError,         // the aide lookup itself failed (not "not an aide")
    reload: load,
  };
}
