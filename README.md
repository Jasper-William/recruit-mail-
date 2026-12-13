# Recruit Mail

**An Intelligent Email Workspace for Recruitment Professionals.**

Recruit Mail 是一个面向招聘顾问与猎头专业人士的智能邮件工作台，将固定话术批量触达与 AI 辅助个性化邮件整合到一个可控、可追踪的工作流程中。

## 核心能力

- **固定话术批量发送**：导入 CSV / XLSX 收件人，校验邮箱并创建 Campaign；每位收件人收到独立邮件。批量发送不调用 AI。
- **AI 个性化单封邮件**：根据 Job Description（JD）和候选人简历，使用 DeepSeek 生成邮件草稿；用户审核、编辑并明确确认后发送。
- **邮箱账户管理**：Gmail、Microsoft Outlook（Microsoft Graph）和 SMTP Provider Adapter。
- **发送历史与任务状态**：记录单封及批量发送状态、失败原因和重试信息。
- **管理员账号体系**：管理员邀请和管理账号，不开放公开注册。

> **Product principle:** AI assists professional judgment. Humans retain communication control.  
> AI 辅助专业判断，人类掌握最终沟通权。

## 技术栈

| Layer | Technology |
|---|---|
| Full-stack framework | Next.js App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Hosting | Vercel |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL + RLS |
| AI | DeepSeek API（server-side） |
| Email | Gmail API / Microsoft Graph / SMTP（Nodemailer） |
| Bulk queue | PostgreSQL RPC + lease + Backoff |
| Scheduling entry | Vercel Cron + internal queue endpoint |

## 技术架构一览

~~~mermaid
flowchart TB
    USER["Recruiter / Admin"]
    BROWSER["Browser"]
    APP["Vercel · Next.js App Router"]
    AUTH["Supabase Auth"]
    DB[("Supabase PostgreSQL<br/>Profiles · Mailboxes · Campaigns<br/>Recipients · History · Audit")]
    AI["DeepSeek API<br/>AI drafts only"]
    EMAIL["Email Providers<br/>Gmail · Microsoft Graph · SMTP"]
    CRON["Vercel Cron"]
    QUEUE["PostgreSQL Queue Worker"]

    USER --> BROWSER
    BROWSER --> APP
    APP --> AUTH
    APP --> DB
    APP --> AI
    APP --> EMAIL
    APP --> QUEUE
    CRON --> APP
    QUEUE --> DB
    QUEUE --> EMAIL
~~~

详细组件关系、认证边界、双邮件工作流、队列状态机与部署拓扑见 [Technical Architecture](docs/ARCHITECTURE.md)。

## 本地运行

~~~bash
npm install
cp .env.example .env.local
# 在 .env.local 中填写真实配置；不要提交密钥或凭证。
npm run dev
~~~

未登录访问首页及业务页面会跳转到 /login。业务 API 在服务端验证身份和权限；未配置 Supabase 时会返回 CONFIG_MISSING，不会伪造成功结果。

## 质量检查

~~~bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
~~~

## V1.1.0 工程状态

以下为仓库 V1.1.0 最终审计与测试报告记录的状态快照（2026-12-13）：

- Vercel Preview：READY。
- 管理员登录、邀请激活：真实环境 VERIFIED。
- DeepSeek JD + Resume 草稿生成：真实环境 VERIFIED。
- Gmail OAuth、单封真实发送与历史记录：真实环境 VERIFIED。
- 两名收件人的真实批量发送：真实环境 VERIFIED。
- 视觉设计：产品负责人 ACCEPTED。
- 自动化检查：ESLint、TypeScript、85 个 Unit Tests、4/4 Playwright E2E、Next.js Build 均通过。

仍需如实披露的状态：

- Outlook OAuth：因缺少 Microsoft Tenant，真实验证 BLOCKED；该风险已由负责人接受用于 V1.1.0 交付。
- 独立 SMTP 邮箱连接、双真实账号跨用户隔离、Gmail Refresh / Revoke / Reauth：尚未完成真实环境验证。
- Production：上述审计记录中尚未发布。
- linktalent.work：审计时已购买并添加到 Vercel 项目，但 DNS 与回调切换仍待完成；应以最新 DNS、Vercel 和 OAuth 配置核验结果为准。

PR #2 已于 2026-12-13 03:54:25 UTC 合并至 main。合并代码不等于 Production 已发布。V1.1.0 的最终审计和发布清单是 2026-12-13 的时间点记录，后续事件请查看工程编年史。

详细证据见：

- [V1.1.0 Final Audit](docs/V1_1_FINAL_AUDIT.md)
- [V1.1.0 Test Report](docs/V1_1_TEST_REPORT.md)
- [V1.1.0 Release Checklist](docs/V1_1_RELEASE_CHECKLIST.md)

## 工程文档

| Document | Description |
|---|---|
| [Engineering Chronicle](docs/ENGINEERING_CHRONICLE.md) | 项目起源、工程里程碑、重大故障、修复过程与版本沿革 |
| [Technical Architecture](docs/ARCHITECTURE.md) | 系统架构图、业务流、认证权限、队列机制与部署拓扑 |
| [Product Requirements](docs/PRD.md) | 产品需求与业务边界 |
| [Database Schema](docs/DATABASE_SCHEMA.md) | 数据表、约束与迁移说明 |
| [API Contract](docs/API_CONTRACT.md) | API 接口约定 |
| [Security](docs/SECURITY.md) | 身份、权限、凭证和文件安全 |
| [Deployment](docs/DEPLOYMENT.md) | 环境变量、Supabase 与 Vercel 部署说明 |
| [Progress](docs/PROGRESS.md) | 开发过程与进度记录 |
| [Risks](docs/RISKS.md) | 已知风险与外部依赖 |
| [V2.0 Roadmap](docs/V2_ROADMAP.md) | 下一代产品定位、人才发现路线、工程阶段与 UX 改进计划 |
| [V2.0 Product Requirements](docs/V2_PRD.md) | V2 产品需求，包括原始 CV 发现与获取 |
| [V2.0 Technical Architecture](docs/V2_ARCHITECTURE.md) | V2 目标架构、来源 Adapter、CV 文件安全与私有存储方案 |

## Version Direction

**V1.1.0** 是 Recruit Mail 第一代产品线的最终开发版本。V1 大版本开发已由产品负责人宣布结束；后续 V1 仅进行必要的 Bug 修复、安全维护与发布维护。

**V2.0** 是下一代独立产品规划周期。GitHub、学术论文、专利等公开渠道的人才寻访能力目前属于规划方向，不属于 V1.1.0 的已实现功能。详细规划见 [V2.0 Product & Engineering Roadmap](docs/V2_ROADMAP.md)。

---

*The first generation established the foundation. The next generation will build upon it.*
