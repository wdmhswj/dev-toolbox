import { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';

const TIMEZONES = [
  { label: '北京时间 (Asia/Shanghai)', tz: 'Asia/Shanghai' },
  { label: 'UTC 协调世界时', tz: 'UTC' },
  { label: '美西 (America/Los_Angeles)', tz: 'America/Los_Angeles' },
  { label: '美东 (America/New_York)', tz: 'America/New_York' },
  { label: '伦敦 (Europe/London)', tz: 'Europe/London' },
  { label: '东京 (Asia/Tokyo)', tz: 'Asia/Tokyo' },
];

function formatInTz(date: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function relativeDesc(msDiff: number): string {
  const abs = Math.abs(msDiff);
  const suffix = msDiff >= 0 ? '前' : '后';
  if (abs < 1000) return '刚刚';
  const sec = Math.floor(abs / 1000);
  if (sec < 60) return `${sec} 秒${suffix}`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} 分钟${suffix}`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时${suffix}`;
  const days = Math.floor(hr / 24);
  return `${days} 天${suffix}`;
}

export function TimestampTool() {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [running, setRunning] = useState(true);
  const [tsInput, setTsInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 19));

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(timer);
  }, [running]);

  const parsedFromTs = useMemo(() => {
    const raw = tsInput.trim();
    if (!raw || !/^-?\d+$/.test(raw)) return null;
    const num = Number(raw);
    const isMs = Math.abs(num) >= 1e11;
    const date = new Date(isMs ? num : num * 1000);
    if (Number.isNaN(date.getTime())) return null;
    return { date, unit: isMs ? '毫秒 (ms)' : '秒 (s)' };
  }, [tsInput]);

  const parsedFromDate = useMemo(() => {
    const raw = dateInput.trim();
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  }, [dateInput]);

  const nowSec = Math.floor(nowMs / 1000);

  return (
    <div className="space-y-4">
      {/* Live Clock */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">当前实时 Unix 时间戳</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-4">
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-bold text-sky-600 dark:text-sky-400">{nowSec}</span>
                <span className="text-xs text-slate-400">秒</span>
                <CopyButton text={String(nowSec)} label="" />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-lg font-semibold text-slate-700 dark:text-slate-300">{nowMs}</span>
                <span className="text-xs text-slate-400">毫秒</span>
                <CopyButton text={String(nowMs)} label="" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {running ? '暂停' : '继续'}
            </button>
            <button
              type="button"
              onClick={() => setTsInput(String(nowSec))}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
            >
              填入下方解析
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Timestamp -> Date */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">时间戳 → 日期时间</h3>
            {parsedFromTs && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
                自动识别：{parsedFromTs.unit}
              </span>
            )}
          </div>
          <input
            value={tsInput}
            onChange={(e) => setTsInput(e.target.value)}
            placeholder="输入 10 位秒或 13 位毫秒时间戳"
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm"
          />

          {parsedFromTs ? (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950">
                <span className="text-slate-500">ISO 8601</span>
                <div className="flex items-center gap-2">
                  <code className="select-all">{parsedFromTs.date.toISOString()}</code>
                  <CopyButton text={parsedFromTs.date.toISOString()} label="" />
                </div>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950">
                <span className="text-slate-500">相对当前</span>
                <span className="font-medium text-sky-600 dark:text-sky-400">
                  {relativeDesc(nowMs - parsedFromTs.date.getTime())}
                </span>
              </div>
              <div className="border border-slate-200/80 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
                {TIMEZONES.map((z) => (
                  <div key={z.tz} className="flex items-center justify-between px-3 py-2">
                    <span className="text-slate-500">{z.label}</span>
                    <span className="font-mono">{formatInTz(parsedFromTs.date, z.tz)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs text-rose-500">请输入合法的整数时间戳</div>
          )}
        </div>

        {/* Date -> Timestamp */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">日期字符串 → 时间戳</h3>
            <button
              type="button"
              onClick={() => setDateInput(new Date().toISOString())}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
            >
              设为当前时间
            </button>
          </div>
          <input
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            placeholder="例如 2026-12-18 22:30:00 或 ISO 8601"
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm"
          />

          {parsedFromDate ? (
            <div className="space-y-2 text-xs">
              {[
                { label: 'Unix 秒 (10位)', value: String(Math.floor(parsedFromDate.getTime() / 1000)) },
                { label: 'Unix 毫秒 (13位)', value: String(parsedFromDate.getTime()) },
                { label: 'ISO 8601 (UTC)', value: parsedFromDate.toISOString() },
                { label: 'RFC 2822', value: parsedFromDate.toUTCString() },
                { label: '北京时间', value: formatInTz(parsedFromDate, 'Asia/Shanghai') },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800"
                >
                  <span className="text-slate-500 shrink-0">{row.label}</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <code className="truncate select-all">{row.value}</code>
                    <CopyButton text={row.value} label="" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-rose-500">无法解析该日期格式，推荐使用 YYYY-MM-DD HH:mm:ss 或 ISO 格式</div>
          )}
        </div>
      </div>
    </div>
  );
}
