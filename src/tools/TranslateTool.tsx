import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Download,
  History,
  Languages,
  Loader2,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { CopyButton } from '../components/CopyButton';
import { downloadTextFile } from '../utils/clipboard';

type ViewTab = 'lookup' | 'vocab';
type Direction = 'auto' | 'en|zh-CN' | 'zh-CN|en';
type ModeOverride = 'auto' | 'dict' | 'translate';

interface DictPhonetic {
  text?: string;
  audio?: string;
}

interface DictDefinition {
  definition: string;
  example?: string;
  synonyms?: string[];
  antonyms?: string[];
}

interface DictMeaning {
  partOfSpeech: string;
  definitions: DictDefinition[];
  synonyms?: string[];
  antonyms?: string[];
}

interface DictApiEntry {
  word: string;
  phonetic?: string;
  phonetics?: DictPhonetic[];
  meanings: DictMeaning[];
}

interface ZhSuggestEntry {
  entry: string;
  explain: string;
}

interface DictResult {
  word: string;
  usPhonetic: string;
  ukPhonetic: string;
  usAudioUrl: string;
  ukAudioUrl: string;
  zhExplain: string;
  zhRelated: ZhSuggestEntry[];
  entries: DictApiEntry[];
  fetchedAt: number;
}

interface TranslationMatch {
  translation: string;
  quality?: string | number;
  segment?: string;
}

interface TranslateResult {
  sourceText: string;
  translatedText: string;
  langPair: 'en|zh-CN' | 'zh-CN|en';
  matches: TranslationMatch[];
  chunkCount: number;
  mergedBreaks: number;
  protectedLatexCount: number;
}

interface VocabItem {
  id: string;
  term: string;
  phonetic: string;
  meaning: string;
  example: string;
  note: string;
  kind: 'word' | 'phrase';
  createdAt: number;
}

interface HistoryItem {
  query: string;
  summary: string;
  kind: 'word' | 'phrase';
  at: number;
}

const VOCAB_KEY = 'devbox_vocab_v1';
const HISTORY_KEY = 'devbox_translate_history_v1';
const CACHE_KEY = 'devbox_dict_cache_v1';
const MAX_HISTORY = 20;
const MAX_CACHE = 80;
const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const CHUNK_MAX_CHARS = 420;

const POS_LABELS: Record<string, string> = {
  noun: 'n. 名词',
  verb: 'v. 动词',
  adjective: 'adj. 形容词',
  adverb: 'adv. 副词',
  pronoun: 'pron. 代词',
  preposition: 'prep. 介词',
  conjunction: 'conj. 连词',
  interjection: 'int. 感叹词',
  abbreviation: 'abbr. 缩写',
  exclamation: 'int. 感叹词',
};

const SAMPLE_WORDS = ['ephemeral', 'idempotent', 'resilient', 'latency', 'orchestrate'];

function isSingleEnglishWord(text: string): boolean {
  return /^[a-zA-Z][a-zA-Z'-]{0,44}$/.test(text.trim());
}

function detectLangPair(text: string): 'en|zh-CN' | 'zh-CN|en' {
  const zhCount = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const enCount = (text.match(/[a-zA-Z]/g) || []).length;
  if (zhCount > 0 && zhCount >= enCount * 0.25) return 'zh-CN|en';
  return 'en|zh-CN';
}

function splitIntoChunks(text: string, maxLen = CHUNK_MAX_CHARS): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;

  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    let cut = -1;
    // Prefer double-newline paragraph breaks, then sentence terminators, then clause punctuation, then space
    for (const pattern of ['\n\n', '\n', '。', '！', '？', '. ', '! ', '? ', '；', '; ', '，', ', ', ' ']) {
      const idx = slice.lastIndexOf(pattern);
      if (idx >= Math.floor(maxLen * 0.35)) {
        cut = idx + pattern.length;
        break;
      }
    }
    if (cut <= 0) cut = maxLen;
    const piece = remaining.slice(0, cut).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

const CJK_CHAR_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;
const LATEX_TOKEN_RE = /~?\\(?:cite[a-zA-Z]*|ref|eqref|autoref|cref|Cref|pageref|label)\{[^}]*\}|\$[^$\n]+\$/g;

interface PreprocessResult {
  text: string;
  mergedBreaks: number;
  placeholders: { token: string; raw: string }[];
}

