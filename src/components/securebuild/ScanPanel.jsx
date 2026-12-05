import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { callSecureBuild } from './useSecureBuild';
import { uploadExtension, MAX_UPLOAD_BYTES as MAX_UPLOAD } from '../../data/securebuild/upload';


export default function ScanPanel({ project, onDone }) {
  const { user } = useAuth();
  const canUrl = Boolean(project.url && project.verified);
  const [useUrl, setUseUrl] = useState(canUrl);
  const [useRepo, setUseRepo] = useState(false);
  const [file, setFile] = useState(null);
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState('idle'); // idle | uploading | scanning
  const [error, setError] = useState('');

  const nothingChosen = !(useUrl && canUrl) && !useRepo && !file;

  const run = async (event) => {
    event.preventDefault();
    setError('');
    if (nothingChosen) { setError('Choose at least one thing to check.'); return; }
    if (!consent) { setError('Please confirm you own this product or have permission to test it.'); return; }

    let upload = null;
    if (file) {
      const ext = uploadExtension(file.name);
      if (!ext) { setError('Upload a .zip of your code, package-lock.json, composer.lock or requirements.txt.'); return; }
      if (file.size === 0) { setError('That file is empty.'); return; }
      if (file.size > MAX_UPLOAD) { setError('The file is larger than 20 MB. Leave out node_modules and build folders.'); return; }
      setPhase('uploading');
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      const { error: upError } = await supabase.storage.from('securebuild-uploads').upload(path, file, { upsert: false, contentType: file.type || 'application/octet-stream' });
      if (upError) { setPhase('idle'); setError(`Upload failed: ${upError.message}`); return; }
      upload = { path, name: file.name };
    }

    setPhase('scanning');
    const data = await callSecureBuild('scan', { projectId: project.id, url: useUrl && canUrl, repo: useRepo, upload, consent: true });
    setPhase('idle');
    if (data?.error && data.status !== 'failed') { setError(data.error); return; }
    setFile(null);
    onDone?.(data);
  };

  const busy = phase !== 'idle';

  return (
    <form onSubmit={run} className="space-y-4">
      <fieldset className="space-y-3">
        <legend className="text-sm text-coffee-700 mb-1">What should we check?</legend>
        <label htmlFor="sb-scan-url" className={`flex items-start gap-3 p-3 rounded-lg border text-sm ${canUrl ? 'border-coffee-200 bg-cream cursor-pointer' : 'border-coffee-200 bg-cream/50 text-coffee-500'}`}>
          <input id="sb-scan-url" type="checkbox" className="mt-0.5" disabled={!canUrl} checked={useUrl && canUrl} onChange={(e) => setUseUrl(e.target.checked)} />
          <span>
            <span className="font-medium text-ink">The live website</span> — HTTPS, security headers, cookies, exposed files
            {!canUrl && <span className="block text-xs mt-1">{project.url ? 'Prove you own the site first.' : 'Add a live URL to the project first.'}</span>}
          </span>
        </label>
        <div className="p-3 rounded-lg border border-coffee-200 bg-cream text-sm">
          <label htmlFor="sb-scan-file" className="block font-medium text-ink mb-1">Your code or dependency file <span className="font-normal text-coffee-600">(optional)</span></label>
          <p className="text-xs text-coffee-600 mb-2">A .zip of your source (≤ 20 MB, without node_modules) — web, mobile or device firmware source (Arduino, ESP-IDF, MicroPython; not .bin images) — or package-lock.json, composer.lock or requirements.txt. Deleted as soon as it has been scanned.</p>
          <input id="sb-scan-file" type="file" accept=".zip,.json,.lock,.txt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs w-full" />
        </div>
        {project.repo_url && (
          <label htmlFor="sb-scan-repo" className="flex items-start gap-3 p-3 rounded-lg border border-coffee-200 bg-cream text-sm cursor-pointer">
            <input id="sb-scan-repo" type="checkbox" className="mt-0.5" checked={useRepo} onChange={(e) => setUseRepo(e.target.checked)} />
            <span><span className="font-medium text-ink">The public GitHub repo</span> — secrets and vulnerable dependencies <span className="block text-xs text-coffee-600 break-all">{project.repo_url}</span></span>
          </label>
        )}
      </fieldset>

      <label htmlFor="sb-scan-consent" className="flex items-start gap-3 text-sm text-coffee-700 cursor-pointer">
        <input id="sb-scan-consent" type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>I own this product, or I have written permission from its owner to test it. I understand that testing systems without permission can be an offence under Nigeria’s Cybercrimes Act.</span>
      </label>

      {error && <p className="text-sm text-rust" role="alert">{error}</p>}

      <button type="submit" className="btn-primary disabled:opacity-50" disabled={busy}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
        {phase === 'uploading' ? 'Uploading…' : phase === 'scanning' ? 'Checking… (up to a minute)' : 'Run checks'}
      </button>
      <p className="text-xs text-coffee-600">Up to 5 scans per project per day. Checks are passive: nothing is attacked or changed.</p>
    </form>
  );
}
