import { useMemo, useState } from 'react';
import yaml from 'js-yaml';
import { CheckCircle2, Code2, Minimize2, SortAsc, Sparkles, XCircle } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import { jsonToTypeScript } from '../utils/cryptoHelpers';

type OutputTab = 'formatted' | 'yaml' | 'typescript';

const SAMPLE_JSON = `{
  "service": "dev-toolbox",
  "version": "1.0.0",
  "https": {
    "domain": "tools.yuanqiyuanluo.top",
    "port": 8443,
    "cloudflareProxy": true
  },
  "features": ["diff", "codec", "crypto", "hash", "generator", "linux"],
  "limits": {
    "serverUploadBytes": 0,
    "clientOnly": true
  }
}`;

function sortKeysDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortKeysDeep);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      out[k] = sortKeysDeep((val as Record<string, unknown>)[k]);
    }
    return out;
  }
  return val;
}

export function JsonTool() {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [indent, setIndent] = useState<2 | 4>(2);
  const [outTab, setOutTab] = useState<OutputTab>('formatted');
  const [tsRootName, setTsRootName] = useState('Config');

  const parsed = useMemo(() => {
    const trimmed = input.trim();
    if (!trimmed) return { ok: true as const, value: null, empty: true };
    try {
      const value = JSON.parse(trimmed);
      return { ok: true as const, value, empty: false };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'JSON 语法错误',
      };
    }
  }, [input]);

  const output = useMemo(() => {
    if (!parsed.ok || parsed.empty) return '';
    try {
      if (outTab === 'formatted') {
        return JSON.stringify(parsed.value, null, indent);
      }
      if (outTab === 'yaml') {
        return yaml.dump(parsed.value, { indent, lineWidth: 120 });
      }
      return jsonToTypeScript(parsed.value, tsRootName || 'Root');
    } catch (err) {
      return err instanceof Error ? err.message : '转换失败';
    }
  }, [parsed, outTab, indent, tsRootName]);

  const applyTransform = (fn: (val: unknown) => string) => {
    if (!parsed.ok || parsed.empty) return;
    setInput(fn(parsed.value));
  };

  const handleYamlImport = () => {
    try {
      const loaded = yaml.load(input);
      setInput(JSON.stringify(loaded, null, indent));
    } catch {
      // Keep original
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyTransform((v) => JSON.stringify(v, null, indent))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            美化格式化
          </button>
          <button
            type="button"
            onClick={() => applyTransform((v) => JSON.stringify(v))}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            压缩单行
          </button>
          <button
            type="button"
            onClick={() => applyTransform((v) => JSON.stringify(sortKeysDeep(v), null, indent))}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SortAsc className="w-3.5 h-3.5" />
            Key 排序
          </button>
          <button
            type="button"
            onClick={() => setInput(JSON.stringify(input))}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            转义字符串
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                const unescaped = JSON.parse(input);
                if (typeof unescaped === 'string') setInput(unescaped);
              } catch {
                // ignore
              }
            }}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            反转义
          </button>
          <button
            type="button"
            onClick={handleYamlImport}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            YAML → JSON
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={indent}
            onChange={(e) => setIndent(Number(e.target.value) as 2 | 4)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value={2}>2 空格缩进</option>
            <option value={4}>4 空格缩进</option>
          </select>
          <button
            type="button"
            onClick={() => setInput(SAMPLE_JSON)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            示例
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold">JSON / YAML 输入</span>
              {parsed.ok ? (
                !parsed.empty && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    合法 JSON
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-rose-500">
                  <XCircle className="w-3.5 h-3.5" />
                  语法错误
                </span>
              )}
            </div>
            <CopyButton text={input} />
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={18}
            spellCheck={false}
            placeholder="粘贴 JSON（或粘贴 YAML 后点击上方 YAML → JSON）..."
            className="w-full flex-1 p-3.5 font-mono text-xs leading-relaxed bg-transparent focus:outline-none resize-y"
          />
          {!parsed.ok && (
            <div className="px-3.5 py-2 border-t border-rose-500/30 bg-rose-500/10 text-xs font-mono text-rose-600 dark:text-rose-400">
              {parsed.error}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
            <div className="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-800">
              {[
                { id: 'formatted' as const, label: '格式化 JSON' },
                { id: 'yaml' as const, label: 'YAML' },
                { id: 'typescript' as const, label: 'TypeScript 类型' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOutTab(t.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    outTab === t.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {outTab === 'typescript' && (
                <input
                  value={tsRootName}
                  onChange={(e) => setTsRootName(e.target.value)}
                  placeholder="根接口名"
                  className="w-24 px-2 py-1 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              )}
              <CopyButton text={output} />
            </div>
          </div>
          <pre className="flex-1 p-3.5 font-mono text-xs leading-relaxed overflow-auto bg-slate-50/40 dark:bg-slate-950/40 text-slate-800 dark:text-slate-200 min-h-[360px]">
            {output || '等待有效的 JSON 输入...'}
          </pre>
        </div>
      </div>
    </div>
  );
}
