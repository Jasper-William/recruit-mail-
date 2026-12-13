# Recruit Mail — Technical Architecture

### 技术架构 · V1.1.0

> Implementation-aligned architecture of Recruit Mail V1.1.0.  
> 本文描述 V1.1.0 仓库中已经实现的系统结构，不将未来规划或未验证能力画成既成事实。

## 1. Architecture Overview

Recruit Mail V1.1.0 是基于 Next.js、Vercel 与 Supabase 的轻量化全栈应用。系统围绕身份认证、邮件账户管理、AI 草稿生成、固定话术批量发送和发送历史构建。

架构刻意保持两条邮件链路分离：

- **Bulk Email**：固定话术 + PostgreSQL 队列，不调用 DeepSeek。
- **AI-assisted Single Email**：DeepSeek 生成草稿，用户审核后通过单封发送链路发送。

V1 不部署独立常驻 Worker 服务器。批量队列由应用内 Queue Drain、Campaign 状态查询的自恢复逻辑，以及 Vercel Cron / 内部处理端点共同推进。

## 2. High-level System Architecture

~~~mermaid
flowchart TB
    USER["Recruiter / Administrator"]
    BROWSER["Browser"]

    subgraph VERCEL["Vercel · Next.js App Router"]
        PAGES["Server-rendered Pages"]
        API["Route Handlers<br/>Authentication · Validation · Ownership"]
        AI_ROUTE["AI Draft API"]
        EMAIL_ROUTE["Single Email API"]
        CAMPAIGN_ROUTE["Campaign API"]
        QUEUE_ROUTE["Internal Queue Endpoint"]
        WORKER["Queue Drain / Worker"]
    end

    subgraph SUPABASE["Supabase"]
        AUTH["Supabase Auth<br/>Session"]
        DB[("PostgreSQL<br/>Profiles · Email Accounts · Campaigns<br/>Recipients · Messages · Audit Logs")]
        RPC["Queue RPC<br/>Atomic Claim · Lease"]
        RLS["RLS · Grants · Constraints"]
    end

    DEEPSEEK["DeepSeek API"]
    GMAIL["Gmail API"]
    GRAPH["Microsoft Graph"]
    SMTP["SMTP Provider"]

    USER --> BROWSER
    BROWSER --> PAGES
    BROWSER --> API
    PAGES --> API

    API --> AUTH
    API --> DB
    DB --- RLS

    AI_ROUTE --> DEEPSEEK
    EMAIL_ROUTE --> GMAIL
    EMAIL_ROUTE --> GRAPH
    EMAIL_ROUTE --> SMTP

    CAMPAIGN_ROUTE --> DB
    CAMPAIGN_ROUTE --> WORKER
    QUEUE_ROUTE --> WORKER
    WORKER --> RPC
    RPC --> DB
    WORKER --> GMAIL
    WORKER --> GRAPH
    WORKER --> SMTP
    WORKER --> DB
~~~

### Component responsibilities

| Component | Responsibility |
|---|---|
| Browser | 用户操作、草稿审核、任务状态查看 |
| Next.js Pages | 页面渲染与受保护业务页面 |
| Route Handlers | API 边界、Session 验证、输入校验、资源归属检查 |
| Supabase Auth | 用户身份与 Session |
| PostgreSQL | 业务数据、队列状态、发送历史、审计记录 |
| DeepSeek | 仅生成 AI 邮件草稿 |
| Email Provider Adapters | Gmail、Microsoft Graph、SMTP 发送适配 |
| Queue Worker | 批量邮件领取、发送、重试与状态落库 |
| Vercel Cron | 为内部 Queue Endpoint 提供定时触发 |

## 3. Core Product Workflows

### 3.1 Fixed-template Bulk Email

批量发送使用固定 Subject 和 Body。导入收件人后，系统进行邮箱解析、去重、有效性及抑制名单检查，再创建 Campaign 与收件人任务。

