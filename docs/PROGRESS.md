# Development Progress

Last updated: 2026-12-13 (V1.1.0 finalization audit; see docs/V1_1_FINAL_AUDIT.md). Status vocabulary: NOT_STARTED / IN_PROGRESS /
BLOCKED / IMPLEMENTED / TESTED / VERIFIED / ACCEPTED.
IMPLEMENTED ≠ TESTED ≠ VERIFIED ≠ ACCEPTED.

## Current phase
V2.0 correction round. Phase 0 audit done; Phase 1 (auth/header/activation)
and Phase 2 (queue lease/history) P0 fixes implemented and unit-tested.
Real integrations and visual acceptance remain BLOCKED on external setup.

## Verified facts
- GitHub repo `Jasper-William/recruit-mail-` (private, default branch `main`
  at `d2e137c`), development branch `feature/full-stack-v1`.
- Draft PR #2 open (do not merge without acceptance). Issue #1 is the epic;
  the 22 module issues + P0 bug issues are NOT yet created — creation and
  pushing this round await the owner's approval route (each GitHub write
  needs separate approval). Correction commits are local only so far.
- Vercel project `recruit-mail` created and linked to the repo. No Preview
  deployment yet; one production-target deployment attempt was canceled
  before READY. No domain switched, no env vars set.
- `docs/DESIGN_REFERENCE.png` exists locally (owner-supplied) but is not yet
  in the GitHub repo (binary snapshot limitation). `docs/screenshots/` is
  empty; homepage visual acceptance is BLOCKED, not done.
- Supabase, DeepSeek, Microsoft and Google apps are not provisioned; no real
  Auth/DB/AI/mailbox integration is VERIFIED.

## Completed this round (local commits on feature/full-stack-v1)
- `docs: add product alignment audit` — `docs/PRODUCT_ALIGNMENT_AUDIT.md`
- `fix: protect business pages and load real header state` (P0-01/P0-02):
  server page guard on homepage + all business pages, `/login` redirects
  ACTIVE users, real user/mailbox state in header on every page.
- `fix: activate invited users after verified password setup` (P0-03):
  INVITED users cannot use APIs/pages, callback routes to
  `/auth/set-password`, server-side activation with audit, admin cannot
  directly activate invited accounts.
- `fix: recover stale processing email jobs and complete history`
  (P0-04/P0-05): migration `0002_queue_lease_history.sql` (lease, backoff,
  expired-lease → UNKNOWN, one history row per recipient), drain loop with
  time budget, retry-failed endpoint + UI, daily cron safety net.
- `fix: verify mailbox identity via provider APIs with PKCE` (P1):
  Microsoft identity from Graph `/me` (no unverified ID-token claims),
  Google `email_verified` check, PKCE for both, refresh-token rotation
  persisted encrypted.

## Feature status
| Area | Status |
|---|---|
| Homepage / login / bulk / AI / accounts / history / admin UI | IMPLEMENTED (not screenshot-verified) |
| Page + API auth, activation state machine | IMPLEMENTED, unit TESTED; Supabase flow not VERIFIED |
| DB schema + RLS (0001) / queue lease (0002) | IMPLEMENTED; never executed on real Supabase |
| Bulk queue + history completeness | IMPLEMENTED, unit TESTED; integration not VERIFIED |
| DeepSeek generation | IMPLEMENTED_BUT_NOT_VERIFIED |
| Outlook / Gmail / SMTP | IMPLEMENTED_BUT_NOT_VERIFIED |
| Vercel Preview | NOT_STARTED (project linked only) |
| Production | NOT_STARTED (owner approval required) |

## Latest tests (2026-12-12, this round)
- `npm run lint` — pass (0 errors, 0 warnings)
- `npm run typecheck` — pass
- `npm test` — 6 files, 30 tests passed
- `npm run build` — pass (27 routes)
- Runtime check (production server, no Supabase configured): `GET /`,
  `/bulk-send`, `/ai-send`, `/email-accounts`, `/history`, `/admin/users`
  all return `307` to `/login` (SEC-01); `GET /login` 200;
  `GET /api/history` returns `CONFIG_MISSING` (no mock success);
  `GET /api/health` reports all integrations unconfigured.

