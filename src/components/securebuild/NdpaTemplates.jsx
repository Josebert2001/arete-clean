import { useMemo, useState } from 'react';
import { Copy, Download, Check } from 'lucide-react';
import {
  DATA_KINDS, PRIVACY_DEFAULTS, privacyPolicy, consentText, breachNoticeToNdpc, breachNoticeToUsers,
} from '../../data/securebuild/ndpaTemplates';
import { INPUT_CLASS, LABEL_CLASS } from './SbUi';

const TEMPLATE_TABS = [
  { key: 'privacy', label: 'Privacy policy', file: 'privacy-policy.txt' },
  { key: 'consent', label: 'Consent wording', file: 'consent-wording.txt' },
  { key: 'breach-ndpc', label: 'Breach notice to NDPC', file: 'breach-notice-ndpc.txt' },
  { key: 'breach-users', label: 'Breach notice to users', file: 'breach-notice-users.txt' },
];

function download(text, file) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = file;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Fill-in templates. Everything stays in the browser: nothing typed here is
// saved or sent anywhere.
export default function NdpaTemplates({ productName = '', initialTab = 'privacy' }) {
  const [tab, setTab] = useState(TEMPLATE_TABS.some((t) => t.key === initialTab) ? initialTab : 'privacy');
  const [v, setV] = useState({ ...PRIVACY_DEFAULTS, product: productName });
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  const text = useMemo(() => {
    if (tab === 'consent') return consentText(v);
    if (tab === 'breach-ndpc') return breachNoticeToNdpc(v);
    if (tab === 'breach-users') return breachNoticeToUsers(v);
    return privacyPolicy(v);
  }, [tab, v]);

  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const toggleKind = (kind) => setV((s) => ({
    ...s,
    kinds: s.kinds.includes(kind) ? s.kinds.filter((k) => k !== kind) : [...s.kinds, kind],
  }));

  const copy = async () => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('Copy is blocked in this browser. Select the text and copy it, or download it.');
    }
  };

  const current = TEMPLATE_TABS.find((t) => t.key === tab);
  const field = (k, label, placeholder) => (
    <div>
      <label htmlFor={`sb-tpl-${k}`} className={LABEL_CLASS}>{label}</label>
      <input id={`sb-tpl-${k}`} className={INPUT_CLASS} value={v[k]} onChange={set(k)} placeholder={placeholder} maxLength={300} />
    </div>
  );

  return (
    <div>
      <div role="tablist" aria-label="Templates" className="flex flex-wrap gap-2 mb-4">
        {TEMPLATE_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`text-xs px-3 py-1.5 rounded-full border ${tab === t.key ? 'bg-ink text-cream border-ink' : 'border-coffee-300 text-coffee-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-3 mb-4">
        {field('company', 'Company or business name', 'e.g. Kobo Labs Ltd')}
        {field('product', 'Product name', 'e.g. KoboPay')}
        {tab === 'privacy' && field('email', 'Privacy contact email', 'privacy@example.com')}
        {tab === 'privacy' && field('location', 'Countries data is stored in, outside Nigeria', 'e.g. the EU (Frankfurt)')}
        {tab.startsWith('breach') && field('contact', 'Contact person or channel', 'Name, role, phone, email')}
      </div>

      {tab === 'privacy' && (
        <fieldset className="mb-4">
          <legend className={LABEL_CLASS}>What you collect</legend>
          <div className="grid sm:grid-cols-2 gap-2">
            {DATA_KINDS.map((k) => (
              <label key={k.value} htmlFor={`sb-tpl-kind-${k.value}`} className="flex items-start gap-2 text-sm text-coffee-700">
                <input id={`sb-tpl-kind-${k.value}`} type="checkbox" className="mt-0.5" checked={v.kinds.includes(k.value)} onChange={() => toggleKind(k.value)} />
                {k.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label htmlFor="sb-tpl-output" className={LABEL_CLASS}>{current.label} — edit it to match what you really do</label>
      <textarea id="sb-tpl-output" readOnly value={text} rows={12} className={`${INPUT_CLASS} font-mono text-xs leading-relaxed`} />
      <div className="flex flex-wrap gap-3 mt-3">
        <button type="button" className="btn-ghost text-sm" onClick={copy}>
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn-ghost text-sm" onClick={() => download(text, current.file)}>
          <Download size={14} /> Download .txt
        </button>
      </div>
      {copyError && <p className="text-xs text-rust mt-2" role="alert">{copyError}</p>}
      <p className="text-xs text-coffee-600 mt-3">Nothing you type here is saved or sent anywhere. A template is a starting point: it must describe what your product actually does.</p>
    </div>
  );
}