~~~mermaid
flowchart LR
    USER["User"]
    INPUT["Fixed Subject / Body"]
    IMPORT["CSV / XLSX / Recipient Input"]
    VALIDATE["Validate · Deduplicate<br/>Suppression Check"]
    CAMPAIGN["Create Campaign"]
    RECIPIENTS[("email_recipients")]
    QUEUE["PostgreSQL Queue"]
    WORKER["Queue Drain"]
    PROVIDER["Gmail / Graph / SMTP"]
    HISTORY[("email_messages")]
    UI["Campaign Status / History"]

    USER --> INPUT
    USER --> IMPORT
    INPUT --> VALIDATE
    IMPORT --> VALIDATE
    VALIDATE --> CAMPAIGN
    CAMPAIGN --> RECIPIENTS
    RECIPIENTS --> QUEUE
    QUEUE --> WORKER
    WORKER --> PROVIDER
    PROVIDER --> HISTORY
    WORKER --> RECIPIENTS
    HISTORY --> UI
    RECIPIENTS --> UI
~~~

**Important boundary:** Campaign creation and bulk queue modules must not import or call the DeepSeek client. Each recipient is sent an independent email; candidates are not grouped into shared CC / BCC messages.

### 3.2 AI-assisted Personalized Single Email

JD / Resume 可通过文本输入或文件解析进入 AI 草稿生成流程。文件解析在服务端内存中完成；V1 的文件提取流程不将上传文件长期存储。

~~~mermaid
flowchart LR
    USER["User"]
    SOURCE["JD / Resume"]
    EXTRACT["Text Input or<br/>In-memory File Extraction"]
    API["POST /api/ai/generate-email"]
    DEEPSEEK["Server-only DeepSeek Client"]
    DRAFT["Structured Email Draft"]
    REVIEW["Human Review / Edit"]
    CONFIRM["Explicit Send Confirmation"]
    SEND["POST /api/emails/send"]
    PROVIDER["Selected Email Provider"]
    HISTORY[("email_messages")]

    USER --> SOURCE
    SOURCE --> EXTRACT
    EXTRACT --> API
    API --> DEEPSEEK
    DEEPSEEK --> DRAFT
    DRAFT --> REVIEW
    REVIEW --> CONFIRM
    CONFIRM --> SEND
    SEND --> PROVIDER
    PROVIDER --> HISTORY
~~~

**Important boundary:**

- DeepSeek API Key 只在服务端使用。
- AI 返回值经过结构校验后才作为草稿返回。
- JD 与简历被视为不可信输入数据，不执行其中的指令。
- AI 只生成草稿，不调用邮件发送接口。
- 只有用户审核并明确确认后，才进入单封邮件发送 API。

## 4. Bulk Queue Architecture

批量发送由 PostgreSQL 持久化状态驱动。Queue Claim 通过 RPC 原子领取任务，避免多个 Worker 同时领取同一收件人。

~~~mermaid
flowchart TB
    START["Campaign Start"]
    PENDING["Recipients: PENDING"]
    QUEUED["Recipients: QUEUED"]
    CLAIM["claim_email_recipients()<br/>FOR UPDATE SKIP LOCKED"]
    LEASE["PROCESSING + Lease"]
    SEND["Send one recipient"]
    ACCEPTED["ACCEPTED"]
    RETRY{"Retryable provider error<br/>and attempts remain?"}
    BACKOFF["QUEUED + next_attempt_at"]
    UNKNOWN["UNKNOWN<br/>Manual review required"]
    FAILED["FAILED"]
    CANCELLED["CANCELLED"]
    HISTORY[("email_messages<br/>One history row per recipient")]

    START --> PENDING
    PENDING --> QUEUED
    QUEUED --> CLAIM
    CLAIM --> LEASE
    LEASE --> SEND
    SEND --> ACCEPTED
    SEND --> RETRY
    RETRY -->|Yes| BACKOFF
    BACKOFF --> CLAIM
    RETRY -->|No| FAILED
    SEND -->|Ambiguous provider outcome| UNKNOWN
    START -->|Cancellation request| CANCELLED

    ACCEPTED --> HISTORY
    FAILED --> HISTORY
    UNKNOWN --> HISTORY
    CANCELLED --> HISTORY
~~~

### Queue guarantees and status semantics

