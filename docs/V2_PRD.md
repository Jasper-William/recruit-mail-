# Recruit Mail V2.0 — Product Requirements Document

### V2.0 产品需求文档（Planning Draft）

| Field | Value |
|---|---|
| Product | Recruit Mail |
| Version | V2.0 |
| Document status | Planning Draft — Pending Product Approval |
| Feature | CV Discovery & Retrieval |
| Decision | A — Retrieve the candidate's original CV only |
| AI strategy | DeepSeek only; no AI-generated CV |
| Infrastructure | Vercel + Supabase; independent Worker only when justified |
| Implementation status | Not started; this document is not implementation authorization |

---

## 1. Product Decision

产品负责人已明确选择：

**A. 原始 CV 获取（Original CV Retrieval）。**

Recruit Mail V2.0 可以从候选人本人或其所属机构公开发布的网页中，发现并获取原始 CV 文件。系统必须保留原始文件，不重新生成、不改写、不美化、不翻译，也不得把 AI 拼接的资料包装成候选人简历。

如果没有找到符合条件的原始 CV，系统必须明确显示“未发现公开 CV”。不得自动生成替代简历。

### 1.1 Product definition

**CV Discovery & Retrieval** 是 V2 人才发现工作流中的独立能力模块，负责：

1. 发现与候选人身份有可靠关联的公开 CV 文件链接。
2. 验证链接、文件类型、候选人归属和可获取条件。
3. 在符合来源条款及适用法律要求时，获取并保存原始文件。
4. 为招聘顾问提供原始文件下载、来源访问和获取状态。
5. 保留文件来源、获取时间、校验值和访问审计。

### 1.2 Core principle

**Retrieve the original. Preserve the source. Never fabricate a CV.**

- 原始 CV 是候选人发布的文件，不是模型生成的文档。
- 原始文件的字节内容必须保持不变。
- 任何候选人画像、论文列表、GitHub 项目或专利记录都不能自动拼成 CV。
- 公开可访问不自动等于允许复制、长期存储、转发或再分发。
- 对来源归属或复制权限不确定的文件，只保留可核验的来源链接并交由用户判断，不自动镜像保存。

---

## 2. User Problem and Expected Value

招聘顾问从 GitHub、论文、专利和公开研究资料发现候选人后，仍需要手动搜索候选人的个人主页、实验室页面或机构网页，寻找原始 CV。

当前重复工作包括：

- 打开多个个人资料页面。
- 在个人主页或机构页面中查找 CV / Resume 链接。
- 判断文件是否属于目标候选人。
- 下载并保存 PDF / DOCX。
- 记录来源，避免以后无法确认文件出处。
- 重复下载和整理同一份文件。

V2 的目标是将这段工作变成可追踪的自动化流程，而不是承诺每个候选人都一定能找到 CV。

---

## 3. Scope

### 3.1 In scope

- 候选人公开资料页面中的 CV 链接发现。
- 候选人个人网站、大学 / 实验室 / 研究机构个人页面中的公开 CV。
- 已知公开 GitHub 个人资料或仓库中的 CV 文件线索。
- 论文、专利和研究人员资料作为身份核验与页面发现线索。
- 对候选人身份、来源链接、文件格式和获取条件进行验证。
- 获取符合条件的原始文件并保存到私有文件存储。
- 原始 CV 状态、来源、文件元数据、哈希和获取时间展示。
- 用户查看原始来源、下载原文件、重新查找或移除文件。
- 文件访问权限、审计、保留和删除机制。

### 3.2 Out of scope

V2.0 本模块明确不做：

- 根据 GitHub、论文或专利自动生成一份“候选人 CV”。
- 将人才画像导出成看起来像候选人本人简历的 PDF / DOCX。
- 对原始 CV 进行改写、润色、翻译、重排版或删除原始内容。
- 把论文作者简介、专利发明人记录或 GitHub Profile 当作 CV。
- 从第三方简历聚合站、泄露数据库或未经授权的数据库获取简历。
- 绕过登录、付费墙、验证码、访问控制或反爬限制。
- 猜测或生成候选人的私人邮箱、电话或其他联系方式。
- 自动向候选人发送邮件。
- 对没有充分证据的同名人物自动合并。

