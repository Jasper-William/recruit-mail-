# Link-HR 邮件工作平台（Recruit Mail）项目总览

最后更新：2026-12-14。本文是新成员/接手者的第一入口，汇总当前真实状态；
细节见各专题文档（索引见文末）。历史审计文档（V1_1_*、PRODUCT_ALIGNMENT_AUDIT）
保留作证据链，其中的状态以本文为准。

状态词汇：`IMPLEMENTED`（代码完成）≠ `TESTED`（自动化测试通过）≠
`VERIFIED`（真实环境验证）≠ `ACCEPTED`（负责人验收）。`BLOCKED` 为外部阻塞。

## 1. 产品定位

邻客咨询（Link-HR，专注具身智能/机器人领域的管理咨询公司）的轻量招聘邮件
工作台，面向招聘顾问/猎头。品牌名「Link-HR 邮件工作平台」，代码仓库名
Recruit Mail。创始人理念：「让生命得以绽放」。

只有两个核心场景，不扩围：

1. **批量发送**：选自己的发件邮箱，导入候选人邮箱，用一份固定主题/正文，
   检查去重预览确认后，每位收件人收到一封独立邮件。批量路径**永不调用 AI**。
2. **智能生成并发送**：提供 JD、简历或 JD+简历，DeepSeek 生成可编辑草稿，
   人工审核修改、选发件/收件人后手动确认发送。AI **永不自动发送**，
   不得编造候选人经历/技能/薪资等事实，缺证据时标注而非虚构。

明确不做（未经负责人批准不得新增）：CRM、ATS、人才库、候选人长期档案、
职位管理、自动跟进、打开/点击追踪、抓取、AI 自动发送、AI 批量改写、复杂 BI。
路线顺序：同事试用 V1 → 公司内部使用 → 将来卖给其他猎头公司（多组织 SaaS
是后期商业化阶段，当前不建）。

## 2. 当前状态（2026-12-14）

- 版本 **V1.1.0**，已合并 `main`，生产环境 **https://linktalent.work**
  （Vercel 项目 `recruit-mail`，函数区域 sin1 新加坡）。
- 品牌：02 科技花 logo（电路节点花瓣；01 极简版为公司总体 logo），
  顶栏/登录/邀请页/网页图标/邀请邮件已统一；浏览器标签标题仍为
  Recruit Mail（待改小尾巴）。首页视觉负责人已 **ACCEPTED**。
- 发布判定：**READY WITH ACCEPTED RISKS**，进入同事试用/运营期。
- 数据库迁移 0001–0006 已在生产 Supabase 执行；0007–0010（V2）未执行。
- 自动化（V1 基线时）：85 个单元测试、E2E 4 个。此后管理后台三批与
  V2.0.1 Phase 1/2/个人设置/Phase 5–7 已本地完成（186 单元测试、E2E 12/12，
  未推送未上线），状态以 docs/PROGRESS.md 与 docs/V2_0_1_PHASE567.md 为准。

### 已真实验证（VERIFIED）

- 管理员登录、邀请全流程（QQ 邮箱 + Gmail：正式中文 HTML 邮件、Logo、
  防扫描确认页、设密码激活）；国内同事新域名邀请复测通过。
- DeepSeek JD+简历生成（可编辑草稿、缺证据标注、不自动发送）；
  迁移 0004 后 AI 生成复测通过。
- Gmail OAuth 连接 + 真实单封发送 + 历史记录。
- 批量队列真实发送（2 收件人 QQ+Outlook，独立送达 + 历史）。
  曾因迁移 0002 漏给 `service_role` 授权导致队列不领取，0005 修复。
- 生产域名 linktalent.work 打开/登录/Logo 正常（国内速度明显改善）。

### 接受的风险 / 已知限制

- **Outlook OAuth BLOCKED**：无 Microsoft 租户（无境外银行卡开 Azure），
  等公司微软租户后验证；代码含 PKCE + Graph 身份校验，未真实验证。
- **临时发件人**：Supabase 邀请邮件暂用个人 Gmail SMTP；重发邀请走管理员
  已连接邮箱。换公司企业邮箱后需补 SPF/DKIM/DMARC 提升投递率。
- **Google OAuth 测试状态**：只有测试用户名单内 Gmail 能连接（上限 100），
  授权约 7 天过期需重连；正式对外售卖前需过 Google 敏感权限验证。
- Google client secret 曾出现在截图中，负责人决定暂不轮换（接受风险，
  正式对外销售前轮换）。