## Next actions
1. Push this round to `feature/full-stack-v1`, update PR #2, create issues.
2. Owner: create Supabase test project, run migrations 0001+0002, set env
   vars securely, create first ADMIN, invite a test user.
3. Screenshot acceptance at 1440×900 / 1280×800 / 768 / 390 vs design
   reference; add `docs/DESIGN_REFERENCE.png` to the repo.
4. DeepSeek key + Microsoft/Google OAuth apps; test mailboxes only.
5. Vercel Preview (test env only), then final acceptance. Production only
   on explicit owner approval.


## 2026-12-12 evening update (Phase 3/5/6 partial)
- Issues #3-#30 created (22 modules + 6 P0). Correction code pushed to
  feature/full-stack-v1 as db7d29c; PR #2 updated, still Draft.
- Playwright E2E added with a local Supabase test double (not real
  integration): 4 tests passed, incl. SEC-01 redirects and login->home.
- 25 screenshots captured at 1440x900/1280x800/768x1024/390x844 in
  docs/screenshots/ (local; binary upload to GitHub still blocked).
  Review notes: docs/SCREENSHOT_ACCEPTANCE.md. Mobile brand/tab wrap and
  orb strength fixed, screenshots regenerated.
- Vercel Preview deployment READY from db7d29c:
  https://recruit-mail-9a7f0ntwy-link-bd09.vercel.app
  (target: preview/null). It is behind Vercel Deployment Protection, so
  unauthenticated checks see the Vercel login wall. No env vars set, so
  business features remain unconfigured there.
- lint/typecheck pass; unit tests 30/30 pass.
- Still BLOCKED on owner/external: Supabase test project, DeepSeek key,
  Microsoft/Google OAuth apps, test mailboxes, visual ACCEPTED decision,
  binary upload route for design reference + screenshots, production
  approval.

## 2026-12-12 Supabase test project provisioned
- Owner created Supabase test project and ran migrations 0001+0002 in the
  SQL Editor (owner-confirmed).
- Vercel Preview env vars set (Preview only): NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY (publishable key),
  SUPABASE_SERVICE_ROLE_KEY (secret key), TOKEN_ENCRYPTION_KEY and
  CRON_SECRET (generated, sensitive). No values in repo/chat.
- Next: redeploy Preview, create first ADMIN, verify auth/invite/RLS.
- Owner ran grants migration 0003 and created first ADMIN (ACTIVE);
  real Supabase login on Vercel Preview verified by owner screenshot
  2026-12-12: homepage renders with real user initial and mailbox status.
  Auth is now VERIFIED for admin login; invite/RLS cross-user still pending.
- Stable Preview branch alias set as NEXT_PUBLIC_APP_URL for OAuth/invite
  redirects: recruit-mail-git-feature-full-stack-v1-link-bd09.vercel.app
- DeepSeek real integration VERIFIED 2026-12-12 by owner on Preview:
  JD+resume draft generated, editable, anti-fabrication warnings shown,
  no auto-send. (Resume content not recorded.)
- Outlook OAuth BLOCKED 2026-12-12: owner personal Outlook account has no
  Microsoft tenant and no foreign bank card for Azure free signup.
  Code remains IMPLEMENTED_BUT_NOT_VERIFIED; revisit with a company
  tenant or other approved route. Proceeding with Gmail + SMTP first.
- Gmail OAuth VERIFIED (connect) 2026-12-12 by owner on Preview:
  mailbox connected as default sender. Real send test next.
  Note: client secret was exposed in an owner screenshot; rotate after
  send verification.
- Gmail real send VERIFIED 2026-12-12 by owner: AI draft sent via
  connected Gmail to owner's own Outlook mailbox, received; history
  checked by owner. Core chain login -> AI draft -> Gmail send ->
  history is now VERIFIED on Preview.

## 2026-12-12 night improvement round (local commits, not pushed/deployed)
Status below is IMPLEMENTED + unit TESTED only unless stated otherwise.
Nothing in this round is VERIFIED on Preview yet.
- XLSX recipient import (`b2d3594`): bulk page accepts .xlsx and .csv
  (2MB cap, 10000-row cap), finds email/邮箱 column or first column,
  reuses dedupe/valid/invalid accounting. Parser: `read-excel-file`
  (MIT, actively maintained, much smaller than exceljs), dynamically
  imported so it stays out of the initial bundle (separate ~84KB chunk
  in build output). Row-parsing unit tests added. Real .xlsx file
  verification still pending owner test.