function preprocessForTranslation(
  input: string,
  mergeSoftBreaks: boolean,
  protectLatex: boolean
): PreprocessResult {
  let working = input.replace(/\r\n/g, '\n').trim();
  let mergedBreaks = 0;

  if (mergeSoftBreaks) {
    // Merge hyphenated PDF/LaTeX line breaks first: "commu-\nnication" -> "communication"
    working = working.replace(/([a-zA-Z])-\n[ \t]*([a-zA-Z])/g, (_, a: string, b: string) => {
      mergedBreaks++;
      return `${a}${b}`;
    });

    // Split on true blank lines (paragraph boundaries), keep single lines inside a paragraph merged
    const paragraphs = working.split(/\n[ \t]*\n+/);
    const mergedParagraphs = paragraphs.map((para) => {
      const lines = para
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length <= 1) return lines.join('');

      let out = lines[0];
      for (let i = 1; i < lines.length; i++) {
        const nextLine = lines[i];
        // Keep intentional list items on their own line
        if (/^([-*•]|\d+[.)])\s+/.test(nextLine)) {
          out += `\n${nextLine}`;
          continue;
        }
        const prevChar = out.slice(-1);
        const firstNextChar = nextLine[0] ?? '';
        const needsSpace = !(CJK_CHAR_RE.test(prevChar) && CJK_CHAR_RE.test(firstNextChar));
        out += (needsSpace ? ' ' : '') + nextLine;
        mergedBreaks++;
      }
      return out;
    });
    working = mergedParagraphs.filter(Boolean).join('\n\n');
  }

  const placeholders: { token: string; raw: string }[] = [];
  if (protectLatex) {
    working = working.replace(LATEX_TOKEN_RE, (match) => {
      const idx = placeholders.length;
      // Use a bracketed numeric marker that MT engines pass through cleanly without translating
      const token = `[[X${idx}]]`;
      placeholders.push({ token, raw: match });
      return token;
    });
  }

  return { text: working, mergedBreaks, placeholders };
}

function restorePlaceholders(text: string, placeholders: { token: string; raw: string }[]): string {
  let out = text;
  for (const { token, raw } of placeholders) {
    // Allow optional whitespace injected by MT around brackets/index
    const idx = token.slice(3, -2);
    const flexible = new RegExp(`\\s*\\[\\[\\s*[Xx]\\s*${idx}\\s*\\]\\]`, 'g');
    out = out.replace(flexible, () => raw);
  }
  return out;
}

