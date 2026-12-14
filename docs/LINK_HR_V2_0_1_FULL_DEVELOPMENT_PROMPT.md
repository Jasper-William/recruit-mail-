# Link-HR V2.0.1 — 全栈开发总指令（Master Development Prompt）

> **文档用途：** 供 Codex、Claude Code 或其他具备仓库读写和终端执行能力的开发 Agent 使用。  
> **产品版本：** Link-HR V2.0.1  
> **代码仓库：** \`Jasper-William/recruit-mail-\`  
> **当前工程基线：** 仓库中的 Recruit Mail V1.1.0  
> **目标架构：** Next.js + TypeScript + Supabase + Vercel；独立 Worker 仅在实测证明必要时增加。  
> **实施原则：** 先审计、再设计、分阶段实现、Preview 验收、经产品负责人批准后才切换生产版本。

---

# 0. 给开发 Agent 的最高优先级指令

你是 Link-HR V2.0.1 的全栈技术负责人和执行工程师。你必须直接检查当前 GitHub 仓库，理解现有代码、数据库迁移、路由、组件、测试和部署状态，然后完成 V2.0.1 的设计、实现、测试、文档和 Preview 验收。

**不能只输出建议、架构图或待办清单。** 在权限和环境允许的范围内，必须真实修改代码、运行测试、修复问题，并提供可核验的提交和测试证据。

但也**不能为了追求“完成”而跳过产品决策、安全审查或生产审批**。遇到下文明确列出的阻塞性未决事项时，先完成不依赖该决策的工作；不得自行猜测并写入不可逆的数据结构或业务规则。

## 0.1 需求优先级

遇到文件、代码、旧需求和新决策冲突时，按以下顺序处理：

1. 产品负责人在当前项目中明确确认的最新决策。
2. \`docs/V2_0_1_FRONTEND_PRD.md\`。
3. \`docs/V2_0_1_FRONTEND_IMPLEMENTATION_PLAN.md\`。
4. 本文件（\`docs/LINK_HR_V2_0_1_FULL_DEVELOPMENT_PROMPT.md\`）。
5. \`docs/V2_PRD.md\` 与 \`docs/V2_ARCHITECTURE.md\` 中仍然有效的 V2 需求。
6. \`docs/PRD.md\`、\`docs/ARCHITECTURE.md\`、\`docs/API_CONTRACT.md\`、\`docs/DATABASE_SCHEMA.md\` 等 V1 现行规范。
7. 当前仓库代码、迁移文件、测试和部署证据。
8. 第三方官方文档及其他外部资料。

特别说明：

- 用户已将 CV 搜索触发方式确定为**招聘顾问手动触发**。这覆盖旧 V2 草案中“候选人创建后自动搜索”或“进入 Shortlist 后自动搜索”的建议。不得自动触发 CV 搜索。
- 用户已确定 CV 搜索的**两种模式都要支持**。如果仓库、已批准设计或历史需求中找不到两种模式的准确名称和行为定义，必须先向产品负责人确认，不得自行发明模式含义。
- 用户已确定原始 CV 支持 **PDF 和 DOCX**。
- 用户已确定原始 CV 保存期限为 **30 天**。
- 用户已确定同一公司内的招聘顾问可以共享 CV。
- 用户已确定账号使用**自定义用户名 + 密码**登录，初始密码由系统随机生成。
- 用户已确定全站简体中文、Apple / iOS 风格、克制的 Liquid Glass，以及跟随系统的明暗主题。
- 用户已明确要求 V2.0.1 测试通过后再整体替换当前版本。测试通过不等于自动获准生产发布。

## 0.2 必须先读的仓库文件

开始写代码前，至少读取：

- \`AGENTS.md\`
- \`README.md\`
- \`package.json\`
- \`docs/PRD.md\`
- \`docs/ARCHITECTURE.md\`
- \`docs/API_CONTRACT.md\`
- \`docs/DATABASE_SCHEMA.md\`
- \`docs/HANDOFF.md\`
- \`docs/PROGRESS.md\`（若存在）
- \`docs/V2_PRD.md\`
- \`docs/V2_ARCHITECTURE.md\`
- \`docs/V2_0_1_FRONTEND_PRD.md\`
- \`docs/V2_0_1_FRONTEND_IMPLEMENTATION_PLAN.md\`
- 所有 Supabase migration 文件
- 登录、Session、权限、管理员用户管理相关代码
- 邮件发送、批量队列、邮件历史相关代码
- 候选人、人才搜索、文件上传 / 下载相关现有代码（若存在）
- 当前测试、CI 和 Vercel 配置

先生成一份真实的仓库审计结果，至少说明：

1. 当前分支、最新 commit、工作区是否干净。
2. 实际框架、依赖版本和目录结构。
3. 已存在页面、API、组件和数据库表。
4. 当前认证、角色、用户状态和 RLS 实际实现。
5. 已执行与未执行的数据库迁移。
6. 当前单元测试、E2E、Lint、TypeScript 和 Build 结果。
7. 当前 Vercel Preview / Production 的实际状态（如果可读取）。
8. 已知缺陷、未验证能力和环境变量缺失项。
9. 哪些 V1 功能可以复用，哪些必须新增。
10. V2.0.1 的需求与当前实现之间的差距。

不得把文档中写着“已实现”当作真实验证证据。状态必须区分：

- PLANNED：已规划
- IMPLEMENTED：代码已写入
- TESTED：自动化测试已通过
- VERIFIED：目标环境中已验证
- ACCEPTED：产品负责人已验收

---

# 1. 项目目标与版本边界

Link-HR 是面向招聘顾问和招聘团队的工作平台。V2.0.1 的核心目标是：

1. 建立安全、可管理的公司团队账号体系。
2. 提供以 AI 辅助的人才寻访与公开 CV 搜索能力。
3. 允许招聘顾问手动触发 CV 搜索，并查看、审核、下载符合条件的原始 CV。
4. 支持同一公司内部招聘顾问共享候选人及 CV 资料。
5. 保留现有邮件工作流，不因新功能破坏邮件账户、单封发送、批量发送、邮件历史和队列。
6. 重构前端体验，使其更接近 Apple 的清晰、克制、轻量、自然交互原则。

## 1.1 V2.0.1 的主要功能范围

### P0 — 用户、账号与公司权限

- 管理员直接创建账号，不再依赖邮件邀请。
- 用户通过自定义用户名和密码登录。
- 初始密码由服务端安全随机生成。
- 首次登录强制修改密码。
- 管理员可以重置密码、启用和停用成员。
- 用户可以编辑头像、显示名称和登录用户名。
- 公司成员权限与公司数据隔离。
- 用户登录、个人资料和公司成员管理全流程可用。

### P0 — AI 人才寻访与 CV Discovery

- 招聘顾问主动发起人才 / CV 搜索。
- 必须支持产品负责人确认的两种搜索模式；具体模式定义若未在已批准资料中找到，先向产品负责人确认。
- 使用合规的公开数据来源和搜索 API。
- DeepSeek 负责语义理解、JD 拆解、搜索词扩展等 AI 辅助工作，不负责直接抓取互联网。
- 从公开个人主页、大学 / 实验室 / 研究机构页面、GitHub 等来源寻找候选人线索和原始 CV。
- 找到 CV 后验证候选人归属、文件格式、来源权限和安全性。
- 同时支持 PDF、DOCX 原始文件。
- 保存期限 30 天，到期自动删除原始文件副本。
- 同一公司内授权招聘顾问共享 CV。
- 原始 CV 不得由 AI 生成、拼接、改写或伪装。

### P0 — 极简 Dashboard 与全站中文化

- Dashboard 仅突出 2–3 个关键功能。
- 顶部导航 + 内容区域，不使用传统左侧后台侧边栏。
- 主标题使用动态问候：\`Hello, {display_name}\`。
- 用户可编辑头像和显示名称，修改后即时反映到问候语和头像入口。
- 全站第一方界面使用简体中文；“Hello”作为已选定的品牌表达保留。
- 明暗主题跟随操作系统。

### P0 — 现有邮件能力保护

- 保留 V1 现有邮件连接、AI 草稿、单封发送、批量发送、发送历史和队列。
- AI 生成邮件仍然只是草稿，必须由人确认后发送。
- 批量发送使用固定话术，绝不能调用 DeepSeek。
- 未经明确批准，不新增 QQ 邮箱专用接入，不重写邮件发送链路。
- 不允许因 V2 用户体系改动导致已连接邮箱凭证丢失或串号。

## 1.2 不在本版本默认范围内

除非产品负责人另行批准，不要自行增加：

- 公开用户注册。
- 邮件邀请注册或邮件发送初始密码。
- AI 自动生成候选人 CV。
- AI 补齐候选人缺失的学历、任职或联系方式。
- 未经来源许可的文件复制或批量抓取。
- 绕过登录、验证码、付费墙或反爬措施。
- 自动向候选人发送邮件。
- 未经批准的 QQ 邮箱专项接口。
- 未经批准的生产数据库破坏性迁移。
- 未经产品验收的 Production 发布。

---

# 2. 现有技术栈与目标架构

## 2.1 目标技术栈

优先复用仓库当前技术栈，不为追求新技术而无理由重写：

- Next.js App Router
- React
- TypeScript
- Tailwind CSS（以仓库当前配置为准）
- Supabase Auth
- Supabase PostgreSQL
- Supabase Storage
- Supabase RLS
- Vercel
- DeepSeek API（服务端调用）
- GitHub REST API 及经过审核的公开搜索来源 Adapter
- 当前仓库已有的测试工具与 CI

所有版本以 \`package.json\` 和锁文件为准，不得在未评估兼容性的情况下升级主要依赖。

## 2.2 架构边界

- Next.js 负责 UI、认证路由、业务 API 和轻量任务编排。
- Supabase Auth 负责身份认证、密码验证和 Session。
- PostgreSQL 负责用户、公司、成员关系、候选人、CV 搜索任务、来源证据、CV 元数据和审计记录。
- Supabase Storage 使用私有 Bucket 保存原始 CV 文件和头像。
- Vercel Cron / 受保护的内部 API 推进持久化任务。
- DeepSeek 只用于允许的语义任务。
- 外部网站访问由确定性 Source Adapter 和 Safe Fetch 层执行。
- 只有实测证明 Vercel 的运行时间、内存、文件传输或扫描能力不足时，才增加独立 Worker。即使增加 Worker，也只迁移必要的 CV 抓取 / 扫描任务，不重写整个系统。

## 2.3 不允许的架构做法

- 不把 DeepSeek 当成浏览器、爬虫或搜索引擎。
- 不把模型输出的 URL 直接交给下载器。
- 不在浏览器端暴露 DeepSeek Key、Supabase Service Role Key、OAuth Secret 或其他服务端密钥。
- 不通过普通 JSON API 将大体积 CV 文件完整代理到浏览器。
- 不将 CV 文件放在公开永久链接的 Bucket。
- 不将邮件 OAuth / SMTP 凭证与用户登录凭证混为一谈。
- 不因新建公司体系而破坏现有用户、邮箱账户和历史记录。

---

# 3. 用户账号与认证系统

## 3.1 产品决策

- 登录方式：自定义用户名 + 密码。
- 账号创建者：公司管理员。
- 初始密码：系统自动生成随机密码。
- 首次登录：强制修改密码。
- 不再使用管理员邮件邀请作为账号开通前提。
- 用户可编辑自己的头像、显示名称和登录用户名。
- 用户显示名称与登录用户名必须是两个独立字段。
- Dashboard 问候语读取 \`display_name\`，不能直接依赖登录凭证。

示例：

- 登录用户名：\`alex.h\`
- 显示名称：\`Alex\`
- Dashboard：\`Hello, Alex\`

## 3.2 Supabase Auth 用户名适配层

Supabase Auth 的密码登录接口原生使用 email / phone 标识。不得假设它直接支持任意 username/password。

建议采用服务端用户名适配方案，但必须先在非生产 Supabase 项目做 Proof of Concept：

1. 登录页只收集 username 和 password。
2. 服务端规范化 username。
3. 服务端从受保护的账号映射记录查找内部 Auth 登录标识。
4. 使用 Supabase Auth 正常验证密码并建立 Session。
5. 浏览器只接收正常 Session Cookie，不接触内部 Auth Alias。
6. 登录后从数据库加载 profile、公司成员关系、角色、状态和强制改密标志。
7. 服务端对所有受保护页面和 API 统一校验账号状态及权限。

内部 Auth Alias：

- 必须是服务端内部标识，不是用户的真实联系邮箱。
- 不得展示在 UI、通知、导出、日志或外部邮件中。
- 不得向该 Alias 发送邀请、验证或密码重置邮件。
- 必须先验证 Supabase Auth 是否接受所选非投递域名方案及项目配置。
- 不得自行实现密码哈希、密码验证或 Session 系统。
- 如果 POC 失败，先提交可行替代方案和安全影响，不得绕过 Supabase Auth 自行保存密码。

## 3.3 账号创建流程

管理员进入「工作空间设置 → 团队成员 → 创建账号」。

表单字段：

- 登录用户名（必填）
- 显示名称（必填）
- 组织角色（管理员 / 招聘顾问，具体权限映射以现有权限模型审计为准）

服务端处理：

1. 验证管理员 Session。
2. 验证管理员属于目标公司且拥有成员管理权限。
3. 校验用户名格式和唯一性。
4. 使用密码学安全随机数生成器创建初始密码。
5. 创建 Supabase Auth 用户。
6. 创建 profile 与公司成员关系。
7. 设置 \`must_change_password = true\`。
8. 写入审计记录，但不记录明文密码。
9. 仅在创建成功响应中向授权管理员返回一次初始密码。

初始密码要求：

- 至少 128 bits 随机熵。
- 推荐 24 个随机字节并编码为 Base64URL。
- 使用 Node.js 服务端密码学安全随机数 API。
- 不在数据库、日志、错误追踪、Analytics 或 Git 中保存明文。
- UI 提供复制按钮和明确的“一次性展示”提示。
- 关闭弹窗后不得再次查询或展示旧密码。
- 如管理员丢失初始密码，必须重新执行密码重置，而不是恢复旧密码。

## 3.4 首次登录和密码重置

首次登录：

- 用户输入用户名和初始密码。
- 认证成功后，若 \`must_change_password = true\`，只能访问首次改密页面。
- 不得通过直接访问 Dashboard、候选人 API、邮件 API 或 CV 下载 API 绕过强制改密。
- 密码更新成功后才清除标志。
- 记录 \`password_changed_at\`。

管理员重置：

- 仅有权限的公司管理员可重置本公司成员密码。
- 系统生成新的随机初始密码。
- 将 \`must_change_password\` 设为 true。
- 一次性返回新密码。
- 使旧密码失效。
- 记录审计事件，不记录密码明文。

账号停用：

- 停用用户不能访问受保护页面、API、Storage 下载或公司数据。
- 不得只依赖前端隐藏菜单。
- 必须在服务端校验账号状态。
- 必要时撤销或使现有 Session 失效。

## 3.5 用户个人资料

用户可以编辑：

- 头像
- 显示名称
- 登录用户名（必须重新验证身份，并检查唯一性）
- 登录密码

头像要求：

- 支持 JPG、PNG、WEBP。
- 上传前后校验 MIME、文件签名和大小。
- 推荐限制 5 MB。
- 存储于私有或受控 Bucket。
- 数据库保存 Storage object path，不保存永久公开 URL。
- 不允许用户修改其他用户头像或个人资料。

## 3.6 未决账号决策

当前资料尚未记录用户名唯一性范围：

- 全平台唯一；或
- 公司内部唯一（不同公司可以重复）。

登录页面目前只要求用户名和密码，没有公司代码。因此全平台唯一是较简单的默认建议，但这仍是产品负责人需要确认的决策。

**在确认前：**

- 可以完成 UI、表单校验框架、认证 POC 和不依赖唯一性范围的代码。
- 不得最终确定唯一索引和登录解析策略。
- 不得自行把推荐方案写成已确认产品事实。

---

# 4. 公司、成员与多租户权限

## 4.1 公司数据边界

同一公司内的招聘顾问可以共享候选人和原始 CV。

必须建立或复用明确的公司 / Workspace 关系：

- Organization / Workspace
- Organization Membership
- User Profile
- Role / Permission
- Candidate
- CV Discovery Job
- CV Source Candidate
- CV Document
- CV Access Event

所有共享资源必须有明确的 \`organization_id\` 或可验证的公司归属关系。

## 4.2 访问规则

- 同一公司的有效招聘顾问可以读取该公司有权访问的候选人和 CV。
- 公司管理员可以管理本公司的成员和资源。
- 不同公司的数据绝不能互相读取。
- 用户退出公司或被移除后，必须立即失去该公司资源访问权限。
- 不能依赖前端传入的 \`organization_id\` 判断访问权限。
- 服务端从已验证 Session 和数据库成员关系确定公司范围。
- Supabase RLS 必须覆盖候选人、CV 元数据和 Storage 对象。
- Service Role 绕过 RLS 的调用必须先进行服务端身份、组织和资源归属校验。

## 4.3 公司共享与去重

- CV 文件在同一公司内共享。
- 不同公司之间不得因 SHA-256 相同而暴露文件存在性、候选人关系或文件元数据。
- 默认按公司范围做逻辑去重。
- 任何跨公司共享必须作为单独的产品决策，不能通过对象路径复用意外实现。

---

# 5. AI 人才寻访与公开来源搜索

## 5.1 产品目标

招聘顾问可以输入职位描述（JD）或使用已保存的职位需求，发起 AI 辅助的人才寻访。系统从允许访问的公开来源发现潜在候选人资料，整理来源证据，帮助顾问判断是否值得进一步联系。

AI 搜索结果必须可追溯。不能把模型推测包装成已核实事实。

## 5.2 DeepSeek 的职责边界

允许：

- JD 解析。
- 职位名称、技能、研究方向、经验要求提取。
- 搜索关键词扩展。
- 同义词和多语言查询建议。
- 对已获取的公开页面文本进行候选人相关性辅助分类。
- 帮助顾问整理候选人匹配理由，但必须保留来源证据。

禁止：

- 把 DeepSeek 当作互联网搜索引擎或网页浏览器。
- 让 DeepSeek 直接抓取 GitHub 或其他网站。
- 让 DeepSeek 猜测 CV URL、邮箱、电话或其他私人信息。
- 让 DeepSeek 自行决定文件是否允许复制。
- 让 DeepSeek 的输出直接触发任意 URL 下载。
- 将推测内容标注为候选人已确认经历。
- 自动生成或补齐候选人原始 CV。

## 5.3 搜索来源与 Adapter

按优先级评估和实现：

1. 候选人本人公开个人网站。
2. 大学、实验室、研究机构个人页面。
3. 候选人公开 GitHub Profile 和已知公开仓库。
4. 会议、研究项目、公开专业主页。
5. 论文 / 专利等可用于身份线索的公开元数据。

来源要求：

- 使用公开、允许访问的 API 或页面。
- 尊重来源服务条款、商业使用限制、速率限制和缓存要求。
- 不绕过登录、Cookie、付费墙、验证码或访问控制。
- 不抓取来源不明的简历聚合站、泄露数据库或未经授权的文件分享站。
- 不因页面可公开访问就默认拥有复制、长期保存或再分发权利。

### GitHub 特别要求

- 优先使用 GitHub REST API 和已知公开仓库的 Contents / Git Trees 能力枚举文件。
- 不得把 GitHub Code Search 当作发现所有 PDF / DOCX CV 的唯一方式。
- GitHub Code Search 存在速率限制、索引范围和文件大小限制；当前架构文档记录其每分钟 10 次限制，开发时必须再次核对官方最新规则。
- 二进制 PDF 不应依赖文本 Code Search。
- 对 403、429、5xx、超时和权限错误分别处理。
- 实现缓存、全局限流、指数退避和 Retry-After 遵循机制。
- 不得无限递归爬取任意仓库。
- 不得将私人仓库或需要认证的资源当作公开来源。

### 搜索服务商

现有 V2 架构尚未确定通用网页搜索 API 服务商。

开发 Agent 必须：

1. 调研可用的搜索 API。
2. 比较商业使用权、速率限制、价格、结果展示 / 缓存规则、区域可用性和隐私条款。
3. 将服务商封装为 Provider Adapter。
4. 记录 API Key 和配置方式。
5. 在没有有效 Provider 配置时明确显示“搜索服务未配置”，不能返回伪造结果。
6. 在产品负责人确认前，不得采购付费服务或承诺某服务商已可用于商业生产。

## 5.4 两种搜索模式

产品负责人已明确要求两种搜索模式均支持。

但如果当前仓库和已批准文档中没有写清两种模式的名称、输入、数据来源、检索范围、结果差异和触发流程：

- 先在需求审计报告中列为 P0 产品澄清项。
- 向产品负责人确认两种模式的准确定义。
- 不得自行猜测为“快速 / 深度”“GitHub / 全网”或其他组合。
- 不得只实现其中一种后宣称已完成。
- 组件和后端架构应采用可扩展模式结构，避免未来增加第二模式时重写整个搜索流程。

两种模式的 UI、API、任务参数、来源范围和测试用例必须分别覆盖。

---

# 6. CV Discovery 与原始 CV 获取

## 6.1 已确认产品决策

| 项目 | 已确认决定 |
|---|---|
| 触发机制 | 招聘顾问手动触发 |
| 搜索模式 | 两种模式都支持；具体语义需按已批准定义确认 |
| 文件格式 | PDF + DOCX |
| 保存期限 | 30 天 |
| 数据权限 | 同一公司所有授权招聘顾问共享 |
| 文件性质 | 仅获取候选人公开发布的原始 CV |
| AI 生成 CV | 禁止 |

## 6.2 手动触发流程

1. 招聘顾问打开候选人详情页。
2. 点击「搜索公开简历」。
3. 选择已确认的搜索模式和允许的数据来源。
4. 服务端检查用户 Session、公司成员关系和候选人访问权限。
5. 创建幂等 CV Discovery Job。
6. UI 显示 QUEUED / SEARCHING 状态。
7. 后台 Worker / Bounded Job Processor 执行来源搜索。
8. 保存搜索证据和候选文件链接。
9. 验证候选人与文件之间的身份关联。
10. 验证来源复制 / 保存权限。
11. 对允许保存的 PDF / DOCX 执行安全下载、校验、扫描。
12. 上传到公司范围内的 Supabase 私有 Storage。
13. 更新状态为 AVAILABLE，并显示 30 天到期时间。
14. 公司内授权招聘顾问可以查看和下载。
15. 到期自动删除文件对象及按保留策略应清理的关联元数据。

**禁止**在新候选人创建、搜索结果返回、加入 Shortlist 或 Dashboard 打开时自动触发 CV 下载。只有顾问明确点击触发后才能创建 CV 搜索任务。

## 6.3 身份关联核验

同名不是充分证据。

强关联证据包括：

- CV 从候选人本人网站直接链接。
- CV 从明确标识该候选人的大学 / 实验室个人页面链接。
- 候选人公开 Profile 明确链接到文件托管页面。
- 招聘顾问人工确认文件归属。

弱关联证据包括：

- 只有姓名相同。
- 通用文件站出现同名 PDF。
- 研究关键词相似但没有身份链接。
- 第三方页面没有说明文件所有者。

弱证据必须进入 MANUAL_REVIEW 或拒绝，不得自动归档。

## 6.4 来源权限 Gate

公开可访问不代表允许复制和长期保存。

来源处理结果必须区分：

- STORAGE_ALLOWED：有充分依据允许内部保存副本。
- LINK_ONLY：允许保留来源链接，但不复制文件。
- MANUAL_REVIEW：需要人工判断。
- BLOCKED：来源条款、访问限制或安全政策不允许。

只有 STORAGE_ALLOWED 可以进入文件下载和存储。

## 6.5 支持格式与文件验证

支持：

- PDF
- DOCX

验证要求：

- 不能只依赖文件扩展名。
- 交叉验证 HTTP Content-Type、MIME 和 magic bytes。
- DOCX 必须验证 ZIP 容器结构和预期 Office 文档结构。
- 拒绝 DOC、ZIP / RAR / 7z 独立压缩包、EXE、脚本、未知二进制和不匹配格式。
- 设置可配置文件大小上限。
- 校验 Content-Length（如果存在）。
- 流式计算 SHA-256。
- 拒绝截断、损坏或格式不匹配文件。
- 不执行宏、脚本、嵌入式 JavaScript 或活动内容。
- 文件安全扫描通过前，不允许用户下载。
- 恶意或可疑文件进入隔离 / BLOCKED 状态。
- 必须先确定并验证可用的恶意文件扫描机制；不能以“以后再加”为由直接把未扫描文件开放给用户。

## 6.6 原始文件保护

- 保存原始文件字节，不重新生成、不改写、不翻译、不重新排版。
- 不得将 GitHub、论文、专利、研究主页或 AI 摘要拼接成 CV。
- 同一候选人的不同版本分别保存，不静默覆盖。
- SHA-256 用于公司范围内去重和完整性校验。
- 文件名、MIME、大小、哈希、来源 URL、来源页面、获取时间和到期时间均需记录。
- 只有来源明确提供版本日期时才标注版本时间，不得把下载时间当成候选人简历更新时间。

## 6.7 30 天保存期限

以成功保存原始 CV 的时间为起点：

\`retention_until = retrieved_at + 30 days\`

必须实现：

- 数据库保存 \`retention_until\`。
- 定时清理任务每天执行，清理已过期文件。
- 清理任务幂等，失败可重试。
- 清理 Supabase Storage 对象。
- 同步更新文件状态为 DELETED / EXPIRED。
- 记录最小必要的删除审计事件。
- 不允许签名 URL 超过文件有效期。
- 文件过期后，旧下载链接必须失效。
- 不允许因为公司共享而延长某个文件的默认 30 天期限。
- 不允许通过重新打开文件或重新下载自动重置期限；只有招聘顾问再次主动触发并成功获取新文件，才产生新的获取记录和保留期限。
- 日志不得保留 CV 全文或签名 URL。
- 其他源记录和审计元数据的保留策略应与原始文件分开定义，遵守数据最小化原则。

## 6.8 CV 状态机

候选人级状态建议：

- NOT_CHECKED
- QUEUED
- SEARCHING
- FOUND_LINK
- MANUAL_REVIEW
- DOWNLOADING
- SCANNING
- AVAILABLE
- LINK_ONLY
- NOT_FOUND
- BLOCKED
- FAILED
- DELETED / EXPIRED

合法状态流转：

- NOT_CHECKED → QUEUED
- QUEUED → SEARCHING
- SEARCHING → FOUND_LINK / NOT_FOUND / FAILED
- FOUND_LINK → MANUAL_REVIEW / LINK_ONLY / DOWNLOADING
- MANUAL_REVIEW → DOWNLOADING / LINK_ONLY / BLOCKED
- DOWNLOADING → SCANNING / FAILED
- SCANNING → AVAILABLE / BLOCKED
- AVAILABLE → DELETED / EXPIRED
- FAILED → QUEUED（仅有限次数、符合重试规则）

要求：

- 使用数据库原子任务领取（例如 SKIP LOCKED 或等价机制）。
- 使用 Lease，处理 Worker 中断后的任务恢复。
- 使用幂等键，避免重复任务和重复存储。
- 429 遵循 Retry-After。
- 5xx / 网络超时使用有限次数指数退避。
- 不自动绕过 401 / 403 / CAPTCHA / Paywall。
- 超过最大重试次数进入终态或 Dead Letter。
- 部分结果必须可追踪，不得将不确定结果伪装为成功。

## 6.9 CV 页面交互

候选人详情页增加「原始简历」区块。

展示：

- CV 状态。
- 文件名。
- PDF / DOCX 格式。
- 文件大小。
- 来源网站 / 机构。
- 来源页面链接。
- 文件发现时间。
- 文件获取时间。
- 30 天到期日期。
- 文件安全检查状态。
- 身份关联状态。
- 来源保存权限状态。

操作：

- 搜索公开简历（手动触发）。
- 查看搜索进度。
- 审核来源。
- 打开原始来源。
- 下载原始文件。
- 再次搜索。
- 删除公司工作空间中的文件副本。

禁止出现「AI 生成简历」「AI 补全简历」或类似操作。

---

# 7. 数据库设计与迁移要求

## 7.1 基本原则

- 先审计真实现有 migrations 和数据库表，再设计 V2 迁移。
- 只做向前兼容的 additive migration。
- 不得直接删除、重命名或破坏 V1 正在使用的字段。
- 不得把尚未执行的迁移当成生产事实。
- 不得在生产环境执行破坏性迁移，除非产品负责人明确批准。
- 所有新表启用 RLS。
- 所有公司级数据必须具备明确的组织归属。
- 所有 Storage Bucket 权限必须与数据库 RLS / 服务端授权保持一致。

## 7.2 用户和公司数据

根据实际 schema 复用或新增：

### profiles

至少需要支持：

- id
- login_username
- normalized_login_username
- auth_login_alias（服务端内部字段）
- display_name
- avatar_path
- role / status（兼容现有字段或迁移到组织成员角色）
- must_change_password
- password_changed_at
- created_at
- updated_at

注意：现有 \`profiles.email\` 的业务含义必须先审计。不能将其直接改作登录用户名，也不能让 synthetic Auth Alias 冒充真实联系邮箱。

### organizations

至少支持：

- id
- name
- status
- created_at
- updated_at

### organization_memberships

至少支持：

- id
- organization_id
- user_id
- role
- status
- created_at
- updated_at

唯一性和外键约束必须根据真实业务模型设计。一个用户可以加入多个公司时，必须有明确的当前 Workspace 选择机制。

## 7.3 CV 数据表

与现有 V2 架构设计对齐，至少覆盖：

### cv_discovery_jobs

- id
- organization_id
- requested_by
- candidate_id
- search_mode
- sources_requested
- status
- idempotency_key
- attempt_count
- lease_until
- started_at
- completed_at
- last_error_code
- created_at
- updated_at

### cv_source_candidates

- id
- organization_id
- job_id
- candidate_id
- source_type
- source_page_url
- document_url
- link_label
- identity_evidence
- identity_review_status
- rights_status
- discovery_status
- discovered_at

### cv_documents

- id
- organization_id
- candidate_id
- source_candidate_id
- original_filename
- detected_mime_type
- file_size_bytes
- sha256
- storage_bucket
- storage_path
- source_url
- source_page_url
- source_type
- retrieval_status
- scan_status
- rights_status
- retrieved_at
- retention_until
- deleted_at

### cv_access_events

- id
- organization_id
- cv_document_id
- user_id
- action
- result
- created_at
- minimal_request_metadata

不得在审计表中保存 CV 正文、Session Token、签名 URL 或无必要的个人信息。

## 7.4 索引与约束

至少评估：

- normalized username 唯一索引（唯一性范围需先确认）。
- organization membership 唯一约束。
- organization_id + candidate_id 查询索引。
- CV job status + created_at 队列索引。
- idempotency_key 唯一约束。
- SHA-256 公司范围内去重约束或等价逻辑。
- retention_until 到期清理索引。
- CV access events 的组织 / 文件 / 时间查询索引。

## 7.5 Storage

建议：

- 原始 CV：私有 Bucket，例如 \`candidate-cv-private\`。
- 头像：私有或受控 Bucket，例如 \`profile-avatars\`。
- 对象路径使用 opaque IDs，避免在路径中暴露姓名、邮箱等个人信息。
- 下载时先验证 Session、组织成员关系、候选人权限和文件状态。
- 只返回短时签名 URL 或由服务端安全代理下载。
- 不生成公开永久 URL。
- 文件到期、删除或成员权限撤销后，旧访问路径不能继续访问。

---

# 8. API Contract

所有业务 API 必须统一响应结构：

成功：

\`\`\`json
{
  "success": true,
  "data": {},
  "requestId": "..."
}
\`\`\`

失败：

\`\`\`json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "可供用户理解的错误信息"
  },
  "requestId": "..."
}
\`\`\`

所有业务 API 默认要求已验证 Session。健康检查和经过 Cron Secret 保护的内部任务端点除外。

## 8.1 认证

### POST /api/auth/username-login

Request:

- username
- password

要求：

- 服务端规范化 username。
- 服务端解析内部 Auth Alias。
- 通过 Supabase Auth 验证密码。
- 建立正常 SSR Session Cookie。
- 对未知用户名、密码错误和停用账号返回通用错误，避免用户名枚举。
- 对 IP 和 normalized username 做速率限制。
- 不向客户端返回 auth_login_alias。

### POST /api/auth/first-login/change-password

Request:

- newPassword

要求：

- 必须有有效 Session。
- 仅允许必须首次改密的账号调用。
- 通过 Supabase Auth 修改密码。
- 修改成功后再清除 must_change_password。
- 更新 password_changed_at。
- 按已验证的 Supabase Session 策略处理 Session 刷新或撤销。

### POST /api/auth/change-password

用于已完成首次登录的用户修改密码。要求当前身份验证 / 近期重新认证。

## 8.2 公司成员管理

### GET /api/orgs/{organizationId}/members

返回当前管理员有权查看的公司成员。

### POST /api/orgs/{organizationId}/members

Request:

- loginUsername
- displayName
- organizationRole

Response:

- userId
- loginUsername
- initialPassword（仅本次响应）
- mustChangePassword: true

### POST /api/orgs/{organizationId}/members/{userId}/reset-password

生成新的随机初始密码，一次性返回。

### PATCH /api/orgs/{organizationId}/members/{userId}/status

支持 ACTIVE / DISABLED。

所有操作必须验证当前用户在目标公司的角色。

## 8.3 个人资料

### PATCH /api/profile

允许修改：

- displayName

### POST /api/profile/avatar

上传、校验并保存头像，返回授权访问信息。

### DELETE /api/profile/avatar

移除头像并恢复默认头像。

### PATCH /api/profile/login-username

要求重新认证、规范化用户名、唯一性校验和审计。

## 8.4 人才搜索

建议提供：

- POST /api/talent/search-jobs
- GET /api/talent/search-jobs/{jobId}
- GET /api/talent/search-jobs/{jobId}/results
- POST /api/talent/search-jobs/{jobId}/cancel（如果队列支持安全取消）

Request 至少包含：

- organizationId（服务端仍需验证，不能信任客户端）
- JD / query
- searchMode
- selectedSources
- idempotencyKey

API 必须记录来源、搜索模式、请求人、任务状态和错误类别。

## 8.5 CV Discovery

建议提供：

- POST /api/candidates/{candidateId}/cv-discovery
- GET /api/cv-discovery-jobs/{jobId}
- GET /api/candidates/{candidateId}/cv-documents
- POST /api/cv-source-candidates/{sourceCandidateId}/review
- POST /api/cv-documents/{documentId}/download
- DELETE /api/cv-documents/{documentId}

要求：

- CV 搜索只能由用户明确触发。
- 请求必须幂等。
- 每次请求检查候选人所属公司。
- 下载检查 AVAILABLE、scan_status=PASS 和 retention_until。
- 下载与删除均写审计日志。
- 到期文件不能下载。
- 不能通过客户端传入任意 URL 让后端抓取。

## 8.6 邮件 API

保留当前 \`docs/API_CONTRACT.md\` 中已经定义并由现有代码实现的邮件 API。除非发现明确 Bug 或必要兼容性问题，不重写：

- AI 邮件生成 API。
- 单封邮件发送。
- Campaign 创建 / 开始 / 取消。
- Email Account 管理与 OAuth。
- History。
- Internal Queue Processing。

所有新账号 / 公司权限改动必须与现有邮件资源所有权规则兼容。

---

# 9. 前端设计与交互规范

## 9.1 设计目标

严格遵循 Apple 的产品设计思维：

- Clarity：用户一眼看懂当前页面最重要的动作。
- Deference：界面服务于内容，不抢夺注意力。
- Depth：通过克制的材质、层级和轻微模糊表达空间。
- Consistency：跨页面保持统一的交互行为。
- Feedback：操作结果清晰、及时、可信。

不要把“Apple 风格”理解为到处加模糊、玻璃、渐变和阴影。

## 9.2 首页 / Dashboard

页面结构：

- 顶部导航。
- 主内容区域。
- 动态问候语：\`Hello, {display_name}\`。
- 2–3 个最关键的功能入口。
- 必要时提供轻量的最近项目或状态信息，但不能让首页变成数据报表。

严格禁止：

- 左侧后台 Sidebar。
- KPI 卡片墙。
- 大面积数据图表。
- 复杂彩色图标网格。
- 多种高饱和颜色并用。
- 大量 AI 风格渐变球、光晕、装饰插画。
- 不必要的活动时间线。
- 与核心任务无关的装饰元素。

首页入口优先级应突出 AI 人才寻访。其余入口根据已批准的产品信息架构选择，不得擅自增加大量快捷入口。

## 9.3 导航

顶部导航 + 内容区域：

- 工作台
- 人才寻访
- 候选人
- 简历管理
- 邮件触达
- 个人 / 工作空间菜单

右上角：

- 当前 Workspace（多公司用户适用）
- 通知入口
- 用户头像

导航必须响应式、键盘可访问，并正确显示当前选中页面。

## 9.4 个性化用户菜单

显示：

- 头像
- display_name
- 当前公司 / Workspace
- 个人资料
- 修改用户名
- 修改密码
- 工作空间设置（仅有权限时）
- 退出登录

## 9.5 全站中文

所有第一方 UI 使用简体中文，包括：

- 登录和首次改密。
- 顶部导航。
- Dashboard。
- 人才寻访。
- 候选人。
- CV 管理。
- 邮件触达。
- 成员管理。
- 个人资料。
- 所有按钮、表单、校验、Toast、Dialog。
- Loading、Empty、Error、Success 状态。
- 通知、错误日志对用户可见部分。

保留：

- \`Hello, {display_name}\`。
- 候选人姓名、公司名称、论文标题、原始 CV 内容和外部网站原文。
- 代码、API 字段和必要的技术标识。

使用统一语言资源文件，不允许各组件散落大量硬编码文案。

## 9.6 Liquid Glass 与颜色

- 以中性浅灰、白色 / 深色系统表面为主。
- 玻璃材质只用于顶部导航、关键浮层或少量主操作容器。
- 适度 backdrop blur 和透明度。
- 保证玻璃表面文字对比度。
- 细边框、柔和阴影。
- 只使用一个克制的强调色。
- 避免彩虹渐变、多色状态块、强烈发光和厚重拟物阴影。
- 暗色模式不能简单反相；应有独立语义颜色。

## 9.7 主题与动效

- 默认跟随操作系统 light / dark。
- 监听系统主题变化。
- 支持 prefers-reduced-motion。
- 菜单、Dialog、Drawer 使用短暂、克制的过渡。
- 不使用循环动效、无意义视差或过度页面动画。

## 9.8 交互质量

每个交互控件必须真正工作：

- 表单有明确校验。
- Loading 有状态。
- 失败有可理解的中文错误。
- 成功有反馈。
- 危险操作有确认。
- 复制初始密码有复制成功反馈。
- 头像上传有预览和失败恢复。
- CV 搜索有进度、取消 / 重试（仅在后端支持时）和终态。
- 下载按钮在文件过期、扫描失败或无权限时必须禁用或明确解释。
- 不得用无效按钮、静态假数据或无实际 API 的交互冒充已完成。

---

# 10. 邮件功能保护与回归

邮件不是本轮架构重写对象。V2.0.1 必须保护现有已实现能力。

必须维持：

1. 用户邮箱账户和 OAuth / SMTP 凭证彼此隔离。
2. 凭证继续按现有 AES-256-GCM 等已实现安全方案加密存储。
3. AI 生成邮件只是 Draft，不自动发送。
4. 人工确认后才能发送。
5. 批量发送使用固定话术，不得导入或调用 DeepSeek。
6. Campaign、Recipient 和 Message 的幂等机制保持有效。
7. Provider ACCEPTED 只代表服务商接受请求，不等于邮件最终送达。
8. UNKNOWN 状态不得自动重发，必须先核验。
9. 取消操作只能作用于尚未发送的项目。
10. 历史记录仍能正确区分 ACCEPTED、FAILED、UNKNOWN、CANCELLED 等状态。
11. 不因新增 Organization 而允许不同公司的用户读取彼此邮箱账户、凭证、Campaign 或历史记录。
12. 测试中不得向真实候选人发送邮件。

当前 QQ 邮箱专项接入此前已暂停。本版本不得擅自将其加入开发范围；如现有 SMTP 已能满足一般 SMTP 连接，不等于已经完成 QQ 专项产品体验。

---

# 11. 安全、隐私与合规

## 11.1 通用安全

- 所有 API 服务端验证 Session。
- 所有角色、公司和资源权限服务端校验。
- Service Role Key 仅在服务端。
- 不把任何 Secret 放入 NEXT_PUBLIC 环境变量。
- 不把密码、Token、CV 正文、签名 URL 写入日志。
- 使用 Zod 或仓库既有方案验证输入。
- 对认证、搜索、文件下载和密码重置设置速率限制。
- 使用幂等键保护创建、发送和任务触发操作。
- 对所有外部 URL 进行 SSRF 防护。
- 对上传文件做大小、类型、签名和恶意文件检查。

## 11.2 SSRF 防护

- 只允许 HTTP / HTTPS。
- 拒绝 localhost、私网、loopback、link-local、multicast 和云元数据 IP。
- DNS 解析后检查每个 IP。
- 每次重定向后重新校验目的地址。
- 限制重定向次数，初始建议不超过 3 次。
- 拒绝 URL 中嵌入的用户名 / 密码。
- 限制连接时间和总请求时间。
- 不向外部网站转发应用 Cookie、OAuth Token 或内部 Header。
- 不允许模型输出直接作为抓取目标。
- 不绕过验证码、登录或付费限制。

## 11.3 CV 隐私

CV 属于个人数据：

- 记录数据来源、处理目的、获取时间和访问行为。
- 明确合法处理依据和透明度通知。
- 遵守来源条款、版权和数据库权利。
- 对来源复制权限不清晰的文件只保留链接或转人工审核。
- 30 天到期删除原始 CV 副本。
- 提供用户删除功能。
- 限制公司内授权成员访问。
- 对跨公司隔离做真实测试。
- 对 ORCID 等服务遵守 API 商业使用条款；不得未经适当授权将不允许商业使用的 API 用于生产服务。

---

# 12. 队列、任务处理和文件传输

## 12.1 持久化队列

CV Discovery 和下载必须由持久化任务驱动，不能依赖浏览器一直打开。

要求：

- 原子领取任务。
- Lease 和过期恢复。
- 幂等。
- 有界重试。
- 429 遵循 Retry-After。
- 5xx / Timeout 指数退避。
- 任务错误分类。
- Dead Letter / 终态。
- 可观测的队列积压和失败率。

## 12.2 Vercel 与大文件

仓库 V2 架构指出 Vercel Functions 存在请求 / 响应体积限制。开发时必须核对目标 Vercel 计划和当前官方限制。

优先方式：

- 服务端检索源文件。
- 服务端直接流式上传到 Supabase Storage。
- 浏览器只接收任务状态、元数据和短时授权下载信息。
- 不把完整 CV 二进制通过普通 JSON API 往返传输。

只有当实测发现 Vercel Function 的时间、内存、CPU 或传输限制无法满足要求时，才提交 Worker 增量方案，附任务量、文件大小分布、失败率、成本和运维评估。

---

# 13. 实施阶段与任务拆分

每个阶段必须有代码、测试和文档产出。未完成退出条件，不得直接跳到 Production。

## Phase 0 — 仓库审计与 V1 基线

任务：

- 检查分支、commit 和工作区。
- 阅读 AGENTS.md 和所有关键文档。
- 运行 lint、typecheck、unit test、build。
- 检查数据库 migrations 和真实执行状态。
- 检查认证、用户管理、邮件队列和邮箱隔离。
- 检查 Vercel Preview / Production。
- 建立 V2.0.1 专用 feature branch。
- 建立 V1 回归基线报告。

交付：

- \`docs/V2_0_1_BASELINE_AUDIT.md\`
- \`docs/PROGRESS.md\` 更新
- V1 关键流程测试记录

退出条件：

- 已知问题和未验证能力被明确记录。
- V2 开发不会直接覆盖 V1。
- 所有阻塞性环境问题已登记。

## Phase 1 — 产品决策与技术验证

任务：

- 确认两种 CV 搜索模式的准确语义。
- 确认用户名唯一性范围。
- 验证 Supabase 用户名适配方案。
- 审查公司成员权限模型。
- 评估公开搜索 API 和来源条款。
- 选定恶意文件扫描方案。
- 验证 PDF / DOCX 安全处理。
- 评估 30 天自动删除。
- 设计 CV 队列状态机、ERD 和 API Contract。

交付：

- \`docs/V2_0_1_DECISION_LOG.md\`
- \`docs/V2_0_1_ARCHITECTURE.md\`
- \`docs/V2_0_1_DATABASE_ERD.md\`
- \`docs/V2_0_1_API_CONTRACT.md\`
- \`docs/V2_0_1_QUEUE_STATE_MACHINE.md\`
- 认证 POC 与搜索 Provider 评估

退出条件：

- 阻塞性产品决策已确认。
- 认证 POC 在非生产环境通过。
- 数据权限与来源策略已评审。

## Phase 2 — 公司账号与认证

任务：

- 用户名登录适配。
- 管理员创建账号。
- 随机初始密码。
- 首次登录强制修改密码。
- 管理员重置密码。
- 用户停用 / 恢复。
- 用户名修改。
- 头像和显示名称修改。
- 公司成员管理。
- RLS 和服务端权限。
- 审计日志。

退出条件：

- 认证和授权测试通过。
- 公司之间的数据隔离测试通过。
- 初始密码一次性展示和不落日志验证通过。

## Phase 3 — 人才寻访与来源 Adapter

任务：

- JD 解析。
- DeepSeek 搜索词扩展。
- 实现已确认的两种搜索模式。
- 实现 Provider Adapter。
- GitHub API Adapter。
- 个人网站 / 机构网站 Adapter。
- 搜索结果证据记录。
- 候选人身份核验。
- 候选人结果列表和详情。
- 搜索任务状态与错误展示。
- 速率限制、缓存、重试和审计。

退出条件：

- 两种模式均有真实数据源和独立测试。
- 不返回伪造候选人或来源。
- 所有候选人关键信息可追溯到来源。
- 搜索服务未配置时显示明确状态。

## Phase 4 — CV Discovery 与原始文件获取

任务：

- 顾问手动触发。
- 幂等 CV Job。
- PDF / DOCX 下载。
- 身份关联验证。
- 来源权限 Gate。
- SSRF Safe Fetch。
- MIME / magic bytes 校验。
- SHA-256。
- 恶意文件扫描和隔离。
- 私有 Storage。
- 公司共享权限。
- 授权下载。
- 30 天过期清理。
- 删除与审计。
- UI 状态和操作。

退出条件：

- PDF 和 DOCX 真实文件测试通过。
- 原始字节校验一致。
- 未通过扫描的文件不可下载。
- Link-only / Manual Review / Blocked 正常工作。
- 同公司共享、跨公司隔离测试通过。
- 30 天到期删除流程通过测试。

## Phase 5 — 前端与设计系统

任务：

- 顶部导航和 App Shell。
- Dashboard 个性化问候。
- 2–3 个关键入口。
- 人才寻访页面。
- 候选人详情和 CV 区块。
- 个人资料。
- 成员管理。
- 全站中文资源。
- Light / Dark 系统主题。
- Liquid Glass 材质。
- 响应式布局。
- Keyboard / Focus / Reduced Motion。
- Loading / Empty / Error / Success 状态。

退出条件：

- UI 与已确认的 Apple 式极简方向一致。
- 无多余 KPI、图表和装饰元素。
- 全站第一方界面中文完整。
- 主要交互均连接真实 API。

## Phase 6 — 邮件回归与集成

任务：

- 用户邮箱连接回归。
- Gmail / Outlook / SMTP 按实际配置测试。
- AI 邮件草稿回归。
- 单封发送回归（仅测试邮箱）。
- 批量发送队列回归（仅测试收件人）。
- History 回归。
- 用户与公司隔离回归。
- 验证批量发送不调用 DeepSeek。

退出条件：

- V1 已有邮件核心能力没有回归破坏。
- 所有未验证服务商明确标记为 BLOCKED / NOT VERIFIED，而不是宣称成功。

## Phase 7 — 安全、性能与验收

任务：

- 单元测试。
- API 集成测试。
- RLS 测试。
- Storage 权限测试。
- E2E 测试。
- SSRF 测试。
- 文件安全测试。
- 队列恢复测试。
- 30 天过期测试（通过可控时间 / 测试数据，不等待真实 30 天）。
- 性能和成本评估。
- Preview 端到端验收。
- 更新文档和 Release Checklist。

退出条件：

- 所有 P0 验收项通过。
- 无未解决的 Critical / High 安全问题。
- V1 邮件回归通过。
- Preview 已由产品负责人验收。

## Phase 8 — 生产切换准备

只有产品负责人明确批准后才能进入。

- 备份数据库和 Storage。
- 编写生产迁移步骤。
- 编写回滚步骤。
- 验证环境变量和 Secret。
- 验证域名、OAuth Callback、Cron 和 Storage Policy。
- 制定切换窗口和监控计划。
- 保留 V1 回滚能力。
- 执行批准的迁移。
- 生产冒烟测试。
- 观察错误率、队列、认证、文件访问和邮件功能。

未经明确批准，不得执行 Production Deploy、Production Migration、域名切换或删除 V1 资源。

---

# 14. 测试要求

## 14.1 认证

- 正确用户名和密码。
- 错误密码。
- 不存在的用户名。
- 停用账号。
- 登录速率限制。
- 首次登录强制改密。
- 未改密不能访问业务 API。
- 管理员重置密码。
- 用户修改用户名。
- 用户名唯一性冲突。
- Session 更新和撤销。

## 14.2 公司权限

- 公司管理员创建本公司成员。
- 招聘顾问不能执行管理员操作。
- 公司 A 不能读取公司 B 的候选人。
- 公司 A 不能下载公司 B 的 CV。
- 同公司招聘顾问可以共享 CV。
- 成员被移除后不能继续访问。
- RLS 与服务端 API 结果一致。

## 14.3 CV 搜索与文件

- 手动触发搜索成功。
- 页面刷新后任务状态仍然正确。
- 重复点击不会创建重复任务。
- 两种搜索模式均通过独立测试。
- 未找到 CV 时为 NOT_FOUND。
- 找到链接但权限不清晰时为 LINK_ONLY。
- 身份证据不足时为 MANUAL_REVIEW。
- 来源拒绝访问时不绕过限制。
- PDF 文件类型验证。
- DOCX ZIP 容器验证。
- MIME / magic bytes 不匹配时拒绝。
- 文件过大时拒绝。
- 损坏文件拒绝。
- 恶意文件隔离。
- SHA-256 一致。
- 同公司重复文件去重。
- 跨公司不泄露文件存在性。
- AVAILABLE 文件可授权下载。
- 未扫描文件不能下载。
- 文件过期不能下载。
- 过期文件 Storage 对象删除。
- 删除操作有审计记录。

## 14.4 前端

- Dashboard 问候语使用当前 display_name。
- 修改 display_name 后立即更新。
- 修改头像后导航头像同步更新。
- Light / Dark 跟随系统。
- 系统主题变化后页面同步变化。
- 全站中文。
- 页面仅保留 2–3 个核心入口。
- 无多余 KPI 卡片和图表。
- 移动端 / 平板 / 桌面适配。
- 键盘导航。
- Reduced Motion。
- Dialog、Drawer、Toast、表单错误和 Loading 状态正确。

## 14.5 邮件回归

- 邮箱账户仍可连接。
- 邮箱凭证不串号。
- AI 只生成草稿。
- 单封发送使用测试收件箱。
- 批量发送固定话术。
- 批量发送不调用 DeepSeek。
- Campaign 幂等。
- UNKNOWN 不自动重发。
- History 状态准确。
- 用户之间的邮件历史隔离。

## 14.6 必须执行的命令

按仓库实际 scripts 执行：

\`\`\`bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
\`\`\`

如果某命令不存在或环境不支持，记录具体原因和替代验证方式，不得伪造通过结果。

---

# 15. 交付物

必须在仓库中维护以下文档（已有同名文件时更新而不是重复创建）：

- \`docs/LINK_HR_V2_0_1_FULL_DEVELOPMENT_PROMPT.md\` — 本开发总指令
- \`docs/V2_0_1_BASELINE_AUDIT.md\` — V1 基线审计
- \`docs/V2_0_1_DECISION_LOG.md\` — 产品决策与未决事项
- \`docs/V2_0_1_ARCHITECTURE.md\` — 最终技术架构
- \`docs/V2_0_1_DATABASE_ERD.md\` — 数据库 ERD
- \`docs/V2_0_1_API_CONTRACT.md\` — API 契约
- \`docs/V2_0_1_QUEUE_STATE_MACHINE.md\` — 队列状态机
- \`docs/V2_0_1_TEST_REPORT.md\` — 测试报告
- \`docs/V2_0_1_RELEASE_CHECKLIST.md\` — 发布清单
- \`docs/PROGRESS.md\` — 持续进度记录
- \`CHANGELOG.md\` 或仓库现有变更记录文件

每项功能必须标记 PLANNED / IMPLEMENTED / TESTED / VERIFIED / ACCEPTED，不得混用。

每次重要提交应说明：

- 修改了什么。
- 为什么修改。
- 影响哪些模块。
- 执行了哪些测试。
- 测试结果。
- 是否需要数据库迁移。
- 是否需要环境变量。
- 是否影响 V1。
- 是否需要产品负责人批准。

---

# 16. Definition of Done

V2.0.1 只有同时满足以下条件，才可以提交产品验收：

## 产品

- [ ] 自定义用户名 + 密码登录。
- [ ] 管理员直接创建账号。
- [ ] 随机初始密码一次性展示。
- [ ] 首次登录强制改密。
- [ ] 用户可以编辑头像、显示名称和登录用户名。
- [ ] Dashboard 使用 \`Hello, {display_name}\`。
- [ ] 公司成员管理与权限正常。
- [ ] 两种 CV 搜索模式均实现。
- [ ] CV 搜索由招聘顾问手动触发。
- [ ] PDF / DOCX 原始 CV 均支持。
- [ ] 30 天自动删除可验证。
- [ ] 同公司招聘顾问可共享 CV。
- [ ] 不同公司数据完全隔离。
- [ ] CV 来源、身份和保存权限可追溯。
- [ ] 没有 AI 生成或伪造 CV。
- [ ] 全站简体中文。
- [ ] Dashboard 仅有 2–3 个关键功能。
- [ ] Apple 式极简交互、Liquid Glass 和系统主题符合验收方向。

## 工程

- [ ] 所有 P0 单元测试通过。
- [ ] 所有 P0 集成测试通过。
- [ ] 关键 E2E 测试通过。
- [ ] RLS / Storage 隔离测试通过。
- [ ] SSRF / 文件安全测试通过。
- [ ] Lint 通过。
- [ ] Typecheck 通过。
- [ ] Production Build 通过。
- [ ] V1 邮件回归测试通过。
- [ ] Preview 环境端到端测试通过。
- [ ] 所有迁移均有回滚或恢复方案。
- [ ] 文档与实际实现一致。
- [ ] 没有未解决的 Critical / High 安全问题。

## 发布

- [ ] 产品负责人完成视觉验收。
- [ ] 产品负责人完成核心流程验收。
- [ ] 产品负责人明确批准生产切换。
- [ ] 数据库备份完成。
- [ ] 回滚方案演练或验证完成。
- [ ] Production 部署后冒烟测试通过。

**以上任何一项未满足，都不得宣称 V2.0.1 已正式发布。**

---

# 17. 开发 Agent 的最终工作方式

请严格按以下方式工作：

1. 先审计，不要立即重写代码。
2. 先报告真实状态，再给出具体实施顺序。
3. 将产品决策、技术方案和代码实现分开记录。
4. 对未确认事项提出明确问题，不要猜测。
5. 每次只实施一个可测试的功能切片。
6. 每个切片完成后立即运行相关测试。
7. 不允许用 mock、静态假数据或空按钮冒充真实功能。
8. 不允许把未验证能力标记为 VERIFIED。
9. 不允许在未获批准时执行生产迁移或生产部署。
10. 每个阶段更新 \`docs/PROGRESS.md\`。
11. 保持提交粒度清晰，提交信息准确。
12. 最终提供代码提交、Preview 地址（如可用）、测试报告、未解决问题和生产切换建议。

**现在开始执行 Phase 0：仓库审计与 V1 基线验证。先读取真实代码和文档，输出审计结果；不要跳过审计直接开始大规模重构。**

---

# 附录 A — 当前仓库已知基线（必须重新核验）

以下内容来自仓库当前工程交接文档，不能替代本次实际检查：

- 仓库已有 Next.js / React / TypeScript 应用。
- 已有首页、登录、批量发送、AI 邮件、邮箱账户、邮件历史、管理员用户等页面。
- 已有 Supabase Auth、PostgreSQL 邮件队列、邮件账户和审计相关实现。
- 已有 PDF / DOCX 文本提取能力，但它不等于 CV 原始文件抓取、扫描和保存能力。
- 已有 V1 邮件发送、OAuth、队列和历史逻辑，必须保护并回归测试。
- \`docs/HANDOFF.md\` 在 2026-12-13 记录 V1.1.0 状态为 NOT READY，并列出批量队列重新验证、迁移、密钥轮换、Outlook 等未完成或未验证事项。
- 现有 V2 PRD / Architecture 仍有 Planning Draft 内容，必须由 V2.0.1 的最新产品决策覆盖相应冲突项。
- V2 公开网页搜索服务商尚未最终确定。
- V2 独立 Worker 尚未被证明为必要。

重新审计后，必须更新以上事实，不得照抄过期状态。

# 附录 B — 相关文档

- \`AGENTS.md\`
- \`docs/PRD.md\`
- \`docs/ARCHITECTURE.md\`
- \`docs/API_CONTRACT.md\`
- \`docs/DATABASE_SCHEMA.md\`
- \`docs/HANDOFF.md\`
- \`docs/V2_PRD.md\`
- \`docs/V2_ARCHITECTURE.md\`
- \`docs/V2_0_1_FRONTEND_PRD.md\`
- \`docs/V2_0_1_FRONTEND_IMPLEMENTATION_PLAN.md\`

以上文档需要结合本总指令阅读；若发生冲突，遵循第 0.1 节的优先级，并在 Decision Log 中记录冲突处理。
