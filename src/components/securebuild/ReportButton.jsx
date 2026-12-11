import { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { downloadReport } from './useSecureBuild';

// Builds the PDF on the server and downloads it from a short signed link.
export default function ReportButton({ projectId, type, scanId = null, label, className = 'btn-ghost text-sm' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setBusy(true);
    setError('');
    const err = await downloadReport({ projectId, type, ...(scanId ? { scanId } : {}) });
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div>
      <button type="button" className={`${className} disabled:opacity-50`} onClick={run} disabled={busy}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
        {busy ? 'Preparing PDF…' : label}
      </button>
      {error && <p className="text-xs text-rust mt-2" role="alert">{error}</p>}
    </div>
  );
}
