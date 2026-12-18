import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
  size?: 'sm' | 'md';
  onCopied?: () => void;
}

export function CopyButton({ text, label = '复制', className = '', size = 'sm', onCopied }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const sizeClass =
    size === 'sm'
      ? 'px-2.5 py-1 text-xs gap-1.5 rounded-md'
      : 'px-3 py-1.5 text-sm gap-1.5 rounded-lg';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!text}
      className={`inline-flex items-center font-medium border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        copied
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/80'
      } ${sizeClass} ${className}`}
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {label && <span>{copied ? '已复制' : label}</span>}
    </button>
  );
}