- SMTP 邮箱连接、双账号跨用户隔离、XLSX 真实文件导入未真实验证。
- Vercel Hobby 每日 cron 一次；大批量前需 Pro 每分钟 cron 或外部调度。
- 设计参考图与截图为二进制文件，未进 GitHub 仓库（推送通道限制），本地保存。
- 仓库名 `recruit-mail-` 带尾随连字符（负责人决定保留）。

### 当前问题（排查中）

- 2026-12-14 重发邀请：163 与 Gmail 均显示「已发送」但未收到。代码确认
  「已发送」仅在发信接口成功返回后显示，属投递/过滤环节，排查中
  （查发件 Gmail 已发送、垃圾箱、纯文字测试；勿反复重发以免加重标记）。
  兜底方案「管理员复制邀请链接」待负责人决定是否开发。
- 邀请链接时效偏短，待在 Supabase Auth 设置改 Email OTP Expiration
  为 21600 秒（6 小时），仅对新发邀请生效。

## 3. 技术栈与目录

Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS 3 ·
Supabase（Auth/PostgreSQL/RLS）· DeepSeek API · Microsoft Graph ·
Gmail API · Nodemailer SMTP · PostgreSQL 队列 · Vercel（sin1）·
Vitest · Playwright。Node ≥ 20。

```
app/                  页面与 API 路由（App Router）
  page.tsx            首页（两张玻璃卡片）
  login/ bulk-send/ ai-send/ email-accounts/ history/ admin/users/
  auth/               callback、confirm（防扫描）、set-password、invite-invalid
  api/                见 §5 API 清单；logo/logo-mark 以 base64 服务品牌图
components/layout/    PageShell、TopBar、加载骨架、Notice
lib/
  ai/deepseek.ts      DeepSeek 服务端客户端（批量模块禁止 import）
  auth/               会话/角色/状态机（INVITED/ACTIVE/DISABLED）
  email/              providers（Gmail/Outlook/SMTP）、queue、邀请模板、状态标签
  security/           AES-256-GCM 加密、SMTP SSRF 防护、上传校验
  validation/         收件人解析去重、Zod schema
  rate-limit/         AI 限流（DB 原子计数 + 内存兜底）
supabase/migrations/  0001–0005，见 §6
tests/                unit（Vitest）、e2e（Playwright，含 Supabase 测试替身）
docs/                 本文档与专题文档；PRD.md 为产品规则权威
```

## 4. 前端与 UI

- 设计系统：Apple 风格 Liquid Glass，浅灰白底、柔和光晕、半透明毛玻璃、
  大留白、克制阴影；无侧边栏、无 KPI/图表/最近活动。
- 首页基准为负责人确认的渲染图 `docs/DESIGN_REFERENCE.png`（本地）：
  顶栏（科技花 + Link-HR 邮件工作平台、邮箱状态、通知、头像）、
  主标题「用更智能的方式，触达合适的人才。」、仅两张核心卡片
  （批量发送 / 智能生成并发送）、下方连接邮箱入口。
- 业务页统一顶栏与表单/按钮/加载/空/错误/成功状态；服务端页面保护，
  未登录跳 `/login`，INVITED 跳设密码，DISABLED 拒绝。
- 截图验收：home/bulk/AI/邮箱/历史/管理 × 1440/1280/768/390 共 25 张
  （`docs/screenshots/`，本地），见 `docs/V1_1_VISUAL_ACCEPTANCE.md`。

## 5. 后端 API

统一响应 `{ success, data, requestId }` 或
`{ success:false, error:{code,message}, requestId }`。
除 `/api/health` 与 cron 密钥保护的内部端点外，均需已验证会话；
管理员接口服务端校验角色；普通用户只能访问自己的邮箱/任务/历史。

| 方法与路径 | 说明 |
|---|---|
| `GET /api/health` | 健康检查（配置状态，不含密钥） |
| `POST /api/ai/generate-email` | AI 生成草稿（JD/简历/两者），永不发送，限流 |
| `POST /api/emails/send` | 单封发送，幂等键防重复 |
| `POST /api/campaigns` | 创建批量任务（校验/去重/抑制名单） |
| `GET /api/campaigns/:id` | 任务状态（顺带自愈触发队列排空） |
| `POST /api/campaigns/:id/start` | 开始发送（幂等，同步排空 25s 预算） |
| `POST /api/campaigns/:id/cancel` | 取消未发送项 |
| `POST /api/campaigns/:id/retry-failed` | 仅重试 FAILED |
| `GET/POST /api/email-accounts` | 列出自己邮箱 / 连接 SMTP（先测试后保存） |
| `POST /api/email-accounts/:id` | 设默认 / 断开 |
| `GET /api/email-accounts/oauth/google\|microsoft` + `/callback` | OAuth 连接（PKCE + state） |
| `GET /api/history` | 发送历史（筛选/分页；管理员看全部并审计） |
| `GET/POST/PATCH /api/admin/users` | 管理员邀请/禁用/恢复 |
| `POST /api/admin/users/resend-invite` | 重发邀请（见下） |
| `POST /api/auth/activate` | INVITED 设密码后服务端激活 |
| `POST /api/files/extract` | TXT/PDF/DOCX 文本提取（内存解析，不存文件） |
| `GET /api/logo`、`GET /api/logo-mark` | 品牌图（完整 logo / 图形标志） |
| `GET\|POST /api/internal/process-queue` | 队列排空，`Authorization: Bearer $CRON_SECRET` |

