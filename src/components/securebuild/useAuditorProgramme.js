import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { auditorError } from '../../data/securebuild/auditorProgramme';
import { isNotSetUp } from './useSecureBuild';

const REQUEST_FIELDS = 'id, project_id, status, share_scan, share_checklists, share_audit, share_ndpa, amount_kobo, currency, paid_at, claimed_at, submitted_at, review_summary, review_body, created_at';

/** One RPC, with a person-readable error. → { data, error } */
export async function sbRpc(name, args) {
  if (!supabase) return { data: null, error: 'Not connected to the database.' };
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    console.error(`SecureBuild ${name} failed:`, error.message);
    return { data: null, error: auditorError(error), notSetUp: isNotSetUp(error) || ['PGRST202', '42883'].includes(error.code) };
  }
  return { data, error: '' };
}

/** The builder's review requests for one project, newest first. */
export function useReviewRequests(projectId) {
  const [state, setState] = useState({ status: 'loading', requests: [] });
  const load = useCallback(async () => {
    if (!supabase) { setState({ status: 'error', requests: [] }); return; }
    const { data, error } = await supabase.from('sb_review_requests').select(REQUEST_FIELDS)
      .eq('project_id', projectId).order('created_at', { ascending: false }).limit(10);
    if (error) {
      console.error('SecureBuild review requests load failed:', error.message);
      setState({ status: isNotSetUp(error) ? 'not_set_up' : 'error', requests: [] });
      return;
    }
    setState({ status: 'ready', requests: data ?? [] });
  }, [projectId]);
  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);
  return { ...state, reload: load };
}

/** The student's side: their application, and — once approved — the queue and their reviews. */
export function useAuditorHome() {
  const { user } = useAuth();
  const [state, setState] = useState({ status: 'loading', auditor: null, open: [], mine: [] });
  const load = useCallback(async () => {
    if (!supabase || !user) { setState({ status: 'error', auditor: null, open: [], mine: [] }); return; }
    const { data: auditor, error } = await supabase.from('sb_auditors')
      .select('status, rooms_solved, applied_at, decided_at').eq('user_id', user.id).maybeSingle();
    if (error) {
      console.error('SecureBuild auditor load failed:', error.message);
      setState({ status: isNotSetUp(error) ? 'not_set_up' : 'error', auditor: null, open: [], mine: [] });
      return;
    }
    if (auditor?.status !== 'approved') { setState({ status: 'ready', auditor, open: [], mine: [] }); return; }
    const [open, mine] = await Promise.all([sbRpc('sb_open_reviews'), sbRpc('sb_my_audits')]);
    if (open.error || mine.error) { setState({ status: 'error', auditor, open: [], mine: [] }); return; }
    setState({ status: 'ready', auditor, open: open.data ?? [], mine: mine.data ?? [] });
  }, [user]);
  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);
  return { ...state, reload: load };
}
