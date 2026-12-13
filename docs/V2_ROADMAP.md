# Recruit Mail V2.0 — Product & Engineering Roadmap

### V2.0 产品与工程规划书

> From email productivity to evidence-based talent discovery.  
> 从招聘邮件效率工具，走向基于公开证据的人才发现与智能寻访平台。

| Planning field | Status |
|---|---|
| Product | Recruit Mail |
| Target generation | V2.0 |
| Document status | Planning Draft |
| Implementation status | Not started / Not authorized by this document |
| AI strategy | DeepSeek only |
| Infrastructure strategy | Vercel + Supabase; add an independent Worker only when justified |
| V1 baseline | V1.1.0 |
| Product direction | Vertical-first talent sourcing, with a path to broader role coverage |

---

## 00. Purpose and Planning Boundary

本文件用于定义 Recruit Mail V2.0 的产品方向、能力边界、候选模块、技术原则、开发阶段和验收标准。

**这是一份规划文件，不是开工指令。**

V1.1.0 已被产品负责人宣布为第一代产品线的最终开发版本。V1 后续只进行必要的 Bug 修复、安全维护和发布维护。V2.0 必须作为独立版本进行需求确认、技术设计和分阶段施工。

本文件中的功能均属于规划目标，除非后续实现并经过验收，否则不得描述为已经上线或已经具备的能力。

### Confirmed strategic constraints

以下两项技术策略已由产品负责人明确确定：

1. **AI Strategy: DeepSeek only.** V2.0 的大模型能力统一通过 DeepSeek 提供；暂不引入第二家模型 API 供应商。
2. **Infrastructure Strategy: Vercel + Supabase.** 继续使用 Vercel + Supabase 作为默认基础设施。只有在任务吞吐、执行时长、调度频率或可靠性需求明确超过现有平台能力时，才评估增加独立 Worker 服务器。

不得因为规划了多源检索，就提前引入不必要的微服务、独立服务器或复杂消息中间件。

### Open product decision

当前建议采用 **A 起步、B 扩展**：

- 初期优先服务机器人、具身智能、AI、自动驾驶等技术密集型招聘场景。
- 在数据源、人才画像和匹配能力成熟后，再逐步扩展到其他技术岗位。
- 暂不将产品扩张为覆盖完整招聘全流程的 ATS / HRIS。

该方向是建议方案，仍需产品负责人最终确认。

---

# 01. Product Vision

## 1.1 From V1 to V2

### V1.1.0 — Intelligent Email Workspace

V1 解决招聘顾问如何更高效地联系候选人：

- 固定话术批量发送。
- 基于 JD / Resume 的 AI 个性化邮件草稿。
- 邮箱账户管理。
- 邮件发送历史。
- 管理员邀请制账号体系。

### V2.0 — AI-Powered Talent Discovery & Sourcing

V2 进一步解决招聘顾问如何发现值得联系的人才：

- 从岗位需求中提取人才搜索策略。
- 从 GitHub、学术论文、专利等公开渠道发现潜在人才。
- 将不同来源的信息整理为可追溯的人才画像。
- 使用 AI 辅助分析候选人与岗位的匹配程度。
- 将经过人工审核的候选人带入 Outreach 工作流。
- 复用 V1 已有的邮件发送能力，并把触达记录关联到人才和岗位。

## 1.2 Product Definition

**Recruit Mail V2.0 is an AI-powered talent discovery and sourcing workspace for recruitment professionals.**

Recruit Mail V2.0 是面向招聘专业人士的 AI 人才发现与智能寻访工作台，利用公开、可合法访问的数据源，帮助招聘顾问发现、理解、评估并联系潜在人才。

## 1.3 Product North Star

核心工作流：

**Job Requirement → Search Strategy → Public-source Discovery → Candidate Identity Verification → Original CV Discovery & Retrieval (when available and permitted) → Evidence-based Talent Profile → Human Review → Candidate Shortlist → Personalized Outreach → Activity History**

