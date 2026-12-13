# Recruit Mail — Engineering Chronicle

### 工程编年史 · 2026—

> Every product has a beginning. Every engineering decision leaves a trace.  
> 每一个产品都有它的起点，每一次技术决策都值得被记录。

| Archive field | Record |
|---|---|
| Project | Recruit Mail |
| Product identity | An Intelligent Email Workspace for Recruitment Professionals |
| Repository | [Jasper-William/recruit-mail-](https://github.com/Jasper-William/recruit-mail-) |
| Archive established | 2026-12-13 |
| Current generation | V1.1.0 |
| Archive type | Product history, engineering milestones, incidents and decisions |

---

## 00. Purpose of This Chronicle

这份编年史用于长期保存 Recruit Mail 的产品起源、架构选择、关键工程里程碑、重大故障、修复过程与版本决策。

它不同于普通 Changelog，也不同于每日开发进度表。

- **README** 说明产品是什么，以及如何运行。
- **ARCHITECTURE** 说明系统如何构建、组件如何协作。
- **PROGRESS** 记录当前开发进度。
- **CHANGELOG** 记录面向版本的功能变化。
- **ENGINEERING_CHRONICLE** 保存项目为何这样发展，以及过程中留下的工程经验。

本文件采用追加式维护。已经记录的历史不应为了适应当前状态而被覆盖。发现错误时，应新增修正记录，并保留原始记录及其上下文。

### Historical accuracy policy

本编年史只记录仓库文档、Git 提交、测试报告和产品负责人明确确认的事实。仓库没有保存的项目起始日期，不进行猜测；实现状态、自动化测试状态和真实环境验证状态必须明确区分。

---

# 01. Project Identity

## 1.1 What Is Recruit Mail?

Recruit Mail 是一个面向招聘顾问与猎头专业人士的智能邮件工作台。

**An Intelligent Email Workspace for Recruitment Professionals.**

它将招聘沟通中重复、繁琐的邮件工作转化为结构化、高效率、可控的数字化流程。

V1.1.0 聚焦两项核心能力：

1. **Fixed-template Bulk Email** — 使用固定话术，将邮件分别发送给多个收件人。批量发送不调用 AI。
2. **AI-assisted Personalized Email** — 根据 Job Description（JD）和候选人简历，使用 DeepSeek 生成个性化邮件草稿；用户审核、编辑并明确确认后，才发送单封邮件。

产品原则：

> **AI assists professional judgment. Humans retain communication control.**  
> AI 辅助专业判断，人类掌握最终沟通权。

Recruit Mail V1 不是 ATS，也不是人才搜索引擎。它首先解决招聘专业人士的邮件沟通效率与发送可靠性问题。

## 1.2 Engineering Philosophy

- Reliability over complexity.
- Security over convenience.
- Human control over automation.
- Verifiable results over assumed completion.
- Incremental evolution over unnecessary reconstruction.

工程成果不以代码数量衡量，而以真实业务流程的可靠性、可追踪性和可维护性衡量。

---

# 02. Origins — The Beginning

Recruit Mail 的起点，是招聘工作中大量重复的邮件沟通需求。

招聘顾问需要持续完成候选人联系、岗位介绍、简历匹配后的沟通，以及批量邮件发送。传统邮件工具能够完成发送，却不能很好地解决招聘场景中的重复操作与个性化内容撰写问题。

因此，第一代产品确立了两个明确方向：

- 通过固定话术和可靠的批量发送机制，减少重复操作。
- 通过大语言模型辅助生成个性化邮件，减少内容撰写时间。

项目最初并不打算建立一个庞大的招聘管理系统，而是先做好一件具体的事：

**让招聘顾问能够更高效、更可靠地完成邮件沟通。**

> Repository note: 当前仓库没有记录项目最初构思的准确日期，因此本章节不推定具体起始日。后续如有原始立项记录，可在此追加来源与日期。

---

# 03. Foundation — Engineering the First Generation

## 3.1 V1 Technology Foundation

第一代产品采用轻量化全栈架构，以托管服务承担基础设施职责。

| Layer | Technology | Responsibility |
|---|---|---|
| Web application | Next.js App Router | 页面与服务端 API |
| Language | TypeScript | 类型与应用逻辑 |
| Styling | Tailwind CSS | UI 样式 |
| Hosting | Vercel | Web 部署与 Cron 入口 |
| Authentication | Supabase Auth | Session 与邀请认证 |
| Database | Supabase PostgreSQL | 用户、邮箱、Campaign、收件人与历史 |
| Authorization | PostgreSQL RLS + server-side checks | 数据隔离与资源权限 |
| AI | DeepSeek API | 个性化邮件草稿生成 |
| Google email | Gmail API | OAuth 邮箱发送 |
| Microsoft email | Microsoft Graph | Outlook 邮箱发送适配 |
| SMTP email | Nodemailer | SMTP 邮箱适配 |
| Queue | PostgreSQL RPC + lease | 批量任务领取、重试与恢复 |

## 3.2 Two Independent Email Workflows

V1 将批量发送和 AI 个性化发送拆分为两条独立链路。

### Bulk Email

固定 Subject / Body → 导入收件人 → 校验、去重与抑制名单检查 → 创建 Campaign → 写入收件人队列 → 逐个发送 → 写入发送历史。

批量业务模块不得依赖 DeepSeek。每个收件人收到独立邮件，不将多个候选人放入同一封邮件的 CC / BCC。

### AI-assisted Single Email

输入 JD / Resume → 服务端文件解析（如适用）→ DeepSeek 生成结构化草稿 → 用户审核和编辑 → 明确确认 → 单封邮件发送 → 写入历史。

AI 只生成草稿，不自动发送邮件。

## 3.3 Identity and Data Boundaries

V1 使用管理员邀请制账号体系，不开放公开注册。

- 管理员负责创建、邀请和管理账号。
- 只有 ACTIVE 用户可以使用业务功能。
- API 在服务端验证 Session、角色和资源归属。
- RLS 作为数据库层的数据保护机制。
- Service-role Supabase Client 仅在服务端使用，并且必须在身份和资源归属校验之后调用。
- OAuth / SMTP 凭证使用 AES-256-GCM 加密保存；明文凭证不返回浏览器。
- JD / 简历文件在服务端内存中解析，V1 文件解析流程不将上传文件长期存储。

---

# 04. Engineering Milestones — 2026

以下时间线依据仓库中的 PROGRESS、V1.1.0 审计、测试报告、Migration 与 GitHub Pull Request 记录整理。

## 2026-12-12 — Cloud Foundation and First Real Integrations

第一代产品进入真实云端环境验证阶段。

主要进展：

- Supabase 测试项目配置。
- Vercel Preview 部署。
- 管理员账号和认证链路配置。
- DeepSeek API 接入。
- Gmail OAuth 连接。
- Gmail 真实单封邮件发送。
- AI 草稿生成至邮件发送、历史记录的核心链路验证。

这标志着项目从本地开发阶段迈入真实基础设施与业务流程验证阶段。

## 2026-12-12 — Reliability and Security Hardening

工程改进集中在可靠性、安全和用户体验：

- 服务端页面访问保护。
- 管理员邀请与账号激活流程。
- OAuth State / PKCE 与最小授权范围。
- Refresh Token 加密与服务端更新。
- PostgreSQL 队列 Lease、失败重试与 Backoff。
- 过期 Lease 恢复为 UNKNOWN，避免不确定结果导致自动重复发送。
- 邮件历史状态完善。
- 文件上传结构校验和解析限制。
- CSP 与安全响应头。
- AI 生成限流。
- XLSX 收件人导入。

部分改进最初以本地实现和单元测试为主，之后纳入 V1.1.0 最终工程基线。不能将当时的本地测试状态倒写成当时已经完成真实环境验证。

## 2026-12-13 — Invitation Flow Refinement

邀请系统经历了多轮真实邮箱环境问题修复。

主要处理：

- 邮箱服务商对一次性确认链接的预取。
- 邀请确认页与显式用户点击后的 Token 验证。
- 邀请重发时的 email_exists 情况。
- HTML 邀请邮件模板。
- Gmail 邮件按钮兼容性与备用链接。
- 密码设置和账号激活流程。

最终在 QQ Mail 与 Gmail 中完成邀请邮件及激活流程的负责人真实验证。

## 2026-12-13 — The Queue Incident

这是 V1 开发期间一项重要的 P0 工程事件。

### Incident

批量 Campaign 创建后，任务停留在 PROCESSING / QUEUED，Worker 没有正常领取收件人任务。

### Root cause

数据库 RPC claim_email_recipients(integer, text, integer) 在 Migration 0002 中撤销了 public、anon、authenticated 的执行权限，但没有向 service_role 授予执行权限。

因此，服务端 Worker 的领取请求被数据库拒绝，队列无法正常推进。

### Resolution

- 增加队列自恢复行为。
- Campaign 启动、重复启动和轮询流程可触发受控的 Queue Drain。
- 增加 Migration 0005，为 service_role 授予队列领取 RPC 的执行权限。
- 在测试 Supabase 项目执行 Migration 0005。
- 重新部署 Preview 并进行真实批量发送验证。

关键记录：

- **b251bfb** — Queue 自恢复修复。
- **1a77e6d** — Migration 0005 授权修复。

### Verification

2026-12-13，两个真实测试收件人分别收到独立邮件。Campaign 完成状态、服务商接受结果与邮件历史均得到核对。

**Bulk Queue P0 Incident — RESOLVED / VERIFIED.**

### Engineering lesson

数据库函数存在，不代表实际执行角色拥有正确权限。队列系统必须同时验证函数定义、执行授权、Worker 行为、任务状态和真实服务商结果。

## 2026-12-13 — E2E Security Policy Correction

Playwright E2E 首轮测试出现 3/4 失败，原因是 CSP 的 connect-src 没有允许配置的 Supabase 测试地址，导致登录流程无法连接测试替身。

修复后 E2E 重新运行，结果为 4/4 PASS。

关键 Commit：**88fb512**。

这次修复提醒工程团队：安全策略必须兼顾真实部署约束和测试环境依赖，不能仅凭配置存在就认为完整链路正常。

## 2026-12-13 — V1.1.0 Verification and Closure

V1.1.0 最终工程记录：

| Check | Recorded result |
|---|---|
| ESLint | PASS |
| TypeScript | PASS |
| Vitest | 14 files / 85 tests PASS |
| Playwright E2E | 4 / 4 PASS |
| Next.js Build | PASS |
| Build routes | 31 |

负责人确认的真实环境验证包括：

- 管理员登录与邀请激活。
- DeepSeek JD + Resume 邮件草稿生成。
- Gmail OAuth 与单封真实邮件发送。
- 两名收件人的真实批量发送。
- Migration 0004 执行后 AI 生成复测。
- Vercel Preview READY。
- 产品负责人视觉 ACCEPTED。

仍需明确披露的未验证或受阻事项：

- Outlook OAuth：因缺少 Microsoft Tenant，状态为 BLOCKED，负责人接受该风险用于 V1.1.0 交付。
- 独立 SMTP 邮箱连接：尚无真实测试邮箱完成验证。
- 跨用户数据隔离：尚未完成两个真实账号的完整验证。
- Gmail Refresh / Revoke / Reauth：验证矩阵不完整。
- Google Client Secret 曾在截图中暴露；负责人接受暂不立即轮换，但要求正式外部销售前轮换。
- linktalent.work 域名 DNS 与回调切换：以当时 Release Checklist 记录为准，不能将域名购买或添加到 Vercel 等同于正式域名已完成切换。

V1.1.0 工程状态记录为：

**READY WITH ACCEPTED RISKS**

该状态不等于 Production 已发布。

## 2026-12-13 — PR #2 Merged

GitHub PR #2：

[feat: Recruit Mail V1 full-stack implementation](https://github.com/Jasper-William/recruit-mail-/pull/2)

于 2026-12-13 03:54:25 UTC 合并至 main。

Merge commit：

[2ef1b41d2ca70c9a968d6a13ad0844bd2d134d26](https://github.com/Jasper-William/recruit-mail-/commit/2ef1b41d2ca70c9a968d6a13ad0844bd2d134d26)

这标志着第一代全栈实现正式进入主分支。代码合并不自动代表 Production 发布完成。

## 2026-12-13 — V1 Development Closed

产品负责人正式宣布：

**Recruit Mail V1 大版本开发结束。**

V1.1.0 被确认为第一代产品线的最终开发版本。后续 V1 仅保留必要的 Bug 修复、安全维护和发布维护，不再进行常规功能扩张。

下一代产品进入独立的 V2.0 规划周期。V2.0 不属于 V1 未完成工程的延续，也不在本次 V1 收尾中施工。

---

# 05. Architecture Decisions — Why We Built It This Way

## ADR-001 — Vercel + Supabase

**Decision:** V1 使用 Vercel 托管 Next.js 应用，Supabase 提供 Auth 与 PostgreSQL。

**Rationale:** 降低初期基础设施维护成本，缩短交付周期，并利用托管服务完成身份认证和关系型数据管理。

**Trade-off:** Serverless 执行时间、Cron 频率和批量任务吞吐受到部署计划约束。实际业务规模增长后再评估独立 Worker 或其他调度服务。

## ADR-002 — DeepSeek for V1 AI Drafting

**Decision:** V1 使用 DeepSeek API 作为 AI 邮件草稿生成服务。

**Rationale:** 将 AI 能力聚焦在 JD / Resume 到个性化邮件草稿的具体任务。

**Boundary:** DeepSeek Client 为服务端模块。批量邮件模块不得导入 AI Client。

## ADR-003 — Separate Bulk and AI Workflows

**Decision:** 固定话术批量发送与 AI 个性化单封发送保持独立。

**Rationale:** 批量发送不依赖模型可用性、模型延迟或 Token 成本；AI 故障不应阻断固定话术批量邮件。

## ADR-004 — PostgreSQL-backed Queue

**Decision:** V1 使用 PostgreSQL RPC、原子领取、SKIP LOCKED、Lease 与 Backoff 管理批量邮件。

**Rationale:** 在 V1 阶段避免过早引入额外队列供应商和运维成本。

**Trade-off:** 调度频率和执行时间受 Vercel 部署计划影响；当任务量增长时应重新评估。

## ADR-005 — Human-in-the-loop

**Decision:** AI 只生成草稿，用户审核后显式确认发送。

**Rationale:** 招聘沟通涉及候选人关系和雇主品牌，最终发送行为必须由用户控制。

## ADR-006 — Invitation-only Accounts

**Decision:** 不开放公开注册，采用管理员邀请制。

**Rationale:** V1 面向受控团队使用，账号生命周期和权限由管理员管理。

---

# 06. Incident Archive — Problems That Shaped the System

本章节保存对系统可靠性、安全性或产品行为产生实质影响的事件。

| Date | Incident | Root cause | Resolution | Status |
|---|---|---|---|---|
| 2026-12-13 | Bulk queue stuck in QUEUED | service_role 缺少 claim RPC 执行授权 | Queue self-heal + Migration 0005 | RESOLVED |
| 2026-12-13 | Invite link consumed before user click | 邮箱扫描器预取一次性链接 | 显式确认页，用户点击后验证 Token | VERIFIED |
| 2026-12-13 | E2E login blocked | CSP connect-src 未允许 Supabase 测试地址 | 允许配置的 Supabase origin | RESOLVED |

每个后续重大事件应增加独立条目，至少记录：

1. 发生时间。
2. 影响范围。
3. 可观察症状。
4. 根本原因。
5. 修复方案。
6. 回归测试。
7. 真实环境验证。
8. 后续预防措施。

---

# 07. V1.1.0 Retrospective

V1 的主要成果不只是一个邮件发送界面，而是建立了第一代可运行的全栈工程基础：

- 产品需求和业务边界。
- 前端与服务端职责划分。
- 管理员认证和账号生命周期。
- 多邮箱 Provider Adapter。
- AI 草稿生成。
- PostgreSQL 批量任务队列。
- 邮件历史与状态管理。
- 数据库 Migration 与权限机制。
- 自动化测试与 Vercel Preview 部署。

V1 也留下了可复用的工程经验：

- 邮箱服务商行为存在差异，必须进行真实环境验证。
- 一次性邀请链接可能被邮件扫描器提前访问。
- 数据库 RPC 权限会直接影响后台任务。
- 服务商接受发送请求不等于最终送达。
- Preview 成功不等于 Production 已完成验收。
- 自动化 Mock 测试不能替代真实账号和真实服务商测试。

---

# 08. The Next Chapter — V2.0

**Next Major Version: Recruit Mail V2.0**

V2.0 是 Recruit Mail 的下一代产品发展阶段。

V2.0 的正式规划文档见 [V2.0 Product & Engineering Roadmap](V2_ROADMAP.md)。该文档目前处于 Planning Draft 状态，不构成施工授权。

### Product Decision — Original CV Retrieval (2026-12-13)

产品负责人确认 V2.0 的 CV 能力采用 **A：原始 CV 获取**。

- 目标是发现并获取候选人本人或所属机构公开发布的原始 CV。
- 不通过 DeepSeek 或其他方式拼接、生成或改写候选人简历。
- 无公开 CV 时明确显示未发现；身份或复制权限不确定时仅保留来源链接或转人工审核。
- 原始文件需保留来源、获取时间、SHA-256，并存放在 Supabase 私有 Storage。
- 该能力仍处于规划阶段，不构成施工授权。

详细需求见 [V2_PRD.md](V2_PRD.md)，目标架构见 [V2_ARCHITECTURE.md](V2_ARCHITECTURE.md)。

V1 聚焦招聘邮件工作流效率；V2.0 的规划方向是探索 AI 辅助人才寻访能力。

目前讨论的公开信息来源包括：

- GitHub。
- 学术论文。
- 专利公开数据。

潜在能力方向：

- 公开数据采集与来源追踪。
- 人才信息结构化整理。
- 基于 DeepSeek 的信息分析与辅助匹配。
- 人才发现结果的可解释性和来源引用。

以上属于 V2.0 规划方向，不代表功能已经设计完成或进入施工。

**V2.0 is not a continuation of unfinished V1 work. It is the next chapter of Recruit Mail.**

---

# 09. Archive Maintenance Policy

本文件持续追加，不作为日常任务清单使用。

后续每个重要版本、架构变化或重大工程事件，都应记录：

- 日期与版本。
- 变化背景。
- 关键决策及其理由。
- 相关 Commit / PR / Migration。
- 自动化测试结果。
- 真实环境验证结果。
- 遗留风险与后续影响。

普通 UI 微调、无实质影响的依赖更新和日常小修复不必写入编年史。

历史条目不得静默覆盖。修正历史时，应追加 Correction Entry 并注明证据来源。

## Primary records

- [README](../README.md)
- [Architecture](ARCHITECTURE.md)
- [Product Requirements](PRD.md)
- [Progress Log](PROGRESS.md)
- [V1.1.0 Final Audit](V1_1_FINAL_AUDIT.md)
- [V1.1.0 Test Report](V1_1_TEST_REPORT.md)
- [V1.1.0 Release Checklist](V1_1_RELEASE_CHECKLIST.md)
- [GitHub PR #2](https://github.com/Jasper-William/recruit-mail-/pull/2)

---

**End of V1 Engineering Chronicle**

*The first generation established the foundation. The next generation will build upon it.*
