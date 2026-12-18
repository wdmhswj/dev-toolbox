import { useMemo, useState } from 'react';
import { CopyButton } from '../components/CopyButton';

const PRESETS = [
  { name: '邮箱地址', pattern: '[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}', sample: 'Contact ops@example.com or dev.team@yuanqiyuanluo.top today.' },
  { name: 'IPv4 地址', pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\b', sample: 'Public: 203.0.113.42, Local: 127.0.0.1, Invalid: 999.1.2.3' },
  { name: 'URL 链接', pattern: 'https?:\\/\\/[\\w.-]+(?::\\d+)?(?:\\/[\\w./?%&=-]*)?', sample: 'Visit https://tools.yuanqiyuanluo.top/#/home or http://localhost:5173' },
  { name: '中国大陆手机号', pattern: '1[3-9]\\d{9}', sample: '测试号码：13800138000，备用 18612345678，无效 12345678901' },
  { name: '日志时间与级别', pattern: '(?<time>\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}) \\[(?<level>INFO|WARN|ERROR)\\] (?<msg>.+)', sample: '2026-12-18 22:30:01 [INFO] Nginx started on :8443\n2026-12-18 22:31:05 [ERROR] Upstream timeout' },
];

export function RegexTool() {
  const [pattern, setPattern] = useState(PRESETS[4].pattern);
  const [flags, setFlags] = useState('gm');
  const [text, setText] = useState(PRESETS[4].sample);
  const [replaceExpr, setReplaceExpr] = useState('[$<level>] $<time> -> $<msg>');
  const [showReplace, setShowReplace] = useState(false);

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f));
  };

  const result = useMemo(() => {
    if (!pattern) return { error: '', matches: [] as RegExpExecArray[], replaced: text };
    try {
      const safeFlags = flags.includes('g') ? flags : flags + 'g';
      const re = new RegExp(pattern, safeFlags);
      const matches: RegExpExecArray[] = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(text)) !== null && guard < 500) {
        matches.push(m);
        if (m[0].length === 0) re.lastIndex++;
        guard++;
        if (!flags.includes('g')) break;
      }
      const userRe = new RegExp(pattern, flags);
      const replaced = showReplace ? text.replace(userRe, replaceExpr) : '';
      return { error: '', matches, replaced };
    } catch (err) {
      return { error: err instanceof Error ? err.message : '无效正则表达式', matches: [], replaced: '' };
    }
  }, [pattern, flags, text, replaceExpr, showReplace]);

  const highlighted = useMemo(() => {
    if (result.error || result.matches.length === 0) return [text];
    const nodes: React.ReactNode[] = [];
    let last = 0;
    result.matches.forEach((m, i) => {
      const start = m.index;
      const end = start + m[0].length;
      if (start > last) nodes.push(<span key={`t-${i}`}>{text.slice(last, start)}</span>);
      nodes.push(
        <mark
          key={`m-${i}`}
          className="px-0.5 rounded-xs bg-sky-500/25 text-sky-900 dark:text-sky-200 ring-1 ring-sky-500/40"
        >
          {m[0] || '∅'}
        </mark>
      );
      last = end;
    });
    if (last < text.length) nodes.push(<span key="tail">{text.slice(last)}</span>);
    return nodes;
  }, [text, result]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[220px] flex items-center rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-sm">
            <span className="text-slate-400 select-none">/</span>
            <input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              placeholder="输入正则表达式"
              className="flex-1 bg-transparent px-1 focus:outline-none"
            />
            <span className="text-slate-400 select-none">/{flags}</span>
          </div>

          <div className="flex items-center gap-1">
            {[
              { f: 'g', title: '全局匹配 (global)' },
              { f: 'i', title: '忽略大小写 (ignoreCase)' },
              { f: 'm', title: '多行模式 (multiline)' },
              { f: 's', title: '点号匹配换行 (dotAll)' },
            ].map((item) => (
              <button
                key={item.f}
                type="button"
                title={item.title}
                onClick={() => toggleFlag(item.f)}
                className={`w-8 h-9 rounded-lg font-mono text-xs font-semibold border cursor-pointer ${
                  flags.includes(item.f)
                    ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-400'
                }`}
              >
                {item.f}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer px-2">
            <input
              type="checkbox"
              checked={showReplace}
              onChange={(e) => setShowReplace(e.target.checked)}
              className="accent-sky-500"
            />
            替换模式
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400">常用模板：</span>
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setPattern(p.pattern);
                setText(p.sample);
              }}
              className="px-2.5 py-1 text-xs rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
            >
              {p.name}
            </button>
          ))}
        </div>

        {showReplace && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 shrink-0">替换为：</span>
            <input
              value={replaceExpr}
              onChange={(e) => setReplaceExpr(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
            />
          </div>
        )}

        {result.error && (
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-500">
            {result.error}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <span className="text-xs font-semibold">测试文本</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            spellCheck={false}
            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs leading-relaxed"
          />
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">
              高亮预览（共 {result.matches.length} 处匹配）
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all min-h-[176px]">
            {highlighted}
          </div>
        </div>
      </div>

      {showReplace && !result.error && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">替换结果</span>
            <CopyButton text={result.replaced} />
          </div>
          <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs whitespace-pre-wrap break-all">
            {result.replaced}
          </pre>
        </div>
      )}

      {result.matches.length > 0 && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
            匹配明细与捕获组
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {result.matches.map((m, idx) => (
              <div key={idx} className="px-4 py-2.5 text-xs font-mono space-y-1">
                <div className="flex items-center gap-3">
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400">
                    #{idx + 1}
                  </span>
                  <span className="text-slate-400">index: {m.index}</span>
                  <span className="font-semibold break-all">{m[0]}</span>
                </div>
                {m.length > 1 && (
                  <div className="pl-10 flex flex-wrap gap-2 text-[11px]">
                    {m.slice(1).map((g, gi) => (
                      <span key={gi} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        ${gi + 1}: {g ?? 'undefined'}
                      </span>
                    ))}
                  </div>
                )}
                {m.groups && (
                  <div className="pl-10 flex flex-wrap gap-2 text-[11px]">
                    {Object.entries(m.groups).map(([k, v]) => (
                      <span key={k} className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-300">
                        {k}: {v ?? 'undefined'}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