V2 的价值不在于“AI 自动给候选人打分”，而在于缩短从岗位需求到一份有证据支持的候选人名单之间的时间。

---

# 02. Target Users and Initial Market

## 2.1 Primary Users

- 技术招聘顾问。
- 猎头顾问。
- 专注机器人、具身智能、AI、自动驾驶等领域的寻访人员。
- 需要从学术研究和技术社区寻找人才的招聘团队。

## 2.2 Initial Vertical

建议第一阶段聚焦技术密集型岗位，例如：

- Robotics / Embodied AI。
- Robot Learning / Manipulation。
- Computer Vision / Perception。
- Autonomous Driving。
- Machine Learning / Deep Learning。
- AI Infrastructure / Systems。
- Research Scientist / Applied Scientist。

垂直切入的目的是先建立高质量的领域词汇、搜索策略和证据解释能力，而不是永久限制产品只能服务这些岗位。

## 2.3 Non-goals

V2.0 初期不以以下事项为目标：

- 构建完整 ATS。
- 替代企业 HRIS 或人事管理系统。
- 未经授权抓取登录后、付费墙或受访问控制的数据。
- 自动向候选人发送未经人工审核的消息。
- 仅凭姓名相同就自动合并不同平台的人物身份。
- 将模型生成的推断包装成已核实事实。
- 为追求覆盖率而无限制采集、长期保存个人数据。

---

# 03. V2 Core Capability Map

## 3.1 Job Intelligence — 岗位智能分析

输入：用户粘贴或上传 Job Description。

DeepSeek 辅助提取：

- 岗位名称与职级。
- 必须条件与加分条件。
- 技术栈和工具链。
- 研究方向与技术主题。
- 项目经验和应用场景。
- 学历、行业或地域要求（仅在 JD 明确提供时）。
- 同义词、相关技术词和可扩展搜索词。
- 可用于 GitHub、论文和专利检索的查询策略。

输出：结构化 Job Profile 与 Talent Search Strategy。

要求：

- 保留原始 JD。
- 区分硬性要求、偏好和模型推断。
- 用户可编辑搜索策略。
- AI 不得擅自增加 JD 中不存在的硬性条件。
- 搜索策略在执行前允许用户确认和修改。

## 3.2 Multi-source Discovery — 多源公开信息发现

V2 规划研究的首批来源：

### GitHub

潜在信息：

- 公开用户与组织资料。
- 公开仓库及项目描述。
- 代码语言与技术主题。
- 公开贡献记录。
- README、公开项目文档和技术成果。
- 用户主动公开的个人主页或联系入口。

重点是识别实际技术项目和贡献证据，而非仅凭账号简介判断能力。

### Academic Papers — 学术论文

潜在信息：

- 论文标题与摘要。
- 作者及作者关联信息。
- 研究主题与关键词。
- 机构信息（来源确实提供时）。
- 合作者关系。
- 论文发表时间及公开引用信息（来源支持时）。

### Patents — 专利

潜在信息：

- 专利标题与摘要。
- 发明人。
- 申请人 / 机构。
- 技术分类与关键词。
- 公开号、申请日、公开日和法律状态（来源可验证时）。

### Source adapter requirements

每一种数据源必须通过独立 Adapter 接入，统一转换为内部标准结构。

每个 Adapter 的调研和实现前必须核实：

- 官方 API 或合法数据访问方式。
- 许可、服务条款和可使用范围。
- 速率限制、配额和分页机制。
- 数据更新时间和字段完整性。
- 商业使用限制。
- 数据缓存与再分发限制。
- 失败、超时和重试规则。

不得假设所有来源都有免费、稳定且允许商业使用的 API。未完成来源核验前，不承诺数据覆盖率或抓取能力。

## 3.3 Talent Intelligence — 人才画像与跨来源身份识别

目标是把多个来源的公开证据整理为一个可审核的人才档案。

建议的人才画像分区：

