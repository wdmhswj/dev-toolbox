import { Globe, ShieldCheck, Star } from 'lucide-react';
import type { ToolMeta } from '../types';

interface ToolHeaderProps {
  tool: ToolMeta;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  actions?: React.ReactNode;
}

export function ToolHeader({ tool, isFavorite, onToggleFavorite, actions }: ToolHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200/80 dark:border-slate-800">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {tool.name}
          </h1>
          <button
            type="button"
            onClick={onToggleFavorite}
            title={isFavorite ? '取消收藏' : '收藏此工具'}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
              isFavorite
                ? 'border-amber-400/40 bg-amber-400/10 text-amber-500'
                : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-amber-500 hover:border-amber-400/40'
            }`}
          >
            <Star className={`w-4 h-4 ${isFavorite ? 'fill-amber-400' : ''}`} />
          </button>
          {tool.isOnline ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
              <Globe className="w-3 h-3" />
              联网查询 · 不存内容
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <ShieldCheck className="w-3 h-3" />
              本地计算 · 零上传
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{tool.description}</p>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}
