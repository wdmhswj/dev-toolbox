# DevBox 部署与云服务器迁移指南

本文档完整记录了 **DevBox** 工具箱网站的配置与部署流程，可用于：
1. 在当前云服务器（`gcp-dev`）上进行日常维护和版本更新；
2. 将网站完整迁移部署到任意新的 Linux 云服务器（Debian / Ubuntu / CentOS 等，支持 GCP / AWS / 阿里云 / 腾讯云 / VPS）。

---

## 1. 架构特点（为什么迁移极其轻松）

- **纯静态前端应用（SPA）**：构建产物 `dist/` 仅包含 `index.html` 与 `assets/` 下的 JS/CSS 文件，**无需在服务器上安装 Node.js、数据库或后端进程**。
- **资源极省**：仅需 Nginx 静态托管（内存占用约 5~10 MB），所有 Diff / 加解密 / 哈希 / 二维码计算均在访客浏览器本地执行。
- **目录结构**：
  ```text
  dev-toolbox/
  ├── src/                               # 前端源码
  ├── deploy/
  │   ├── nginx-standard-443.conf        # 模板 A：标准 443 端口 HTTPS 配置
  │   └── nginx-custom-port-8443.conf    # 模板 B：非 443 端口 (8443) + Cloudflare 配置
  ├── deploy.ps1                         # Windows 一键构建与发布脚本
  ├── deploy.sh                          # Linux / macOS 一键构建与发布脚本
  ├── README.md
  └── DEPLOYMENT.md                      # 本部署迁移文档
  ```

---

## 2. 迁移前置条件

准备一台新云服务器前，确认以下 3 项：

1. **SSH 登录**：本地 `~/.ssh/config` 中配置好目标服务器别名（如 `new-server`），且目标用户具有 `sudo` 权限。
2. **域名解析**：将域名（如 `tools.example.com`）的 DNS **A 记录** 指向新服务器公网 IP。
3. **云厂商防火墙 / 安全组**：
   - 场景 A（标准 443）：放行入站 TCP `80` 和 `443`。
   - 场景 B（443 被占用，使用 8443）：放行入站 TCP `80` 和 `8443`。

---

## 3. 新服务器初始化步骤（Debian / Ubuntu）

以下所有命令均在新云服务器上执行。

### 3.1 安装 Nginx 与 Certbot

```bash
sudo apt-get update
sudo apt-get install -y nginx certbot
```

### 3.2 创建网站目录与 ACME 验证目录

```bash
sudo mkdir -p /var/www/dev-toolbox /var/www/certbot
# 将网站目录属主改为当前登录用户，方便后续免 sudo 通过 scp/rsync 发布
sudo chown -R "$USER:$USER" /var/www/dev-toolbox
```

### 3.3 放行服务器系统防火墙（UFW）

如果新服务器开启了 UFW：

```bash
# 场景 A（标准 443）：
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# 场景 B（自定义 8443，避免影响 443 上的其他服务）：
sudo ufw allow 80/tcp
sudo ufw allow 8443/tcp

sudo ufw status
```

---

## 4. 签发 Let's Encrypt HTTPS 证书（含自动续期）

### 4.1 临时启用 HTTP (80 端口) 用于证书验证

先创建一个仅监听 80 端口的 Nginx 配置（将 `<YOUR_DOMAIN>` 替换为实际域名）：

```bash
DOMAIN="tools.example.com"

sudo tee /etc/nginx/sites-available/dev-toolbox >/dev/null << EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    location ^~ /.well-known/acme-challenge/ {
        root /var/www/certbot;
        default_type "text/plain";
    }

    location / {
        return 301 https://\$host\$request_uri;
    }
}
EOF

sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sfn /etc/nginx/sites-available/dev-toolbox /etc/nginx/sites-enabled/dev-toolbox
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

### 4.2 通过 Certbot 申请免费 TLS 证书

```bash
# 首次在新机器签发时替换邮箱（或改用 --register-unsafely-without-email）
sudo certbot certonly \
  --webroot -w /var/www/certbot \
  -d "${DOMAIN}" \
  --email your-email@example.com \
  --agree-tos --non-interactive
```

签发成功后，证书路径为：
- 证书链：`/etc/letsencrypt/live/<YOUR_DOMAIN>/fullchain.pem`
- 私钥：`/etc/letsencrypt/live/<YOUR_DOMAIN>/privkey.pem`

> **注意**：如果域名套了 Cloudflare 代理且开启了「始终使用 HTTPS (Always Use HTTPS)」，导致 HTTP-01 验证失败，可临时关闭 Cloudflare 橙色云朵（灰云直连）1 分钟完成签发后再重新开启。

### 4.3 配置证书续期后自动重载 Nginx

```bash
sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh >/dev/null << 'EOF'
#!/bin/sh
systemctl reload nginx
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