- DB-backed AI rate limit (`656adb2`): migration
  `0004_ai_rate_limit.sql` (ai_generation_events, RLS on, no client
  grants/policies, atomic claim_ai_generation RPC with advisory lock).
  Server claims a slot per generation, 429 over the hourly limit.
  IMPORTANT: migration 0004 has NOT been run on the real Supabase
  project yet; code safely falls back to the in-process limiter on any
  DB error so Preview AI generation keeps working. Owner action: run
  migration 0004 in Supabase SQL Editor, then re-test generation.
- Security hardening (`dbb491c`): CSP + X-Content-Type-Options +
  X-Frame-Options DENY + Referrer-Policy + Permissions-Policy on all
  routes, X-Powered-By removed; verified in local production server
  response headers. Upload validation strengthened: empty/oversized,
  binary-disguised-as-txt, fake PDF/DOCX structure, DOCX zip-expansion
  cap (20MB uncompressed), parser errors return 400, per-user extract
  rate limit, content-length precheck.
- History/bulk detail (`68d1af9`): shared Chinese status labels
  (ACCEPTED = 服务商已接受, never "delivered"), error-code hints,
  created vs accepted times in history, campaign status label,
  attempt count / last attempt / failure reason in bulk task detail.
  No new tracking fields.
- Performance (`277f934`, `cbb8590`): functions were running in iad1
  (US East) while users are in China and Supabase is in Singapore or
  Tokyo (exact region unconfirmed); `vercel.json` now pins
  `regions: ["sin1"]` — NOT deployed yet, verify region + latency
  after next deployment, remove if Hobby plan rejects it, consider
  hnd1 if Supabase turns out to be Tokyo. Session profile is
  request-cached (admin page no longer double-looks-up auth), profile
  + mailbox queries run in parallel, campaign-create and single-send
  independent lookups run in parallel, business pages have a loading
  skeleton (homepage keeps its 307 login redirect).
- Admin invite completeness (`9b9da02`): resend-invite endpoint +
  button for INVITED users (admin-only, audited, rate-limited),
  INVITED shown as 已邀请（待激活）. Invite redirectTo already used
  NEXT_PUBLIC_APP_URL + /auth/callback. Supabase dashboard config
  (Site URL / Redirect URLs / disable public sign-ups / custom SMTP
  for auth mail) documented in docs/DEPLOYMENT.md; real invite email
  delivery + activation NOT VERIFIED yet.
- Full verification 2026-12-12 night: lint pass, typecheck pass,
  unit tests 10 files / 62 passed, build pass (incl. new
  /api/admin/users/resend-invite route), local production server:
  /login 200 with security headers, / 307 -> /login.
- Formal invite accept page (owner-requested): /auth/set-password is now
  a branded invite page (logo, 你被邀请加入 Recruit Mail, invited email
  from server profile, product intro, 3 steps, password rules, loading +
  success state, mobile-safe); invalid/expired invite links land on
  /auth/invite-invalid (generic, no account-existence leak, resend
  guidance + login entry) instead of silently bouncing to /login.
  Chinese invite email template prepared in docs/EMAIL_TEMPLATES.md;
  custom SMTP steps in docs/DEPLOYMENT.md. IMPLEMENTED + unit TESTED
  (68 tests); Supabase template/SMTP config and real invite activation
  NOT VERIFIED yet.
- Invite email template updated to owner copy "欢迎加入 Link-HR 工作台
  V1.0 / 祝您工作顺利 — Josiah · Calloway" with page-like table layout,
  inline styles only, no external assets; invite accept page echoes the
  welcome line. Template paste + custom SMTP in Supabase still pending,
  NOT VERIFIED.
- Resend invite email_exists fallback IMPLEMENTED/TESTED 2026-12-13:
  real Supabase log showed inviteUserByEmail 422 email_exists on resend;
  route now falls back to generateLink + admin's connected mailbox send,
  link only in email body. Awaiting Preview deploy + real resend verify.
