import { useMemo, useRef, useState } from 'react';
import { createTwoFilesPatch, diffLines, diffWords } from 'diff';
import { ArrowLeftRight, Download, FileUp, RotateCcw, Sparkles } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import { downloadTextFile } from '../utils/clipboard';

interface SideRow {
  leftNum: number | null;
  rightNum: number | null;
  leftText: string;
  rightText: string;
  type: 'equal' | 'added' | 'removed' | 'modified';
}

const SAMPLE_LEFT = `server {
    listen 80;
    server_name tools.example.com;

    location / {
        root /var/www/app;
        index index.html;
    }

    gzip off;
    client_max_body_size 10M;
}`;

const SAMPLE_RIGHT = `server {
    listen 8443 ssl http2;
    server_name tools.yuanqiyuanluo.top;

    ssl_certificate /etc/letsencrypt/live/tools/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tools/privkey.pem;

    location / {
        root /var/www/dev-toolbox;
        try_files $uri $uri/ /index.html;
    }

    gzip on;
    gzip_types text/plain text/css application/javascript application/json;
    client_max_body_size 20M;
}`;

function splitLinesPreserve(val: string): string[] {
  const parts = val.split('\n');
  if (parts.length > 0 && parts[parts.length - 1] === '') {
    parts.pop();
  }
  return parts;
}