1. Identity — 公开身份信息及身份可信度。
2. Technical Profile — 技术能力、研究主题和工具。
3. Projects — GitHub 项目及公开技术成果。
4. Publications — 论文与研究成果。
5. Patents — 专利与发明记录。
6. Affiliations — 机构、实验室或组织关联。
7. Public Links — 可验证的公开个人主页和平台链接。
8. Evidence — 每个字段对应的来源、采集时间和原始记录。
9. Review — 用户确认、修正、合并或排除的记录。

### Cross-source identity resolution

系统可以提出“可能属于同一人”的关联建议，但不得只凭同名自动合并。

可用于关联判断的证据包括：

- 公开个人主页明确互相链接。
- 一致且可验证的机构或实验室信息。
- 公开邮箱或 ORCID 等标识符（来源和使用条件允许时）。
- 论文作者主页与 GitHub 个人主页的交叉链接。
- 专利、论文和公开履历中的相互印证信息。

输出必须包含：

- 匹配依据。
- 冲突信息。
- 置信等级或定性可信度。
- 原始来源链接。
- 人工确认状态。

## 3.4 AI Matching — 智能人岗匹配

DeepSeek 辅助比较 Job Profile 与 Talent Profile。

建议分析维度：

- 技术主题匹配。
- 项目经验匹配。
- 研究方向匹配。
- 工具链与技术栈匹配。
- 应用场景匹配。
- 证据完整度。
- 关键要求缺失或冲突。

匹配结果必须同时展示：

- 支持匹配的证据。
- 不匹配或未知的条件。
- 来源及时间。
- 模型推断与来源事实的区别。
- 人工复核入口。

禁止把没有证据的个人属性、工作经历或能力写成事实。不得仅输出一个看似精确的分数而不提供解释。

## 3.5 Outreach & Activity Center — 人才触达与活动中心

该模块继承 V1 邮件发送能力，并在 V2 中升级为围绕候选人、岗位和寻访项目的触达记录中心。

主要能力规划：

- 从人才画像选择候选人。
- 关联目标岗位与 Sourcing Project。
- 基于公开且有来源依据的信息生成个性化联系草稿。
- 用户审核、编辑并明确确认发送。
- 复用 V1 邮箱账户与发送能力。
- 将邮件发送记录关联到候选人、岗位和寻访项目。
- 查看同一候选人的历史联系活动。
- 记录人工跟进结果与下一步动作（后续范围需单独确认）。

AI 生成内容仍然不得自动发送。

## 3.6 CV Discovery & Retrieval — 原始简历发现与获取

产品负责人已选择 **A：原始 CV 获取**。系统只寻找候选人本人或其所属机构公开发布的原始 CV 文件；不使用 GitHub、论文或专利信息拼接、生成或改写简历。

核心要求：
- 优先检查候选人个人网站、大学 / 实验室 / 研究机构个人页面，以及已知公开 GitHub 个人资料或仓库。
- 论文和专利只作为身份核验及个人主页发现线索，不作为 CV 文件来源。
- 验证候选人身份与 CV 文件之间的关联，不能仅凭同名自动关联。
- 仅在来源条款和适用法律允许保存副本时下载原文件；权限不明确时只保留来源链接或转人工审核。
- 原始文件字节保持不变，记录原始 URL、来源页面、文件名、MIME、大小、SHA-256 和获取时间。
- 文件保存到 Supabase 私有 Storage Bucket，通过服务端授权和短时签名 URL 下载。
- 未找到时显示 NOT_FOUND，不生成替代简历。
- 首发优先支持 PDF；DOCX 在安全验证通过后支持。

CV Retrieval 是独立的候选人资料能力，不调用 DeepSeek 生成 CV。详细需求见 [V2 PRD](V2_PRD.md)，技术方案见 [V2 Technical Architecture](V2_ARCHITECTURE.md)。

---

# 04. V2 UX Improvement Register

