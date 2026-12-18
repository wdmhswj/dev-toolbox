import { useMemo, useRef, useState } from 'react';
import { ArrowDownUp, FileUp, Trash2 } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import {
  base64ToUtf8,
  binaryToUtf8,
  decodeHtmlEntities,
  encodeHtmlEntities,
  fromUnicodeEscape,
  hexToUtf8,
  toUnicodeEscape,
  utf8ToBase64,
  utf8ToBinary,
  utf8ToHex,
} from '../utils/cryptoHelpers';
import { formatBytes } from '../utils/clipboard';

type CodecTab = 'base64' | 'url' | 'html' | 'unicode' | 'hex' | 'jwt';

const TABS: { id: CodecTab; label: string }[] = [
  { id: 'base64', label: 'Base64 / 文件' },
  { id: 'url', label: 'URL 编解码' },
  { id: 'html', label: 'HTML 实体' },
  { id: 'unicode', label: 'Unicode 转义' },
  { id: 'hex', label: 'Hex / 二进制' },
  { id: 'jwt', label: 'JWT 解码' },
];

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEwMjQiLCJuYW1lIjoiRGV2Qm94IEFkbWluIiwicm9sZSI6ImRldm9wcyIsImlhdCI6MTczNDQ4MDAwMCwiZXhwIjoxODk5OTk5OTk5fQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

