import { useMemo, useState } from 'react';
import { CopyButton } from '../components/CopyButton';

function parseIpv4(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    num = (num << 8) | n;
  }
  return num >>> 0;
}

function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function intToBinary(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
    .map((o) => o.toString(2).padStart(8, '0'))
    .join('.');
}

function classifyIp(n: number): string {
  const a = (n >>> 24) & 255;
  const b = (n >>> 16) & 255;
  if (a === 10) return '私有地址 (RFC 1918 · A 类)';
  if (a === 172 && b >= 16 && b <= 31) return '私有地址 (RFC 1918 · B 类)';
  if (a === 192 && b === 168) return '私有地址 (RFC 1918 · C 类)';
  if (a === 127) return '回环地址 (Loopback)';
  if (a === 100 && b >= 64 && b <= 127) return '运营商级 NAT (CGNAT RFC 6598)';
  if (a === 169 && b === 254) return '链路本地地址 (APIPA)';
  if (a >= 224 && a <= 239) return '组播地址 (Multicast)';
  if (a >= 240) return '保留地址';
  return '公网单播地址 (Public)';
}

const COMMON_CIDRS = [8, 16, 20, 22, 24, 25, 26, 27, 28, 29, 30, 32];

export function SubnetTool() {
  const [input, setInput] = useState('192.168.10.42/24');

  const calc = useMemo(() => {
    const trimmed = input.trim();
    const [ipStr, prefixStr] = trimmed.split('/');
    const ipInt = parseIpv4(ipStr ?? '');
    if (ipInt === null) return { error: '请输入合法的 IPv4/CIDR，例如 10.0.0.1/24' };

    const prefix = prefixStr !== undefined ? Number(prefixStr) : 24;
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      return { error: '前缀长度 (CIDR) 必须在 0 ~ 32 之间' };
    }

    const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const wildcardInt = (~maskInt) >>> 0;
    const networkInt = (ipInt & maskInt) >>> 0;
    const broadcastInt = (networkInt | wildcardInt) >>> 0;
    const totalAddrs = Math.pow(2, 32 - prefix);

    let firstHost = networkInt;
    let lastHost = broadcastInt;
    let usableHosts = totalAddrs;
    if (prefix <= 30) {
      firstHost = (networkInt + 1) >>> 0;
      lastHost = (broadcastInt - 1) >>> 0;
      usableHosts = Math.max(0, totalAddrs - 2);
    }

    return {
      ip: intToIp(ipInt),
      prefix,
      cidrNotation: `${intToIp(networkInt)}/${prefix}`,
      mask: intToIp(maskInt),
      wildcard: intToIp(wildcardInt),
      network: intToIp(networkInt),
      broadcast: intToIp(broadcastInt),
      firstHost: intToIp(firstHost),
      lastHost: intToIp(lastHost),
      totalAddrs,
      usableHosts,
      type: classifyIp(ipInt),
      ipBin: intToBinary(ipInt),
      maskBin: intToBinary(maskInt),
    };
  }, [input]);

  const setPrefixQuick = (p: number) => {
    const ipPart = input.split('/')[0]?.trim() || '192.168.1.1';
    setInput(`${ipPart}/${p}`);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="例如 192.168.1.10/24 或 10.128.0.5/20"
            className="flex-1 min-w-[220px] px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-base font-semibold focus:outline-none focus:border-sky-500"
          />
          <button
            type="button"
            onClick={() => setInput('203.0.113.42/24')}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            公网示例
          </button>
          <button
            type="button"
            onClick={() => setInput('10.128.0.15/20')}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            VPC 子网示例
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400">快速切换前缀：</span>
          {COMMON_CIDRS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setPrefixQuick(c)}
              className={`px-2 py-0.5 text-xs font-mono rounded-md cursor-pointer ${
                !('error' in calc) && calc.prefix === c
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              /{c}
            </button>
          ))}
        </div>
      </div>

      {'error' in calc ? (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
          {calc.error}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { label: '标准化网段 (CIDR)', value: calc.cidrNotation },
              { label: '子网掩码 (Netmask)', value: calc.mask },
              { label: '通配符掩码 (Wildcard)', value: calc.wildcard },
              { label: '网络地址 (Network)', value: calc.network },
              { label: '广播地址 (Broadcast)', value: calc.broadcast },
              { label: '可用主机范围', value: `${calc.firstHost} - ${calc.lastHost}` },
              { label: '可用主机数 / 总地址数', value: `${calc.usableHosts.toLocaleString()} / ${calc.totalAddrs.toLocaleString()}` },
              { label: '地址类型', value: calc.type },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400">{item.label}</div>
                  <div className="font-mono text-sm font-semibold mt-0.5 truncate">{item.value}</div>
                </div>
                <CopyButton text={item.value} label="" />
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 font-mono text-xs">
            <div className="font-sans text-xs font-semibold text-slate-600 dark:text-slate-300">
              二进制位分布（<span className="text-sky-500">蓝色 = 网络位 {calc.prefix} bit</span> ·{' '}
              <span className="text-emerald-500">绿色 = 主机位 {32 - calc.prefix} bit</span>）
            </div>
            {[
              { label: 'IP 二进制  ', bin: calc.ipBin },
              { label: '掩码二进制 ', bin: calc.maskBin },
            ].map((row) => {
              let bitIdx = 0;
              return (
                <div key={row.label} className="flex flex-wrap items-center gap-2 overflow-x-auto">
                  <span className="text-slate-400 w-24 shrink-0">{row.label}</span>
                  <div className="tracking-wider">
                    {row.bin.split('').map((ch, idx) => {
                      if (ch === '.') {
                        return (
                          <span key={idx} className="text-slate-400 mx-0.5">
                            .
                          </span>
                        );
                      }
                      const isNet = bitIdx < calc.prefix;
                      bitIdx++;
                      return (
                        <span
                          key={idx}
                          className={
                            isNet
                              ? 'text-sky-600 dark:text-sky-400 font-semibold'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {ch}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
