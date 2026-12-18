import { useState } from 'react';
import CryptoJS from 'crypto-js';
import forge from 'node-forge';
import { KeyRound, Lock, RefreshCw, Unlock } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import { randomBytes } from '../utils/cryptoHelpers';

type CryptoTab = 'symmetric' | 'rsa' | 'classic';
type SymAlgo = 'AES' | 'DES' | 'TripleDES' | 'RC4';
type CipherMode = 'CBC' | 'ECB' | 'CTR' | 'CFB' | 'OFB';
type PadMode = 'Pkcs7' | 'ZeroPadding' | 'NoPadding';

const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
  J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  ' ': '/',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE_MAP).map(([k, v]) => [v, k]));

function toHexString(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function CryptoTool() {
  const [tab, setTab] = useState<CryptoTab>('symmetric');

  // Symmetric state
  const [algo, setAlgo] = useState<SymAlgo>('AES');
  const [mode, setMode] = useState<CipherMode>('CBC');
  const [padding, setPadding] = useState<PadMode>('Pkcs7');
  const [keyFormat, setKeyFormat] = useState<'utf8' | 'hex'>('utf8');
  const [secretKey, setSecretKey] = useState('DevBoxSecretKey2026!@#1234567890');
  const [iv, setIv] = useState('1234567890abcdef');
  const [outputFormat, setOutputFormat] = useState<'base64' | 'hex'>('base64');
  const [symInput, setSymInput] = useState('Sensitive payload: {"user":"admin","token":"xyz-987"}');
  const [symOutput, setSymOutput] = useState('');
  const [symError, setSymError] = useState('');

  // RSA state
  const [rsaBits, setRsaBits] = useState<1024 | 2048>(2048);
  const [rsaPadding, setRsaPadding] = useState<'RSA-OAEP' | 'RSAES-PKCS1-V1_5'>('RSA-OAEP');
  const [publicKey, setPublicKey] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [rsaInput, setRsaInput] = useState('Hello RSA encryption!');
  const [rsaOutput, setRsaOutput] = useState('');
  const [rsaError, setRsaError] = useState('');
  const [generatingRsa, setGeneratingRsa] = useState(false);

  // Classical state
  const [classicType, setClassicType] = useState<'rot13' | 'caesar' | 'morse'>('rot13');
  const [caesarShift, setCaesarShift] = useState(3);
  const [classicInput, setClassicInput] = useState('Hello World 2026');
  const [classicOutput, setClassicOutput] = useState('');

  const parseKeyOrIv = (val: string) =>
    keyFormat === 'hex' ? CryptoJS.enc.Hex.parse(val.trim()) : CryptoJS.enc.Utf8.parse(val);

  const getCryptoMode = () => {
    const map = {
      CBC: CryptoJS.mode.CBC,
      ECB: CryptoJS.mode.ECB,
      CTR: CryptoJS.mode.CTR,
      CFB: CryptoJS.mode.CFB,
      OFB: CryptoJS.mode.OFB,
    };
    return map[mode];
  };

  const getCryptoPad = () => {
    const map = {
      Pkcs7: CryptoJS.pad.Pkcs7,
      ZeroPadding: CryptoJS.pad.ZeroPadding,
      NoPadding: CryptoJS.pad.NoPadding,
    };
    return map[padding];
  };

  const runSymmetric = (action: 'encrypt' | 'decrypt') => {
    setSymError('');
    try {
      if (!secretKey) throw new Error('请输入密钥 (Key)');
      const keyWa = parseKeyOrIv(secretKey);
      const cfg: Record<string, unknown> = {
        mode: getCryptoMode(),
        padding: getCryptoPad(),
      };
      if (mode !== 'ECB' && algo !== 'RC4') {
        cfg.iv = parseKeyOrIv(iv);
      }

      const cipherMap = {
        AES: CryptoJS.AES,
        DES: CryptoJS.DES,
        TripleDES: CryptoJS.TripleDES,
        RC4: CryptoJS.RC4,
      };
      const cipher = cipherMap[algo];

      if (action === 'encrypt') {
        const encrypted = cipher.encrypt(symInput, keyWa, cfg);
        const result =
          outputFormat === 'hex'
            ? encrypted.ciphertext.toString(CryptoJS.enc.Hex)
            : encrypted.ciphertext.toString(CryptoJS.enc.Base64);
        setSymOutput(result);
      } else {
        const cleaned = symInput.trim();
        const cipherParams = CryptoJS.lib.CipherParams.create({
          ciphertext:
            outputFormat === 'hex'
              ? CryptoJS.enc.Hex.parse(cleaned)
              : CryptoJS.enc.Base64.parse(cleaned),
        });
        const decrypted = cipher.decrypt(cipherParams, keyWa, cfg);
        const text = decrypted.toString(CryptoJS.enc.Utf8);
        if (!text && cleaned.length > 0) {
          throw new Error('解密结果为空或非有效 UTF-8，请核对算法、模式、密钥、IV 与输入格式');
        }
        setSymOutput(text);
      }
    } catch (err) {
      setSymError(err instanceof Error ? err.message : '操作失败');
      setSymOutput('');
    }
  };

  const generateRsaKeys = () => {
    setGeneratingRsa(true);
    setRsaError('');
    setTimeout(() => {
      try {
        const pair = forge.pki.rsa.generateKeyPair({ bits: rsaBits, e: 0x10001 });
        setPublicKey(forge.pki.publicKeyToPem(pair.publicKey));
        setPrivateKey(forge.pki.privateKeyToPem(pair.privateKey));
      } catch (err) {
        setRsaError(err instanceof Error ? err.message : 'RSA 密钥生成失败');
      } finally {
        setGeneratingRsa(false);
      }
    }, 30);
  };

  const runRsa = (action: 'encrypt' | 'decrypt') => {
    setRsaError('');
    try {
      if (action === 'encrypt') {
        if (!publicKey.trim()) throw new Error('请先生成或粘贴 RSA 公钥 (PEM)');
        const pub = forge.pki.publicKeyFromPem(publicKey.trim());
        const bytes = forge.util.encodeUtf8(rsaInput);
        const encrypted = pub.encrypt(bytes, rsaPadding);
        setRsaOutput(forge.util.encode64(encrypted));
      } else {
        if (!privateKey.trim()) throw new Error('请先生成或粘贴 RSA 私钥 (PEM)');
        const priv = forge.pki.privateKeyFromPem(privateKey.trim());
        const raw = forge.util.decode64(rsaInput.trim());
        const decrypted = priv.decrypt(raw, rsaPadding);
        setRsaOutput(forge.util.decodeUtf8(decrypted));
      }
    } catch (err) {
      setRsaError(err instanceof Error ? err.message : 'RSA 加解密失败，请检查密钥、填充方式与数据长度');
      setRsaOutput('');
    }
  };

  const runClassic = (action: 'encode' | 'decode') => {
    if (classicType === 'rot13') {
      setClassicOutput(
        classicInput.replace(/[a-zA-Z]/g, (ch) => {
          const base = ch <= 'Z' ? 65 : 97;
          return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
        })
      );
      return;
    }
    if (classicType === 'caesar') {
      const shift = (((action === 'encode' ? caesarShift : -caesarShift) % 26) + 26) % 26;
      setClassicOutput(
        classicInput.replace(/[a-zA-Z]/g, (ch) => {
          const base = ch <= 'Z' ? 65 : 97;
          return String.fromCharCode(((ch.charCodeAt(0) - base + shift) % 26) + base);
        })
      );
      return;
    }
    if (classicType === 'morse') {
      if (action === 'encode') {
        setClassicOutput(
          classicInput
            .toUpperCase()
            .split('')
            .map((c) => MORSE_MAP[c] ?? c)
            .join(' ')
        );
      } else {
        setClassicOutput(
          classicInput
            .trim()
            .split(/\s+/)
            .map((code) => MORSE_REV[code] ?? code)
            .join('')
        );
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {[
          { id: 'symmetric' as const, label: '对称加解密（AES / DES / 3DES / RC4）' },
          { id: 'rsa' as const, label: '非对称加解密（RSA）' },
          { id: 'classic' as const, label: '古典密码（ROT13 / 凯撒 / 摩斯）' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'symmetric' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">加密算法</label>
                <select
                  value={algo}
                  onChange={(e) => setAlgo(e.target.value as SymAlgo)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="AES">AES</option>
                  <option value="DES">DES</option>
                  <option value="TripleDES">TripleDES (3DES)</option>
                  <option value="RC4">RC4</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">分组模式</label>
                <select
                  value={mode}
                  disabled={algo === 'RC4'}
                  onChange={(e) => setMode(e.target.value as CipherMode)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-50"
                >
                  <option value="CBC">CBC</option>
                  <option value="ECB">ECB</option>
                  <option value="CTR">CTR</option>
                  <option value="CFB">CFB</option>
                  <option value="OFB">OFB</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">填充方式</label>
                <select
                  value={padding}
                  disabled={algo === 'RC4'}
                  onChange={(e) => setPadding(e.target.value as PadMode)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-50"
                >
                  <option value="Pkcs7">PKCS7</option>
                  <option value="ZeroPadding">ZeroPadding</option>
                  <option value="NoPadding">NoPadding</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Key/IV 编码</label>
                <select
                  value={keyFormat}
                  onChange={(e) => setKeyFormat(e.target.value as 'utf8' | 'hex')}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="utf8">UTF-8 字符串</option>
                  <option value="hex">Hex 十六进制</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">密文格式</label>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as 'base64' | 'hex')}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="base64">Base64</option>
                  <option value="hex">Hex</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-500">
                    密钥 Key（AES 推荐 16/24/32 字节）
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const hex = toHexString(randomBytes(16));
                      setSecretKey(keyFormat === 'hex' ? hex : hex.slice(0, 32));
                    }}
                    className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    随机生成
                  </button>
                </div>
                <input
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-500">
                    初始向量 IV（{mode === 'ECB' || algo === 'RC4' ? '当前模式无需 IV' : 'AES 16 字节 / DES 8 字节'}）
                  </label>
                  <button
                    type="button"
                    disabled={mode === 'ECB' || algo === 'RC4'}
                    onClick={() => {
                      const len = algo === 'AES' ? 16 : 8;
                      const hex = toHexString(randomBytes(len));
                      setIv(keyFormat === 'hex' ? hex : hex.slice(0, len));
                    }}
                    className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    随机生成
                  </button>
                </div>
                <input
                  value={iv}
                  disabled={mode === 'ECB' || algo === 'RC4'}
                  onChange={(e) => setIv(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500 disabled:opacity-40"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => runSymmetric('encrypt')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                加密
              </button>
              <button
                type="button"
                onClick={() => runSymmetric('decrypt')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                解密
              </button>
              <button
                type="button"
                onClick={() => {
                  if (symOutput) {
                    setSymInput(symOutput);
                    setSymOutput('');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                输出填入输入框
              </button>
            </div>
          </div>

          {symError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {symError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-semibold">明文 / 密文输入</span>
                <CopyButton text={symInput} />
              </div>
              <textarea
                value={symInput}
                onChange={(e) => setSymInput(e.target.value)}
                rows={7}
                spellCheck={false}
                className="w-full p-3.5 font-mono text-xs bg-transparent focus:outline-none"
              />
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-semibold">输出结果</span>
                <CopyButton text={symOutput} />
              </div>
              <textarea
                value={symOutput}
                readOnly
                rows={7}
                spellCheck={false}
                placeholder="点击“加密”或“解密”查看结果..."
                className="w-full p-3.5 font-mono text-xs bg-slate-50/60 dark:bg-slate-950/40 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'rsa' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={rsaBits}
                  onChange={(e) => setRsaBits(Number(e.target.value) as 1024 | 2048)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value={1024}>1024 bit（快速）</option>
                  <option value={2048}>2048 bit（推荐）</option>
                </select>
                <select
                  value={rsaPadding}
                  onChange={(e) => setRsaPadding(e.target.value as 'RSA-OAEP' | 'RSAES-PKCS1-V1_5')}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="RSA-OAEP">RSA-OAEP（推荐）</option>
                  <option value="RSAES-PKCS1-V1_5">PKCS#1 v1.5</option>
                </select>
                <button
                  type="button"
                  disabled={generatingRsa}
                  onClick={generateRsaKeys}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60 cursor-pointer"
                >
                  {generatingRsa ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5" />
                  )}
                  {generatingRsa ? '正在本地生成密钥对...' : '生成 RSA 密钥对'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => runRsa('encrypt')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  公钥加密
                </button>
                <button
                  type="button"
                  onClick={() => runRsa('decrypt')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  私钥解密
                </button>
              </div>
            </div>

            {rsaError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                {rsaError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">公钥 (Public Key PEM)</span>
                  <CopyButton text={publicKey} />
                </div>
                <textarea
                  value={publicKey}
                  onChange={(e) => setPublicKey(e.target.value)}
                  rows={5}
                  spellCheck={false}
                  placeholder="-----BEGIN PUBLIC KEY-----"
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">私钥 (Private Key PEM)</span>
                  <CopyButton text={privateKey} />
                </div>
                <textarea
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  rows={5}
                  spellCheck={false}
                  placeholder="-----BEGIN RSA PRIVATE KEY-----"
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">明文 / Base64 密文输入</span>
                <button
                  type="button"
                  onClick={() => rsaOutput && setRsaInput(rsaOutput)}
                  className="text-xs text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  使用输出作为输入
                </button>
              </div>
              <textarea
                value={rsaInput}
                onChange={(e) => setRsaInput(e.target.value)}
                rows={5}
                spellCheck={false}
                className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
              />
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">输出结果</span>
                <CopyButton text={rsaOutput} />
              </div>
              <textarea
                value={rsaOutput}
                readOnly
                rows={5}
                spellCheck={false}
                className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'classic' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={classicType}
              onChange={(e) => setClassicType(e.target.value as 'rot13' | 'caesar' | 'morse')}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="rot13">ROT13</option>
              <option value="caesar">凯撒密码 (Caesar)</option>
              <option value="morse">摩斯电码 (Morse)</option>
            </select>
            {classicType === 'caesar' && (
              <label className="inline-flex items-center gap-2 text-xs">
                偏移量：
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={caesarShift}
                  onChange={(e) => setCaesarShift(Number(e.target.value) || 0)}
                  className="w-16 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </label>
            )}
            <button
              type="button"
              onClick={() => runClassic('encode')}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
            >
              编码 / 加密
            </button>
            <button
              type="button"
              onClick={() => runClassic('decode')}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              解码 / 解密
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea
              value={classicInput}
              onChange={(e) => setClassicInput(e.target.value)}
              rows={6}
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
            />
            <div className="relative">
              <div className="absolute right-2 top-2">
                <CopyButton text={classicOutput} />
              </div>
              <textarea
                value={classicOutput}
                readOnly
                rows={6}
                className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