- Resend invite HTML UI IMPLEMENTED/TESTED 2026-12-13: owner feedback
  resent invite was plain text. SendEmailInput gained optional html;
  Gmail sends multipart/alternative (base64 text+html), Outlook Graph
  HTML contentType, SMTP nodemailer html; no-html paths unchanged.
  Invite template extracted to lib/email/invite-template.ts mirroring
  docs/EMAIL_TEMPLATES.md (logo ${appUrl}/api/logo, escaped link);
  resend route sends text + html. lint/typecheck pass, unit tests
  12 files / 76 passed, build pass. Awaiting push/deploy + real resend
  verify in mailbox.
- Resend invite confirm-link IMPLEMENTED/TESTED 2026-12-13: owner feedback
  resent link opened slowly and showed invalid/expired (mailbox scanner
  likely prefetched the one-time action_link). Resend route now emails
  our own /auth/confirm?token_hash=<hashed_token>&type=magiclink link
  (action_link fallback); confirm page server-renders the formal invite
  card with instant skeleton and verifies via verifyOtp only on explicit
  「开始使用」 click, then /auth/set-password; invalid/expired shows the
  formal failure state. lint/typecheck pass, unit tests 13 files / 80
  passed, build pass (incl. /auth/confirm). Awaiting push/deploy + real
  resend verify.
- Invite email Gmail button fix IMPLEMENTED/TESTED 2026-12-13: QQ mailbox
  invite flow verified by owner; Gmail button click did nothing. Invite
  HTML button now target="_blank" rel="noopener" with a fallback row
  「按钮打不开？复制链接到浏览器打开：」 + full clickable break-all link
  below; docs/EMAIL_TEMPLATES.md Supabase template synced (href/text
  {{ .ConfirmationURL }}). lint/typecheck pass, unit tests 13 files / 81
  passed, build pass. Awaiting push/deploy + Gmail real-click verify;
  owner must re-paste Supabase template for first-invite emails.

- V1.1.0 finalization audit 2026-12-13: lint/typecheck pass, unit tests
  14 files / 85 passed, build pass (31 routes), Playwright E2E 4/4 after
  CSP connect-src fix for configured Supabase origin (88fb512).
  Real-environment: Preview READY sin1, invite QQ+Gmail VERIFIED,
  Gmail single/DeepSeek/admin login VERIFIED; bulk queue real send
  initially FAILED (campaign stuck PROCESSING/QUEUED, worker never
  claimed) — root cause: migration 0002 never granted execute on
  claim_email_recipients to service_role. Fixed by self-healing drain
  b251bfb (deployed to Preview) + migration 0005_claim_grant.sql
  (1a77e6d) executed by owner on the test database. Re-verified
  2026-12-13: 2-recipient campaign (QQ + Outlook) completed, provider
  accepted 2, owner confirmed independent receipt + history. Bulk
  sending VERIFIED, P0 closed. Owner decisions 2026-12-13: visual
  ACCEPTED; Outlook BLOCKED and interim Gmail SMTP sender accepted
  for V1.1.0 delivery; exposed Google client secret not rotated
  (accepted risk, rotate before formal external sales); migration
  0004 executed and AI generation re-tested passed; domain
  linktalent.work purchased and added to Vercel bound to
  feature/full-stack-v1, owner DNS in progress. Release status:
  READY WITH ACCEPTED RISKS. Remaining: DNS effective -> switch
  callbacks/template to domain -> update PR #2 -> owner approves
  merge/production (docs/V1_1_RELEASE_CHECKLIST.md).

- 2026-12-14 docs sync: added docs/PROJECT_OVERVIEW.md as the single
  entry point (product, current status, frontend/UI, backend APIs,
  data/queue, security, env var names, dev/test/deploy, limits, next
  steps); README rewritten as index; ARCHITECTURE/API_CONTRACT/
  DATABASE_SCHEMA/SECURITY/DEPLOYMENT/TEST_PLAN/SCREENSHOT_ACCEPTANCE
  stale status corrected; RISKS/HANDOFF rewritten to current state
  (production live, READY WITH ACCEPTED RISKS, invite-delivery issue
  open); historical audit docs bannered as evidence only.
