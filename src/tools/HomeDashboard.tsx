import { useMemo, useState } from 'react';
import {
  Binary,
  Braces,
  CalendarClock,
  Clock,
  FileDiff,
  Hash,
  KeyRound,
  Languages,
  Lock,
  Network,
  QrCode,
  Regex,
  Search,
  ShieldCheck,
  Star,
  Terminal,
} from 'lucide-react';
import { CATEGORY_LABELS, TOOLS, type ToolCategory, type ToolId } from '../types';

export const TOOL_ICONS: Record<Exclude<ToolId, 'home'>, React.ComponentType<{ className?: string }>> = {
  diff: FileDiff,
  codec: Binary,
  crypto: Lock,
  hash: Hash,
  generator: KeyRound,
  linux: Terminal,
  json: Braces,
  timestamp: Clock,
  regex: Regex,
  translate: Languages,
  cron: CalendarClock,
  subnet: Network,
  qrcode: QrCode,
};

interface HomeDashboardProps {
  favorites: Exclude<ToolId, 'home'>[];
  recent: Exclude<ToolId, 'home'>[];
  onSelect: (id: ToolId) => void;
  onToggleFavorite: (id: Exclude<ToolId, 'home'>) => void;
}

export function HomeDashboard({ favorites, recent, onSelect, onToggleFavorite }: HomeDashboardProps) {
  const [query, setQuery] = useState('');

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [query]);

  const categories: ToolCategory[] = ['core', 'dev', 'ops'];

  const renderCard = (tool: (typeof TOOLS)[number]) => {
    const Icon = TOOL_ICONS[tool.id];
    const isFav = favorites.includes(tool.id);
    return (
      <div
        key={tool.id}
        onClick={() => onSelect(tool.id)}
        className="group relative rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-sky-500/50 dark:hover:border-sky-500/50 p-4 transition-all hover:shadow-md hover:shadow-sky-500/5 cursor-pointer flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className={`p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 ${tool.accent}`}>
            <Icon className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.id);
            }}
            title={isFav ? '取消收藏' : '收藏'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isFav
                ? 'text-amber-500 bg-amber-500/10'
                : 'text-slate-300 dark:text-slate-700 opacity-0 group-hover:opacity-100 hover:text-amber-500'
            }`}
          >
            <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400' : ''}`} />
          </button>
        </div>
        <div>
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
            {tool.name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
            {tool.description}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 text-white p-6 sm:p-8 border border-slate-800 relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            绝大多数工具纯本地计算 · 词典与翻译走自有反代不存内容
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">DevBox 开发者与运维工具箱</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            集成文件差异对比、常见编解码、对称/非对称加解密、哈希文件校验、高强度密码与 ID 生成、Linux 高频命令手册及日常开发运维利器。按{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-xs">
              Ctrl + K
            </kbd>{' '}
            可随时快速切换工具。
          </p>
          <div className="pt-2 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 mt-1" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="快速筛选工具（例如 diff, aes, sha256, linux, cidr）..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700/80 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>
      </div>

      {/* Favorites */}
      {!query && favorites.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            我的收藏
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {favorites
              .map((id) => TOOLS.find((t) => t.id === id))
              .filter((t): t is (typeof TOOLS)[number] => Boolean(t))
              .map(renderCard)}
          </div>
        </section>
      )}

      {/* Recent */}
      {!query && recent.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            最近使用
          </h2>
          <div className="flex flex-wrap gap-2">
            {recent.map((id) => {
              const t = TOOLS.find((x) => x.id === id);
              if (!t) return null;
              const Icon = TOOL_ICONS[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelect(id)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 text-xs font-medium cursor-pointer transition-colors"
                >
                  <Icon className={`w-3.5 h-3.5 ${t.accent}`} />
                  {t.shortName}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Categorized */}
      {categories.map((cat) => {
        const items = filteredTools.filter((t) => t.category === cat);
        if (items.length === 0) return null;
        return (
          <section key={cat} className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {CATEGORY_LABELS[cat]}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {items.map(renderCard)}
            </div>
          </section>
        );
      })}

      {filteredTools.length === 0 && (
        <div className="py-16 text-center text-sm text-slate-400">没有找到与 “{query}” 匹配的工具</div>
      )}
    </div>
  );
}
