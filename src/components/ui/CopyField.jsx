// CopyField — an ID, key or code in monospace with a copy button. Secrets
// (masked) start hidden and have a Reveal button.
import { useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';

export default function CopyField({ value, label, masked = false, className = '', size = 'md' }) {
  const [shown, setShown] = useState(!masked);
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return undefined; const t = setTimeout(() => setCopied(false), 1600); return () => clearTimeout(t); }, [copied]);

  const text = String(value ?? '');
  const display = shown ? text : '•'.repeat(Math.min(Math.max(text.length, 8), 24));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard blocked (http, old browser): fall back to a hidden textarea.
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } finally { ta.remove(); }
    }
    setCopied(true);
  };

  const h = size === 'sm' ? 'h-8' : 'h-9';
  return (
    <div className={`flex ${h} min-w-0 items-center rounded-md border border-zinc-200 bg-zinc-50 ${className}`}>
      <code className="min-w-0 flex-1 truncate px-3 font-mono text-[13px] text-ink" aria-label={label ? `${label}${shown ? '' : ' (hidden)'}` : undefined}>
        {display || '—'}
      </code>
      {masked && (
        <button type="button" onClick={() => setShown((s) => !s)} className="btn-icon h-full w-8 shrink-0 rounded-none border-l border-zinc-200"
          aria-label={shown ? `Hide ${label || 'value'}` : `Reveal ${label || 'value'}`} aria-pressed={shown}>
          {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      )}
      <button type="button" onClick={copy} disabled={!text} className="btn-icon h-full w-8 shrink-0 rounded-l-none border-l border-zinc-200"
        aria-label={`Copy ${label || 'value'}`}>
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
      <span className="sr-only" aria-live="polite">{copied ? `${label || 'Value'} copied` : ''}</span>
    </div>
  );
}