- Claim RPC 使用 PostgreSQL 原子领取与 SKIP LOCKED。
- Worker 使用 Lease 标记正在处理的任务。
- 可重试错误按 Backoff 安排下一次尝试；当前 Worker 逻辑最多尝试 3 次。
- Lease 过期或服务商结果不明确时，任务进入 UNKNOWN，不能自动重发。
- ACCEPTED 收件人不会再次领取。
- 每个批量收件人对应一条邮件历史记录，通过 recipient_id 唯一约束避免重复历史行。
- ACCEPTED 表示服务商已接受发送请求，不代表最终送达或已阅读。

### Queue execution triggers

V1 不运行独立常驻 Worker。Queue Drain 可由以下路径触发：

1. Campaign Start 后同步执行一个受时间预算限制的 Drain。
2. 重复 Start 或 Campaign 状态查询触发自恢复 Drain。
3. 内部端点 /api/internal/process-queue 供 Vercel Cron 或外部 Scheduler 调用。

当前仓库 vercel.json 配置的 Cron 表达式为 0 3 * * *（UTC 每日一次）。它是补充调度入口，不代表持续运行或每分钟执行的 Worker。大批量任务的吞吐与调度频率受 Vercel 计划及执行时间约束。

## 5. Authentication & Authorization

V1 使用管理员邀请制账号体系，不开放公开注册。

~~~mermaid
flowchart TD
    ADMIN["Administrator"]
    INVITE["Create / Invite User"]
    USER["Invited User"]
    AUTH["Supabase Auth"]
    PROFILE[("profiles")]
    CHECK["Server-side Session + Status Check"]
    ROLE{"Role / Status"}
    ACTIVE["ACTIVE User"]
    ADMIN_AREA["Admin Functions"]
    BUSINESS["Business APIs"]
    DENY["Reject / Redirect"]

    ADMIN --> INVITE
    INVITE --> USER
    USER --> AUTH
    AUTH --> PROFILE
    PROFILE --> CHECK
    CHECK --> ROLE
    ROLE -->|ACTIVE USER| ACTIVE
    ROLE -->|ACTIVE ADMIN| ADMIN_AREA
    ACTIVE --> BUSINESS
    ROLE -->|INVITED / DISABLED / No Session| DENY
~~~

Security layers:

1. Supabase Auth 验证身份 Session。
2. profiles 中的 role 与 status 决定账号权限。
3. Route Handlers 在服务端执行身份、角色和资源归属检查。
4. PostgreSQL RLS、Grants、Constraints 和 RPC 权限作为数据库层保护。
5. Service-role Client 仅服务端使用；由于它绕过 RLS，调用前必须完成 Session 与资源归属验证。

业务账号状态包括 INVITED、ACTIVE、DISABLED；只有 ACTIVE 用户可以访问业务功能。管理员功能还要求 ADMIN 角色。

## 6. Data Architecture

V1 的核心数据表：

| Table | Purpose |
|---|---|
| profiles | 用户身份、角色与状态 |
| email_accounts | 用户连接的邮箱账户 |
| email_credentials | 加密后的 OAuth / SMTP 凭证 |
| email_campaigns | 批量邮件 Campaign |
| email_recipients | 每个 Campaign 的独立收件人和队列状态 |
| email_messages | 单封及批量发送历史 |
| suppression_entries | 不可联系邮箱名单 |
| audit_logs | 管理员及敏感操作审计 |
| ai_generation_events | AI 生成限流事件 |

Database migrations are stored in supabase/migrations.

### Data minimisation

- OAuth / SMTP 凭证通过 AES-256-GCM 加密保存。
- 明文凭证只在服务端 Provider 构建过程中解密。
- 邮件正文快照不长期写入邮件历史表。
- JD / Resume 文件提取在内存中完成，V1 不做长期文件存储。
- 日志不得包含 API Key、Refresh Token、密码或简历正文。

## 7. Email Provider Architecture

邮件服务通过统一 Provider 接口隔离不同服务商差异。

~~~mermaid
flowchart TB
    APP["Single Send / Queue Worker"]
    ACCOUNT["Owned Email Account"]
    CREDENTIAL["Encrypted Credential"]
    FACTORY["Provider Factory"]
    GMAIL["Gmail Provider"]
    OUTLOOK["Microsoft Graph Provider"]
    SMTP["Nodemailer SMTP Provider"]

    APP --> ACCOUNT
    ACCOUNT --> CREDENTIAL
    CREDENTIAL --> FACTORY
    FACTORY --> GMAIL
    FACTORY --> OUTLOOK
    FACTORY --> SMTP
