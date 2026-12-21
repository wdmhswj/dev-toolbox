import { useEffect, useState } from 'react';
import { Home, Menu, Moon, Search, Sun, TerminalSquare, X } from 'lucide-react';
import { CATEGORY_LABELS, TOOLS, type ToolCategory, type ToolId } from './types';
import { CommandPalette } from './components/CommandPalette';
import { ToolHeader } from './components/ToolHeader';
import { HomeDashboard, TOOL_ICONS } from './tools/HomeDashboard';
import { DiffTool } from './tools/DiffTool';
import { CodecTool } from './tools/CodecTool';
import { CryptoTool } from './tools/CryptoTool';
import { HashTool } from './tools/HashTool';
import { GeneratorTool } from './tools/GeneratorTool';
import { LinuxCheatSheetTool } from './tools/LinuxCheatSheetTool';
import { JsonTool } from './tools/JsonTool';
import { TimestampTool } from './tools/TimestampTool';
import { RegexTool } from './tools/RegexTool';
import { TranslateTool } from './tools/TranslateTool';
import { CronTool } from './tools/CronTool';
import { SubnetTool } from './tools/SubnetTool';
import { QrCodeTool } from './tools/QrCodeTool';

const VALID_IDS = new Set<string>(['home', ...TOOLS.map((t) => t.id)]);

function getHashToolId(): ToolId {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_IDS.has(hash) ? (hash as ToolId) : 'home';
}

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>(() => getHashToolId());
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('devbox_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarFilter, setSidebarFilter] = useState('');

  const [favorites, setFavorites] = useState<Exclude<ToolId, 'home'>[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('devbox_favs') || '[]');
    } catch {
      return [];
    }
  });

  const [recent, setRecent] = useState<Exclude<ToolId, 'home'>[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('devbox_recent') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('devbox_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const onHash = () => setActiveTool(getHashToolId());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectTool = (id: ToolId) => {
    setActiveTool(id);
    window.location.hash = id === 'home' ? '' : `#/${id}`;
    setMobileMenuOpen(false);
    if (id !== 'home') {
      setRecent((prev) => {
        const next = [id, ...prev.filter((x) => x !== id)].slice(0, 6);
        localStorage.setItem('devbox_recent', JSON.stringify(next));
        return next;
      });
    }
  };

  const toggleFavorite = (id: Exclude<ToolId, 'home'>) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('devbox_favs', JSON.stringify(next));
      return next;
    });
  };

  const currentMeta = activeTool === 'home' ? null : TOOLS.find((t) => t.id === activeTool) ?? null;

  const renderToolContent = () => {
    switch (activeTool) {
      case 'home':
        return (
          <HomeDashboard
            favorites={favorites}
            recent={recent}
            onSelect={selectTool}
            onToggleFavorite={toggleFavorite}
          />
        );
      case 'diff':
        return <DiffTool />;
      case 'codec':
        return <CodecTool />;
      case 'crypto':
        return <CryptoTool />;
      case 'hash':
        return <HashTool />;
      case 'generator':
        return <GeneratorTool />;
      case 'linux':
        return <LinuxCheatSheetTool />;
      case 'json':
        return <JsonTool />;
      case 'timestamp':
        return <TimestampTool />;
      case 'regex':
        return <RegexTool />;
      case 'translate':
        return <TranslateTool />;
      case 'cron':
        return <CronTool />;
      case 'subnet':
        return <SubnetTool />;
      case 'qrcode':
        return <QrCodeTool />;
    }
  };

  const categories: ToolCategory[] = ['core', 'dev', 'ops'];
  const q = sidebarFilter.trim().toLowerCase();

  const sidebarNav = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => selectTool('home')}
          className="flex items-center gap-2.5 font-bold tracking-tight text-slate-900 dark:text-white cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-sky-500/20 border border-slate-700/60 dark:border-sky-500/30 flex items-center justify-center text-sky-400">
            <TerminalSquare className="w-4 h-4" />
          </div>
          <span>DevBox</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={sidebarFilter}
            onChange={(e) => setSidebarFilter(e.target.value)}
            placeholder="过滤导航..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-slate-100/80 dark:bg-slate-800/70 border border-transparent focus:border-sky-500/60 focus:outline-none"
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-2.5 space-y-4">
        <button
          type="button"
          onClick={() => selectTool('home')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
            activeTool === 'home'
              ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <Home className="w-4 h-4" />
          工具总览
        </button>

        {categories.map((cat) => {
          const items = TOOLS.filter(
            (t) =>
              t.category === cat &&
              (!q ||
                t.name.toLowerCase().includes(q) ||
                t.shortName.toLowerCase().includes(q) ||
                t.keywords.some((k) => k.toLowerCase().includes(q)))
          );
          if (items.length === 0) return null;
          return (
            <div key={cat} className="space-y-1">
              <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {CATEGORY_LABELS[cat]}
              </div>
              {items.map((tool) => {
                const Icon = TOOL_ICONS[tool.id];
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => selectTool(tool.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-500' : tool.accent}`} />
                    <span className="truncate">{tool.shortName}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
        <span>纯本地计算</span>
        <span>v1.0</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 sticky top-0 h-screen">
        {sidebarNav}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarNav}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-14 px-4 sm:px-6 border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-500 dark:text-slate-400 hover:border-sky-500/50 transition-colors cursor-pointer w-48 sm:w-72"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">快速搜索工具...</span>
              <kbd className="ml-auto hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              title="切换深色/浅色主题"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {currentMeta && (
            <ToolHeader
              tool={currentMeta}
              isFavorite={favorites.includes(currentMeta.id)}
              onToggleFavorite={() => toggleFavorite(currentMeta.id)}
            />
          )}
          {renderToolContent()}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelect={selectTool}
      />
    </div>
  );
}
