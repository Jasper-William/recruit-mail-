# Link-HR V2.0.1 第二阶段：CV Discovery 全链路 + 邮件触达枢纽

> 状态：IMPLEMENTED + TESTED（本地），未推送、未上线、未执行生产迁移。
> 测试：lint PASS、typecheck PASS、单元 20 文件/141 测试 PASS、build PASS、
> E2E 9/9（Supabase 测试替身，含 /mail 未登录守卫与双卡入口）；
> /mail 1440 截图已目视确认双卡并列。
> 负责人决策（2026-12-14）：Exa PoC；每家公司完全独立；独立 ClamAV Worker；
> 候选人 = AI 搜索 + 手动添加 + 导入；原始 CV 仅 PDF/DOCX；30 天删除；
> 未扫描不可下载。追加要求：邮件枢纽页 `/mail`，批量与 AI 点对点并列。

## 本阶段交付

### 数据（迁移 `0008_v2_cv_discovery.sql`，加法式，未执行）

- `talent_searches`：搜索历史（组织、模式、查询、结果数、发起人）。
- `talent_search_results`：结果 + 来源 Gate（`gate_status`
  ALLOWED/REVIEW/BLOCKED、`gate_reason`、`domain`、`file_type`、
  `candidate_id` 防重复建档）。
- `candidate_cvs`：原始 CV（组织/候选人、来源链接、私有存储路径、
  文件名/类型/大小、扫描状态机、扫描详情、`expires_at` 默认 30 天）。
- 私有 Storage bucket `candidate-cvs`（`public=false`，容错创建；
  无 anon/authenticated 策略，直连默认拒绝，只能经服务端签名 URL）。
- 三表 RLS：service_role 全权；authenticated 仅本组织 select。

### 来源 Gate（`lib/v2/cv.ts` 纯逻辑）

- ALLOWED：公开 https 的 PDF/DOCX 直链。
- REVIEW：普通网页 / 未知扩展，需人工确认后才尝试抓取，且抓回的字节
  仍须通过魔数校验。
- BLOCKED：非 https、URL 带账号、localhost/内网域名、IP 直连
  （含十进制/十六进制编码）、登录墙平台（LinkedIn、Boss 直聘、
  猎聘、智联、51job、脉脉、Indeed、Glassdoor 等）并说明原因。

### API

- `POST /api/talent/search`：保存搜索历史与带 Gate 的结果，返回结果
  id/Gate；表未就绪在调用 Exa 前即明确 `503 V2_NOT_READY`（提示迁移
  0008），不假装成功。`GET /api/talent/search`：本组织历史分页。
- `POST /api/talent/results/[id]/candidate`：一键建档
  （`source=AI_SEARCH`，标题推断姓名可由前端 `fullName` 覆盖，
  summary 含来源链接与摘要）；同结果重复建档返回已有候选人；审计。
- `POST /api/talent/results/[id]/save-cv`：ALLOWED 或人工确认 REVIEW
  才抓取。服务端 SSRF 防护：逐跳（重定向）Gate + DNS 解析拦截私网/
  回环/链路本地/云元数据、10MB 上限、20 秒超时、content-type 与
  PDF/DOCX 魔数校验（含 DOCX 解压大小上限）。上传私有 bucket
  （`org/candidate/uuid.ext`）后 ClamAV 扫描并更新状态；
  Storage/ClamAV 未配置时状态如实 `NOT_CONFIGURED`/`ERROR` 且不可
  下载。审计 + 限流。已知残余风险：DNS rebinding 的 TOCTOU 窗口
  （lookup 与 connect 之间）fetch 无法完全钉 IP，靠 https-only、
  逐跳校验、大小/超时上限与「扫描通过才可下载」收敛风险。
- `GET /api/candidates/[id]/cvs`：本组织 CV 列表（不暴露存储路径，
  附下载资格与原因）。
- `POST /api/candidates/[id]/cvs/[cvId]/download`：仅 CLEAN + 未过期
  + 已存储才发 5 分钟签名 URL；组织校验、限流、审计。
- `POST|GET /api/internal/cleanup-cvs`：Bearer `CRON_SECRET`
  （同 process-queue 模式），删除过期存储对象并标记
  DELETED；删除失败标记 EXPIRED 下轮重试；返回计数并审计。
  `vercel.json` 新增每日 cron（03:30 UTC）。

### 扫描状态机与下载资格

`PENDING → SCANNING → CLEAN / INFECTED / ERROR / NOT_CONFIGURED`；
INFECTED/ERROR/QUARANTINED 为隔离态；`EXPIRED → DELETED`。
只有 CLEAN + 未过期 + 有存储路径可下载；未扫描/隔离/过期在 UI 与
API 两层都明确提示原因。

### UI

- AI 寻访：结果 Gate 徽标与原因、姓名可改、一键建档、保存 CV
  （REVIEW 弹确认、BLOCKED 禁用）、搜索历史区块。
- 候选人详情：原始 CV 列表（文件名/来源/扫描状态中文/到期时间），
  下载按钮仅 CLEAN 可用。
- 邮件触达枢纽 `/mail`：两张大卡并列「批量发送」→ `/bulk-send` 与
  「AI 生成邮件（点对点）」→ `/ai-send`（AI 卡带醒目标识，文案说明
  基于 JD/简历生成个性化草稿后手动发送），另加连接邮箱/发送历史
  入口；顶栏「邮件触达」与 Dashboard 邮件卡改链 `/mail`。

## 上线前置（审批后）

1. 非生产 Supabase 先执行迁移 0007、0008，验证 RLS 组织隔离、
   `candidate-cvs` bucket 为私有且无公开策略；生产迁移单独审批+备份。
2. ClamAV Worker 部署（clamd + freshclam，见 `workers/clamav`），
   配置 `CLAMAV_WORKER_URL/TOKEN`；未配置期间 CV 只能保存不能下载。
3. Exa API key + 供应商条款审核（PoC 后再生产使用）；确认搜索结果
   与 CV 保存符合来源站点条款与个人信息合规要求。
4. Vercel 配置 `CRON_SECRET` 后清理 cron 才生效；上线后用真实
   公开 PDF/DOCX 验证抓取→扫描→签名下载→30 天清理全链路。

## 未验证

- 未在真实 Supabase 执行 0008，未验证 Storage 上传/签名 URL。
- ClamAV Worker 未部署，扫描 CLEAN/INFECTED 路径未真实验证。
- Exa 未配置，真实搜索结果落库未验证。
- 以上均需上线前置完成后在非生产环境验证，再报 VERIFIED。
