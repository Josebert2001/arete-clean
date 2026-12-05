import { useState } from 'react';
import { ShieldCheck, Copy, Check, Loader2 } from 'lucide-react';
import { callSecureBuild } from './useSecureBuild';

function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

function CopyField({ label, value, id }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (old browser, insecure context): the value stays selectable.
      setCopied(false);
    }
  };
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-coffee-700 mb-1">{label}</label>
      <div className="flex gap-2">
        <input id={id} readOnly value={value} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 px-3 py-2.5 text-xs font-mono bg-cream border border-coffee-200 rounded-lg text-ink" />
        <button type="button" onClick={copy} className="btn-ghost px-3 shrink-0" aria-label={`Copy ${label}`}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
        </button>
      </div>
    </div>
  );
}

// Ownership proof for a project's live URL. The token is the project's own;
// it changes whenever the URL changes (database trigger).
export default function VerifyDomain({ project, onVerified }) {
  const host = hostOf(project.url);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  if (project.verified && project.verified_host === host) {
    return (
      <div className="flex items-start gap-3 text-sm text-coffee-700">
        <ShieldCheck size={20} className="text-moss shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="text-ink">{host}</strong> is verified ({project.verify_method === 'dns' ? 'DNS record' : 'verification file'}).
          Keep the record or file in place: it is checked again before every scan.
        </p>
      </div>
    );
  }

  const verify = async (method) => {
    setBusy(true);
    setResult(null);
    const data = await callSecureBuild('verify', { projectId: project.id, method });
    setBusy(false);
    setResult(data);
    if (data?.verified) onVerified?.();
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-coffee-700 leading-relaxed">
        Before anything checks <strong className="text-ink">{host}</strong>, prove it is yours. Use whichever is easier — you only need one.
      </p>

      <div className="border border-coffee-200 rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-ink text-sm">Option A · DNS TXT record</h3>
        <p className="text-xs text-coffee-700">
          In your domain’s DNS settings, add a TXT record on <span className="font-mono">{host}</span>. If that name is a CNAME (common on Vercel, Netlify or Render), add it on <span className="font-mono">_arete-verify.{host}</span> instead.
        </p>
        <CopyField id="sb-txt-name" label="Name" value={`_arete-verify.${host}`} />
        <CopyField id="sb-txt-value" label="Value" value={`arete-verify=${project.verify_token}`} />
        <button type="button" className="btn-primary text-sm disabled:opacity-50" disabled={busy} onClick={() => verify('dns')}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : null} Check DNS
        </button>
      </div>

      <div className="border border-coffee-200 rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-ink text-sm">Option B · Verification file</h3>
        <p className="text-xs text-coffee-700">Publish a plain-text file at this address containing only the token.</p>
        <CopyField id="sb-file-url" label="File address" value={`https://${host}/.well-known/arete-verify.txt`} />
        <CopyField id="sb-file-token" label="File contents" value={project.verify_token} />
        <button type="button" className="btn-primary text-sm disabled:opacity-50" disabled={busy} onClick={() => verify('file')}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : null} Check file
        </button>
      </div>

      {result && (
        <div role="status" className={`text-sm rounded-xl p-4 border ${result.verified ? 'border-moss/30 bg-moss/5' : 'border-coffee-200 bg-paper'}`}>
          {result.error && <p className="text-rust">{result.error}</p>}
          {result.verified && <p className="text-ink font-semibold">Verified. You can run the website checks now.</p>}
          {!result.error && !result.verified && (
            <>
              <p className="font-semibold text-ink mb-1">Not verified yet</p>
              <ul className="list-disc pl-5 text-coffee-700 space-y-1">
                {(result.attempts ?? []).map((a) => <li key={a.method}>{a.detail}</li>)}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