---

## 4. User Stories

### US-CV-001 — Automatic CV Discovery

作为招聘顾问，当系统建立了一个具有足够身份依据的候选人档案时，我希望系统能够检查其公开个人主页和机构页面中是否存在 CV 文件链接，以减少人工查找时间。

**Acceptance:**
- 候选人档案可以启动 CV Discovery Job。
- 可配置在候选人发现后或加入 Shortlist 后自动触发。
- 每次搜索均记录来源范围和执行状态。
- 不因检索失败而阻断人才发现主流程。

### US-CV-002 — Retrieve Original CV

作为招聘顾问，当系统找到与候选人身份可靠关联、可公开访问且允许保存的原始 CV 时，我希望系统获取原文件并提供下载。

**Acceptance:**
- 文件身份关联和获取条件通过验证后才进入下载。
- 原始文件字节保持不变。
- 系统记录原始 URL、来源页面 URL、文件名、MIME、大小、SHA-256 和获取时间。
- 文件进入私有 Storage，而非公开 URL。
- 用户只能访问其被授权的候选人文件。

### US-CV-003 — Link-only Result

作为招聘顾问，当系统发现 CV 链接但无法确认复制或保存权限时，我希望系统保留原始来源链接，而不是擅自复制文件。

**Acceptance:**
- 状态显示“仅提供原始来源链接”。
- 用户可以打开来源页面。
- 不将文件复制到 Supabase Storage。
- 不把 Link-only 状态误显示为已下载。

### US-CV-004 — Not Found

作为招聘顾问，当系统没有找到符合条件的公开 CV 时，我希望看到明确的结果，而不是收到一份 AI 生成的替代简历。

**Acceptance:**
- 显示“未发现公开 CV”。
- 显示已检查的来源类别和最近检查时间。
- 可以在合理间隔后重新搜索。
- 不生成替代文档。

### US-CV-005 — Review Ambiguous Source

作为招聘顾问，当文件可能属于候选人但身份关联证据不足时，我希望先人工确认。

**Acceptance:**
- 显示候选文件 URL、来源页面和关联理由。
- 状态为“需要人工确认”。
- 未经确认不得自动下载或关联到候选人档案。
- 用户可以确认归属、排除或保留为待审。

### US-CV-006 — Access and Delete

作为有权限的用户，我希望查看、下载或删除已保存的 CV，并知道谁访问过该文件。

**Acceptance:**
- 文件下载受服务端身份与资源归属校验。
- 文件删除会同步处理对象和数据库元数据。
- 删除操作写入审计日志。
- 删除后旧的下载链接不再有效；短期签名 URL 应使用尽可能短的有效期。

---

## 5. Functional Requirements

### FR-CV-001 — Candidate Identity Prerequisite

CV 搜索必须绑定一个已经存在的 candidate record。

系统至少需要一个可靠身份线索，例如：
- 候选人个人主页明确链接到其 GitHub / ORCID / 学术主页。
- 候选人所属大学、实验室或机构的个人资料页。
- 多个可信来源之间存在明确交叉链接。
- 用户人工确认的来源关联。

同名本身不是充分的身份依据。

### FR-CV-002 — Discovery Sources

优先检查以下来源：

| Priority | Source | Role in CV discovery |
|---|---|---|
| P1 | Candidate-owned personal website | 直接发现 CV / Resume 文件 |
| P1 | University / Lab / Research institute profile | 发现机构托管的个人 CV |
| P2 | Candidate's public GitHub profile / known repositories | 发现个人主页链接或仓库中明确命名的 CV 文件 |
| P2 | Conference / public research profile | 作为候选人身份或个人主页线索 |
| P3 | Papers / patent records | 只作为身份核验和跳转线索，不视为 CV 文件来源 |

第三方 CV 聚合站、付费简历库和来源不明的文件分享站默认不纳入自动下载。

### FR-CV-003 — Search and Link Classification

系统可使用明确配置且通过来源条款审查的搜索 API 或来源 Adapter。