- 2026-12-14 admin dashboard: owner approved restrained /admin home
  (overview, mailbox connection status, invite status with resend +
  copy-invite-link fallback, queue status + recent anomalies, AI usage,
  system config status, shortcuts). Admin-only, real DB counts only,
  copy-link audited/rate-limited and never logged. IMPLEMENTED + TESTED
  locally (lint/typecheck pass, 92 unit tests, build pass, E2E 5/5 with
  test double); not pushed/deployed, real-environment verification and
  owner visual acceptance pending.

## 2026-12-14 管理后台第一批（IMPLEMENTED + TESTED，未上线）
- /admin/history 全局发送记录：用户/状态/日期筛选、收件人搜索、分页、CSV 导出（Excel 可打开，公式注入防护），查看与导出均审计。
- /admin/users/[id] 用户详情：基本信息、邮箱连接、发送/AI 用量、最近发送与相关审计、邀请/停用/恢复复用现有逻辑。
- /admin/audit 操作审计：操作类型/操作人筛选分页，中文标签。
- /admin 首页新增近 7/30 天发送与 AI 趋势（CSS 柱状，上海时区）与失败原因分布；后台导航统一（概览/发送记录/用户/审计）。
- 全部仅管理员、真实查库、不展示正文/凭证。lint/typecheck PASS，单元 16 文件/99 测试 PASS，build PASS，E2E 6/6（测试替身）。待负责人审批上线后真实数据验证。

## 2026-12-14 管理后台第二批（IMPLEMENTED + TESTED，未上线）
- 发送限额设置 /admin/settings：app_settings 表（迁移 0006），每人每日批量上限（上海自然日）+ AI 每小时上限，后台可调；批量创建/AI 生成强制执行；迁移未执行时回退 env 默认值不报错，保存返回明确提示。
- 勿扰名单 /admin/suppression：增删查、粘贴多行批量导入、审计。
- 系统公告 /admin/announcements：发布/停用/删除，登录用户首页可见（迁移 0006 announcements 表，未执行时首页不展示不报错）。
- 邀请管理 /admin/invites：批量邀请（≤50，逐个结果）、待激活列表、邀请记录。
- Outlook 未配置时点击「连接 Outlook」只显示「功能正在开发中...」不跳转；服务端 microsoft oauth start 未配置时重定向回邮箱页显示同一提示，不再返回乱码报错。
- 测试：lint/typecheck PASS，单元 17 文件/107 测试全过，build PASS，E2E 7/7（Supabase 测试替身）。
- 待办：负责人 Supabase 执行迁移 0006 后限额保存与公告才完全生效；真实数据验证与视觉 ACCEPTED 待上线后。

## 2026-12-14 管理后台第三批（IMPLEMENTED + TESTED，未上线）
- 队列任务管理 /admin/queue：批次列表（用户/主题/总数/各状态计数/创建时间）、展开收件人详情（前 200）、取消未发送（仅 PENDING/QUEUED）、重试失败（仅 FAILED，UNKNOWN 不自动重发），管理员操作审计。
- 邮箱健康巡检（概览区块）：授权失效/异常、Gmail 连接满 5 天起的过期推断提醒（注明按连接时间推断、Google 测试状态约 7 天）、已激活未连接用户提醒；SMTP 不按年龄误报。
- 数据导出 /admin/exports：用户列表/发送历史/审计日志 CSV（Excel 可打开、公式注入防护、上限 5000 行），管理员专属、导出审计，不含正文/凭证。
- 异常提醒与最近账号活动（概览区块）：UNKNOWN、失败激增（今日 vs 昨日）、授权失效提醒卡片；无独立登录记录表，如实说明并展示审计中的激活/邀请/邮箱连接事件，不编造登录记录。
- 测试：lint/typecheck PASS，单元 18 文件/114 测试全过，build PASS，E2E 8/8（Supabase 测试替身）。真实数据验证与视觉 ACCEPTED 待上线后。

## 2026-12-14 V2.0.1 第一阶段

- 组织/用户名账号/强制改密、Dashboard 三入口、候选人库、Exa PoC 接口、ClamAV Worker 接口与骨架、迁移 0007（未执行生产）。详见 docs/V2_0_1_PHASE1.md。状态 IMPLEMENTED + TESTED，未推送未上线。

## 2026-12-14 V2.0.1 第二阶段 CV Discovery + 邮件枢纽