本章节记录从 V1 实际使用中发现、应在 V2 重新设计或解决的体验问题。每个条目都应保留问题表现、目标方案和验收标准。

## UX-001 — Email History Table Layout and Information Density

**Origin:** V1.1.0 邮件历史页面使用观察。  
**Reference:** 产品负责人提供的 2026-12-13 邮件历史页面截图。  
**Priority:** High — V2 Outreach & Activity Center 基础体验要求。  
**Status:** Planned for V2 redesign; no V1 code change is authorized by this roadmap.

### Observed problem

当前邮件历史页面在较宽桌面截图中仍出现明显的列宽分配问题：

1. Subject / 邮件标题列被压缩到极窄，中文标题出现一个字一行的垂直换行。
2. 单条记录的行高被长标题异常撑大，其他列出现大量空白。
3. Status / 状态列在右侧显示不完整。
4. 发件邮箱、收件人、标题和状态同时放入同一张表格，但没有清晰的信息优先级。
5. 用户无法快速扫描历史记录，也难以判断某条记录的具体状态。

这不是单纯的颜色或间距问题，而是表格布局策略、列优先级和信息层级的问题。

### V2 design objective

将现有的“邮件历史表格”升级为 **Outreach Activity Center**。

核心目标：

- 在桌面端保持稳定、可扫描的表格布局。
- 不允许主题列被挤压成逐字竖排。
- 状态必须完整可辨识。
- 长主题和长邮箱不能破坏整行布局。
- 兼顾桌面、平板和移动端。
- 为未来候选人、岗位和 Sourcing Project 的活动关联预留信息结构。

### Proposed desktop information hierarchy

建议的主列表字段：

| Field | Display rule | Priority |
|---|---|---|
| Date / Time | 显示日期和时间，使用明确时区 | High |
| Candidate / Recipient | 优先显示候选人名称；无名称时显示邮箱 | High |
| Subject | 单行截断或最多两行；完整内容可在详情中查看 | High |
| Type | AI-assisted / Bulk / Manual 等类型 | Medium |
| Sender | 默认显示邮箱账户的简洁标识 | Medium |
| Status | 完整状态标签，不得被裁切 | High |
| Project / Job | V2 关联寻访项目或岗位 | Medium |

字段顺序和默认可见字段可在 UI 原型阶段进一步验证，不应为了把所有字段塞进固定宽度而压缩核心信息。

### Layout requirements

- 使用明确的列宽策略（例如固定宽度、minmax 或合理的 grid-template-columns），避免浏览器将标题列压缩到不可读。
- 桌面端为表格设置合理的最小内容宽度；容器不足时采用横向滚动或调整非核心列，而不是挤压主题列。
- Subject 默认单行 ellipsis 或最多两行 clamp；禁止使用 break-all 将中文标题拆成逐字竖排。
- Email 地址可以在列表中截断显示，详情中提供完整值。
- Status 使用可读标签，必要时提供 Tooltip / 详情解释；不得只显示被截断的半个状态。
- 行高保持稳定，不因单条超长主题无限增长。
- 点击记录打开详情 Drawer / Detail View，查看完整主题、发件人、收件人、发送类型、时间、服务商状态和可用的错误信息。
- 如果系统没有保存邮件正文，不得在详情页伪造或推断正文内容。
- 保留 Loading、Empty、Error、Filtered-empty 和 Pagination 状态。
- 移动端使用卡片式记录或分层布局，不强制复刻桌面端多列表格。

### V2 data relationship requirements

未来活动记录应尽可能关联：

- candidate_id
- job_id
- sourcing_project_id
- email_account_id
- email_message_id 或对应发送记录标识

以上是规划字段，不代表现有数据库已经拥有这些列。实施前必须检查 V1 Schema，制定向后兼容的 Migration，并确保历史记录不会因新增关联字段而丢失。

### Search and filtering requirements

规划支持：

