import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import {
  generateNanoId,
  generateUlid,
  generateUuidV4,
  generateUuidV7,
  randomInt,
} from '../utils/cryptoHelpers';

type GenTab = 'password' | 'passphrase' | 'username' | 'id';

const WORDS = [
  'amber', 'anchor', 'apollo', 'arctic', 'atlas', 'aurora', 'bamboo', 'beacon', 'breeze', 'bridge',
  'cactus', 'canyon', 'carbon', 'cedar', 'cipher', 'cobalt', 'comet', 'copper', 'coral', 'cosmos',
  'crystal', 'delta', 'drift', 'echo', 'ember', 'falcon', 'fjord', 'flint', 'forest', 'frost',
  'galaxy', 'glacier', 'granite', 'harbor', 'horizon', 'indigo', 'island', 'ivory', 'jasper', 'juniper',
  'kernel', 'lagoon', 'lantern', 'laurel', 'lotus', 'lunar', 'maple', 'marble', 'meadow', 'mercury',
  'meteor', 'mirage', 'nebula', 'nectar', 'nickel', 'nomad', 'obsidian', 'ocean', 'olive', 'onyx',
  'orbit', 'orchid', 'osprey', 'oxygen', 'pacific', 'panther', 'pebble', 'phoenix', 'pixel', 'planet',
  'plasma', 'polar', 'prism', 'pulse', 'quartz', 'quasar', 'raven', 'redwood', 'ripple', 'river',
  'rocket', 'saffron', 'sierra', 'silver', 'solstice', 'spark', 'spruce', 'stellar', 'summit', 'timber',
  'titan', 'topaz', 'tundra', 'valiant', 'velvet', 'vertex', 'voyager', 'willow', 'zephyr', 'zenith',
];

const ADJECTIVES = [
  'swift', 'silent', 'cosmic', 'bright', 'clever', 'nimble', 'lucid', 'crisp', 'bold', 'cyber',
  'hyper', 'solar', 'lunar', 'frost', 'iron', 'nova', 'pixel', 'turbo', 'atomic', 'vivid',
  'calm', 'rapid', 'keen', 'noble', 'prime', 'quantum', 'polar', 'sonic', 'agile', 'astral',
];

const NOUNS = [
  'fox', 'hawk', 'owl', 'lynx', 'wolf', 'bear', 'panda', 'otter', 'coder', 'pilot',
  'dev', 'ops', 'builder', 'hacker', 'knight', 'ranger', 'nomad', 'spark', 'node', 'kernel',
  'ghost', 'matrix', 'vector', 'beacon', 'cipher', 'pulse', 'orbit', 'forge', 'comet', 'drifter',
];

const SYLLABLES = [
  'ka', 'ri', 'no', 'ta', 'mi', 'lo', 'su', 've', 'ra', 'ki', 'zo', 'ne',
  'da', 'fi', 'mo', 'lu', 'se', 'pa', 'ti', 'yo', 'xe', 'va', 'cor', 'zen', 'vel', 'mir', 'tor', 'nex',
];

function evaluateStrength(bits: number): { label: string; color: string; barPct: number; crackText: string } {
  if (bits < 40) return { label: '较弱', color: 'bg-rose-500 text-rose-500', barPct: 25, crackText: '离线暴力破解仅需数秒至数分钟' };
  if (bits < 60) return { label: '中等', color: 'bg-amber-500 text-amber-500', barPct: 50, crackText: '常规场景可用，重要账号建议 ≥ 14 位' };
  if (bits < 85) return { label: '强', color: 'bg-sky-500 text-sky-500', barPct: 78, crackText: '现代算力下需数百年以上' };
  return { label: '极强', color: 'bg-emerald-500 text-emerald-500', barPct: 100, crackText: '高强度加密级随机性（数百万年以上）' };
}