- 迁移 0008（未执行）：talent_searches/talent_search_results（来源 Gate）/candidate_cvs（扫描状态机、30 天到期）、私有 bucket candidate-cvs、组织隔离 RLS。
- Gate（https PDF/DOCX 直链 ALLOWED、网页/未知 REVIEW 人工确认、登录墙/内网/IP BLOCKED）、魔数校验、SSRF 防护抓取（逐跳 DNS 私网拦截、10MB、超时）、私有存储 + ClamAV 扫描状态、未配置如实 NOT_CONFIGURED 不可下载、签名 URL 下载（仅 CLEAN）、30 天清理 cron、一键建档防重复、搜索历史。
- 邮件触达枢纽 /mail：批量发送与 AI 生成邮件（点对点）双卡并列，顶栏与 Dashboard 改链 /mail。
- 详见 docs/V2_0_1_PHASE2.md。lint/typecheck PASS，单元 20 文件/141 测试 PASS，build PASS，E2E 9/9；/mail 1440 截图目视确认。状态 IMPLEMENTED + TESTED，未推送未上线；真实 Supabase/Storage/ClamAV/Exa 未验证。

## 2026-12-14 本人账号管理（个人设置）
- /settings 个人设置页（头像菜单「个人设置」入口）：自定义显示名字、头像上传/移除（PNG/JPG/WebP、魔数校验、≤512KB，存 profiles.avatar_url 数据 URL，顶栏与菜单同步显示）、修改密码（验旧密码）、查看用户名/角色/所属公司/发件邮箱状态。
- API：PATCH /api/profile、POST|DELETE /api/profile/avatar、POST /api/profile/password，均 requireUser 会话身份，改名/改头像/改密码审计；迁移 0009 加法 avatar_url（未执行，头像保存前需先执行，API 未就绪时明确提示）。
- 测试：lint/typecheck PASS，单元 21 文件/145 测试 PASS，build PASS，E2E 10/10（Supabase 测试替身）；settings 1440 截图目视确认。状态 IMPLEMENTED + TESTED，未推送未上线；真实 Supabase 头像保存/改密未验证。

## 2026-12-14 Phase 0–4 全面检查 + Phase 5/6/7（IMPLEMENTED + TESTED，未推送未上线）
- 全面检查（代码/测试/文档/路由/权限/迁移）：无 P0；P1 12 项修复
  （SSRF 尾点绕过/IPv6 私网漏检/非 443 端口、SMTP 守卫统一强校验、
  candidate_cvs RLS 泄露 storage_path 新增迁移 0010、勿扰 fail-closed、
  过期 CLEAN CV 不复用、建号回滚、邮箱连接假成功、搜索过滤注入、
  分页 NaN、改密限流、cron 常量时间比较、队列聚合优化）。
- Phase 5 前端：全站中文标签清理、跟随系统明暗主题全站可读、
  移动端主导航、aria-label/焦点/对比/alt 基础；62 张明/暗×390/768/1440
  截图存 ~/workspace/your_files/v2-preview/phase5/，横向溢出全 0。
- Phase 6 邮件回归：新增行为级 mock 测试（Gmail/Outlook 分类、DeepSeek
  未配置/错误、队列不变量、隔离）；真实邮件验证状态不变，本轮未发真实邮件。
- Phase 7 安全：RLS/Storage/SSRF/上传/队列/过期删除审查与矩阵测试。
- 证据：lint/typecheck PASS，单元 25 文件/186 PASS，build PASS（75 路由），
  E2E 12/12（测试替身）。详见 docs/V2_0_1_PHASE567.md（含 Phase 8 前置清单）。

## 2026-12-14 后台用户名建号 UI（紧急修复）
- /admin/users 新增「创建用户名账号」主表单（用户名/显示名/角色），接 /api/admin/accounts；初始密码一次性展示、可复制、关闭前确认且关闭后清空不再显示；邮箱邀请保留为「旧方式」次要区块。用户列表优先显示 username（GET 含 username，迁移 0007 未执行时回退旧查询）。
- 测试：lint/typecheck PASS，单元 26 文件/191 PASS（新增 5），build PASS，E2E 13/13（新增建号全流程，API 路由拦截+Supabase 测试替身）；1440 截图目视确认。状态 IMPLEMENTED + TESTED，单独 commit 未推送；真实 Supabase 建号待上线后验证。