- 候选人姓名 / 邮箱搜索。
- 发件邮箱筛选。
- 发送类型筛选。
- 发送状态筛选。
- 时间范围筛选。
- 岗位 / Sourcing Project 筛选（V2 数据关联完成后）。
- 分页或经过验证的虚拟列表方案。

### Status semantics

状态文案必须区分：

- 已提交给服务商 / ACCEPTED。
- 发送失败 / FAILED。
- 结果不确定 / UNKNOWN。
- 等待发送 / QUEUED。
- 正在处理 / PROCESSING。
- 已取消 / CANCELLED（如适用）。

必须保留 V1 的语义边界：

**服务商 ACCEPTED 不等于邮件最终送达，更不等于候选人已阅读。**

除非未来接入并验证真实 Delivery / Bounce / Reply 信号，否则不得将 ACCEPTED 显示成“已送达”或“已读”。

### Acceptance criteria

- [ ] 在 1440px、1280px、1024px 桌面视口下，主题列均保持可读，不出现逐字竖排。
- [ ] 状态标签完整显示，不被容器裁切。
- [ ] 超长主题不会将整行高度无限撑大。
- [ ] 长邮箱在列表中采用合理截断，详情中可查看完整值。
- [ ] 桌面端列宽优先级明确，空间不足时横向滚动或隐藏次要列，不压缩核心列。
- [ ] 移动端使用可读的响应式布局。
- [ ] 搜索、筛选、分页组合后结果正确。
- [ ] 点击记录可查看完整可用信息。
- [ ] ACCEPTED 的说明明确表达“服务商已接受发送请求，不代表最终送达”。
- [ ] 历史记录可关联候选人、岗位和寻访项目（对应数据模型交付后）。
- [ ] 现有 V1 历史记录在 Schema Migration 后仍可兼容读取。
- [ ] 有覆盖长中文主题、长英文主题、长邮箱、超长状态和窄视口的 UI 测试 / E2E 验收。

### Design direction

继续沿用 V1 已确认的浅灰、白色与 Liquid Glass 视觉语言，但避免把玻璃容器效果置于信息可读性之上。

V2 的历史与活动中心应更接近成熟的专业工作台：轻量、克制、清晰、可扫描。装饰效果不能降低表格可读性和操作效率。

---

# 05. Data and Evidence Principles

人才信息系统必须遵循以下原则：

1. **Source attribution:** 每条重要人才信息都应保留来源 URL、来源类型和采集时间。
2. **Fact vs inference:** 明确区分来源事实、模型总结和模型推断。
3. **Data minimisation:** 只收集完成招聘寻访任务所必需的数据。
4. **Purpose limitation:** 不将为一个岗位收集的信息无边界复用于其他目的。
5. **Respect source terms:** 遵守数据源的服务条款、访问限制、速率限制和许可。
6. **No access circumvention:** 不绕过登录、付费墙、验证码或其他访问控制。
7. **Retention and deletion:** 设计数据保留、用户删除和来源失效后的更新机制。
8. **No fabricated contact details:** 不生成或猜测个人邮箱、电话号码或其他联系方式。
9. **Human review:** 身份合并、关键人才标签和最终联系名单保留人工复核。
10. **Auditability:** 记录检索时间、来源、处理过程和用户修正。

上线前需针对目标市场评估适用的数据保护法律和平台规则，包括 GDPR 等要求；具体法律适用性应由合格专业人士确认。

---

# 06. AI Strategy — DeepSeek Only

## 6.1 Planned AI responsibilities

DeepSeek 在 V2 规划中承担：

- JD 结构化解析。
- 搜索关键词与同义词扩展。
- 公开文本分类和主题提取。
- 人才画像摘要。
- 不同来源信息的冲突提示。
- 基于证据的匹配解释。
- 个性化 Outreach 草稿生成。

## 6.2 AI boundaries