候选链接分类包括：
- CV_DIRECT_FILE
- CV_PROFILE_PAGE
- PERSONAL_WEBSITE
- INSTITUTION_PROFILE
- UNRELATED_DOCUMENT
- UNKNOWN

关键词可以包括 CV、Curriculum Vitae、Resume、Résumé 及当地语言的等价表达。

不得仅根据文件名包含 cv 就判定文件归属。必须检查来源页面和候选人身份关系。

### FR-CV-004 — Retrieval Policy

只有满足以下全部条件时，才允许自动获取原文件：

1. URL 是公开可访问的 HTTP(S) 地址。
2. 不需要登录、Cookie、付费、验证码或绕过访问控制。
3. 文件来源与候选人身份具有足够强的关联证据。
4. 来源条款及适用法律审查允许系统为招聘寻访目的保存该文件副本。
5. 文件格式、大小和安全校验通过。
6. 下载目标通过 SSRF / URL 安全检查。

如果第 3 或第 4 项无法确认：
- 只保存来源 URL 和发现记录。
- 状态设为 MANUAL_REVIEW 或 LINK_ONLY。
- 不自动镜像文件。

### FR-CV-005 — Original File Preservation

- 原始文件以原始字节保存。
- 不覆盖原文件，不做格式转换。
- 对同一文件计算 SHA-256，用于去重和完整性核验。
- 文件名、MIME、大小、来源 URL、来源页面和获取时间均需记录。
- 如果同一候选人存在多份不同版本，分别保存，不静默覆盖。
- 只有来源明确提供日期或版本信息时才标注“最新”；不得用系统下载时间推断候选人更新时间。

### FR-CV-006 — Supported File Types

**Initial target:**
- PDF：首发优先格式。
- DOCX：在 ZIP 容器校验和安全扫描通过后支持原文件下载。
- DOC：初期不自动处理，进入人工确认或仅保留来源链接。
- ZIP、RAR、7z、EXE、脚本、宏文件和未知二进制：不作为 CV 下载对象。

实际 MIME 必须与文件签名（magic bytes）交叉验证，不能只相信 URL 后缀或 HTTP Content-Type。

### FR-CV-007 — Candidate CV Status

统一状态建议：

| Status | Meaning |
|---|---|
| NOT_CHECKED | 尚未检查 |
| QUEUED | 等待发现任务 |
| SEARCHING | 正在查找公开 CV |
| FOUND_LINK | 已发现候选文件链接 |
| MANUAL_REVIEW | 身份或使用条件需要人工确认 |
| DOWNLOADING | 正在获取原始文件 |
| SCANNING | 文件安全检查中 |
| AVAILABLE | 原始文件已保存且可授权访问 |
| LINK_ONLY | 只保存来源链接，没有复制文件 |
| NOT_FOUND | 未发现符合条件的公开 CV |
| BLOCKED | 来源限制、权限或安全规则阻止获取 |
| FAILED | 技术获取失败，可按策略重试 |
| DELETED | 文件已删除 |

### FR-CV-008 — Candidate Profile UI

候选人详情页增加 **Original CV** 区块。

显示内容：
- CV 状态。
- 原始文件名。
- 文件格式与大小。
- 原始来源网站 / 机构。
- 来源页面链接。
- 原始文件 URL（如可安全展示）。
- 发现时间与获取时间。
- 文件 SHA-256 的可核验标识（详情中展示）。
- 身份关联与使用条件状态。

可用操作：
- Download Original CV。
- Open Source Page。
- Search Again。
- Remove from Workspace。
- Review Source（仅人工审核状态）。

初期不提供“生成 CV”“优化 CV”或“导出 AI CV”按钮。

### FR-CV-009 — Automatic Discovery and Retrieval

建议默认行为：

- 候选人完成基础身份核验后，系统可自动执行轻量 CV Link Discovery。
- 发现明确候选人本人或机构个人页面中的 CV 直链后，先完成来源、身份和使用条件检查。
- 只有检查全部通过的文件才自动下载。
- 身份或复制权限不确定时停止自动下载，转为 Link-only / Manual Review。
- 用户可在 Candidate Profile 中手动重新触发搜索。

