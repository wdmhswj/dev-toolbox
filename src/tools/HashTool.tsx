import { useMemo, useRef, useState } from 'react';
import CryptoJS from 'crypto-js';
import { CheckCircle2, FileUp, ShieldAlert, XCircle } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import { crc32Bytes, crc32String } from '../utils/cryptoHelpers';
import { formatBytes } from '../utils/clipboard';

type HashTab = 'text' | 'hmac' | 'file';

interface FileHashResult {
  name: string;
  size: number;
  md5: string;
  sha1: string;
  sha256: string;
  sha512: string;
  crc32: string;
  durationMs: number;
}

function uint8ToWordArray(u8: Uint8Array): CryptoJS.lib.WordArray {
  const words: number[] = [];
  for (let i = 0; i < u8.length; i++) {
    words[i >>> 2] |= u8[i] << (24 - (i % 4) * 8);
  }
  return CryptoJS.lib.WordArray.create(words, u8.length);
}

export function HashTool() {
  const [tab, setTab] = useState<HashTab>('text');
  const [textInput, setTextInput] = useState('Hello DevBox!');
  const [uppercase, setUppercase] = useState(false);
  const [expectedHash, setExpectedHash] = useState('');

  // HMAC state
  const [hmacMessage, setHmacMessage] = useState('{"event":"deploy","env":"prod"}');
  const [hmacSecret, setHmacSecret] = useState('my-webhook-secret');
  const [hmacFormat, setHmacFormat] = useState<'hex' | 'base64'>('hex');

  // File state
  const [fileResult, setFileResult] = useState<FileHashResult | null>(null);
  const [fileExpected, setFileExpected] = useState('');
  const [hashingFile, setHashingFile] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const fmt = (val: string) => (uppercase ? val.toUpperCase() : val.toLowerCase());

  const textHashes = useMemo(() => {
    return [
      { name: 'MD5', bits: '128 bit', value: fmt(CryptoJS.MD5(textInput).toString()) },
      { name: 'SHA-1', bits: '160 bit', value: fmt(CryptoJS.SHA1(textInput).toString()) },
      { name: 'SHA-256', bits: '256 bit', value: fmt(CryptoJS.SHA256(textInput).toString()) },
      { name: 'SHA-384', bits: '384 bit', value: fmt(CryptoJS.SHA384(textInput).toString()) },
      { name: 'SHA-512', bits: '512 bit', value: fmt(CryptoJS.SHA512(textInput).toString()) },
      { name: 'SHA3-256', bits: '256 bit', value: fmt(CryptoJS.SHA3(textInput, { outputLength: 256 }).toString()) },
      { name: 'RIPEMD-160', bits: '160 bit', value: fmt(CryptoJS.RIPEMD160(textInput).toString()) },
      { name: 'CRC32', bits: '32 bit', value: fmt(crc32String(textInput)) },
    ];
  }, [textInput, uppercase]);

  const hmacHashes = useMemo(() => {
    const enc = hmacFormat === 'base64' ? CryptoJS.enc.Base64 : CryptoJS.enc.Hex;
    const formatOut = (wa: CryptoJS.lib.WordArray) => {
      const s = wa.toString(enc);
      return hmacFormat === 'hex' ? fmt(s) : s;
    };
    return [
      { name: 'HMAC-MD5', value: formatOut(CryptoJS.HmacMD5(hmacMessage, hmacSecret)) },
      { name: 'HMAC-SHA1', value: formatOut(CryptoJS.HmacSHA1(hmacMessage, hmacSecret)) },
      { name: 'HMAC-SHA256', value: formatOut(CryptoJS.HmacSHA256(hmacMessage, hmacSecret)) },
      { name: 'HMAC-SHA384', value: formatOut(CryptoJS.HmacSHA384(hmacMessage, hmacSecret)) },
      { name: 'HMAC-SHA512', value: formatOut(CryptoJS.HmacSHA512(hmacMessage, hmacSecret)) },
    ];
  }, [hmacMessage, hmacSecret, hmacFormat, uppercase]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setHashingFile(true);
    setProgress(0);
    setFileResult(null);

    const start = performance.now();
    const md5 = CryptoJS.algo.MD5.create();
    const sha1 = CryptoJS.algo.SHA1.create();
    const sha256 = CryptoJS.algo.SHA256.create();
    const sha512 = CryptoJS.algo.SHA512.create();

    const chunkSize = 2 * 1024 * 1024; // 2MB chunks
    const total = file.size;
    let offset = 0;

    // Incremental CRC32
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[i] = c >>> 0;
    }
    let crc = 0xffffffff;

    try {
      if (total === 0) {
        const emptyCrc = crc32Bytes(new Uint8Array(0));
        setFileResult({
          name: file.name,
          size: 0,
          md5: md5.finalize().toString(),
          sha1: sha1.finalize().toString(),
          sha256: sha256.finalize().toString(),
          sha512: sha512.finalize().toString(),
          crc32: emptyCrc,
          durationMs: Math.round(performance.now() - start),
        });
      } else {
        while (offset < total) {
          const slice = file.slice(offset, offset + chunkSize);
          const buf = await slice.arrayBuffer();
          const u8 = new Uint8Array(buf);
          const wa = uint8ToWordArray(u8);
          md5.update(wa);
          sha1.update(wa);
          sha256.update(wa);
          sha512.update(wa);
          for (let i = 0; i < u8.length; i++) {
            crc = crcTable[(crc ^ u8[i]) & 0xff] ^ (crc >>> 8);
          }
          offset += u8.length;
          setProgress(Math.min(100, Math.round((offset / total) * 100)));
          await new Promise((r) => setTimeout(r, 0));
        }

        setFileResult({
          name: file.name,
          size: file.size,
          md5: md5.finalize().toString(),
          sha1: sha1.finalize().toString(),
          sha256: sha256.finalize().toString(),
          sha512: sha512.finalize().toString(),
          crc32: ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0'),
          durationMs: Math.round(performance.now() - start),
        });
      }
    } finally {
      setHashingFile(false);
    }
  };

  const normalizedExpected = expectedHash.trim().toLowerCase();
  const matchedTextAlgo = normalizedExpected
    ? textHashes.find((h) => h.value.toLowerCase() === normalizedExpected)?.name
    : null;

  const normalizedFileExpected = fileExpected.trim().toLowerCase();
  const fileEntries = fileResult
    ? [
        { name: 'MD5', value: fmt(fileResult.md5) },
        { name: 'SHA-1', value: fmt(fileResult.sha1) },
        { name: 'SHA-256', value: fmt(fileResult.sha256) },
        { name: 'SHA-512', value: fmt(fileResult.sha512) },
        { name: 'CRC32', value: fmt(fileResult.crc32) },
      ]
    : [];
  const matchedFileAlgo =
    normalizedFileExpected && fileResult
      ? fileEntries.find((h) => h.value.toLowerCase() === normalizedFileExpected)?.name
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'text' as const, label: '文本哈希' },
            { id: 'hmac' as const, label: 'HMAC 签名' },
            { id: 'file' as const, label: '本地文件校验' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-1.5 px-3 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={uppercase}
            onChange={(e) => setUppercase(e.target.checked)}
            className="rounded accent-sky-500"
          />
          大写 Hex 输出
        </label>
      </div>

      {tab === 'text' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">输入文本（实时计算所有摘要）</span>
              <span className="text-xs text-slate-400">
                {new TextEncoder().encode(textInput).length} 字节
              </span>
            </div>
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              rows={4}
              spellCheck={false}
              placeholder="输入任意文本..."
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Verify box */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value)}
              placeholder="粘贴预期哈希值以自动比对校验..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs focus:outline-none focus:border-sky-500"
            />
            {normalizedExpected && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                  matchedTextAlgo
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {matchedTextAlgo ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    匹配 {matchedTextAlgo}
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    不匹配任何算法
                  </>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {textHashes.map((h) => {
              const isMatch = normalizedExpected && h.value.toLowerCase() === normalizedExpected;
              return (
                <div
                  key={h.name}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 ${
                    isMatch ? 'bg-emerald-500/10' : ''
                  }`}
                >
                  <div className="w-28 shrink-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">{h.name}</div>
                    <div className="text-[11px] text-slate-400">{h.bits}</div>
                  </div>
                  <div className="flex-1 font-mono text-xs break-all text-slate-700 dark:text-slate-300 select-all">
                    {h.value}
                  </div>
                  <CopyButton text={h.value} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'hmac' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs text-slate-500 mb-1">密钥 (Secret Key)</label>
                <input
                  value={hmacSecret}
                  onChange={(e) => setHmacSecret(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">输出编码</label>
                <select
                  value={hmacFormat}
                  onChange={(e) => setHmacFormat(e.target.value as 'hex' | 'base64')}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <option value="hex">Hex 十六进制</option>
                  <option value="base64">Base64</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">消息内容 (Message)</label>
              <textarea
                value={hmacMessage}
                onChange={(e) => setHmacMessage(e.target.value)}
                rows={4}
                className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
              />
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {hmacHashes.map((h) => (
              <div key={h.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
                <span className="w-32 shrink-0 text-xs font-semibold">{h.name}</span>
                <span className="flex-1 font-mono text-xs break-all text-slate-700 dark:text-slate-300 select-all">
                  {h.value}
                </span>
                <CopyButton text={h.value} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'file' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileChange(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 dark:hover:border-sky-500 bg-white dark:bg-slate-900 p-8 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
            <FileUp className="w-8 h-8 mx-auto text-sky-500 mb-2" />
            <div className="text-sm font-medium">点击选择或拖拽任意本地文件到此处</div>
            <p className="text-xs text-slate-500 mt-1">
              分片流式计算 MD5 / SHA-1 / SHA-256 / SHA-512 / CRC32，全程本地处理，不会上传任何字节
            </p>
            {hashingFile && (
              <div className="mt-4 max-w-xs mx-auto">
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-500 transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="text-xs text-sky-500 mt-1">计算中... {progress}%</div>
              </div>
            )}
          </div>

          {fileResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-900 dark:text-white">{fileResult.name}</span>
                  <span className="text-slate-500">大小：{formatBytes(fileResult.size)}</span>
                  <span className="text-slate-500">耗时：{fileResult.durationMs} ms</span>
                </div>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  value={fileExpected}
                  onChange={(e) => setFileExpected(e.target.value)}
                  placeholder="粘贴官方发布的 SHA256 / MD5 校验和进行一致性验证..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
                />
                {normalizedFileExpected && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                      matchedFileAlgo
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {matchedFileAlgo ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        校验通过（{matchedFileAlgo}）
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-4 h-4" />
                        校验失败，哈希不一致！
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {fileEntries.map((h) => {
                  const isMatch = normalizedFileExpected && h.value.toLowerCase() === normalizedFileExpected;
                  return (
                    <div
                      key={h.name}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 ${
                        isMatch ? 'bg-emerald-500/10' : ''
                      }`}
                    >
                      <span className="w-24 shrink-0 text-xs font-semibold">{h.name}</span>
                      <span className="flex-1 font-mono text-xs break-all select-all">{h.value}</span>
                      <CopyButton text={h.value} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