# 测试自动续期演练（加 --no-random-sleep-on-renew 跳过默认随机休眠）
sudo certbot renew --dry-run --no-random-sleep-on-renew --cert-name "${DOMAIN}"
```

看到 `Congratulations, all simulated renewals succeeded` 即表示自动续期链路完全正常。

---

## 5. 配置正式 HTTPS Nginx 站点

根据新服务器的端口情况，二选一：

### 场景 A：443 端口空闲（推荐常规做法）

1. 将本地模板 [deploy/nginx-standard-443.conf](./deploy/nginx-standard-443.conf) 中的 `<YOUR_DOMAIN>` 替换为您的域名。
2. 上传并覆盖远程 `/etc/nginx/sites-available/dev-toolbox`。
3. 校验并平滑重载：
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

### 附：启用「词典与翻译」Nginx 轻量反代缓存

词典与翻译工具走同源反代以解决 CORS、缓存高频查词并保护免费额度（无后端进程）：

```bash
sudo mkdir -p /var/cache/nginx/devbox_translate /etc/nginx/snippets
sudo chown -R www-data:www-data /var/cache/nginx/devbox_translate
sudo cp deploy/nginx-translate-http.conf /etc/nginx/conf.d/devbox-translate.conf
sudo cp deploy/nginx-translate-locations.conf /etc/nginx/snippets/devbox-translate-locations.conf
sudo nginx -t && sudo systemctl reload nginx
```

### 场景 B：443 端口被占用（如 `xray`），使用 8443 + Cloudflare 隐藏端口

当前 `gcp-dev`（`tools.yuanqiyuanluo.top`）采用的就是此方案：

1. 将本地模板 [deploy/nginx-custom-port-8443.conf](./deploy/nginx-custom-port-8443.conf) 中的 `<YOUR_DOMAIN>` 替换为您的域名，上传到 `/etc/nginx/sites-available/dev-toolbox` 并执行 `sudo nginx -t && sudo systemctl reload nginx`。
2. 在 **Cloudflare 后台** 完成 3 项配置：
   - **DNS**：添加 A 记录指向服务器公网 IP，开启 **橙色云朵（已代理）**。
   - **SSL/TLS → 概述**：加密模式设为 **Full (Strict)（完全严格）**（切勿使用 Flexible）。
   - **Rules → Origin Rules（免费版即可）**：新建一条规则，实现无端口访问：
     - 匹配条件：`URI 完整` `通配符` `https://<YOUR_DOMAIN>/*`（**关键**：只匹配 `https://`，保留 `http://` 走 80 端口以兼容 Certbot 自动续期）
     - 目标端口（Destination Port）：重写为 `8443`

---

## 6. 构建并发布前端代码

在本地 `dev-toolbox/` 目录下执行（需本地已安装 Node.js >= 18）：

### 方式一：使用一键脚本（推荐）

**Windows PowerShell：**
```powershell
# 首次在新机器拉取源码后先装依赖
npm install

# 发布到默认服务器（gcp-dev）
.\deploy.ps1

# 迁移/发布到其他服务器
.\deploy.ps1 -RemoteHost new-server -RemoteDir "/var/www/dev-toolbox" -SiteUrl "https://tools.example.com"
```

**Linux / macOS：**
```bash
npm install
chmod +x deploy.sh
./deploy.sh new-server /var/www/dev-toolbox
```

### 方式二：手动上传

```bash
npm install
npm run build
tar -czf dist.tar.gz -C dist .
scp dist.tar.gz new-server:/tmp/dist.tar.gz
ssh new-server "rm -rf /var/www/dev-toolbox/* && tar -xzf /tmp/dist.tar.gz -C /var/www/dev-toolbox && rm -f /tmp/dist.tar.gz"
```

---

## 7. 上线验证清单

部署完成后，在本地或服务器上运行以下命令核验：

```bash
# 1. 验证 HTTP 自动跳转到无端口 HTTPS，并最终返回 HTTP/2 200
curl -sIL https://tools.example.com/ | grep -iE "^(HTTP/|location:)"
curl -sIL http://tools.example.com/ | grep -iE "^(HTTP/|location:)"

# 2. 验证页面标题正确渲染
curl -s https://tools.example.com/ | grep -o "<title>.*</title>"

# 3. 确认 Nginx 与其他已有服务（如 x-ui）运行正常且监听端口无冲突
ssh new-server "sudo ss -tlnp | grep -E '(:80|:443|:8443) '"
```

---

## 8. 常见问题排查

| 现象 | 常见原因 | 解决方案 |
| --- | --- | --- |
| Cloudflare 报错 **521 / 522** | 云厂商安全组或 UFW 未放行 `8443`/`443` 端口，或 Nginx 未启动 | 检查云控制台 VPC 防火墙、`sudo ufw status`、`sudo systemctl status nginx` |
| Cloudflare 报错 **525 / 526** | SSL 模式为 Full(Strict) 但源站证书未签发、过期或域名不匹配 | 确认 Nginx `ssl_certificate` 路径正确，使用 `curl -I --resolve <域名>:8443:127.0.0.1 https://<域名>:8443` 本地直测 |
| 重定向死循环（ERR_TOO_MANY_REDIRECTS） | Cloudflare SSL 模式错选为 **Flexible** | 改为 **Full (Strict)** |
| 发布新版本后浏览器还是旧页面 | Cloudflare 缓存了 `index.html` | 确认 Nginx 配置保留了 `location = /index.html { add_header Cache-Control "no-cache, must-revalidate"; }`，或在 Cloudflare 清理缓存 |
| `certbot renew --dry-run` 看起来卡住 | Certbot 4.0 非交互模式下默认随机延迟最多 8 分钟 | 手动演练时务必附加 `--no-random-sleep-on-renew` |

---

## 9. 备选方案：Docker 极速迁移（可选）

如果未来目标服务器已安装 Docker，可直接构建轻量 Nginx 镜像，无需在宿主机手动配置 Nginx：

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
```

配合宿主机反代（如 Caddy / Traefik / Nginx）反代到容器 80 端口即可快速上线。