是否对所有搜索结果自动触发，或仅对 Shortlist 自动触发，应在 V2 Alpha 原型和成本测试后最终确定。

### FR-CV-010 — Duplicate Detection

- 相同 SHA-256 的文件不得重复存储。
- 不同文件即使文件名相同，也不能直接视为同一版本。
- 跨候选人的文件重复关联必须人工确认，不能仅凭相同哈希自动合并人才身份。

### FR-CV-011 — Search Failure and Retry

- 区分 404 / 410、403、429、5xx、超时、重定向异常、文件类型不匹配和安全校验失败。
- 429 遵循来源提供的 Retry-After 或速率限制。
- 5xx 与网络超时采用有限次数指数退避。
- 403、登录墙、验证码或访问控制不自动重试绕过。
- 所有任务必须幂等，重复触发不能生成重复文件或无限请求。

### FR-CV-012 — No AI-generated CV

- DeepSeek 不负责生成、补齐或重写 CV 文件。
- 不得从 GitHub / 论文 / 专利数据拼接出 CV PDF 或 DOCX。
- 不得把模型总结输出为候选人原始简历。
- 后续如要做 CV 内容解析，必须作为独立能力设计，保留原文件和逐字段来源；不得改变本次 A 方案的原始文件获取边界。

### FR-CV-013 — Privacy, Retention and Audit

- 仅收集寻访目的所必需的资料。
- 记录数据来源、处理目的、获取时间和访问行为。
- 设定文件保留期限；期限届满或删除请求生效时删除文件副本和关联元数据。
- 对来源文件进行访问权限隔离，不得生成公开永久链接。
- 日志不得记录 CV 全文、访问令牌或敏感凭证。
- 上线前由产品负责人确认数据控制者、处理目的、合法依据、透明度通知、保留期限和数据主体权利处理流程。

---

## 6. CV Discovery Workflow

~~~mermaid
flowchart TD
    A["Candidate record created"] --> B["Identity evidence check"]
    B --> C{"Identity sufficiently verified?"}
    C -->|No| D["Manual review / do not fetch"]
    C -->|Yes| E["Discover candidate-owned and institutional profile links"]
    E --> F["Find CV / Resume document links"]
    F --> G{"CV link found?"}
    G -->|No| H["NOT_FOUND"]
    G -->|Yes| I["Verify candidate-document association"]
    I --> J{"Association reliable?"}
    J -->|No| D
    J -->|Yes| K["Assess source terms and copy/storage basis"]
    K --> L{"Storage permitted?"}
    L -->|No / unclear| M["LINK_ONLY / MANUAL_REVIEW"]
    L -->|Yes| N["Safe URL and SSRF checks"]
    N --> O["Fetch original bytes"]
    O --> P["MIME, magic bytes, size, hash"]
    P --> Q["Malware / file safety scan"]
    Q --> R{"All checks pass?"}
    R -->|No| S["QUARANTINED / BLOCKED"]
    R -->|Yes| T["Private Supabase Storage"]
    T --> U["AVAILABLE: original CV"]
~~~

---

## 7. UX Requirements

### 7.1 Candidate search result card

候选人结果卡片可以展示轻量 CV 状态：
- CV FOUND：已有可访问原始文件。
- CV LINK FOUND：找到链接，但需要审核或仅能跳转。
- CV NOT FOUND：未发现公开 CV。
- CV CHECKING：后台检查中。

状态不应遮盖候选人身份、匹配证据和来源链接。

### 7.2 Candidate detail — Original CV panel

建议布局：

- 标题：Original CV。
- 状态和最后检查时间。
- 文件卡片：文件名、PDF / DOCX、大小。
- 来源：Candidate Website / University / Lab / GitHub。
- 来源页面与文件原始地址。
- 下载原文件。
- 重新检查。
- 删除副本。

多个 CV 文件以列表展示。不得默认删除旧版本或用新版本覆盖旧版本。

### 7.3 Visual design

沿用 V1 已确认的浅灰、白色、Liquid Glass 设计语言。CV 区块以清晰的信息卡片为主，避免复杂的文件管理后台风格。

---

## 8. Acceptance Criteria