邀请流程：管理员邀请 → Supabase 发正式中文 HTML 邮件（模板见
`docs/EMAIL_TEMPLATES.md`）→ 链接先到 `/auth/confirm` 确认页（防邮箱
扫描器预取烧掉一次性令牌）→ 用户点「开始使用」才验证 → 设密码 →
服务端激活为 ACTIVE。重发邀请因 Supabase 对已存在账号返回
`email_exists`，改为生成新链接经管理员已连接邮箱发送同款 HTML 邮件；
链接只出现在邮件正文，不进日志/审计/接口响应。

## 6. 数据与队列

迁移（均已执行）：

- `0001_init.sql`：建表 + RLS。表：`profiles`、`email_accounts`、
  `email_credentials`、`email_campaigns`、`email_recipients`、
  `email_messages`、`suppression_entries`、`audit_logs`。
- `0002_queue_lease_history.sql`：队列租约/退避/UNKNOWN 恢复、
  每收件人一条历史（唯一 `recipient_id`）。
- `0003_table_grants.sql`：API 角色表授权（新版 Supabase 不自动授权）。
- `0004_ai_rate_limit.sql`：`ai_generation_events` + 原子限流 RPC。
- `0005_claim_grant.sql`：补 `claim_email_recipients` 的 service_role
  执行授权（批量队列 P0 根因修复）。

要点：RLS 全表开启；`email_credentials`、`suppression_entries`、
`audit_logs`、`ai_generation_events` 无客户端策略，仅 service role；
写操作走服务端 API 并做归属校验。每用户一个默认发件邮箱（部分唯一索引）；
任务收件人与幂等键唯一；邮件正文快照不落库（数据最小化，任务正文除外，
队列发送需要）。OAuth/SMTP 凭据 AES-256-GCM 加密存储。

队列机制：每收件人独立任务（绝不把收件人放同一 To/CC/BCC）；
`claim_email_recipients` 用 `FOR UPDATE SKIP LOCKED` 原子领取 + 租约；
失败指数退避（普通 30s 起、限流 120s 起、上限 15 分钟），最多 3 次；
租约过期恢复为 `UNKNOWN`（服务商可能已接受，**永不自动重发**，人工核查）；
`ACCEPTED` = 服务商已接受，**不等于送达**；取消只取消未发送项；
重试只重试 FAILED。排空触发：开始发送同步排空、状态查询自愈、
每日 cron 兜底。

## 7. 安全规则

- 无公开注册；仅管理员邀请账号；禁用账号页面与 API 双拦截；
  INVITED 未激活无业务权限；管理员不能禁用自己/最后一个管理员，
  不能直接激活 INVITED；敏感操作写审计日志。
- 密钥仅服务端：不进 `NEXT_PUBLIC_*`、前端存储、日志、Git、聊天。
  凭据在 Vercel/Supabase 控制台由负责人录入。
- OAuth：PKCE + state（httpOnly cookie）、最小 scope
  （Gmail `gmail.send`、Graph `Mail.Send`）、服务商 API 校验身份、
  refresh token 加密与轮换持久化。
- SMTP：端口白名单、SSRF 防护（拒绝内网/回环/元数据地址）、先测试后保存。
- 上传：大小/扩展名/魔数校验、DOCX 结构与解压上限、内存解析不落盘、
  解析错误返回 400、按用户限流。
- AI：JD/简历视为不可信数据（防提示注入）、反编造系统规则、
  输出 schema 校验、DB 限流（默认 30 次/小时）。
- 安全响应头：CSP（含已配置 Supabase 源）、X-Frame-Options DENY 等。
- 真实候选人发送、生产破坏性迁移、域名切换、付费升级须负责人批准；
  测试邮件只发负责人批准的测试邮箱。

