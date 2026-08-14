# LogoForge AI

LogoForge AI 是一个用于生成品牌 Logo 的全栈 Web 应用。登录用户可以填写品牌名称、行业、风格、配色与创意描述；服务端会先使用 LLM 把简报扩展为专业图像提示词，再并行生成四个 Logo 候选。每张图像都会保存至用户私有历史记录，可收藏并以 PNG 下载。

> 当前版本使用 **Manus OAuth**、**Manus 内置 LLM** 与 **Manus 内置图像生成接口**。这些能力必须由服务端调用，不能将密钥暴露至浏览器。

## 功能

| 模块 | 已实现能力 |
| --- | --- |
| 公开站点 | 排版粗野主义落地页、功能说明、示例方向与登录入口 |
| Logo 生成 | 品牌简报表单、LLM 提示词扩展、严格四候选并行出图 |
| 作品管理 | 用户隔离的生成历史、收藏/取消收藏、PNG 下载 |
| 安全 | Manus OAuth、受保护 tRPC 接口、服务端密钥调用 |
| 持久化 | MySQL/TiDB 中保存原始参数、扩展提示词、图像 URL 与收藏状态 |

## 技术栈

React 19、TypeScript、Vite、Tailwind CSS 4、Express 4、tRPC 11、Drizzle ORM 与 MySQL/TiDB。

## 本地开发

请使用 Node.js 22 与 pnpm 10。克隆仓库后安装依赖，并在安全的环境变量管理器中提供所需配置。

```bash
pnpm install --frozen-lockfile
pnpm drizzle-kit migrate
pnpm dev
```

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动开发服务器 |
| `pnpm test` | 运行 Vitest 单元测试 |
| `pnpm check` | 执行 TypeScript 类型检查 |
| `pnpm build` | 构建生产版本 |
| `pnpm start` | 运行已构建的生产服务 |

## 环境变量

不要提交 `.env` 文件、数据库密码、OAuth 密钥或任何 Forge API 密钥。下面的变量必须由部署平台的 Secrets/Environment 管理功能注入。

| 变量 | 用途 | 必需 |
| --- | --- | --- |
| `DATABASE_URL` | MySQL/TiDB 连接字符串 | 是 |
| `JWT_SECRET` | 签名用户会话的随机高熵密钥 | 是 |
| `BUILT_IN_FORGE_API_URL` | Manus 内置服务 API 基础地址 | 是（AI 生成） |
| `BUILT_IN_FORGE_API_KEY` | Manus 内置服务服务端密钥 | 是（AI 生成） |
| `VITE_APP_ID` | Manus OAuth 应用 ID | 是 |
| `VITE_OAUTH_PORTAL_URL` | Manus OAuth 门户地址 | 是 |
| `OAUTH_SERVER_URL` | OAuth 服务端地址 | 是 |
| `OWNER_OPEN_ID` | 项目所有者的 Manus Open ID | 视权限管理需求而定 |

部署至非 Manus 平台时，必须先确认 OAuth 回调和内置 AI 服务凭据对该平台可用。前端图像与提示词请求绝不能直接携带 API Key。

## 数据库迁移

迁移文件位于 `drizzle/migrations/`。首次部署与每次升级前，使用已提交迁移更新数据库：

```bash
pnpm drizzle-kit migrate
```

当前核心表为 `users` 与 `logo_generations`，后者保存每次生成所使用的品牌参数、扩展提示词、图像 URL、候选风格与收藏状态。

## 部署

详细的 Cloudflare DNS/反向代理与 Ubuntu 服务器部署指南见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。本应用是 Node + Express 全栈服务；推荐使用 Cloudflare 作为 DNS、TLS 与 CDN 边缘层，并在 Linux 服务器运行应用进程。

## 验证

当前版本已通过 `pnpm test`（8 项测试）、`pnpm check` 和 `pnpm build`。受保护业务的真实端到端验收还需要一个可正常登录的 Manus OAuth 会话。

## License

在采用本项目之前，请审阅原项目中的 `docs/LICENSE.md` 与 `docs/TERMS.md`，并按照实际业务补充隐私政策、用户条款与品牌素材权利声明。