- 只使用 DeepSeek API，不在本路线图中引入其他模型供应商。
- API Key 仅服务端保存。
- 搜索和数据采集由确定性的 Source Adapter 执行，不让模型直接拥有无限制互联网访问能力。
- 模型输出必须经过 Schema Validation。
- 对来源文本进行 Prompt Injection 防护。
- 不把模型生成的姓名、联系方式、履历或技术能力当作来源事实。
- 批量固定话术发送继续与 AI 解耦。
- AI 生成的 Outreach 草稿必须由用户审核后发送。

## 6.3 Evaluation

V2 AI 功能应建立小型人工标注评估集，衡量：

- JD 要求提取准确性。
- 技术主题分类质量。
- 人才画像事实一致性。
- 来源引用完整度。
- 匹配解释的可验证性。
- 无证据推断比例。
- 草稿事实错误率。

不能只以“生成结果看起来合理”作为验收标准。

---

# 07. Infrastructure Strategy — Vercel + Supabase

## 7.1 Default topology

V2 初期继续沿用：

- Vercel：Next.js 应用、服务端 API、部署和轻量调度入口。
- Supabase Auth：身份认证。
- Supabase PostgreSQL：用户、岗位、寻访项目、来源记录、人才画像、活动记录和任务状态。
- DeepSeek：服务端 AI 能力。
- External source APIs / datasets：通过独立 Adapter 访问。

## 7.2 Worker decision gate

**不预先租用独立 Worker 服务器。**

当出现以下任一经测量确认的情况时，再评估独立 Worker：

- 数据采集任务持续超过 Vercel 函数执行时间限制。
- 大量分页检索、解析或身份关联需要长时间运行。
- Cron 触发频率不足以满足业务时效。
- 队列积压持续增长，且通过批次、限流和优化仍无法解决。
- 任务需要稳定的并发控制、专用运行时或独立资源隔离。

增加 Worker 前必须提交：

- 实际任务量和执行时长数据。
- 当前平台限制证据。
- 至少一种替代方案比较。
- 预计月度成本。
- 监控、重试、死信和故障恢复方案。
- 对 Supabase 数据库负载的影响评估。

## 7.3 Data pipeline principles

建议的逻辑流程：

**Search Request → Source Adapter → Rate Limit / Queue → Raw Source Record → Normalisation → Entity Resolution → Talent Profile → DeepSeek Analysis → Human Review**

原始来源记录与 AI 处理结果应分开保存，避免模型重新生成时覆盖来源证据。

---

# 08. Proposed Development Phases

以下是建议的顺序，不代表已批准排期。

## Phase 0 — Product and Source Feasibility

交付物：

- 明确首个垂直岗位领域。
- 选定 2–3 个真实 JD 作为试验样本。
- GitHub、论文、专利来源调研。
- API、许可、成本、配额与商业使用限制对比。
- 目标人才发现成功标准。
- V2 产品原型和数据模型草案。

完成标准：

- 至少选定一个可合法、稳定访问的首发数据源。
- 证明该数据源能对真实 JD 返回有价值的潜在候选人证据。
- 不以未经验证的 API 能力作为架构前提。

## Phase 1 — Job Intelligence + First Source Adapter

建议从一个数据源开始，而不是同时建设所有 Adapter。

交付物：

- JD 解析。
- 搜索策略生成与人工确认。
- 首个 Source Adapter。
- 搜索任务状态管理。
- 原始来源记录及来源链接。
- 基础结果列表。

完成标准：

- 搜索任务可追踪。
- 结果可回到原始来源。
- API 配额和速率限制有效。
- 失败可重试且不会无限循环。
- DeepSeek 生成的搜索词与原始 JD 可区分。

## Phase 2 — Talent Profile + Identity Resolution + CV Retrieval

交付物：

- 统一 Talent Profile。
- 来源证据列表。
- 重复实体候选提示。
- 人工合并 / 拆分 / 排除。
- 个人资料与来源更新时间。
- CV Discovery Job 与来源链接发现。
- 候选人身份和 CV 文件归属核验。
- 原始 PDF 获取、SHA-256 校验和私有存储。
- LINK_ONLY / MANUAL_REVIEW / NOT_FOUND 等状态。
- 原始 CV 下载和访问审计。