## 8. 环境变量（仅名字，值在 Vercel）

`NEXT_PUBLIC_APP_URL`、`NEXT_PUBLIC_SUPABASE_URL`、
`NEXT_PUBLIC_SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`、
`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`、
`MICROSOFT_CLIENT_ID`、`MICROSOFT_CLIENT_SECRET`、`MICROSOFT_TENANT_ID`、
`MICROSOFT_REDIRECT_URI`、`GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`、
`GOOGLE_REDIRECT_URI`、`TOKEN_ENCRYPTION_KEY`、`QUEUE_PROVIDER`、
`CRON_SECRET`、`AI_RATE_LIMIT_PER_HOUR`、`BULK_MAX_RECIPIENTS`。
模板见 `.env.example`；生产与 Preview 均已配置（Microsoft 相关未配，
Outlook 阻塞中）。改 `NEXT_PUBLIC_APP_URL` 后必须重新部署才生效
（构建时内联）。

外部服务配置要点（控制台操作，细节见 DEPLOYMENT/OAUTH_SETUP）：
Supabase Auth 的 Site URL = https://linktalent.work、Redirect 含
`/auth/callback`；自定义 SMTP 与邀请模板已配；Google OAuth 回调含
`/api/email-accounts/oauth/google/callback`（新域名与旧 Preview 均保留）；
域名 DNS 由 Vercel 管理（注册商 NS 已切 Vercel）。

## 9. 本地开发、测试、部署

```bash
npm install
cp .env.example .env.local   # 填真实值，切勿提交
npm run dev
npm run lint && npm run typecheck && npm test && npm run build
npm run test:e2e             # Playwright，含截图生成
```

未配置 Supabase 时业务 API 返回 `CONFIG_MISSING`，不伪造成功。
E2E 使用本地 Supabase 测试替身（`tests/fixtures/mock-supabase.mjs`），
只证明布局/交互，不证明真实集成。

部署：GitHub 私有仓库 `Jasper-William/recruit-mail-`，`main` 为生产分支，
推送 `main` 触发 Vercel 生产部署；功能分支推送触发 Preview。
当前本地工作分支为 `feature/full-stack-v1`（与 main 内容同步推进中，
推送生产时推 `main`；该分支待负责人手动删除）。二进制文件（PNG）
无法经当前推送通道上传，品牌图改走 base64 路由、图标走内嵌 SVG。

## 10. 下一步（按优先级）

1. 邀请投递排查结案：定位 163/Gmail 未收到原因；决定是否做
   「复制邀请链接」兜底；Supabase OTP 时效改 6 小时。
2. 同事试用观察：自愿使用频次、批量 vs AI 占比、失败率、卡点；
   试用期只修挡路问题，不加功能。
3. Google 测试用户名单维护（新同事先加 Gmail）；约 7 天授权过期重连提醒。
4. 找公司企业邮箱替换临时 Gmail 发件 + SPF/DKIM/DMARC。
5. 补真实验证：SMTP 连接、双账号隔离、XLSX 真实文件、Gmail 撤销/重连。
6. 公司微软租户就绪后验证 Outlook；正式对外销售前轮换 Google secret
   并过 Google 敏感权限验证。
7. 小尾巴：标签标题改新品牌名、删 feature 分支、设计图入仓。

## 11. 文档索引

| 文档 | 内容 |
|---|---|
| `docs/PRD.md` | 产品需求 V1.1（业务规则权威） |
| `AGENTS.md` | 仓库工作规则（AI/开发者必读） |
| `docs/ARCHITECTURE.md` | 架构决策与边界 |
| `docs/API_CONTRACT.md` | API 约定 |
| `docs/DATABASE_SCHEMA.md` | 表结构与 RLS |
| `docs/SECURITY.md` | 安全措施 |
| `docs/DEPLOYMENT.md` | 部署、邀请与 SMTP 配置 |
| `docs/OAUTH_SETUP.md` / `docs/EMAIL_PROVIDER_SETUP.md` | 邮箱连接配置 |
| `docs/EMAIL_TEMPLATES.md` | 邀请邮件模板（Supabase 粘贴版） |
| `docs/TEST_PLAN.md` | 测试范围与矩阵 |
| `docs/RISKS.md` | 风险清单 |
| `docs/PROGRESS.md` | 按时间记录的进展日志 |
| `docs/HANDOFF.md` | 交接摘要 |
| `docs/V1_1_*.md`、`docs/PRODUCT_ALIGNMENT_AUDIT.md`、`docs/SCREENSHOT_ACCEPTANCE.md` | 历史审计/验收证据（状态以本文为准） |