## 2026-12-14 全功能检查前台缺口修复（7 项）
- 候选人详情「用 AI 起草」带 candidateEmail/candidateName searchParams 到 /ai-send 预填（可编辑、不自动生成/发送）；/auth/change-password 页面守卫（未登录→登录、停用→登录停用提示、INVITED→激活页、非 must_change→/settings#change-password）+ API 校验 must_change_password 否则 403（非 ACTIVE 亦 403）；登录 ?disabled=1 显示停用提示。
- 候选人添加表单补 phone/location/summary，详情可编辑 summary/当前职位/当前公司（PATCH 空值归一为 null）；历史页补开始/结束日期筛选（本地整天范围转 dateFrom/dateTo，含清除与范围校验）；AI 页邮箱加载失败明确报错+重试、不再误报「暂无可用邮箱」（含加载中状态）；设置页发件邮箱加「去管理」链接，失效邮箱行加「重新连接」（Gmail 授权流；Outlook 行与入口仍显示「功能正在开发中...」，负责人要求保留）。
- 测试：lint/typecheck PASS，单元 27 文件/203 PASS（新增 frontend-gaps 12），build PASS，E2E 20/20（新增 7：停用提示、改密重定向、详情编辑+AI 预填、添加表单字段、历史日期参数、AI 邮箱加载失败、失效邮箱重连；截图用例因并行负载超时放宽至 240s，截图文件未纳入提交）。状态 IMPLEMENTED + TESTED，单独 commit 未推送未上线；真实 Supabase/邮箱验证待上线后。

## 2026-12-14 删除用户名全平台查重（IMPLEMENTED + TESTED，未推送未上线）
- 负责人要求删除「用户名全平台唯一查重」：建号不再因同名被拒，后台文案改「用户名可以重复，同名账号靠各自的密码区分登录」。
- 方案：新账号合成 auth 邮箱带随机后缀（username.<16hex>@域名）保证 Supabase Auth 身份唯一；新增服务端登录 POST /api/auth/login，用户名登录时查同名候选（上限 20、限流 30 次/15 分钟/IP+标识）逐个验密，匹配账号建会话；同密码多账号时优先 ACTIVE、再最早创建，确定性选择。邮箱标识仍直登，老合成邮箱账号兼容。
- 迁移 0011_duplicate_usernames.sql：drop profiles_username_unique，建非唯一查询索引；未执行前同名建号仍被旧索引拦截，API 明确提示先执行 0011。
- 测试：lint/typecheck PASS，单元 27 文件/197 PASS（新增 duplicate-usernames 6），build PASS（含 /api/auth/login），E2E auth-and-pages 13/13（独立端口、Supabase 测试替身；截图 spec 首轮通过）。真实 Supabase 同名建号/登录待迁移 0011 + 部署后验证。

## 2026-12-14 管理员批量建顾问账号（IMPLEMENTED + TESTED，未推送）
- /admin/users 新增「批量创建顾问账号」：预置 13 人名单（Amy/Jack/Susan/Ella/Lily/Walter/Roya/Jane/Ivy/Robin/Ethan/May/Tracy）可勾选/改名/改角色/加行，一键批量创建，逐个结果（成功/已存在跳过/失败原因），可重复执行。
- 规则（负责人指定）：用户名=英文名小写，初始密码=英文名首字母大写其余小写+LinkHR（如 AmyLinkHR），服务端派生、不接受客户端密码；批量账号 must_change_password=false 不强制改密（负责人决定），UI 提醒密码可预测、建议私下发放并自行改密。单建账号仍随机密码+强制改密。
- 服务端 POST /api/admin/accounts/batch：管理员守卫、限流 5 次/小时/管理员、单次 ≤50、名单内重复与非法名跳过不中断、同组织已有用户名跳过、逐个审计 V2_ACCOUNT_CREATED(batch) + 汇总 V2_ACCOUNTS_BATCH_CREATED，审计不含密码。建号逻辑抽 lib/v2/create-account.ts 与单建共用。
- 测试：lint/typecheck PASS，单元 29 文件/214 PASS（新增 batch-accounts 5），build PASS，E2E 22/22（新增批量建号结果展示，API 拦截+测试替身）。真实 Supabase 批量建号待上线后验证。
