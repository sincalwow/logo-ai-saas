# 部署指南：Cloudflare + Linux Server

本指南将 Cloudflare 用作 DNS、TLS 和边缘缓存层，并在 Ubuntu Linux 服务器上运行 LogoForge AI 的 Node.js 服务。它适用于当前 React + Vite + Express + tRPC + MySQL/TiDB 架构。

> **不要将此 Express 服务直接部署到 Cloudflare Pages 或 Workers。** 当前项目需要长期运行的 Node.js 服务器、数据库连接与服务端 Manus 内置 AI 凭据。Cloudflare 在本方案中负责流量入口，应用仍在服务器上运行。

## 1. 部署拓扑

```text
Browser
  → Cloudflare DNS / CDN / TLS
  → Nginx（Ubuntu 服务器）
  → Node.js / Express（LogoForge AI）
  → MySQL 或 TiDB
  → Manus OAuth、LLM 与 Image Generation 服务
```

| 组件 | 职责 | 建议 |
| --- | --- | --- |
| Cloudflare | DNS、TLS、基础 DDoS 防护与静态资源缓存 | 代理应用域名，API 路径不缓存 |
| Nginx | 反向代理、传递真实协议/Host 头 | 仅暴露 80/443，Node 仅监听本机端口 |
| Node.js | React 静态资源、Express、tRPC 与 AI 服务编排 | Node 22、pnpm 10、systemd 托管 |
| MySQL/TiDB | 用户与 Logo 生成记录持久化 | 强密码、TLS、仅允许应用服务器访问 |

## 2. 前置条件

准备以下资源：一台 Ubuntu 22.04/24.04 服务器、一个已经托管到 Cloudflare 的域名、可访问的 MySQL/TiDB 数据库、Manus OAuth 应用配置及能在目标环境使用的 Manus 内置 API 凭据。

在继续前，请将 OAuth 应用的回调地址登记为：

```text
https://logo.example.com/api/oauth/callback
```

将示例域名 `logo.example.com` 替换成你的真实域名。回调地址、浏览器访问域名和 Nginx `server_name` 必须一致，且使用 HTTPS。

## 3. 初始化 Ubuntu 服务器

以下命令使用一个无登录权限的服务账户来运行应用。请按实际 SSH 用户、域名与路径调整。

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git nginx curl ca-certificates

# 安装 Node.js 22；请按你的组织规范替换成受信任的安装方式。
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable

sudo useradd --system --create-home --home-dir /srv/logoforge --shell /usr/sbin/nologin logoforge
sudo mkdir -p /srv/logoforge/app
sudo chown -R logoforge:logoforge /srv/logoforge
```

防火墙只需要向互联网暴露 SSH、HTTP 和 HTTPS。数据库不应暴露给公网。

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 4. 拉取、构建与配置应用

以有权限拉取仓库的账户克隆应用，再将所有权交给服务账户。公开仓库可直接克隆；私有仓库应使用 deploy key 或受限的机器访问令牌，避免把个人令牌写入命令历史。

```bash
sudo -u logoforge git clone https://github.com/sincalwow/logo-ai-saas.git /srv/logoforge/app
cd /srv/logoforge/app
sudo -u logoforge pnpm install --frozen-lockfile
```

在 `/srv/logoforge/app/.env` 创建环境变量文件，并限制读取权限。下面仅为结构示例，**不要**把实际密钥提交到仓库。

```dotenv
NODE_ENV=production
DATABASE_URL=mysql://APP_USER:STRONG_PASSWORD@DB_HOST:3306/logoforge
JWT_SECRET=GENERATE_A_LONG_RANDOM_SECRET

BUILT_IN_FORGE_API_URL=https://YOUR-MANUS-FORGE-ENDPOINT
BUILT_IN_FORGE_API_KEY=YOUR_SERVER_SIDE_FORGE_KEY

VITE_APP_ID=YOUR_MANUS_APP_ID
VITE_OAUTH_PORTAL_URL=https://YOUR-OAUTH-PORTAL
OAUTH_SERVER_URL=https://YOUR-OAUTH-SERVER
OWNER_OPEN_ID=YOUR_OWNER_OPEN_ID
```

```bash
sudo chown logoforge:logoforge /srv/logoforge/app/.env
sudo chmod 600 /srv/logoforge/app/.env

cd /srv/logoforge/app
sudo -u logoforge pnpm drizzle-kit migrate
sudo -u logoforge pnpm build
```

## 5. 使用 systemd 运行 Node 服务

创建 `/etc/systemd/system/logoforge.service`。不要在应用代码中写死端口；以下端口只在服务环境中定义，Nginx 将流量转发到它。

```ini
[Unit]
Description=LogoForge AI Node service
After=network.target

[Service]
Type=simple
User=logoforge
Group=logoforge
WorkingDirectory=/srv/logoforge/app
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=/srv/logoforge/app/.env
ExecStart=/usr/bin/node /srv/logoforge/app/dist/index.js
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