export function GeneratorTool() {
  const [tab, setTab] = useState<GenTab>('password');

  // Password
  const [pwdLen, setPwdLen] = useState(20);
  const [pwdCount, setPwdCount] = useState(5);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useDigits, setUseDigits] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);
  const [customSymbols, setCustomSymbols] = useState('!@#$%^&*()-_=+[]{}?');
  const [passwords, setPasswords] = useState<string[]>([]);

  // Passphrase
  const [wordCount, setWordCount] = useState(4);
  const [separator, setSeparator] = useState('-');
  const [capitalize, setCapitalize] = useState(true);
  const [includeNum, setIncludeNum] = useState(true);
  const [passphrases, setPassphrases] = useState<string[]>([]);

  // Username
  const [userStyle, setUserStyle] = useState<'adj_noun' | 'pronounceable' | 'dev_handle'>('adj_noun');
  const [userPrefix, setUserPrefix] = useState('');
  const [userWithNum, setUserWithNum] = useState(true);
  const [userCount, setUserCount] = useState(8);
  const [usernames, setUsernames] = useState<string[]>([]);

  // IDs
  const [idType, setIdType] = useState<'uuid4' | 'uuid7' | 'ulid' | 'nanoid'>('uuid4');
  const [nanoLen, setNanoLen] = useState(21);
  const [idCount, setIdCount] = useState(8);
  const [idUpper, setIdUpper] = useState(false);
  const [ids, setIds] = useState<string[]>([]);

  const getCharset = () => {
    let chars = '';
    if (useUpper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (useLower) chars += 'abcdefghijklmnopqrstuvwxyz';
    if (useDigits) chars += '0123456789';
    if (useSymbols) chars += customSymbols;
    if (excludeAmbiguous) {
      chars = chars.replace(/[0O1lI|`'"]/g, '');
    }
    return Array.from(new Set(chars.split(''))).join('');
  };

  const generatePasswords = () => {
    const charset = getCharset();
    if (!charset) {
      setPasswords([]);
      return;
    }
    const list: string[] = [];
    for (let n = 0; n < pwdCount; n++) {
      let p = '';
      for (let i = 0; i < pwdLen; i++) {
        p += charset[randomInt(charset.length)];
      }
      list.push(p);
    }
    setPasswords(list);
  };

  const generatePassphrases = () => {
    const list: string[] = [];
    for (let n = 0; n < 5; n++) {
      const picked: string[] = [];
      for (let i = 0; i < wordCount; i++) {
        let w = WORDS[randomInt(WORDS.length)];
        if (capitalize) w = w.charAt(0).toUpperCase() + w.slice(1);
        picked.push(w);
      }
      if (includeNum) {
        const idx = randomInt(picked.length);
        picked[idx] = `${picked[idx]}${randomInt(90) + 10}`;
      }
      list.push(picked.join(separator));
    }
    setPassphrases(list);
  };

  const generateUsernames = () => {
    const list: string[] = [];
    const pref = userPrefix.trim();
    for (let i = 0; i < userCount; i++) {
      let base = '';
      if (userStyle === 'adj_noun') {
        const adj = ADJECTIVES[randomInt(ADJECTIVES.length)];
        const noun = NOUNS[randomInt(NOUNS.length)];
        base = `${adj}_${noun}`;
      } else if (userStyle === 'pronounceable') {
        const parts = 2 + randomInt(2);
        for (let k = 0; k < parts; k++) base += SYLLABLES[randomInt(SYLLABLES.length)];
      } else {
        const adj = ADJECTIVES[randomInt(ADJECTIVES.length)];
        const noun = NOUNS[randomInt(NOUNS.length)];
        base = `${adj}${noun.charAt(0).toUpperCase()}${noun.slice(1)}`;
      }
      const num = userWithNum ? String(randomInt(900) + 100) : '';
      list.push(`${pref}${base}${num}`);
    }
    setUsernames(list);
  };

  const generateIds = () => {
    const list: string[] = [];
    for (let i = 0; i < idCount; i++) {
      let val = '';
      if (idType === 'uuid4') val = generateUuidV4();
      else if (idType === 'uuid7') val = generateUuidV7();
      else if (idType === 'ulid') val = generateUlid();
      else val = generateNanoId(nanoLen);
      list.push(idUpper && idType !== 'nanoid' ? val.toUpperCase() : val);
    }
    setIds(list);
  };

  useEffect(() => {
    generatePasswords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pwdLen, pwdCount, useUpper, useLower, useDigits, useSymbols, excludeAmbiguous, customSymbols]);

  useEffect(() => {
    generatePassphrases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordCount, separator, capitalize, includeNum]);

  useEffect(() => {
    generateUsernames();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userStyle, userPrefix, userWithNum, userCount]);

  useEffect(() => {
    generateIds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idType, nanoLen, idCount, idUpper]);

  const charsetLen = getCharset().length;
  const entropyBits = charsetLen > 1 ? Math.round(pwdLen * Math.log2(charsetLen)) : 0;
  const strength = evaluateStrength(entropyBits);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {[
          { id: 'password' as const, label: '强密码生成' },
          { id: 'passphrase' as const, label: '记忆密码短语' },
          { id: 'username' as const, label: '用户名生成' },
          { id: 'id' as const, label: 'UUID / ULID / NanoID' },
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

      {tab === 'password' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium">密码长度</span>
                <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">{pwdLen} 位</span>
              </div>
              <input
                type="range"
                min={6}
                max={64}
                value={pwdLen}
                onChange={(e) => setPwdLen(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium">批量生成数量</span>
                <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">{pwdCount} 个</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                value={pwdCount}
                onChange={(e) => setPwdCount(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={useUpper} onChange={(e) => setUseUpper(e.target.checked)} className="accent-sky-500" />
                大写字母 (A-Z)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={useLower} onChange={(e) => setUseLower(e.target.checked)} className="accent-sky-500" />
                小写字母 (a-z)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={useDigits} onChange={(e) => setUseDigits(e.target.checked)} className="accent-sky-500" />
                数字 (0-9)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={useSymbols} onChange={(e) => setUseSymbols(e.target.checked)} className="accent-sky-500" />
                特殊符号
              </label>
              {useSymbols && (
                <input
                  value={customSymbols}
                  onChange={(e) => setCustomSymbols(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
                />
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeAmbiguous}
                  onChange={(e) => setExcludeAmbiguous(e.target.checked)}
                  className="accent-sky-500"
                />
                排除易混淆字符 (0, O, 1, l, I)
              </label>
            </div>

            {/* Entropy */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span>安全强度：{strength.label}</span>
                <span className="font-mono text-slate-500">{entropyBits} bits 熵</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full transition-all ${strength.color.split(' ')[0]}`} style={{ width: `${strength.barPct}%` }} />
              </div>
              <p className="text-[11px] text-slate-500">{strength.crackText}</p>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">生成结果（基于浏览器 CSPRNG）</span>
              <div className="flex items-center gap-2">
                <CopyButton text={passwords.join('\n')} label="复制全部" />
                <button
                  type="button"
                  onClick={generatePasswords}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  重新生成
                </button>
              </div>
            </div>

            {passwords.length === 0 ? (
              <div className="py-10 text-center text-xs text-rose-500">请至少勾选一种字符集</div>
            ) : (
              <div className="space-y-2">
                {passwords.map((pwd, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
                  >
                    <span className="font-mono text-sm break-all select-all">{pwd}</span>
                    <CopyButton text={pwd} label="" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'passphrase' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2">
              词数：
              <select
                value={wordCount}
                onChange={(e) => setWordCount(Number(e.target.value))}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {[3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>{n} 个单词</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              分隔符：
              <input
                value={separator}
                onChange={(e) => setSeparator(e.target.value)}
                className="w-14 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-center"
              />
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={capitalize} onChange={(e) => setCapitalize(e.target.checked)} className="accent-sky-500" />
              首字母大写
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={includeNum} onChange={(e) => setIncludeNum(e.target.checked)} className="accent-sky-500" />
              附加随机数字
            </label>
            <button
              type="button"
              onClick={generatePassphrases}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              换一批
            </button>
          </div>
          <div className="space-y-2">
            {passphrases.map((p, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
              >
                <span className="font-mono text-sm break-all select-all">{p}</span>
                <CopyButton text={p} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'username' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2">
              风格：
              <select
                value={userStyle}
                onChange={(e) => setUserStyle(e.target.value as 'adj_noun' | 'pronounceable' | 'dev_handle')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="adj_noun">形容词_名词（如 swift_fox421）</option>
                <option value="dev_handle">驼峰技术昵称（如 CyberRanger809）</option>
                <option value="pronounceable">可读短音节（如 karino312）</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              前缀：
              <input
                value={userPrefix}
                onChange={(e) => setUserPrefix(e.target.value)}
                placeholder="可选，如 dev_"
                className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={userWithNum} onChange={(e) => setUserWithNum(e.target.checked)} className="accent-sky-500" />
              追加随机数字
            </label>
            <label className="flex items-center gap-2">
              数量：
              <input
                type="number"
                min={1}
                max={30}
                value={userCount}
                onChange={(e) => setUserCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </label>
            <div className="ml-auto flex items-center gap-2">
              <CopyButton text={usernames.join('\n')} label="复制全部" />
              <button
                type="button"
                onClick={generateUsernames}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重新生成
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {usernames.map((u, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
              >
                <span className="font-mono text-sm truncate select-all">{u}</span>
                <CopyButton text={u} label="" />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'id' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <select
              value={idType}
              onChange={(e) => setIdType(e.target.value as 'uuid4' | 'uuid7' | 'ulid' | 'nanoid')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="uuid4">UUID v4（纯随机）</option>
              <option value="uuid7">UUID v7（时间戳有序，数据库友好）</option>
              <option value="ulid">ULID（26 位字典序唯一 ID）</option>
              <option value="nanoid">NanoID（URL 友好短 ID）</option>
            </select>
            {idType === 'nanoid' && (
              <label className="flex items-center gap-2">
                长度：
                <input
                  type="number"
                  min={6}
                  max={64}
                  value={nanoLen}
                  onChange={(e) => setNanoLen(Math.max(6, Math.min(64, Number(e.target.value) || 21)))}
                  className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </label>
            )}
            <label className="flex items-center gap-2">
              数量：
              <input
                type="number"
                min={1}
                max={50}
                value={idCount}
                onChange={(e) => setIdCount(Math.max(1, Math.min(50, Number(e.target.value) || 8)))}
                className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </label>
            {idType !== 'nanoid' && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={idUpper} onChange={(e) => setIdUpper(e.target.checked)} className="accent-sky-500" />
                大写字母
              </label>
            )}
            <div className="ml-auto flex items-center gap-2">
              <CopyButton text={ids.join('\n')} label="复制全部" />
              <button
                type="button"
                onClick={generateIds}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                生成
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {ids.map((id, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
              >
                <span className="font-mono text-xs sm:text-sm select-all break-all">{id}</span>
                <CopyButton text={id} label="" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
