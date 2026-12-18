import { useMemo, useState } from 'react';
import { CronExpressionParser } from 'cron-parser';
import { CalendarClock } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';

const CRON_PRESETS = [
  { label: '每分钟', expr: '* * * * *' },
  { label: '每 5 分钟', expr: '*/5 * * * *' },
  { label: '每小时整点', expr: '0 * * * *' },
  { label: '每天凌晨 3:00', expr: '0 3 * * *' },
  { label: '工作日早 9:30', expr: '30 9 * * 1-5' },
  { label: '每周日凌晨 2:00', expr: '0 2 * * 0' },
  { label: '每月 1 号 0:00', expr: '0 0 1 * *' },
  { label: '每 30 秒 (6位)', expr: '*/30 * * * * *' },
];

const FIELD_META_5 = [
  { name: '分钟 (Minute)', range: '0 - 59' },
  { name: '小时 (Hour)', range: '0 - 23' },
  { name: '日期 (Day)', range: '1 - 31' },
  { name: '月份 (Month)', range: '1 - 12' },
  { name: '星期 (Weekday)', range: '0 - 7 (0/7为周日)' },
];

const FIELD_META_6 = [{ name: '秒 (Second)', range: '0 - 59' }, ...FIELD_META_5];

function describeField(part: string, unit: string): string {
  if (part === '*' || part === '?') return `每${unit}`;
  if (part.startsWith('*/')) return `每隔 ${part.slice(2)} ${unit}`;
  if (part.includes('-')) return `第 ${part} ${unit}`;
  if (part.includes(',')) return `第 ${part} ${unit}`;
  return `第 ${part} ${unit}`;
}

function summarizeCron(parts: string[]): string {
  if (parts.length === 5) {
    const [min, hr, dom, mon, dow] = parts;
    return `${describeField(mon, '月')} · ${describeField(dom, '日')} · 星期(${dow === '*' ? '不限' : dow}) · ${describeField(hr, '时')} · ${describeField(min, '分')}`;
  }
  if (parts.length === 6) {
    const [sec, min, hr, dom, mon, dow] = parts;
    return `${describeField(mon, '月')} · ${describeField(dom, '日')} · 星期(${dow === '*' ? '不限' : dow}) · ${describeField(hr, '时')} · ${describeField(min, '分')} · ${describeField(sec, '秒')}`;
  }
  return '';
}

export function CronTool() {
  const [expr, setExpr] = useState('0 3 * * *');

  const parts = useMemo(() => expr.trim().split(/\s+/).filter(Boolean), [expr]);

  const parsed = useMemo(() => {
    const trimmed = expr.trim();
    if (!trimmed) return { ok: false as const, error: '请输入 Cron 表达式' };
    try {
      const interval = CronExpressionParser.parse(trimmed);
      const runs: Date[] = [];
      for (let i = 0; i < 10; i++) {
        runs.push(interval.next().toDate());
      }
      return { ok: true as const, runs, summary: summarizeCron(parts) };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : '无法解析 Cron 表达式',
      };
    }
  }, [expr, parts]);

  const fieldMeta = parts.length === 6 ? FIELD_META_6 : FIELD_META_5;

  const updateField = (index: number, value: string) => {
    const next = [...parts];
    while (next.length < fieldMeta.length) next.push('*');
    next[index] = value || '*';
    setExpr(next.join(' '));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            spellCheck={false}
            placeholder="例如：*/5 * * * *"
            className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-lg font-semibold tracking-wider text-center focus:outline-none focus:border-sky-500"
          />
          <CopyButton text={expr} size="md" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400">常用预设：</span>
          {CRON_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setExpr(p.expr)}
              className="px-2.5 py-1 text-xs rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Field editor */}
        <div className={`grid grid-cols-2 sm:grid-cols-3 ${fieldMeta.length === 6 ? 'lg:grid-cols-6' : 'lg:grid-cols-5'} gap-2.5`}>
          {fieldMeta.map((f, idx) => (
            <div
              key={f.name}
              className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1"
            >
              <div className="text-[11px] font-medium text-slate-500">{f.name}</div>
              <input
                value={parts[idx] ?? '*'}
                onChange={(e) => updateField(idx, e.target.value.replace(/\s+/g, ''))}
                className="w-full px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-center"
              />
              <div className="text-[10px] text-slate-400 text-center">{f.range}</div>
            </div>
          ))}
        </div>
      </div>

      {!parsed.ok ? (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-500">
          {parsed.error}
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="p-3 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sm text-sky-700 dark:text-sky-300">
            语义解析：{parsed.summary}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <CalendarClock className="w-4 h-4 text-orange-500" />
              未来 10 次触发时间（本地时区）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {parsed.runs.map((d, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-xs font-mono"
                >
                  <span className="text-slate-400">#{i + 1}</span>
                  <span>{d.toLocaleString('zh-CN', { hour12: false })}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