export function CodecTool() {
  const [tab, setTab] = useState<CodecTab>('base64');
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('Hello DevBox! 你好，云端工具箱 🚀');
  const [urlSafe, setUrlSafe] = useState(false);
  const [urlFullMode, setUrlFullMode] = useState(false);
  const [hexMode, setHexMode] = useState<'hex' | 'binary'>('hex');
  const [hexSpaced, setHexSpaced] = useState(true);
  const [fileDataUri, setFileDataUri] = useState('');
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number; type: string } | null>(null);
  const [jwtInput, setJwtInput] = useState(SAMPLE_JWT);
  const fileRef = useRef<HTMLInputElement>(null);

  const { output, error } = useMemo(() => {
    if (tab === 'jwt') return { output: '', error: '' };
    if (!input) return { output: '', error: '' };
    try {
      if (tab === 'base64') {
        return {
          output: mode === 'encode' ? utf8ToBase64(input, urlSafe) : base64ToUtf8(input),
          error: '',
        };
      }
      if (tab === 'url') {
        return {
          output:
            mode === 'encode'
              ? urlFullMode
                ? encodeURI(input)
                : encodeURIComponent(input)
              : urlFullMode
                ? decodeURI(input)
                : decodeURIComponent(input),
          error: '',
        };
      }
      if (tab === 'html') {
        return {
          output: mode === 'encode' ? encodeHtmlEntities(input) : decodeHtmlEntities(input),
          error: '',
        };
      }
      if (tab === 'unicode') {
        return {
          output: mode === 'encode' ? toUnicodeEscape(input) : fromUnicodeEscape(input),
          error: '',
        };
      }
      if (tab === 'hex') {
        if (hexMode === 'hex') {
          return {
            output: mode === 'encode' ? utf8ToHex(input, hexSpaced) : hexToUtf8(input),
            error: '',
          };
        }
        return {
          output: mode === 'encode' ? utf8ToBinary(input) : binaryToUtf8(input),
          error: '',
        };
      }
      return { output: '', error: '' };
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : '转换失败，请检查输入格式' };
    }
  }, [tab, mode, input, urlSafe, urlFullMode, hexMode, hexSpaced]);

  const parsedUrlParams = useMemo(() => {
    if (tab !== 'url') return [];
    const target = mode === 'decode' ? output || input : input;
    try {
      const qIndex = target.indexOf('?');
      const queryStr = qIndex >= 0 ? target.slice(qIndex + 1) : target.includes('=') ? target : '';
      if (!queryStr) return [];
      const params = new URLSearchParams(queryStr);
      const list: [string, string][] = [];
      params.forEach((v, k) => list.push([k, v]));
      return list;
    } catch {
      return [];
    }
  }, [tab, mode, input, output]);

  const jwtParsed = useMemo(() => {
    if (tab !== 'jwt') return null;
    const raw = jwtInput.trim();
    if (!raw) return null;
    const parts = raw.split('.');
    if (parts.length < 2 || parts.length > 3) {
      return { error: '无效的 JWT 格式：应包含由点号分隔的 2 或 3 段' };
    }
    try {
      const header = JSON.parse(base64ToUtf8(parts[0]));
      const payload = JSON.parse(base64ToUtf8(parts[1]));
      const exp = typeof payload.exp === 'number' ? payload.exp : null;
      const iat = typeof payload.iat === 'number' ? payload.iat : null;
      const nbf = typeof payload.nbf === 'number' ? payload.nbf : null;
      const isExpired = exp !== null ? exp * 1000 < Date.now() : null;
      return {
        header: JSON.stringify(header, null, 2),
        payload: JSON.stringify(payload, null, 2),
        signature: parts[2] ?? '',
        exp,
        iat,
        nbf,
        isExpired,
      };
    } catch {
      return { error: '无法解析 JWT Header 或 Payload（请检查 Base64URL 编码）' };
    }
  }, [tab, jwtInput]);

  const handleFileBase64 = (file: File | undefined) => {
    if (!file) return;
    setFileInfo({ name: file.name, size: file.size, type: file.type || 'application/octet-stream' });
    const reader = new FileReader();
    reader.onload = () => {
      setFileDataUri(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'jwt' ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">JWT Token 输入</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJwtInput(SAMPLE_JWT)}
                  className="text-xs text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  填入示例
                </button>
                <button
                  type="button"
                  onClick={() => setJwtInput('')}
                  className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  清空
                </button>
              </div>
            </div>
            <textarea
              value={jwtInput}
              onChange={(e) => setJwtInput(e.target.value)}
              rows={4}
              spellCheck={false}
              placeholder="粘贴 JWT（eyJhbGci...）"
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs break-all focus:outline-none focus:border-sky-500"
            />
          </div>

          {jwtParsed && 'error' in jwtParsed ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-600 dark:text-rose-400">
              {jwtParsed.error}
            </div>
          ) : jwtParsed ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-rose-500">HEADER（头部算法与类型）</span>
                  <CopyButton text={jwtParsed.header} />
                </div>
                <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200">
                  {jwtParsed.header}
                </pre>
                {jwtParsed.signature && (
                  <div className="pt-2">
                    <span className="text-xs font-semibold text-sky-500">SIGNATURE（签名段）</span>
                    <div className="mt-1 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 font-mono text-xs break-all text-slate-600 dark:text-slate-400">
                      {jwtParsed.signature}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-violet-500">PAYLOAD（载荷声明）</span>
                    {jwtParsed.isExpired !== null && (
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          jwtParsed.isExpired
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {jwtParsed.isExpired ? '已过期' : '有效期内'}
                      </span>
                    )}
                  </div>
                  <CopyButton text={jwtParsed.payload} />
                </div>
                <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200">
                  {jwtParsed.payload}
                </pre>
                {(jwtParsed.iat || jwtParsed.nbf || jwtParsed.exp) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {jwtParsed.iat && (
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
                        <div className="text-slate-400">签发时间 (iat)</div>
                        <div className="font-mono mt-0.5">{new Date(jwtParsed.iat * 1000).toLocaleString()}</div>
                      </div>
                    )}
                    {jwtParsed.nbf && (
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
                        <div className="text-slate-400">生效时间 (nbf)</div>
                        <div className="font-mono mt-0.5">{new Date(jwtParsed.nbf * 1000).toLocaleString()}</div>
                      </div>
                    )}
                    {jwtParsed.exp && (
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
                        <div className="text-slate-400">过期时间 (exp)</div>
                        <div className="font-mono mt-0.5">{new Date(jwtParsed.exp * 1000).toLocaleString()}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('encode')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    mode === 'encode'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  编码 (Encode)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('decode')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    mode === 'decode'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  解码 (Decode)
                </button>
              </div>

              {tab === 'base64' && mode === 'encode' && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={urlSafe}
                    onChange={(e) => setUrlSafe(e.target.checked)}
                    className="rounded accent-sky-500"
                  />
                  URL-Safe（替换 +/ 并去除 =）
                </label>
              )}

              {tab === 'url' && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={urlFullMode}
                    onChange={(e) => setUrlFullMode(e.target.checked)}
                    className="rounded accent-sky-500"
                  />
                  保留 URL 结构字符（encodeURI）
                </label>
              )}

              {tab === 'hex' && (
                <div className="flex items-center gap-3">
                  <select
                    value={hexMode}
                    onChange={(e) => setHexMode(e.target.value as 'hex' | 'binary')}
                    className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="hex">十六进制 (Hex)</option>
                    <option value="binary">二进制 (Binary)</option>
                  </select>
                  {hexMode === 'hex' && mode === 'encode' && (
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hexSpaced}
                        onChange={(e) => setHexSpaced(e.target.checked)}
                        className="rounded accent-sky-500"
                      />
                      字节间空格分隔
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!error && output) {
                    setInput(output);
                    setMode((m) => (m === 'encode' ? 'decode' : 'encode'));
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowDownUp className="w-3.5 h-3.5" />
                结果转输入并反转
              </button>
              <button
                type="button"
                onClick={() => setInput('')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  输入（{input.length} 字符）
                </span>
                <CopyButton text={input} />
              </div>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={10}
                spellCheck={false}
                placeholder="在此输入待转换文本..."
                className="w-full p-3.5 font-mono text-xs leading-relaxed bg-transparent focus:outline-none resize-y"
              />
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  输出（{output.length} 字符）
                </span>
                <CopyButton text={output} />
              </div>
              {error ? (
                <div className="p-4 text-xs text-rose-600 dark:text-rose-400">{error}</div>
              ) : (
                <textarea
                  value={output}
                  readOnly
                  rows={10}
                  spellCheck={false}
                  className="w-full p-3.5 font-mono text-xs leading-relaxed bg-slate-50/50 dark:bg-slate-950/40 focus:outline-none resize-y"
                />
              )}
            </div>
          </div>

          {/* Base64 File Helper */}
          {tab === 'base64' && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">本地文件 / 图片转 Base64 Data URI</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    常用于 CSS/HTML 内嵌图标、接口测试数据准备
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => handleFileBase64(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    选择文件
                  </button>
                  {fileDataUri && <CopyButton text={fileDataUri} label="复制 Data URI" />}
                </div>
              </div>
              {fileInfo && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>文件名：{fileInfo.name}</span>
                    <span>大小：{formatBytes(fileInfo.size)}</span>
                    <span>MIME：{fileInfo.type}</span>
                  </div>
                  {fileInfo.type.startsWith('image/') && (
                    <img
                      src={fileDataUri}
                      alt={fileInfo.name}
                      className="max-h-36 rounded-lg border border-slate-200 dark:border-slate-800 p-1 bg-slate-50 dark:bg-slate-950"
                    />
                  )}
                  <textarea
                    value={fileDataUri}
                    readOnly
                    rows={3}
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] break-all"
                  />
                </div>
              )}
            </div>
          )}

          {/* URL Query Params Inspector */}
          {tab === 'url' && parsedUrlParams.length > 0 && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                Query 参数自动解析（{parsedUrlParams.length} 项）
              </div>
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium w-1/3">参数名 (Key)</th>
                    <th className="text-left px-4 py-2 font-medium">参数值 (Value)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {parsedUrlParams.map(([k, v], i) => (
                    <tr key={`${k}-${i}`}>
                      <td className="px-4 py-2 text-sky-600 dark:text-sky-400 break-all">{k}</td>
                      <td className="px-4 py-2 break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