V2 Alpha 中 CV Retrieval 的最低验收标准：

- [ ] 可以对已建立的 Candidate Profile 创建 CV Discovery Job。
- [ ] 可以从候选人个人主页或机构主页发现明确 CV 链接。
- [ ] 可以区分 CV 直链、普通文档链接和未知链接。
- [ ] 同名但缺少身份依据的文件不会自动关联。
- [ ] 没有找到文件时显示 NOT_FOUND，不生成替代 CV。
- [ ] 权限不清晰时只保留来源链接，不复制文件。
- [ ] PDF 原始字节下载后 SHA-256 校验一致。
- [ ] 文件类型通过 MIME + magic bytes 校验。
- [ ] 文件安全检查未完成前不可供用户下载。
- [ ] 原始文件存放在 Supabase 私有 Bucket。
- [ ] 下载必须通过授权校验或短时签名 URL。
- [ ] 用户只能访问有权访问的候选人文件。
- [ ] 重复任务不会重复存储相同文件。
- [ ] 删除文件会清理 Storage 对象及关联记录。
- [ ] 文件下载、删除和人工确认均有审计记录。
- [ ] 403 / 429 / 404 / 5xx / 超时均有不同处理策略。
- [ ] 任何情况下都不会调用 DeepSeek 生成 CV 文档。

---

## 9. Success Metrics

| Metric | Definition |
|---|---|
| CV discovery rate | 被检查候选人中发现至少一个 CV 链接的比例 |
| Original CV retrieval rate | 被检查候选人中成功获取原始 CV 的比例 |
| Verified association precision | 人工抽样确认归属正确的文件比例 |
| Link-only ratio | 因权限不清晰而仅保留链接的比例 |
| False association rate | 被错误关联到候选人的 CV 文件比例 |
| Fetch success rate | 通过来源和安全检查后成功保存的文件比例 |
| Duplicate storage rate | 重复文件被重复保存的比例 |
| Average retrieval latency | 从触发发现到状态完成的时间 |
| Cost per retrieved CV | 每份成功获取 CV 的来源、执行、扫描和存储成本 |

核心质量指标优先级：**False association rate 必须极低，不能以 CV 命中率为由牺牲归属准确性。**

---

## 10. Product Decisions Still Required

以下事项需要在 V2 Alpha 之前确认：

1. CV Discovery 是对所有发现候选人自动执行，还是仅对进入 Shortlist 的候选人执行。
2. 初始允许保存的文件格式是否仅 PDF，或同时支持 DOCX。
3. 对版权 / 使用条件不明确的 CV，是否统一采用 Link-only。
4. CV 原文件默认保留多久。
5. 是否允许团队共享 CV 文件，还是仅候选人所属用户可访问。
6. 第一阶段优先覆盖的个人主页 / 机构网站类型。
7. 是否采购或接入合规的通用网页搜索 API。

未确认的事项不得被实现为不可更改的默认产品政策。

---

## 11. Official Technical and Policy References

- GitHub REST API — Search endpoints: https://docs.github.com/en/rest/search/search
- GitHub REST API — Git trees: https://docs.github.com/en/rest/git/trees
- ORCID API — Read data on a record: https://info.orcid.org/documentation/api-tutorials/api-tutorial-read-data-on-a-record/
- ORCID Public API Terms of Service: https://info.orcid.org/public-client-terms-of-service/
- OpenAlex API: https://help.openalex.org/api/
- Supabase Storage: https://supabase.com/docs/guides/storage
- Supabase Storage access control: https://supabase.com/docs/guides/storage/security/access-control
- Vercel Functions limitations: https://vercel.com/docs/functions/limitations
- GDPR Regulation (EU) 2016/679: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
- European Commission — GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en

---

## 12. Change Log

| Date | Change |
|---|---|
| 2026-12-13 | Product owner selected A: Original CV Retrieval. AI-generated CV and synthesized CV documents are explicitly excluded. |
| 2026-12-13 | Initial CV Discovery & Retrieval requirements drafted. |

---

**Document status:** Planning Draft — Pending Product Approval.  
**Implementation status:** Not started. This document is not implementation authorization.