function csvEscape(val: string): string {
  const safe = val.replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${safe}"`;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function TranslateTool() {
  const [viewTab, setViewTab] = useState<ViewTab>('lookup');
  const [input, setInput] = useState('ephemeral');
  const [direction, setDirection] = useState<Direction>('auto');
  const [modeOverride, setModeOverride] = useState<ModeOverride>('auto');
  const [mergeSoftBreaks, setMergeSoftBreaks] = useState(true);
  const [protectLatex, setProtectLatex] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dictResult, setDictResult] = useState<DictResult | null>(null);
  const [transResult, setTransResult] = useState<TranslateResult | null>(null);
  const [playingTag, setPlayingTag] = useState<string>('');

  const [vocab, setVocab] = useState<VocabItem[]>(() => loadJson<VocabItem[]>(VOCAB_KEY, []));
  const [history, setHistory] = useState<HistoryItem[]>(() => loadJson<HistoryItem[]>(HISTORY_KEY, []));
  const [vocabFilter, setVocabFilter] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    localStorage.setItem(VOCAB_KEY, JSON.stringify(vocab));
  }, [vocab]);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      abortRef.current?.abort();
    };
  }, []);

  const resolvedMode = useMemo(() => {
    const trimmed = input.trim();
    if (modeOverride !== 'auto') return modeOverride;
    return isSingleEnglishWord(trimmed) ? 'dict' : 'translate';
  }, [input, modeOverride]);

  const effectiveLangPair = useMemo<'en|zh-CN' | 'zh-CN|en'>(() => {
    if (direction !== 'auto') return direction;
    return detectLangPair(input);
  }, [direction, input]);

  const saveHistory = (item: Omit<HistoryItem, 'at'>) => {
    setHistory((prev) => {
      const next = [
        { ...item, at: Date.now() },
        ...prev.filter((h) => h.query.toLowerCase() !== item.query.toLowerCase()),
      ].slice(0, MAX_HISTORY);
      return next;
    });
  };

  const getCachedDict = (word: string): DictResult | null => {
    const cache = loadJson<Record<string, DictResult>>(CACHE_KEY, {});
    const entry = cache[word.toLowerCase()];
    if (!entry) return null;
    if (Date.now() - entry.fetchedAt > CACHE_TTL_MS) return null;
    return entry;
  };

  const setCachedDict = (word: string, data: DictResult) => {
    const cache = loadJson<Record<string, DictResult>>(CACHE_KEY, {});
    cache[word.toLowerCase()] = data;
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHE) {
      keys
        .sort((a, b) => (cache[a]?.fetchedAt ?? 0) - (cache[b]?.fetchedAt ?? 0))
        .slice(0, keys.length - MAX_CACHE)
        .forEach((k) => delete cache[k]);
    }
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // Ignore storage quota errors
    }
  };

  const speakWithWebSpeech = (text: string, lang: 'en-US' | 'en-GB' | 'zh-CN', tag: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = lang.startsWith('en') ? 0.95 : 1.0;
    setPlayingTag(tag);
    utter.onend = () => setPlayingTag('');
    utter.onerror = () => setPlayingTag('');
    window.speechSynthesis.speak(utter);
  };

  const playPronunciation = async (
    text: string,
    accent: 'us' | 'uk' | 'zh',
    tag: string,
    fallbackMp3?: string
  ) => {
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();

    const cleaned = text.trim();
    if (!cleaned) return;

    if (accent === 'zh') {
      speakWithWebSpeech(cleaned, 'zh-CN', tag);
      return;
    }

    const candidates: string[] = [];
    if (cleaned.length <= 80) {
      const voiceType = accent === 'uk' ? '1' : '2';
      candidates.push(`/api/dict/voice?audio=${encodeURIComponent(cleaned)}&type=${voiceType}`);
    }
    if (fallbackMp3) {
      candidates.push(fallbackMp3);
    }

    setPlayingTag(tag);
    for (const url of candidates) {
      try {
        const audio = new Audio(url);
        audioRef.current = audio;
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => {
            setPlayingTag('');
            resolve();
          };
          audio.onerror = () => reject(new Error('audio_failed'));
          audio.play().catch(reject);
        });
        return;
      } catch {
        // Try next candidate
      }
    }

    // Final offline fallback via browser SpeechSynthesis
    speakWithWebSpeech(cleaned, accent === 'uk' ? 'en-GB' : 'en-US', tag);
  };

  const runTranslate = async (text: string, pair: 'en|zh-CN' | 'zh-CN|en', signal: AbortSignal) => {
    const { text: preparedText, mergedBreaks, placeholders } = preprocessForTranslation(
      text,
      mergeSoftBreaks,
      protectLatex
    );
    const paragraphs = preparedText.split(/\n\n+/).filter((p) => p.trim());
    if (paragraphs.length === 0) throw new Error('请输入要翻译的内容');

    const translatedParagraphs: string[] = [];
    let firstMatches: TranslationMatch[] = [];
    let totalChunks = 0;

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const chunks = splitIntoChunks(paragraphs[pIdx]);
      const chunkOutputs: string[] = [];

      for (let i = 0; i < chunks.length; i++) {
        totalChunks++;
        const chunk = chunks[i];
        const url = `/api/translate?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(pair)}`;
        const res = await fetch(url, { signal });
        if (res.status === 429) {
          throw new Error('当前免费翻译接口请求过于频繁，请稍后再试。');
        }
        if (!res.ok) {
          throw new Error(`翻译接口异常（HTTP ${res.status}），请稍后重试。`);
        }
        const data = await res.json();
        if (data?.quotaFinished) {
          throw new Error('今日免费翻译公共额度已用完，请明日再试或使用英文词典查词。');
        }
        if (data?.responseStatus && Number(data.responseStatus) >= 400) {
          throw new Error(data?.responseDetails || `翻译失败（状态码 ${data.responseStatus}）`);
        }
        const translatedRaw = String(data?.responseData?.translatedText ?? '').trim();
        chunkOutputs.push(restorePlaceholders(translatedRaw, placeholders));

        if (pIdx === 0 && i === 0 && Array.isArray(data?.matches)) {
          const seen = new Set<string>([translatedRaw.toLowerCase()]);
          firstMatches = data.matches
            .filter((m: TranslationMatch) => {
              const t = (m?.translation || '').trim();
              if (!t || seen.has(t.toLowerCase())) return false;
              seen.add(t.toLowerCase());
              return true;
            })
            .map((m: TranslationMatch) => ({
              ...m,
              translation: restorePlaceholders(m.translation, placeholders),
            }))
            .slice(0, 4);
        }
      }

      const sep = pair === 'zh-CN|en' ? ' ' : '';
      translatedParagraphs.push(chunkOutputs.join(sep).trim());
    }

    const result: TranslateResult = {
      sourceText: text.trim(),
      translatedText: translatedParagraphs.join('\n\n').trim(),
      langPair: pair,
      matches: firstMatches,
      chunkCount: totalChunks,
      mergedBreaks,
      protectedLatexCount: placeholders.length,
    };
    setTransResult(result);
    setDictResult(null);
    saveHistory({
      query: text.trim().slice(0, 80),
      summary: result.translatedText.slice(0, 80),
      kind: 'phrase',
    });
  };

  const runDictLookup = async (rawWord: string, signal: AbortSignal) => {
    const word = rawWord.trim().toLowerCase();
    const cached = getCachedDict(word);
    if (cached) {
      setDictResult(cached);
      setTransResult(null);
      saveHistory({
        query: word,
        summary: cached.zhExplain || cached.entries[0]?.meanings[0]?.definitions[0]?.definition || '',
        kind: 'word',
      });
      return;
    }

    const [enRes, zhRes] = await Promise.allSettled([
      fetch(`/api/dict/en/${encodeURIComponent(word)}`, { signal }),
      fetch(`/api/dict/zh?num=5&ver=3.0&doctype=json&cache=false&le=en&q=${encodeURIComponent(word)}`, {
        signal,
      }),
    ]);

    let entries: DictApiEntry[] = [];
    if (enRes.status === 'fulfilled' && enRes.value.ok) {
      const json = await enRes.value.json();
      if (Array.isArray(json)) entries = json as DictApiEntry[];
    }

    let zhExplain = '';
    let zhRelated: ZhSuggestEntry[] = [];
    if (zhRes.status === 'fulfilled' && zhRes.value.ok) {
      const json = await zhRes.value.json();
      const rawEntries = json?.data?.entries;
      if (Array.isArray(rawEntries)) {
        const exact = rawEntries.find(
          (e: ZhSuggestEntry) => e.entry?.toLowerCase() === word
        );
        if (exact) {
          zhExplain = exact.explain || '';
        }
        zhRelated = rawEntries
          .filter((e: ZhSuggestEntry) => e.entry && e.entry.toLowerCase() !== word)
          .slice(0, 4);
      }
    }

    // If neither dictionary returned anything, gracefully fallback to MyMemory translation
    if (entries.length === 0 && !zhExplain) {
      await runTranslate(rawWord, 'en|zh-CN', signal);
      return;
    }

    let usPhonetic = '';
    let ukPhonetic = '';
    let usAudioUrl = '';
    let ukAudioUrl = '';

    for (const entry of entries) {
      for (const ph of entry.phonetics || []) {
        const audio = ph.audio || '';
        const text = ph.text || '';
        if (audio.includes('-us') || audio.includes('_us')) {
          if (!usAudioUrl) usAudioUrl = audio;
          if (!usPhonetic && text) usPhonetic = text;
        } else if (audio.includes('-uk') || audio.includes('-gb') || audio.includes('_gb')) {
          if (!ukAudioUrl) ukAudioUrl = audio;
          if (!ukPhonetic && text) ukPhonetic = text;
        } else {
          if (!usPhonetic && text) usPhonetic = text;
          if (!ukPhonetic && text) ukPhonetic = text;
          if (!usAudioUrl && audio) usAudioUrl = audio;
        }
      }
      if (!usPhonetic && entry.phonetic) usPhonetic = entry.phonetic;
      if (!ukPhonetic && entry.phonetic) ukPhonetic = entry.phonetic;
    }

    const result: DictResult = {
      word,
      usPhonetic,
      ukPhonetic,
      usAudioUrl,
      ukAudioUrl,
      zhExplain,
      zhRelated,
      entries,
      fetchedAt: Date.now(),
    };

    setCachedDict(word, result);
    setDictResult(result);
    setTransResult(null);
    saveHistory({
      query: word,
      summary: zhExplain || entries[0]?.meanings[0]?.definitions[0]?.definition || '',
      kind: 'word',
    });
  };

  const handleSearch = async (overrideQuery?: string, forceMode?: ModeOverride) => {
    const target = (overrideQuery ?? input).trim();
    if (!target) return;

    if (overrideQuery !== undefined) setInput(overrideQuery);
    setViewTab('lookup');
    setError('');
    setLoading(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const useMode =
      forceMode && forceMode !== 'auto'
        ? forceMode
        : modeOverride !== 'auto'
          ? modeOverride
          : isSingleEnglishWord(target)
            ? 'dict'
            : 'translate';

    try {
      if (useMode === 'dict') {
        await runDictLookup(target, controller.signal);
      } else {
        const pair = direction !== 'auto' ? direction : detectLangPair(target);
        await runTranslate(target, pair, controller.signal);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : '查询失败，请检查网络后重试');
    } finally {
      setLoading(false);
    }
  };

  // Run initial lookup for the default sample word once on mount
  useEffect(() => {
    void handleSearch('ephemeral', 'dict');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isSaved = (term: string) =>
    vocab.some((v) => v.term.toLowerCase() === term.trim().toLowerCase());

  const toggleSaveVocab = (item: Omit<VocabItem, 'id' | 'createdAt' | 'note'>) => {
    const key = item.term.trim().toLowerCase();
    setVocab((prev) => {
      if (prev.some((v) => v.term.toLowerCase() === key)) {
        return prev.filter((v) => v.term.toLowerCase() !== key);
      }
      return [
        {
          ...item,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          note: '',
          createdAt: Date.now(),
        },
        ...prev,
      ];
    });
  };

  const filteredVocab = useMemo(() => {
    const q = vocabFilter.trim().toLowerCase();
    if (!q) return vocab;
    return vocab.filter(
      (v) =>
        v.term.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        v.note.toLowerCase().includes(q)
    );
  }, [vocab, vocabFilter]);

  const exportCsv = () => {
    const header = '单词/短语,音标,释义/译文,例句,备注,收藏时间';
    const rows = vocab.map((v) =>
      [
        csvEscape(v.term),
        csvEscape(v.phonetic),
        csvEscape(v.meaning),
        csvEscape(v.example),
        csvEscape(v.note),
        csvEscape(new Date(v.createdAt).toLocaleString('zh-CN', { hour12: false })),
      ].join(',')
    );
    // Add UTF-8 BOM so Microsoft Excel opens Chinese characters cleanly
    downloadTextFile('devbox-vocab.csv', '\uFEFF' + [header, ...rows].join('\r\n'), 'text/csv;charset=utf-8');
  };

  const exportMarkdown = () => {
    const lines = [
      '# DevBox 生词本',
      '',
      `共收藏 ${vocab.length} 条 · 导出时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`,
      '',
      '| 单词/短语 | 音标 | 释义/译文 | 例句 | 备注 |',
      '| --- | --- | --- | --- | --- |',
      ...vocab.map((v) => {
        const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
        return `| **${esc(v.term)}** | ${esc(v.phonetic)} | ${esc(v.meaning)} | ${esc(v.example)} | ${esc(v.note)} |`;
      }),
    ];
    downloadTextFile('devbox-vocab.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  };

  const exportAnkiTsv = () => {
    const lines = vocab.map((v) => {
      const front = v.phonetic ? `${v.term}\t${v.phonetic}` : `${v.term}\t`;
      const backParts = [v.meaning, v.example ? `Ex: ${v.example}` : '', v.note ? `Note: ${v.note}` : ''].filter(
        Boolean
      );
      const back = backParts.join('<br>').replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
      return `${front}\t${back}`;
    });
    downloadTextFile('devbox-vocab-anki.tsv', lines.join('\n'), 'text/tab-separated-values;charset=utf-8');
  };

  const swapDirection = () => {
    if (transResult) {
      const nextPair: Direction = transResult.langPair === 'en|zh-CN' ? 'zh-CN|en' : 'en|zh-CN';
      setDirection(nextPair);
      setInput(transResult.translatedText);
      setModeOverride('translate');
      void handleSearch(transResult.translatedText, 'translate');
    } else {
      setDirection((prev) => (prev === 'zh-CN|en' ? 'en|zh-CN' : 'zh-CN|en'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewTab('lookup')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg cursor-pointer transition-colors ${
              viewTab === 'lookup'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Languages className="w-4 h-4" />
            词典与翻译
          </button>
          <button
            type="button"
            onClick={() => setViewTab('vocab')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg cursor-pointer transition-colors ${
              viewTab === 'vocab'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            生词本
            <span
              className={`px-1.5 py-0.2 rounded-full text-[11px] font-mono ${
                viewTab === 'vocab'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {vocab.length}
            </span>
          </button>
        </div>

        {viewTab === 'lookup' && (
          <div className="flex flex-wrap items-center gap-2 pr-1">
            <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 text-xs">
              {[
                { id: 'auto' as const, label: '智能识别' },
                { id: 'dict' as const, label: '查词典' },
                { id: 'translate' as const, label: '中英互译' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModeOverride(m.id)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                    modeOverride === m.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {viewTab === 'lookup' ? (
        <div className="space-y-4">
          {/* Input Panel */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as Direction)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="auto">
                    自动检测（当前：{effectiveLangPair === 'en|zh-CN' ? '英 → 中' : '中 → 英'}）
                  </option>
                  <option value="en|zh-CN">英文 → 简体中文</option>
                  <option value="zh-CN|en">简体中文 → 英文</option>
                </select>
                <button
                  type="button"
                  onClick={swapDirection}
                  title="切换语言方向或将译文填回输入框"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  互换
                </button>
                <label className="inline-flex items-center gap-1.5 px-2 text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={mergeSoftBreaks}
                    onChange={(e) => setMergeSoftBreaks(e.target.checked)}
                    className="rounded accent-sky-500"
                  />
                  智能合并换行（PDF/LaTeX）
                </label>
                <label className="inline-flex items-center gap-1.5 px-1 text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={protectLatex}
                    onChange={(e) => setProtectLatex(e.target.checked)}
                    className="rounded accent-sky-500"
                  />
                  保护引用/公式
                </label>
              </div>
              <span className="text-slate-400">
                {resolvedMode === 'dict' ? '当前模式：单词词典' : '当前模式：句段翻译'} · {input.length} 字符
              </span>
            </div>

            <div className="relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && (isSingleEnglishWord(input) || e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void handleSearch();
                  }
                }}
                rows={3}
                placeholder="输入英文单词（查释义+音标+发音），或输入中/英文句子进行互译（Ctrl+Enter 提交）..."
                className="w-full p-3.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm leading-relaxed focus:outline-none focus:border-sky-500 resize-y"
              />
              {input && (
                <button
                  type="button"
                  onClick={() => {
                    setInput('');
                    setError('');
                  }}
                  title="清空"
                  className="absolute right-3 top-3 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-400">示例词：</span>
                {SAMPLE_WORDS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      setModeOverride('auto');
                      void handleSearch(w, 'dict');
                    }}
                    className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-400 font-mono cursor-pointer transition-colors"
                  >
                    {w}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!input.trim()}
                  onClick={() =>
                    void playPronunciation(
                      input,
                      effectiveLangPair === 'zh-CN|en' ? 'zh' : 'us',
                      'src'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <Volume2 className={`w-3.5 h-3.5 ${playingTag === 'src' ? 'text-sky-500 animate-pulse' : ''}`} />
                  朗读原文
                </button>
                <button
                  type="button"
                  disabled={loading || !input.trim()}
                  onClick={() => void handleSearch()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  {loading ? '查询中...' : resolvedMode === 'dict' ? '查词典' : '翻译'}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* Dictionary Result Card */}
          {dictResult && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {dictResult.word}
                    </h2>
                    <CopyButton text={dictResult.word} label="复制单词" />
                    <button
                      type="button"
                      onClick={() => void handleSearch(dictResult.word, 'translate')}
                      className="text-xs px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                    >
                      切换为句子翻译
                    </button>
                  </div>

                  {/* Phonetics + Pronunciation Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        void playPronunciation(dictResult.word, 'uk', 'uk', dictResult.ukAudioUrl)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-colors"
                    >
                      <Volume2
                        className={`w-3.5 h-3.5 ${playingTag === 'uk' ? 'text-sky-500 animate-pulse' : 'text-sky-500'}`}
                      />
                      <span className="font-semibold">英</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {dictResult.ukPhonetic || '发音'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void playPronunciation(dictResult.word, 'us', 'us', dictResult.usAudioUrl)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500/15 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-colors"
                    >
                      <Volume2
                        className={`w-3.5 h-3.5 ${playingTag === 'us' ? 'text-indigo-500 animate-pulse' : 'text-indigo-500'}`}
                      />
                      <span className="font-semibold">美</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {dictResult.usPhonetic || '发音'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Save to Vocab */}
                <button
                  type="button"
                  onClick={() =>
                    toggleSaveVocab({
                      term: dictResult.word,
                      phonetic: dictResult.usPhonetic || dictResult.ukPhonetic || '',
                      meaning:
                        dictResult.zhExplain ||
                        dictResult.entries[0]?.meanings[0]?.definitions[0]?.definition ||
                        '',
                      example:
                        dictResult.entries
                          .flatMap((e) => e.meanings)
                          .flatMap((m) => m.definitions)
                          .find((d) => d.example)?.example || '',
                      kind: 'word',
                    })
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                    isSaved(dictResult.word)
                      ? 'border-amber-400/50 bg-amber-400/15 text-amber-600 dark:text-amber-400'
                      : 'border-slate-200 dark:border-slate-700 hover:border-amber-400/50 hover:text-amber-500'
                  }`}
                >
                  {isSaved(dictResult.word) ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      已加入生词本
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" />
                      加入生词本
                    </>
                  )}
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* Concise Chinese Meaning */}
                {dictResult.zhExplain && (
                  <div className="p-4 rounded-xl bg-sky-500/8 dark:bg-sky-500/10 border border-sky-500/20 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      简明中文释义
                    </div>
                    <div className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                      {dictResult.zhExplain}
                    </div>
                  </div>
                )}

                {/* English Definitions */}
                {dictResult.entries.length > 0 && (
                  <div className="space-y-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      英英权威释义与例句
                    </div>
                    {dictResult.entries.flatMap((entry, ei) =>
                      entry.meanings.map((meaning, mi) => (
                        <div
                          key={`${ei}-${mi}`}
                          className="rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                              {POS_LABELS[meaning.partOfSpeech.toLowerCase()] || meaning.partOfSpeech}
                            </span>
                          </div>
                          <ol className="space-y-2.5 list-decimal list-inside text-sm text-slate-800 dark:text-slate-200">
                            {meaning.definitions.slice(0, 5).map((def, di) => (
                              <li key={di} className="leading-relaxed">
                                <span>{def.definition}</span>
                                {def.example && (
                                  <div className="mt-1 pl-5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                                    <span className="italic">“{def.example}”</span>
                                    <button
                                      type="button"
                                      onClick={() => void playPronunciation(def.example!, 'us', `ex-${ei}-${mi}-${di}`)}
                                      className="p-0.5 hover:text-sky-500 shrink-0 cursor-pointer"
                                      title="朗读例句"
                                    >
                                      <Volume2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </li>
                            ))}
                          </ol>

                          {((meaning.synonyms?.length ?? 0) > 0 || (meaning.antonyms?.length ?? 0) > 0) && (
                            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex flex-wrap gap-3 text-xs">
                              {meaning.synonyms && meaning.synonyms.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-slate-400">近义：</span>
                                  {meaning.synonyms.slice(0, 6).map((syn) => (
                                    <button
                                      key={syn}
                                      type="button"
                                      onClick={() => void handleSearch(syn, 'dict')}
                                      className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                                    >
                                      {syn}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {meaning.antonyms && meaning.antonyms.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-slate-400">反义：</span>
                                  {meaning.antonyms.slice(0, 6).map((ant) => (
                                    <button
                                      key={ant}
                                      type="button"
                                      onClick={() => void handleSearch(ant, 'dict')}
                                      className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                                    >
                                      {ant}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Related Word Forms */}
                {dictResult.zhRelated.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      相关词形 / 拓展联想
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {dictResult.zhRelated.map((r) => (
                        <button
                          key={r.entry}
                          type="button"
                          onClick={() => void handleSearch(r.entry, 'dict')}
                          className="text-left p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 hover:border-sky-500/50 cursor-pointer transition-colors"
                        >
                          <div className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                            {r.entry}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {r.explain}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Translation Result Card */}
          {transResult && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span>{transResult.langPair === 'en|zh-CN' ? '英译中结果' : '中译英结果'}</span>
                  {transResult.mergedBreaks > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-normal">
                      已合并 {transResult.mergedBreaks} 处段内换行
                    </span>
                  )}
                  {transResult.protectedLatexCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 font-normal">
                      已保护 {transResult.protectedLatexCount} 处 LaTeX 引用/公式
                    </span>
                  )}
                  {transResult.chunkCount > 1 && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 font-normal">
                      长文自动分 {transResult.chunkCount} 段完成
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void playPronunciation(
                        transResult.translatedText,
                        transResult.langPair === 'en|zh-CN' ? 'zh' : 'us',
                        'tgt'
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Volume2
                      className={`w-3.5 h-3.5 ${playingTag === 'tgt' ? 'text-sky-500 animate-pulse' : ''}`}
                    />
                    朗读译文
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleSaveVocab({
                        term:
                          transResult.langPair === 'en|zh-CN'
                            ? transResult.sourceText
                            : transResult.translatedText,
                        phonetic: '',
                        meaning:
                          transResult.langPair === 'en|zh-CN'
                            ? transResult.translatedText
                            : transResult.sourceText,
                        example: '',
                        kind: 'phrase',
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer ${
                      isSaved(
                        transResult.langPair === 'en|zh-CN'
                          ? transResult.sourceText
                          : transResult.translatedText
                      )
                        ? 'border-amber-400/50 bg-amber-400/15 text-amber-600 dark:text-amber-400'
                        : 'border-slate-200 dark:border-slate-700 hover:border-amber-400/50'
                    }`}
                  >
                    {isSaved(
                      transResult.langPair === 'en|zh-CN'
                        ? transResult.sourceText
                        : transResult.translatedText
                    ) ? (
                      <BookmarkCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5" />
                    )}
                    收藏
                  </button>
                  <CopyButton text={transResult.translatedText} />
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div className="text-base leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap select-all">
                  {transResult.translatedText}
                </div>

                {transResult.matches.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      参考译法（翻译记忆库候选）
                    </div>
                    <div className="space-y-1.5">
                      {transResult.matches.map((m, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs"
                        >
                          <span className="text-slate-700 dark:text-slate-300">{m.translation}</span>
                          <CopyButton text={m.translation} label="" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Recent History */}
          {history.length > 0 && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-500 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  最近查询（本地保存）
                </span>
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  清空记录
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((h) => (
                  <button
                    key={`${h.query}-${h.at}`}
                    type="button"
                    onClick={() => void handleSearch(h.query, h.kind === 'word' ? 'dict' : 'translate')}
                    title={h.summary}
                    className="max-w-[220px] truncate px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-400 text-xs cursor-pointer transition-colors"
                  >
                    {h.query}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Vocabulary Notebook Tab */
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={vocabFilter}
                onChange={(e) => setVocabFilter(e.target.value)}
                placeholder="筛选生词、释义或备注..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={vocab.length === 0}
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                导出 CSV
              </button>
              <button
                type="button"
                disabled={vocab.length === 0}
                onClick={exportMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                导出 Markdown
              </button>
              <button
                type="button"
                disabled={vocab.length === 0}
                onClick={exportAnkiTsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                导出 Anki TSV
              </button>
              <button
                type="button"
                disabled={vocab.length === 0}
                onClick={() => {
                  if (window.confirm(`确定清空全部 ${vocab.length} 条生词记录吗？`)) {
                    setVocab([]);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空
              </button>
            </div>
          </div>

          {filteredVocab.length === 0 ? (
            <div className="py-16 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-400">
              {vocab.length === 0
                ? '生词本还是空的，查词或翻译后点击「加入生词本」即可收藏'
                : `未找到与 “${vocabFilter}” 匹配的生词`}
            </div>
          ) : (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredVocab.map((item) => (
                <div key={item.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleSearch(item.term, item.kind === 'word' ? 'dict' : 'translate')}
                          className="text-base font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer text-left"
                        >
                          {item.term}
                        </button>
                        {item.phonetic && (
                          <span className="font-mono text-xs text-slate-400">{item.phonetic}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => void playPronunciation(item.term, 'us', `v-${item.id}`)}
                          title="美音朗读"
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-sky-500 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-sm text-slate-700 dark:text-slate-200">{item.meaning}</div>
                      {item.example && (
                        <div className="text-xs italic text-slate-500 dark:text-slate-400">“{item.example}”</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <CopyButton text={`${item.term} ${item.phonetic}\n${item.meaning}`} label="" />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(item.id);
                          setEditingNoteText(item.note);
                        }}
                        className="px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        备注
                      </button>
                      <button
                        type="button"
                        onClick={() => setVocab((prev) => prev.filter((x) => x.id !== item.id))}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="移出生词本"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {editingNoteId === item.id ? (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        value={editingNoteText}
                        onChange={(e) => setEditingNoteText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setVocab((prev) =>
                              prev.map((x) => (x.id === item.id ? { ...x, note: editingNoteText.trim() } : x))
                            );
                            setEditingNoteId(null);
                          }
                        }}
                        placeholder="写点记忆技巧或语境备注，按回车保存..."
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-sky-500/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setVocab((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, note: editingNoteText.trim() } : x))
                          );
                          setEditingNoteId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 text-white cursor-pointer"
                      >
                        保存
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="px-2 py-1.5 text-xs text-slate-400 cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    item.note && (
                      <div className="text-xs px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 inline-block">
                        备注：{item.note}
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
