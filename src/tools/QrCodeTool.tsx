import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import { downloadDataUrl, downloadTextFile } from '../utils/clipboard';

type QrMode = 'text' | 'wifi' | 'email';

export function QrCodeTool() {
  const [mode, setMode] = useState<QrMode>('text');
  const [text, setText] = useState('https://tools.yuanqiyuanluo.top');

  // Wi-Fi fields
  const [ssid, setSsid] = useState('MyOfficeWiFi');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiAuth, setWifiAuth] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');

  // Email fields
  const [emailTo, setEmailTo] = useState('ops@example.com');
  const [emailSub, setEmailSub] = useState('Hello');
  const [emailBody, setEmailBody] = useState('');

  // Style
  const [size, setSize] = useState(280);
  const [margin, setMargin] = useState(2);
  const [ecLevel, setEcLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [fgColor, setFgColor] = useState('#0f172a');
  const [bgColor, setBgColor] = useState('#ffffff');

  const [pngUrl, setPngUrl] = useState('');
  const [svgCode, setSvgCode] = useState('');
  const [error, setError] = useState('');

  const payload =
    mode === 'text'
      ? text
      : mode === 'wifi'
        ? `WIFI:T:${wifiAuth};S:${ssid};P:${wifiPass};;`
        : `mailto:${emailTo}?subject=${encodeURIComponent(emailSub)}&body=${encodeURIComponent(emailBody)}`;

  useEffect(() => {
    let active = true;
    if (!payload.trim()) {
      setPngUrl('');
      setSvgCode('');
      return;
    }
    const opts = {
      width: size,
      margin,
      errorCorrectionLevel: ecLevel,
      color: { dark: fgColor, light: bgColor },
    };
    Promise.all([QRCode.toDataURL(payload, opts), QRCode.toString(payload, { ...opts, type: 'svg' })])
      .then(([url, svg]) => {
        if (!active) return;
        setPngUrl(url);
        setSvgCode(svg);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : '生成二维码失败');
      });
    return () => {
      active = false;
    };
  }, [payload, size, margin, ecLevel, fgColor, bgColor]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'text' as const, label: '网址 / 文本' },
            { id: 'wifi' as const, label: 'Wi-Fi 配网' },
            { id: 'email' as const, label: '邮件' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                mode === t.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {mode === 'text' && (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="输入任意网址、文本或配置字符串..."
            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
          />
        )}

        {mode === 'wifi' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Wi-Fi 名称 (SSID)</label>
              <input
                value={ssid}
                onChange={(e) => setSsid(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">加密方式</label>
              <select
                value={wifiAuth}
                onChange={(e) => setWifiAuth(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP</option>
                <option value="nopass">无密码</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-500 mb-1">密码</label>
              <input
                value={wifiPass}
                onChange={(e) => setWifiPass(e.target.value)}
                placeholder="输入 Wi-Fi 密码"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono"
              />
            </div>
          </div>
        )}

        {mode === 'email' && (
          <div className="space-y-3 text-xs">
            <input
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="收件人邮箱"
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
            <input
              value={emailSub}
              onChange={(e) => setEmailSub(e.target.value)}
              placeholder="邮件主题"
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
            <textarea
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              rows={3}
              placeholder="邮件正文"
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">尺寸 ({size}px)</label>
            <input
              type="range"
              min={160}
              max={512}
              step={16}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">纠错级别</label>
            <select
              value={ecLevel}
              onChange={(e) => setEcLevel(e.target.value as 'L' | 'M' | 'Q' | 'H')}
              className="w-full px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="L">L (7%)</option>
              <option value="M">M (15%)</option>
              <option value="Q">Q (25%)</option>
              <option value="H">H (30%)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">前景色</label>
            <input
              type="color"
              value={fgColor}
              onChange={(e) => setFgColor(e.target.value)}
              className="w-full h-8 rounded cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">背景色</label>
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="w-full h-8 rounded cursor-pointer"
            />
          </div>
        </div>

        <div className="text-xs flex items-center gap-3">
          <span className="text-slate-500">留白边距 ({margin})：</span>
          <input
            type="range"
            min={0}
            max={6}
            value={margin}
            onChange={(e) => setMargin(Number(e.target.value))}
            className="w-36 accent-sky-500"
          />
        </div>
      </div>

      <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-center gap-4">
        {error ? (
          <div className="text-xs text-rose-500">{error}</div>
        ) : pngUrl ? (
          <>
            <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <img src={pngUrl} alt="QR Code" className="max-w-[260px] w-full h-auto rounded-lg" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadDataUrl('qrcode.png', pngUrl)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                下载 PNG
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('qrcode.svg', svgCode, 'image/svg+xml;charset=utf-8')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                下载 SVG
              </button>
            </div>
          </>
        ) : (
          <div className="text-xs text-slate-400">输入内容即可实时生成二维码</div>
        )}
      </div>
    </div>
  );
}