完成标准：

- 不因同名自动合并。
- 每个关键字段可查看来源。
- 冲突信息可见。
- 用户修正可以保留审计记录。

## Phase 3 — AI Matching + Shortlist

交付物：

- Job Profile 与 Talent Profile 对比。
- 证据支持的匹配解释。
- 不匹配与未知条件。
- 候选人筛选、收藏和 Shortlist。

完成标准：

- 匹配解释有来源支持。
- 未知不等于不匹配。
- 不允许模型虚构候选人经历。
- 用户可覆盖 AI 建议并记录原因。

## Phase 4 — Outreach Activity Center

交付物：

- V1 邮件历史页面的 V2 信息架构。
- 本文件 UX-001 所述表格布局修复与响应式设计。
- Candidate / Job / Sourcing Project 关联。
- 活动详情 Drawer。
- 搜索、筛选和分页。
- 复用 V1 Provider 和发送能力。
- 基于候选人证据生成邮件草稿。
- 人工审核与明确发送确认。

完成标准：

- V1 历史数据可兼容读取。
- 每条触达活动可追溯到对应候选人和来源上下文（可用时）。
- AI 不自动发送。
- 邮件服务商状态语义准确。
- 桌面和移动端均通过视觉及交互验收。

## Phase 5 — Controlled Beta and Reliability

交付物：

- 真实招聘场景试点。
- 来源质量和搜索质量评估。
- 任务吞吐与成本监控。
- 访问权限和审计。
- 数据删除和保留流程。
- 故障恢复和限流验证。

完成标准：

- 由产品负责人批准后才接入真实业务用户。
- 未验证数据源不会被标记为正式支持。
- 未完成安全、隐私和来源许可评估的功能不得公开开放。

---

# 09. V2 Success Metrics

V2 不应只用模型调用次数或搜索结果数量衡量。

建议关注：

| Metric | Definition |
|---|---|
| Search-to-relevant-profile rate | 搜索结果中经人工确认与岗位相关的人才比例 |
| Evidence coverage | 关键人才字段中具备可访问来源证据的比例 |
| Identity resolution precision | 人工确认的跨来源身份关联准确率 |
| Duplicate rate | 候选人结果中的重复实体比例 |
| Search completion time | 从提交 JD 到生成可审核 Shortlist 的时间 |
| Human correction rate | 用户需要修正的关键画像字段比例 |
| Outreach draft acceptance | 用户保留或轻微修改后使用的草稿比例 |
| Source freshness | 记录从来源最近一次核验至今的时间 |
| Cost per reviewed profile | 每个经人工审核人才画像的来源与模型成本 |
| CV discovery rate | 被检查候选人中发现至少一个 CV 链接的比例 |
| Original CV retrieval rate | 被检查候选人中成功获取原始 CV 的比例 |
| Verified CV association precision | 经人工抽样确认候选人归属正确的 CV 比例 |
| CV false association rate | 被错误关联到候选人的 CV 比例 |
| CV link-only ratio | 因权限不清晰而仅保留链接的比例 |

所有指标必须明确统计口径，不得用模型自评替代人工抽样验证。

---

# 10. Key Risks and Decision Gates

