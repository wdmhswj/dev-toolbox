# DevBox 开发者与运维工具箱

纯浏览器本地运行的开发者与运维工具箱（React 19 + TypeScript + Vite 6 + Tailwind CSS v4）。所有文件对比、加解密、哈希计算均在浏览器本地完成，无后端依赖，不上传任何用户数据。

## 功能清单

- **核心工具**：文本/文件差异对比（Diff）、常见编解码（Base64/URL/HTML/Unicode/Hex/JWT）、对称/非对称加解密（AES/DES/3DES/RC4/RSA/古典密码）、哈希与本地文件校验（MD5/SHA/HMAC/CRC32）、密码/短语/用户名/UUID/ULID/NanoID 生成器、Linux 高频命令手册
- **开发与运维扩展**：JSON 格式化与 YAML/TypeScript 转换、时间戳与多时区转换、正则表达式测试、英文词典与中英互译（含英美音标发音与生词本导出）、Cron 表达式解析、IP/CIDR 子网计算器、二维码生成器
- **快捷体验**：`Ctrl + K` 命令面板检索、深浅色主题切换、工具收藏与最近使用记录

## 本地开发

需要 Node.js >= 18（推荐 20+）：

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run build    # TypeScript 类型检查 + 生产构建（输出到 dist/）
npm run preview  # 本地预览构建产物
```

## 部署与迁移

完整的云服务器初始化、HTTPS 证书签发、Cloudflare 配置与迁移步骤，请参阅 [DEPLOYMENT.md](./DEPLOYMENT.md)。

日常更新一键发布：

```powershell
# Windows PowerShell（默认发布到 ~/.ssh/config 中的 gcp-dev）
.\deploy.ps1

# 发布到新服务器
.\deploy.ps1 -RemoteHost new-server -SiteUrl "https://tools.example.com"
```

```bash
# Linux / macOS
./deploy.sh gcp-dev /var/www/dev-toolbox
```