export function DiffTool() {
  const [leftText, setLeftText] = useState(SAMPLE_LEFT);
  const [rightText, setRightText] = useState(SAMPLE_RIGHT);
  const [leftLabel, setLeftLabel] = useState('original.conf');
  const [rightLabel, setRightLabel] = useState('updated.conf');
  const [viewMode, setViewMode] = useState<'split' | 'unified'>('split');
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [onlyChanges, setOnlyChanges] = useState(false);

  const leftFileRef = useRef<HTMLInputElement>(null);
  const rightFileRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (side: 'left' | 'right', file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (side === 'left') {
        setLeftText(content);
        setLeftLabel(file.name);
      } else {
        setRightText(content);
        setRightLabel(file.name);
      }
    };
    reader.readAsText(file);
  };

  const { rows, stats, unifiedPatch } = useMemo(() => {
    const changes = diffLines(leftText, rightText, {
      ignoreWhitespace,
      ignoreCase,
    });

    const computedRows: SideRow[] = [];
    let leftLine = 1;
    let rightLine = 1;
    let added = 0;
    let removed = 0;
    let unchanged = 0;

    for (let i = 0; i < changes.length; i++) {
      const part = changes[i];
      const next = changes[i + 1];

      if (part.removed && next?.added) {
        const remLines = splitLinesPreserve(part.value);
        const addLines = splitLinesPreserve(next.value);
        const maxLen = Math.max(remLines.length, addLines.length);
        for (let k = 0; k < maxLen; k++) {
          const l = remLines[k];
          const r = addLines[k];
          if (l !== undefined && r !== undefined) {
            computedRows.push({
              leftNum: leftLine++,
              rightNum: rightLine++,
              leftText: l,
              rightText: r,
              type: 'modified',
            });
            removed++;
            added++;
          } else if (l !== undefined) {
            computedRows.push({
              leftNum: leftLine++,
              rightNum: null,
              leftText: l,
              rightText: '',
              type: 'removed',
            });
            removed++;
          } else if (r !== undefined) {
            computedRows.push({
              leftNum: null,
              rightNum: rightLine++,
              leftText: '',
              rightText: r,
              type: 'added',
            });
            added++;
          }
        }
        i++;
      } else if (part.removed) {
        for (const line of splitLinesPreserve(part.value)) {
          computedRows.push({
            leftNum: leftLine++,
            rightNum: null,
            leftText: line,
            rightText: '',
            type: 'removed',
          });
          removed++;
        }
      } else if (part.added) {
        for (const line of splitLinesPreserve(part.value)) {
          computedRows.push({
            leftNum: null,
            rightNum: rightLine++,
            leftText: '',
            rightText: line,
            type: 'added',
          });
          added++;
        }
      } else {
        for (const line of splitLinesPreserve(part.value)) {
          computedRows.push({
            leftNum: leftLine++,
            rightNum: rightLine++,
            leftText: line,
            rightText: line,
            type: 'equal',
          });
          unchanged++;
        }
      }
    }

    const patch = createTwoFilesPatch(leftLabel, rightLabel, leftText, rightText, '', '', {
      context: 3,
    });

    return {
      rows: computedRows,
      stats: { added, removed, unchanged },
      unifiedPatch: patch,
    };
  }, [leftText, rightText, leftLabel, rightLabel, ignoreWhitespace, ignoreCase]);

  const visibleRows = useMemo(
    () => (onlyChanges ? rows.filter((r) => r.type !== 'equal') : rows),
    [rows, onlyChanges]
  );

  const renderWordDiff = (left: string, right: string, side: 'left' | 'right') => {
    const parts = diffWords(left, right, { ignoreCase });
    return parts.map((p, idx) => {
      if (side === 'left') {
        if (p.added) return null;
        return (
          <span
            key={idx}
            className={p.removed ? 'bg-rose-500/30 dark:bg-rose-500/40 rounded-xs px-0.5' : ''}
          >
            {p.value}
          </span>
        );
      } else {
        if (p.removed) return null;
        return (
          <span
            key={idx}
            className={p.added ? 'bg-emerald-500/30 dark:bg-emerald-500/40 rounded-xs px-0.5' : ''}
          >
            {p.value}
          </span>
        );
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              并排对比
            </button>
            <button
              type="button"
              onClick={() => setViewMode('unified')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'unified'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              行内合并
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
              className="rounded accent-sky-500"
            />
            忽略空白
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
              className="rounded accent-sky-500"
            />
            忽略大小写
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyChanges}
              onChange={(e) => setOnlyChanges(e.target.checked)}
              className="rounded accent-sky-500"
            />
            仅看差异行
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLeftText(rightText);
              setRightText(leftText);
              setLeftLabel(rightLabel);
              setRightLabel(leftLabel);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            交换左右
          </button>
          <button
            type="button"
            onClick={() => {
              setLeftText(SAMPLE_LEFT);
              setRightText(SAMPLE_RIGHT);
              setLeftLabel('original.conf');
              setRightLabel('updated.conf');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            示例
          </button>
          <button
            type="button"
            onClick={() => {
              setLeftText('');
              setRightText('');
              setLeftLabel('left.txt');
              setRightLabel('right.txt');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            清空
          </button>
          <CopyButton text={unifiedPatch} label="复制 Patch" />
          <button
            type="button"
            onClick={() => downloadTextFile('changes.diff', unifiedPatch)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            导出 .diff
          </button>
        </div>
      </div>

      {/* Input Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
            <input
              value={leftLabel}
              onChange={(e) => setLeftLabel(e.target.value)}
              className="text-xs font-medium bg-transparent text-slate-700 dark:text-slate-300 focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                ref={leftFileRef}
                type="file"
                className="hidden"
                onChange={(e) => handleFileUpload('left', e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => leftFileRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                上传文件
              </button>
            </div>
          </div>
          <textarea
            value={leftText}
            onChange={(e) => setLeftText(e.target.value)}
            placeholder="粘贴原始文本，或点击右上角上传本地文件..."
            rows={9}
            spellCheck={false}
            className="w-full p-3 font-mono text-xs leading-relaxed bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none resize-y"
          />
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
            <input
              value={rightLabel}
              onChange={(e) => setRightLabel(e.target.value)}
              className="text-xs font-medium bg-transparent text-slate-700 dark:text-slate-300 focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                ref={rightFileRef}
                type="file"
                className="hidden"
                onChange={(e) => handleFileUpload('right', e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => rightFileRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                上传文件
              </button>
            </div>
          </div>
          <textarea
            value={rightText}
            onChange={(e) => setRightText(e.target.value)}
            placeholder="粘贴修改后的文本，或点击右上角上传本地文件..."
            rows={9}
            spellCheck={false}
            className="w-full p-3 font-mono text-xs leading-relaxed bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none resize-y"
          />
        </div>
      </div>

      {/* Diff Output */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">差异结果</span>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              +{stats.added} 新增
            </span>
            <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-400">
              -{stats.removed} 删除
            </span>
            <span className="px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              {stats.unchanged} 相同
            </span>
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            {rows.length > 0 ? '两段内容完全一致，没有差异行' : '请输入内容以开始对比'}
          </div>
        ) : viewMode === 'split' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse font-mono text-xs">
              <tbody>
                {visibleRows.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-100 dark:border-slate-800/60 last:border-b-0">
                    <td className="w-10 px-2 py-1 text-right select-none text-slate-400 bg-slate-50/60 dark:bg-slate-950/40 border-r border-slate-200/70 dark:border-slate-800">
                      {row.leftNum ?? ''}
                    </td>
                    <td
                      className={`w-1/2 px-3 py-1 whitespace-pre-wrap break-all border-r border-slate-200 dark:border-slate-800 ${
                        row.type === 'removed' || row.type === 'modified'
                          ? 'bg-rose-500/10 text-rose-900 dark:text-rose-200'
                          : row.type === 'added'
                            ? 'bg-slate-50/50 dark:bg-slate-950/30'
                            : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {row.type === 'modified'
                        ? renderWordDiff(row.leftText, row.rightText, 'left')
                        : row.leftText || '\u00A0'}
                    </td>
                    <td className="w-10 px-2 py-1 text-right select-none text-slate-400 bg-slate-50/60 dark:bg-slate-950/40 border-r border-slate-200/70 dark:border-slate-800">
                      {row.rightNum ?? ''}
                    </td>
                    <td
                      className={`w-1/2 px-3 py-1 whitespace-pre-wrap break-all ${
                        row.type === 'added' || row.type === 'modified'
                          ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                          : row.type === 'removed'
                            ? 'bg-slate-50/50 dark:bg-slate-950/30'
                            : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {row.type === 'modified'
                        ? renderWordDiff(row.leftText, row.rightText, 'right')
                        : row.rightText || '\u00A0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto font-mono text-xs divide-y divide-slate-100 dark:divide-slate-800/50">
            {visibleRows.map((row, idx) => {
              if (row.type === 'modified') {
                return (
                  <div key={idx}>
                    <div className="flex bg-rose-500/10 text-rose-900 dark:text-rose-200">
                      <span className="w-10 px-2 py-1 text-right select-none text-slate-400">{row.leftNum}</span>
                      <span className="w-10 px-2 py-1 text-right select-none text-slate-400" />
                      <span className="w-5 text-center select-none text-rose-500 font-bold">-</span>
                      <span className="flex-1 px-2 py-1 whitespace-pre-wrap break-all">
                        {renderWordDiff(row.leftText, row.rightText, 'left')}
                      </span>
                    </div>
                    <div className="flex bg-emerald-500/10 text-emerald-900 dark:text-emerald-200">
                      <span className="w-10 px-2 py-1 text-right select-none text-slate-400" />
                      <span className="w-10 px-2 py-1 text-right select-none text-slate-400">{row.rightNum}</span>
                      <span className="w-5 text-center select-none text-emerald-500 font-bold">+</span>
                      <span className="flex-1 px-2 py-1 whitespace-pre-wrap break-all">
                        {renderWordDiff(row.leftText, row.rightText, 'right')}
                      </span>
                    </div>
                  </div>
                );
              }
              return (
                <div
                  key={idx}
                  className={`flex ${
                    row.type === 'added'
                      ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                      : row.type === 'removed'
                        ? 'bg-rose-500/10 text-rose-900 dark:text-rose-200'
                        : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="w-10 px-2 py-1 text-right select-none text-slate-400">{row.leftNum ?? ''}</span>
                  <span className="w-10 px-2 py-1 text-right select-none text-slate-400">{row.rightNum ?? ''}</span>
                  <span
                    className={`w-5 text-center select-none font-bold ${
                      row.type === 'added'
                        ? 'text-emerald-500'
                        : row.type === 'removed'
                          ? 'text-rose-500'
                          : 'text-slate-300 dark:text-slate-700'
                    }`}
                  >
                    {row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' '}
                  </span>
                  <span className="flex-1 px-2 py-1 whitespace-pre-wrap break-all">
                    {row.type === 'added' ? row.rightText : row.leftText || '\u00A0'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