启用并检查服务：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now logoforge
sudo systemctl status logoforge --no-pager
curl -I http://127.0.0.1:3000/
```

若需要检查错误日志，请使用：

```bash
sudo journalctl -u logoforge -f
```

## 6. 配置 Nginx

创建 `/etc/nginx/sites-available/logoforge` 并替换域名。该配置使静态构建资源可缓存，但确保 `/api/` 永不被边缘或代理缓存。

```nginx
server {
    listen 80;
    server_name logo.example.com;

    client_max_body_size 10m;

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_no_cache 1;
        proxy_cache_bypass 1;
    }

    location /assets/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

启用站点并验证 Nginx 配置：

```bash
sudo ln -s /etc/nginx/sites-available/logoforge /etc/nginx/sites-enabled/logoforge
sudo nginx -t
sudo systemctl reload nginx
```

在 Cloudflare 设置完成前，可使用 [Certbot](https://certbot.eff.org/) 为源站签发证书；若使用 Cloudflare Origin Certificate，也应在 Cloudflare 中将加密模式设为 **Full (strict)**。

## 7. 配置 Cloudflare

在 Cloudflare 控制台的 DNS 页面新增一条 `A` 记录，将 `logo` 指向服务器公网 IPv4，并打开 **Proxied**（橙色云朵）。如果使用根域名，则为 `@` 添加对应记录。

| Cloudflare 设置 | 建议值 | 原因 |
| --- | --- | --- |
| DNS Record | `A logo → SERVER_IP`，Proxied | 让请求经过 Cloudflare 边缘 |
| SSL/TLS encryption mode | Full (strict) | Cloudflare 与源站均使用有效 TLS |
| Always Use HTTPS | 开启 | 统一 HTTPS 入口 |
| Cache Rule: `/api/*` | Bypass cache | 避免缓存 tRPC、OAuth 和用户数据 |
| Cache Rule: `/assets/*` | Respect origin / 可缓存 | Vite 文件名含内容哈希，适合长期缓存 |
| WAF / Rate limiting | 至少覆盖 `/api/trpc/logo.generate` | 减少生成接口被滥用的风险 |

不要使用 Flexible SSL；它会使 Cloudflare 到源站保持 HTTP，常导致 OAuth 回调与安全 Cookie 异常。有关 DNS 和代理的控制台操作，请参考 [Cloudflare DNS 文档](https://developers.cloudflare.com/dns/) 与 [SSL/TLS 模式说明](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/)。

## 8. 更新发布流程

每次发布都应在维护窗口内执行。先在本地或 CI 运行测试和构建，再在服务器拉取指定提交、迁移数据库、构建并重启服务。

```bash
cd /srv/logoforge/app
sudo -u logoforge git fetch origin main
sudo -u logoforge git checkout main
sudo -u logoforge git pull --ff-only origin main
sudo -u logoforge pnpm install --frozen-lockfile
sudo -u logoforge pnpm drizzle-kit migrate
sudo -u logoforge pnpm test
sudo -u logoforge pnpm build
sudo systemctl restart logoforge
sudo systemctl status logoforge --no-pager
```

发布后至少验证以下路径：公开首页、`/studio` 的未登录访问保护、OAuth 回调、一次四候选生成、作品保存状态、`/library` 中的历史记录，以及一个 PNG 下载。

## 9. 运行安全清单

| 项目 | 要求 |
| --- | --- |
| Secrets | 只使用 `.env`、systemd EnvironmentFile 或服务器密钥管理器；不要写入 Git |
| 数据库 | 开启 TLS；网络层仅允许应用服务器访问；定期备份 |
| OAuth | 严格使用 HTTPS 回调地址；变更域名时同步更新 OAuth 配置 |
| API 防护 | 对生成接口设速率限制；记录错误但不要记录密钥或完整敏感输入 |
| 更新 | 每次更新先跑迁移、测试与构建，再重启服务 |
| 回滚 | 部署前保留上一个 Git 提交与数据库备份；迁移不可逆时先在预发布环境演练 |

## 10. 常见问题

| 现象 | 检查顺序 |
| --- | --- |
| OAuth 回调失败 | 确认回调 URL、Cloudflare SSL 模式、`X-Forwarded-Proto` 和 Cookie 是否均为 HTTPS |
| 页面能打开但生成失败 | 检查 `BUILT_IN_FORGE_API_URL`、服务端 API Key、服务日志与生成接口速率限制 |
| 历史记录为空或报错 | 检查 `DATABASE_URL`、已提交迁移是否执行、数据库网络规则及用户会话 |
| Cloudflare 返回 52x | 检查 Nginx 监听状态、`systemctl status logoforge`、源站防火墙与 Cloudflare DNS IP |
| 静态文件更新后仍是旧版 | 检查 Cloudflare Cache Rule，必要时执行定向缓存清除；不要缓存 `/api/*` |

## References

1. [Cloudflare DNS documentation](https://developers.cloudflare.com/dns/)
2. [Cloudflare SSL/TLS encryption modes](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/)
3. [Nginx reverse proxy documentation](https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/)
4. [systemd service unit documentation](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html)
