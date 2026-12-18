import { useMemo, useState } from 'react';
import { Search, Terminal } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import { LINUX_CATEGORIES, LINUX_COMMANDS, type LinuxCategory } from '../data/linuxCommands';

export function LinuxCheatSheetTool() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | LinuxCategory>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LINUX_COMMANDS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.syntax.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q)) ||
        item.examples.some((e) => e.cmd.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q)) ||
        item.flags.some((f) => f.flag.toLowerCase().includes(q) || f.desc.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索命令、参数或场景（如 nginx, 端口, 磁盘, rsync, 压缩, 日志, docker）..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {LINUX_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                category === c.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {c.label}
            </button>
          ))}
          <span className="ml-auto text-xs text-slate-400">共匹配 {filtered.length} 条</span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-400">
          未找到与 “{query}” 相关的命令
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((cmd) => (
            <div
              key={cmd.name}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-rose-500 shrink-0" />
                    <h3 className="font-mono text-base font-bold text-slate-900 dark:text-white">
                      {cmd.name}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{cmd.summary}</p>
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {cmd.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-950 font-mono text-xs text-slate-700 dark:text-slate-300">
                语法：{cmd.syntax}
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">常用参数</div>
                <div className="grid grid-cols-1 gap-1">
                  {cmd.flags.map((f) => (
                    <div key={f.flag} className="flex items-baseline gap-2 text-xs">
                      <code className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold shrink-0">
                        {f.flag}
                      </code>
                      <span className="text-slate-600 dark:text-slate-400">{f.desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 mt-auto pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">实战示例</div>
                {cmd.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-xs text-emerald-700 dark:text-emerald-400 break-all">{ex.cmd}</code>
                      <CopyButton text={ex.cmd} label="" />
                    </div>
                    <div className="text-[11px] text-slate-500">{ex.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
