# Link-HR 邮件工作平台（Recruit Mail）

邻客咨询（Link-HR）的轻量招聘邮件工作台，面向招聘顾问/猎头，两个核心场景：

1. **批量发送** — 固定话术、导入候选人邮箱、去重预览确认后逐封独立发送（不调用 AI）。
2. **智能生成并发送** — 基于 JD / 简历由 DeepSeek 生成可编辑草稿，人工审核后手动发送（AI 不自动发送、不编造）。

**当前状态（2026-12-14）**：V1.1.0 已合并 `main`，生产运行于
https://linktalent.work（Vercel，sin1），同事试用/运营期。
邀请（QQ/Gmail）、DeepSeek 生成、Gmail 单发、批量队列均已真实验证；
Outlook 因无 Microsoft 租户 BLOCKED（负责人接受风险交付）。
V2.0.1（组织账号/AI 寻访/CV Discovery/个人设置/Phase 5–7）已在本地
IMPLEMENTED + TESTED，未推送未上线，见 `docs/V2_0_1_PHASE567.md`。

**新成员先读 [`docs/PROJECT_OVERVIEW.md`](docs/PROJECT_OVERVIEW.md)**：
产品定位、真实状态、前端/UI、后端 API、数据与队列、安全、环境变量、
开发/测试/部署、已知限制与下一步，一篇读懂整个项目。

## 技术栈
Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS 3 ·
Supabase (Auth/PostgreSQL/RLS) · DeepSeek API · Microsoft Graph ·
Gmail API · SMTP (Nodemailer) · PostgreSQL 队列 · Vercel

## 本地运行
```bash
npm install
cp .env.example .env.local   # 填入真实值，切勿提交
npm run dev
```
未登录访问业务页面跳转 `/login`；未配置 Supabase 时业务 API 返回
`CONFIG_MISSING`，不伪造成功。

## 检查
```bash
npm run lint
npm run typecheck
npm test          # 186 个单元测试
npm run build
npm run test:e2e  # Playwright E2E + 截图
```

## 文档索引
- `docs/PROJECT_OVERVIEW.md` — 项目总览（入口）
- `docs/PRD.md` — 产品需求 V1.1（业务规则权威）；`AGENTS.md` — 仓库工作规则
- `docs/ARCHITECTURE.md` / `docs/API_CONTRACT.md` / `docs/DATABASE_SCHEMA.md` / `docs/SECURITY.md`
- `docs/DEPLOYMENT.md` / `docs/OAUTH_SETUP.md` / `docs/EMAIL_PROVIDER_SETUP.md` / `docs/EMAIL_TEMPLATES.md`
- `docs/TEST_PLAN.md` / `docs/RISKS.md` / `docs/PROGRESS.md` / `docs/HANDOFF.md`
- `docs/V1_1_*.md` 等为历史审计/验收证据，状态以 PROJECT_OVERVIEW 为准