| Risk | Why it matters | Required response |
|---|---|---|
| API / source restrictions | 来源可能限制商业使用或自动化访问 | 先核实条款和许可 |
| Incomplete public data | 公开信息不代表完整履历 | 显示缺失和未知，不补造 |
| Identity collision | 同名可能导致错误合并 | 证据关联 + 人工确认 |
| Stale records | 公开信息可能过时 | 显示采集时间并支持刷新 |
| Model hallucination | AI 可能生成不存在的经历 | 来源绑定、Schema、人工复核 |
| Privacy / GDPR | 人才信息属于需要谨慎处理的数据 | 数据最小化、用途限制、删除机制 |
| Source rate limits | 多源搜索可能受限 | Adapter 限流、缓存和任务队列 |
| Worker over-engineering | 过早引入服务器增加成本 | 以实测数据触发 Worker 决策 |
| Outreach misuse | 公开数据不等于允许无限联系 | 用户审核、发送限额和抑制名单 |
| CV source / copyright restrictions | 公开文件不自动意味着允许复制和长期保存 | 来源条款审查；不明确时 Link-only |
| CV identity mismatch | 同名或错误链接可能关联错人 | 交叉证据、人工审核、拒绝仅凭姓名关联 |
| CV file security | 外部文件可能包含恶意内容或异常结构 | MIME / magic bytes、大小限制、隔离和安全扫描 |
| ORCID API commercial-use restriction | ORCID Public API 不允许用于 revenue-generating product/service | 生产环境不使用 Public API；先确认 Member API 资格和条款 |

关键决策门：

1. **Source Gate:** 数据源许可、接口和商业使用方式未核实，不进入正式开发。
2. **Evidence Gate:** 关键人才信息不能追溯来源，不进入匹配和 Outreach。
3. **Identity Gate:** 跨来源身份没有足够证据，不自动合并。
4. **Privacy Gate:** 数据处理目的、保留和删除机制未明确，不开放真实业务使用。
5. **Worker Gate:** 没有实测瓶颈，不增加独立 Worker 服务器。
6. **Release Gate:** 真实用户试点、测试和安全审查未通过，不进行公开发布。

---

# 11. Relationship with V1

V1.1.0 的邮件发送能力是 V2 的基础，不应为了 V2 重写已经稳定的 V1 发送链路。

V2 应优先复用：

- Supabase Auth 与用户体系。
- 邮箱账户和 Provider Adapter。
- DeepSeek 服务端 Client（在兼容性审查后复用）。
- 单封邮件发送流程。
- 固定话术批量发送流程。
- 发送历史和状态语义。
- 现有安全、审计和测试基础。

新增人才、岗位、来源、寻访项目和触达关联时，应采用增量 Migration，并保持旧数据可读。

V2 不得破坏 V1 的固定话术批量发送独立性：

**Bulk email remains independent of DeepSeek.**

---

# 12. Open Questions for Product Approval

在进入详细 PRD 和施工前，产品负责人需要确认：

1. 首发垂直领域是否确定为 Robotics / Embodied AI / AI？
2. 第一阶段首个数据源是否优先 GitHub？
3. 论文和专利来源优先级如何排序？
4. V2 首期是否只做公开资料发现，不采集个人联系方式？
5. 人才画像是否允许保存用户手动补充的招聘备注？
6. V1 邮件历史升级为 Outreach Activity Center 的范围是否接受？
7. 是否需要在 V2 首期支持多人协作和共享人才库？（建议先不做）
8. V2 Alpha 的成功标准是否以“对真实 JD 产出可审核 Shortlist”为核心？
9. CV Discovery 默认对所有发现候选人执行，还是仅对 Shortlist 执行？
10. 首发是否仅支持 PDF，或同时支持 DOCX？
11. CV 原文件的默认保留期限及共享范围如何确定？
12. 是否采购合规的通用网页搜索 API？

这些问题未确认前，不应将建议方案当作已批准的最终需求。

---

# 13. Change Log

| Date | Change |
|---|---|
| 2026-12-13 | Initial V2.0 planning draft created. |
| 2026-12-13 | Added UX-001: V1 Email History table layout issue and V2 Outreach Activity Center redesign requirements, based on product-owner screenshot feedback. |
| 2026-12-13 | Product owner selected original CV retrieval only; added CV Discovery & Retrieval to V2 capability map and Phase 2. |

---

**Document status:** Planning Draft — Not an implementation authorization.  
**Next step:** Product-owner review, source feasibility research, and V2 PRD approval.
