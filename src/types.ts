export type ToolCategory = 'core' | 'dev' | 'ops';

export type ToolId =
  | 'home'
  | 'diff'
  | 'codec'
  | 'crypto'
  | 'hash'
  | 'generator'
  | 'linux'
  | 'json'
  | 'timestamp'
  | 'regex'
  | 'translate'
  | 'cron'
  | 'subnet'
  | 'qrcode';

export interface ToolMeta {
  id: Exclude<ToolId, 'home'>;
  name: string;
  shortName: string;
  description: string;
  category: ToolCategory;
  keywords: string[];
  accent: string;
  isOnline?: boolean;
}

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  core: '核心工具',
  dev: '开发辅助',
  ops: '运维与网络',
};

export const TOOLS: ToolMeta[] = [
  {
    id: 'diff',
    name: '文本 / 文件差异对比',
    shortName: '差异对比',
    description: '支持并排与行内合并对比、词级高亮、本地文件上传与 Patch 导出',
    category: 'core',
    keywords: ['diff', 'compare', '对比', '差异', '文件对比', 'patch', 'git'],
    accent: 'text-sky-500',
  },
  {
    id: 'codec',
    name: '常见编解码工具',
    shortName: '编解码',
    description: 'Base64（含文件转 Base64）、URL、HTML 实体、Unicode、Hex/二进制、JWT 解码',
    category: 'core',
    keywords: ['base64', 'url', 'html', 'unicode', 'hex', 'binary', 'jwt', '编码', '解码', '编解码'],
    accent: 'text-indigo-500',
  },
  {
    id: 'crypto',
    name: '常见加解密工具',
    shortName: '加解密',
    description: 'AES / DES / 3DES / RC4 对称加解密，RSA 密钥对生成与加解密，ROT13 / 摩斯电码',
    category: 'core',
    keywords: ['aes', 'des', '3des', 'rc4', 'rsa', 'encrypt', 'decrypt', '加密', '解密', '密钥', 'morse'],
    accent: 'text-violet-500',
  },
  {
    id: 'hash',
    name: '哈希与文件校验',
    shortName: '哈希计算',
    description: '实时计算 MD5、SHA-1/256/384/512、SHA3、RIPEMD160、CRC32、HMAC 与本地文件校验',
    category: 'core',
    keywords: ['hash', 'md5', 'sha1', 'sha256', 'sha512', 'hmac', 'crc32', 'checksum', '哈希', '摘要', '校验'],
    accent: 'text-emerald-500',
  },
  {
    id: 'generator',
    name: '密码 / 用户名 / ID 生成',
    shortName: '密码与ID生成',
    description: 'CSPRNG 强密码、记忆型密码短语、用户名、UUID v4/v7、ULID 与 NanoID 批量生成',
    category: 'core',
    keywords: ['password', 'passphrase', 'username', 'uuid', 'ulid', 'nanoid', '密码', '用户名', '随机'],
    accent: 'text-amber-500',
  },
  {
    id: 'linux',
    name: 'Linux 常用命令手册',
    shortName: 'Linux 手册',
    description: '80+ 高频 Linux / Docker / Git 命令离线速查，含常用参数表与可复制实战示例',
    category: 'core',
    keywords: ['linux', 'shell', 'bash', 'command', 'man', 'docker', 'git', '手册', '命令', '运维'],
    accent: 'text-rose-500',
  },
  {
    id: 'json',
    name: 'JSON 格式化与转换',
    shortName: 'JSON 工具',
    description: '格式化、压缩、按键排序、转义、错误定位，以及 JSON ↔ YAML 与 TypeScript 类型生成',
    category: 'dev',
    keywords: ['json', 'yaml', 'typescript', 'format', 'lint', '格式化', '转换'],
    accent: 'text-cyan-500',
  },
  {
    id: 'timestamp',
    name: '时间戳与多时区转换',
    shortName: '时间戳转换',
    description: '实时 Unix 钟表、秒/毫秒自动识别、多时区对照表与日期间隔计算',
    category: 'dev',
    keywords: ['time', 'timestamp', 'unix', 'epoch', 'date', 'timezone', '时间戳', '日期', '时区'],
    accent: 'text-blue-500',
  },
  {
    id: 'regex',
    name: '正则表达式测试',
    shortName: '正则测试',
    description: '实时匹配高亮、捕获组明细、替换预览与常用正则表达式模板库',
    category: 'dev',
    keywords: ['regex', 'regexp', 'pattern', 'match', '正则', '匹配', '替换'],
    accent: 'text-fuchsia-500',
  },
  {
    id: 'translate',
    name: '英文词典与中英互译',
    shortName: '词典与翻译',
    description: '英文单词中英释义、英美双音标与真人发音、中英互译及生词本收藏导出',
    category: 'dev',
    keywords: ['translate', 'dict', 'dictionary', 'english', 'chinese', 'pronunciation', 'vocab', '翻译', '词典', '单词', '音标', '发音', '生词本', '中译英', '英译中'],
    accent: 'text-sky-500',
    isOnline: true,
  },
  {
    id: 'cron',
    name: 'Cron 表达式解析',
    shortName: 'Cron 解析',
    description: '支持 5/6 位 Cron 表达式、可视化构建、中文语义说明与未来 10 次触发时间',
    category: 'ops',
    keywords: ['cron', 'crontab', 'schedule', '定时任务', '计划任务'],
    accent: 'text-orange-500',
  },
  {
    id: 'subnet',
    name: 'IP / CIDR 子网计算器',
    shortName: '子网计算',
    description: '计算网络地址、广播地址、可用主机段、掩码/通配符掩码与二进制位分布',
    category: 'ops',
    keywords: ['ip', 'cidr', 'subnet', 'mask', 'ipv4', 'network', '子网', '掩码', '网段'],
    accent: 'text-teal-500',
  },
  {
    id: 'qrcode',
    name: '二维码生成器',
    shortName: '二维码生成',
    description: '支持网址、纯文本、Wi-Fi 配网与邮件模板，自定义配色与纠错级别，导出 PNG/SVG',
    category: 'ops',
    keywords: ['qr', 'qrcode', 'wifi', '二维码', '扫码'],
    accent: 'text-pink-500',
  },
];