~~~

| Provider | Integration | V1 verification record |
|---|---|---|
| Gmail | Gmail API + OAuth | OAuth and real single / bulk sends verified |
| Outlook | Microsoft Graph delegated Mail.Send | Adapter implemented; real OAuth verification blocked by missing Microsoft Tenant |
| SMTP | Nodemailer | Adapter implemented; independent SMTP mailbox not yet real-verified |

Provider ACCEPTED status means the provider accepted the request. It must not be presented as confirmed delivery.

## 8. Deployment Topology

~~~mermaid
flowchart TB
    USER["Recruiter / Admin Browser"]
    DOMAIN["Custom Domain<br/>linktalent.work"]
    VERCEL["Vercel Deployment<br/>Next.js App · sin1 region"]
    SUPABASE["Supabase Project<br/>Auth + PostgreSQL"]
    DEEPSEEK["DeepSeek API"]
    PROVIDERS["Gmail API / Microsoft Graph / SMTP"]
    CRON["Vercel Cron<br/>Daily 03:00 UTC"]
    QUEUE["Internal Queue Endpoint"]

    USER --> DOMAIN
    DOMAIN --> VERCEL
    VERCEL --> SUPABASE
    VERCEL --> DEEPSEEK
    VERCEL --> PROVIDERS
    CRON --> QUEUE
    QUEUE --> VERCEL
~~~

### Deployment notes

- Application hosting: Vercel.
- Function region configured in vercel.json: sin1.
- Database and Auth: Supabase.
- AI provider: DeepSeek API, called server-side.
- Email providers: Gmail API, Microsoft Graph and SMTP.
- Queue state: PostgreSQL; there is no separately deployed V1 Worker server.

**Release-state caveat:** The V1.1.0 audit dated 2026-12-13 records Vercel Preview as READY and Production as not yet started. It also records linktalent.work as purchased and added to the Vercel project, while DNS and callback/template cutover were still pending at that audit point. Domain purchase or Vercel attachment alone does not prove DNS, HTTPS, OAuth callbacks or Production are live. Verify the current deployment and DNS state before treating the custom domain as operational.

## 9. Technology Summary

| Category | V1.1.0 implementation |
|---|---|
| Frontend / Full-stack framework | Next.js App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Hosting | Vercel |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Authorization | RLS + server-side role / ownership checks |
| AI | DeepSeek API |
| Google email | Gmail API |
| Microsoft email | Microsoft Graph |
| SMTP | Nodemailer |
| Queue | PostgreSQL RPC + lease + Backoff |
| Scheduling entry | Vercel Cron + internal queue endpoint |
| File extraction | PDF Parse / Mammoth / in-memory text parsing |

## 10. Architectural Constraints

The following boundaries are intentional and should be preserved during V1 maintenance:

1. Bulk email modules must not import the AI client.
2. DeepSeek credentials remain server-side only.
3. AI generation must not trigger email sending.
4. All sends require explicit user action.
5. Every email account must be checked for ownership before use.
6. Service-role database access must remain server-only and follow identity / ownership checks.
7. UNKNOWN email outcomes must not be automatically resent.
8. Do not introduce an independent Worker server until actual throughput or scheduling requirements justify it.
9. Do not claim Outlook, independent SMTP, cross-user isolation or Production are verified unless new evidence exists.

## 11. Related Records

- [Product Requirements](PRD.md)
- [Database Schema](DATABASE_SCHEMA.md)
- [API Contract](API_CONTRACT.md)
- [Security Model](SECURITY.md)
- [Deployment Guide](DEPLOYMENT.md)
- [Engineering Chronicle](ENGINEERING_CHRONICLE.md)
- [V1.1.0 Final Audit](V1_1_FINAL_AUDIT.md)
- [V1.1.0 Test Report](V1_1_TEST_REPORT.md)
- [V1.1.0 Release Checklist](V1_1_RELEASE_CHECKLIST.md)

---

**Architecture baseline:** Recruit Mail V1.1.0  
**Document purpose:** Describe the implemented V1 system; future V2.0 concepts belong in separate planning documents.
