// SecureBuild data access. Reads and the writes a builder may make themselves
// go straight to Supabase through their own RLS-scoped session; anything that
// produces a result (verification, scans, reports, badges) goes through
// /api/securebuild/*, because only the server may write those.

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, authHeaders } from '../../lib/supabase';
import { fetchJsonWithFallback } from '../../utils/apiClient';
import { useAuth } from '../../context/AuthContext';

// PostgREST answers PGRST205 (or Postgres 42P01) while the migration is not
// applied. The pages then say "not set up yet" instead of an error.
export function isNotSetUp(error) {
  return error?.code === 'PGRST205' || error?.code === '42P01' || /sb_[a-z_]+.*(does not exist|schema cache)/i.test(error?.message ?? '');
}

export function isMissingOptOutColumn(error) {
  return ['PGRST204', '42703'].includes(error?.code) && /research_opt_out/.test(error?.message ?? '');
}

function statusFor(error) {
  return isNotSetUp(error) ? 'not_set_up' : 'error';
}

export async function callSecureBuild(action, body) {
  try {
    return await fetchJsonWithFallback(
      `/api/securebuild/${action}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify(body ?? {}),
      },
      'SecureBuild needs the server functions. In local development run `vercel dev`.',
    );
  } catch {
    return { error: 'Network error — check your connection and try again.' };
  }
}

export function useSbProfile() {
  const { user } = useAuth();
  const [state, setState] = useState({ status: 'loading', profile: null });

  const load = useCallback(async () => {
    if (!supabase || !user) { setState({ status: 'error', profile: null }); return; }
    const { data, error } = await supabase.from('sb_profiles').select('*').eq('user_id', user.id).maybeSingle();
    if (error) {
      console.error('SecureBuild profile load failed:', error.message);
      setState({ status: statusFor(error), profile: null });
      return;
    }
    setState({ status: data ? 'ready' : 'missing', profile: data });
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const save = useCallback(async (answers) => {
    const row = {
      user_id: user.id,
      platform_found: answers.platform_found,
      builder_type: answers.builder_type,
      product_category: answers.product_category,
      main_concern: answers.main_concern,
      concern_other: answers.main_concern === 'other' ? String(answers.concern_other ?? '').trim().slice(0, 200) : null,
      prior_audit: answers.prior_audit,
      research_opt_out: answers.research_opt_out === true,
      updated_at: new Date().toISOString(),
    };
    let { error } = await supabase.from('sb_profiles').upsert(row);
    // research_opt_out arrives in a hand-applied migration (20261209010000).
    // Until then, save without it — unless the builder asked to opt out, which
    // must not be silently dropped.
    if (error && isMissingOptOutColumn(error)) {
      if (row.research_opt_out) return 'Leaving the research count is not switched on yet. Untick it to continue, or try again later.';
      const { research_opt_out: _optOut, ...withoutOptOut } = row;
      ({ error } = await supabase.from('sb_profiles').upsert(withoutOptOut));
    }
    if (error) return isNotSetUp(error) ? 'SecureBuild is not set up on the database yet.' : (error.message || 'Could not save your answers.');
    await load();
    return '';
  }, [user, load]);

  return { ...state, save, reload: load };
}

const PROJECT_FIELDS = 'id, name, description, category, type, url, repo_url, verified, verified_host, verify_method, verified_at, verify_token, created_at';

export function useProjects() {
  const { user } = useAuth();
  const [state, setState] = useState({ status: 'loading', projects: [] });

  const load = useCallback(async () => {
    if (!supabase || !user) { setState({ status: 'error', projects: [] }); return; }
    const { data, error } = await supabase.from('sb_projects').select(PROJECT_FIELDS).order('created_at', { ascending: false });
    if (error) {
      console.error('SecureBuild projects load failed:', error.message);
      setState({ status: statusFor(error), projects: [] });
      return;
    }
    setState({ status: 'ready', projects: data ?? [] });
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const create = useCallback(async (values) => {
    const { data, error } = await supabase.from('sb_projects').insert(cleanProject(values)).select('id').single();
    if (error) return { error: error.message || 'Could not create the project.' };
    await load();
    return { id: data.id };
  }, [load]);

  return { ...state, create, reload: load };
}

export function cleanProject(values) {
  const blank = (v) => (String(v ?? '').trim() ? String(v).trim() : null);
  return {
    name: String(values.name ?? '').trim(),
    description: blank(values.description),
    category: values.category,
    type: values.type,
    url: blank(values.url),
    repo_url: blank(values.repo_url)?.replace(/\/$/, '') ?? null,
  };
}

export function useProject(projectId) {
  const [state, setState] = useState({ status: 'loading', project: null, scans: [] });

  const load = useCallback(async () => {
    if (!supabase) { setState({ status: 'error', project: null, scans: [] }); return; }
    const { data: project, error } = await supabase.from('sb_projects').select(PROJECT_FIELDS).eq('id', projectId).maybeSingle();
    if (error) {
      console.error('SecureBuild project load failed:', error.message);
      setState({ status: statusFor(error), project: null, scans: [] });
      return;
    }
    if (!project) { setState({ status: 'not_found', project: null, scans: [] }); return; }
    const { data: scans, error: scanError } = await supabase
      .from('sb_scans')
      .select('id, status, sources, target_host, score, grade, error, created_at, finished_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (scanError) console.error('SecureBuild scans load failed:', scanError.message);
    setState({ status: 'ready', project, scans: scans ?? [] });
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const update = useCallback(async (values) => {
    const { error } = await supabase.from('sb_projects').update(cleanProject(values)).eq('id', projectId);
    if (error) return error.message || 'Could not save the project.';
    await load();
    return '';
  }, [projectId, load]);

  const remove = useCallback(async () => {
    const { error } = await supabase.from('sb_projects').delete().eq('id', projectId);
    return error ? (error.message || 'Could not delete the project.') : '';
  }, [projectId]);

  return { ...state, reload: load, update, remove };
}

// Checklist answers: { [item_key]: { answer, note } }, from one of the two
// answer tables — sb_ndpa_responses, or sb_checklist_answers filtered to one
// checklist ('payments' | 'wizard'). Each change is one upsert on the
// builder's own row, so two tabs cannot clobber each other's other answers.
function useAnswerRows(table, projectId, checklist) {
  const [state, setState] = useState({ status: 'loading', responses: {} });
  // Mirrors state.responses so a failed save can put back exactly what was there.
  const current = useRef({});

  const load = useCallback(async () => {
    if (!supabase) { setState({ status: 'error', responses: {} }); return; }
    let query = supabase.from(table).select('item_key, answer, note, updated_at').eq('project_id', projectId);
    if (checklist) query = query.eq('checklist', checklist);
    const { data, error } = await query;
    if (error) {
      console.error(`SecureBuild ${checklist ?? 'NDPA'} answers load failed:`, error.message);
      setState({ status: statusFor(error), responses: {} });
      return;
    }
    const responses = {};
    for (const row of data ?? []) responses[row.item_key] = { answer: row.answer, note: row.note ?? '' };
    current.current = responses;
    setState({ status: 'ready', responses });
  }, [table, projectId, checklist]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const put = (responses) => {
    current.current = responses;
    setState((s) => ({ ...s, responses }));
  };

  const save = useCallback(async (itemKey, answer, note) => {
    const cleanNote = String(note ?? '').trim().slice(0, 1000);
    const before = current.current;
    put({ ...before, [itemKey]: { answer, note: cleanNote } });
    const row = {
      project_id: projectId,
      item_key: itemKey,
      answer,
      note: cleanNote || null,
      updated_at: new Date().toISOString(),
    };
    if (checklist) row.checklist = checklist;
    const { error } = await supabase.from(table).upsert(row);
    if (error) {
      const restored = { ...current.current };
      if (before[itemKey]) restored[itemKey] = before[itemKey]; else delete restored[itemKey];
      put(restored);
      if (isNotSetUp(error)) return 'SecureBuild is not set up on the database yet.';
      // A checklist this database's CHECK does not list yet (its migration is not applied).
      if (error.code === '23514' && /checklist_allowed/.test(error.message ?? '')) {
        return 'This checklist is not set up on the database yet — ask the site admin to apply the latest SecureBuild migration.';
      }
      return error.message || 'Could not save that answer.';
    }
    return '';
  }, [table, projectId, checklist]);

  return { ...state, save, reload: load };
}

export function useNdpaResponses(projectId) {
  return useAnswerRows('sb_ndpa_responses', projectId, null);
}

/** Answers to the payments checklist or the audit wizard (sb_checklist_answers). */
export function useChecklistAnswers(projectId, checklist) {
  return useAnswerRows('sb_checklist_answers', projectId, checklist);
}

// Where the builder is in the audit wizard, so it resumes where they left
// off: { current_step, completed_steps, threat_model }. A project with no row
// yet starts at step 1. `save` upserts the whole row and rolls back on error.
export function useWizardProgress(projectId) {
  const [state, setState] = useState({ status: 'loading', progress: null });
  const current = useRef(null);

  const load = useCallback(async () => {
    if (!supabase) { setState({ status: 'error', progress: null }); return; }
    const { data, error } = await supabase
      .from('sb_wizard_progress')
      .select('current_step, completed_steps, threat_model, started_at, updated_at')
      .eq('project_id', projectId)
      .maybeSingle();
    if (error) {
      console.error('SecureBuild wizard load failed:', error.message);
      setState({ status: statusFor(error), progress: null });
      return;
    }
    const progress = data
      ? { current_step: data.current_step, completed_steps: data.completed_steps ?? [], threat_model: data.threat_model ?? {} }
      : { current_step: 1, completed_steps: [], threat_model: {} };
    current.current = progress;
    setState({ status: 'ready', progress });
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const save = useCallback(async (patch) => {
    const before = current.current;
    const next = { ...before, ...patch };
    current.current = next;
    setState((s) => ({ ...s, progress: next }));
    const { error } = await supabase.from('sb_wizard_progress').upsert({
      project_id: projectId,
      current_step: next.current_step,
      completed_steps: next.completed_steps,
      threat_model: next.threat_model,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      current.current = before;
      setState((s) => ({ ...s, progress: before }));
      return error.message || 'Could not save your progress.';
    }
    return '';
  }, [projectId]);

  return { ...state, save, reload: load };
}

// One scan's findings, optionally of one check type ('payments', …). A scan
// that is not finished has none to show.
export function useScanFindings(scan, checkType) {
  const [state, setState] = useState({ status: 'loading', rows: [] });
  const scanId = scan?.status === 'done' ? scan.id : null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!scanId) { setState({ status: 'ready', rows: [] }); return; }
      let query = supabase
        .from('sb_findings')
        .select('id, check_type, finding_key, severity, title, evidence_masked, location, detail, status')
        .eq('scan_id', scanId);
      if (checkType) query = query.eq('check_type', checkType);
      const { data, error } = await query;
      if (cancelled) return;
      if (error) {
        console.error('SecureBuild findings load failed:', error.message);
        setState({ status: 'error', rows: [] });
        return;
      }
      setState({ status: 'ready', rows: data ?? [] });
    })();
    return () => { cancelled = true; };
  }, [scanId, checkType]);

  return state;
}

// The project's badges (newest first). Only `public` is the builder's to set;
// everything else is written by the scanner.
export function useBadges(projectId) {
  const [state, setState] = useState({ status: 'loading', badges: [] });

  const load = useCallback(async () => {
    if (!supabase) { setState({ status: 'error', badges: [] }); return; }
    const { data, error } = await supabase
      .from('sb_badges')
      .select('id, scan_id, grade, host, issued_at, expires_at, public')
      .eq('project_id', projectId)
      .order('issued_at', { ascending: false })
      .limit(10);
    if (error) {
      console.error('SecureBuild badges load failed:', error.message);
      setState({ status: statusFor(error), badges: [] });
      return;
    }
    setState({ status: 'ready', badges: data ?? [] });
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const setPublic = useCallback(async (badgeId, isPublic) => {
    const { error } = await supabase.from('sb_badges').update({ public: isPublic }).eq('id', badgeId);
    if (error) return error.message || 'Could not change the badge.';
    await load();
    return '';
  }, [load]);

  return { ...state, reload: load, setPublic };
}

/** Ask the server for a PDF and start the download from its signed link. */
export async function downloadReport(body) {
  const data = await callSecureBuild('report', body);
  if (!data?.url) return data?.error || 'Could not create the report.';
  window.location.assign(data.url);
  return '';
}
