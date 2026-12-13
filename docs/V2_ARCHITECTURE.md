# Recruit Mail V2.0 — Technical Architecture

### V2.0 技术架构设计（Planning Draft）

| Field | Value |
|---|---|
| Product | Recruit Mail |
| Version | V2.0 |
| Architecture status | Proposed / Not implemented |
| Feature focus | CV Discovery & Original File Retrieval |
| AI provider | DeepSeek only |
| Default infrastructure | Vercel + Supabase |
| Independent Worker | Conditional; only after measured need |
| V1 architecture | Remains documented separately in ARCHITECTURE.md |

> 本文是 V2.0 的目标架构，不描述为当前已实现系统。V1.1.0 的实现架构继续保留在 ARCHITECTURE.md。

---

## 1. Architecture Principles

1. **Original-file first:** CV 是外部来源的原始文件，系统保存原始字节，不生成或改写 CV。
2. **Evidence before retrieval:** 先验证候选人身份与文件来源关联，再决定是否下载。
3. **Permission-aware storage:** 公开可访问不自动代表允许复制或长期保存。无法确认时采用 Link-only。
4. **Source adapters:** GitHub、机构网页、个人主页和其他来源通过独立 Adapter 接入。
5. **Asynchronous jobs:** CV 搜索、下载和扫描都由持久化任务驱动，不能依赖浏览器长连接。
6. **Private by default:** 原始 CV 存放在 Supabase 私有 Bucket，禁止公开永久链接。
7. **Safe external fetch:** 所有外部 URL 都经过 SSRF 防护、重定向校验、MIME / 文件签名校验和大小限制。
8. **DeepSeek boundary:** DeepSeek 可用于岗位分析、搜索词扩展等语义辅助；不生成 CV 文件，也不直接抓取互联网。
9. **Reuse V1:** 尽量复用 V1 的 Supabase Auth、用户权限、审计、Vercel 和数据库基础。
10. **No premature server:** 初期继续 Vercel + Supabase；只有实测任务超出平台边界时才增加 Worker。

---

## 2. High-level V2 Architecture

~~~mermaid
flowchart TB
    USER["Recruiter / Admin"]
    WEB["Browser · Next.js UI"]

    subgraph VERCEL["Vercel · Next.js App Router"]
      PAGES["Candidate / Job / Sourcing Pages"]
      API["Authenticated Route Handlers"]
      ORCH["CV Discovery Orchestrator"]
      CRON["Vercel Cron Trigger"]
      BATCH["Bounded Job Processor"]
      FETCH["Safe Fetch Gateway"]
    end

    subgraph SUPABASE["Supabase"]
      AUTH["Supabase Auth"]
      DB[("PostgreSQL<br/>Candidates · Sources · CV Jobs<br/>CV Metadata · Audit")]
      QUEUE["Atomic Job Claim / Lease"]
      STORAGE[("Private Storage Bucket<br/>Original CV files")]
      RLS["RLS + Storage Policies"]
    end

    subgraph SOURCES["Public source adapters"]
      GITHUB["GitHub API / Known public repositories"]
      PROFILE["Candidate personal websites"]
      INSTITUTION["University / Lab profiles"]
      PAPERS["Paper / author records"]
      PATENTS["Patent records"]
    end

    DEEPSEEK["DeepSeek API<br/>JD analysis / search-term assistance"]
    SCAN["File safety / malware scanning"]

    USER --> WEB --> PAGES
    PAGES --> API
    API --> AUTH
    API --> ORCH
    ORCH --> DB
    ORCH --> QUEUE
    CRON --> BATCH
    BATCH --> QUEUE
    BATCH --> GITHUB
    BATCH --> PROFILE
    BATCH --> INSTITUTION
    BATCH --> PAPERS
    BATCH --> PATENTS
    BATCH --> FETCH
    FETCH --> SCAN
    SCAN --> STORAGE
    BATCH --> DB
    PAGES --> STORAGE
    DB --- RLS
    STORAGE --- RLS
    API --> DEEPSEEK
~~~

### Component responsibilities

| Component | Responsibility |
|---|---|
| Next.js UI | Candidate profile, CV status, source review, original-file download |
| Authenticated Route Handlers | Session validation, role / ownership checks, job creation, signed download |
| CV Discovery Orchestrator | Create idempotent discovery jobs and coordinate source adapters |
| Source Adapters | Discover candidate pages and CV document links through permitted interfaces |
| Safe Fetch Gateway | Validate URLs, redirects, network destinations and response limits |
| Bounded Job Processor | Execute a small number of queued jobs within the current function time budget |
| File Safety Scanner | Validate file format and scan untrusted documents before release |
| Supabase PostgreSQL | Candidate references, source evidence, jobs, metadata, statuses and audit |
| Supabase Storage | Private storage of original CV bytes |
| DeepSeek | JD analysis and search-term assistance; never CV document generation |

---

## 3. Source Discovery Architecture

### 3.1 Source priority

~~~mermaid
flowchart TD
    C["Verified Candidate Profile"]
    C --> P1["Candidate-owned personal website"]
    C --> P2["University / Lab / Institution profile"]
    C --> P3["Known public GitHub profile / repository"]
    C --> P4["Conference / public research profile"]
    C --> P5["Paper and patent metadata"]

    P1 --> LINK["Extract public profile links"]
    P2 --> LINK
    P3 --> LINK
    P4 --> LINK
    P5 --> ID["Identity / profile discovery clues"]
    ID --> LINK

    LINK --> CLASSIFY["Classify candidate links"]
    CLASSIFY --> CV{"Likely CV / Resume file?"}
    CV -->|Yes| VERIFY["Candidate-document association review"]
    CV -->|No| IGNORE["Ignore / retain relevant profile source"]
~~~

### 3.2 Source roles and limitations

| Source | Use | Important limitation |
|---|---|---|
| Personal website | Preferred direct CV source | Must verify candidate ownership and site terms |
| University / lab page | Preferred institutional CV source | Institution page must identify the candidate clearly |
| GitHub | Public profile links and files in known repositories | Not a general CV database; API search has indexing and rate limits |
| Papers / OpenAlex / Crossref-like metadata | Find author identity, affiliations and profile links | Research records are not CV documents |
| Patents | Identity, inventor and institution clues | Patent records are not CV documents |
| ORCID | Researcher identity and public researcher URLs, subject to terms | Public API terms prohibit use in connection with a revenue-generating product or service; do not use the Public API for Recruit Mail production unless an appropriate Member API / membership agreement is in place |

### 3.3 GitHub-specific implementation notes

- Use GitHub APIs for public profile and repository metadata.
- For a known repository, Git Trees / Contents endpoints can enumerate files and identify filenames such as CV.pdf or resume.pdf.
- Do not assume global Code Search will discover all PDF CVs. GitHub Code Search has a 10 requests/minute search limit, searches only the default branch, and indexes files smaller than 384 KB. Binary PDF discovery must not depend on text code search.
- Do not clone or recursively crawl arbitrary user repositories without a clear product need and source-policy review.
- Respect API rate limits, caching requirements and source terms.

### 3.4 Search-provider decision

A general web search provider has not yet been selected.

Before choosing one, compare:
- Commercial-use rights.
- Search result retention and display rules.
- API rate limits and pricing.
- Whether direct document URLs are returned.
- Regional availability.
- Candidate privacy and data-processing terms.

No search-provider API should be assumed free or commercially reusable until reviewed.

---

## 4. CV Retrieval Pipeline

~~~mermaid
sequenceDiagram
    participant UI as Recruiter UI
    participant API as Next.js API
    participant DB as Supabase DB
    participant JOB as Job Processor
    participant SRC as Source Adapter
    participant SAFE as Safe Fetch Gateway
    participant SCAN as File Scanner
    participant STORE as Private Storage

    UI->>API: Start CV discovery for candidate
    API->>DB: Validate user / candidate ownership
    API->>DB: Create idempotent discovery job
    API-->>UI: Job ID + QUEUED
    JOB->>DB: Atomically claim job + lease
    JOB->>SRC: Inspect permitted candidate sources
    SRC-->>JOB: Candidate profile pages + document links
    JOB->>DB: Save source candidates and evidence
    JOB->>SAFE: Validate candidate CV URL
    SAFE-->>JOB: URL / redirect / network checks passed
    JOB->>SAFE: Fetch original bytes
    SAFE-->>JOB: Original stream + response metadata
    JOB->>SCAN: MIME, signature, size, hash, malware checks
    SCAN-->>JOB: PASS or QUARANTINE
    alt All checks and storage policy pass
      JOB->>STORE: Store original bytes privately
      JOB->>DB: Save file metadata + AVAILABLE
    else Storage permission unclear
      JOB->>DB: Save source URL only + LINK_ONLY
    else Identity / security failure
      JOB->>DB: MANUAL_REVIEW or BLOCKED
    end
    UI->>API: Request CV download
    API->>DB: Verify ownership and AVAILABLE status
    API->>STORE: Create short-lived signed URL
    API-->>UI: Authorized download URL
~~~

### 4.1 Job creation

The browser never controls arbitrary fetch URLs directly.

1. User opens a Candidate Profile or a discovery process creates a verified candidate record.
2. The authenticated API checks user identity, candidate ownership and access scope.
3. The server creates a CV discovery job with a stable idempotency key.
4. The UI receives a job identifier and polls / subscribes to the job status.
5. The worker claims jobs atomically using PostgreSQL row locking and a lease.

### 4.2 Candidate link discovery

Each source adapter returns a normalized record:

- Candidate ID.
- Source type.
- Source profile URL.
- Discovered document URL.
- Link label / surrounding text.
- Discovery timestamp.
- Identity evidence.
- Source terms / storage assessment.
- Adapter response metadata.

The original source record must be stored separately from any DeepSeek summary or inferred classification.

### 4.3 Candidate-document association

Before download, verify that the document belongs to the target candidate.

Strong evidence examples:
- The CV is linked from the candidate's personal website.
- The CV is linked from an institution page that identifies the candidate.
- The candidate's public profile explicitly links to the hosting page.
- A user has manually confirmed the association.

Weak evidence:
- Matching name only.
- Same first / last name on a generic file host.
- Similar research keywords without identity linkage.
- A third-party page that does not identify the document owner.

Weak evidence must route to MANUAL_REVIEW or be rejected.

### 4.4 Source rights gate

A file being reachable without login does not by itself establish permission to make and retain a copy.

The retrieval policy must produce one of:
- STORAGE_ALLOWED: the source terms and documented processing basis allow an internal copy.
- LINK_ONLY: a public source link can be retained, but copying is not confirmed.
- MANUAL_REVIEW: more information or human review is needed.
- BLOCKED: the source or applicable restrictions prohibit retrieval.

Only STORAGE_ALLOWED proceeds to file retrieval.

---

## 5. Safe Fetch and File Security

All source URLs and downloaded files are untrusted.

### 5.1 URL / SSRF controls

- Allow only HTTP and HTTPS; prefer HTTPS.
- Block localhost, private, loopback, link-local, multicast and cloud metadata IP ranges.
- Resolve DNS and validate every resolved address before connection.
- Revalidate the destination after every redirect.
- Limit redirect count (initial target: 3).
- Block non-standard ports unless a source adapter explicitly requires and approves them.
- Reject URL credentials and malformed URLs.
- Apply connection and total timeouts.
- Enforce per-host concurrency and rate limits.
- Do not forward application cookies, OAuth tokens or internal headers to external hosts.
- Never fetch arbitrary URLs supplied by a model output.
- Do not bypass CAPTCHA, login, paywall or access controls.

### 5.2 File validation

- Allow PDF first; add DOCX only after safe handling is tested.
- Do not auto-fetch legacy DOC, archives, executables, scripts or unknown binary formats in the initial release.
- Validate response Content-Length when present.
- Enforce a configurable maximum file size.
- Validate MIME type against magic bytes.
- Treat filename extension as a hint only.
- Calculate SHA-256 while streaming.
- Reject truncated, malformed or mismatched files.
- Do not execute macros, embedded scripts, JavaScript, attachments or active content.
- Parse / scan documents in a constrained process with CPU, memory and time limits.
- Quarantine files until the required security scan passes.
- The initial release must decide and test an antivirus / malware-scanning mechanism before enabling automatic file downloads to users.

### 5.3 Safe serving

- Store original CVs in a private Supabase Storage bucket.
- Do not use public buckets or permanent public URLs.
- Verify user session and candidate access on every download request.
- Issue short-lived signed URLs only after authorization.
- Prefer attachment download with the original filename.
- If inline preview is added, use a hardened viewer and restrictive content handling; preview must not execute document active content.
- Never return raw file bytes through a normal JSON API response.

---

## 6. Proposed Data Model

These are proposed V2 tables, not claims about the current V1 database schema. Final names and foreign keys must be reconciled against the actual V1 migrations before implementation.

### 6.1 cv_discovery_jobs

| Column | Purpose |
|---|---|
| id | Job primary key |
| owner_id | User / workspace owner |
| candidate_id | Candidate being checked |
| status | QUEUED / SEARCHING / COMPLETE / FAILED etc. |
| sources_requested | Selected source adapters |
| idempotency_key | Prevent duplicate jobs |
| attempt_count | Retry count |
| lease_until | Worker lease expiration |
| started_at / completed_at | Job lifecycle |
| last_error_code | Sanitized failure category |
| created_at | Audit timestamp |

### 6.2 cv_source_candidates

| Column | Purpose |
|---|---|
| id | Source candidate record |
| job_id | Discovery job |
| candidate_id | Target candidate |
| source_type | Website / institution / GitHub / other |
| source_page_url | Page where link was discovered |
| document_url | Candidate CV link |
| link_label | Anchor text / label |
| identity_evidence | Structured evidence |
| identity_review_status | VERIFIED / MANUAL_REVIEW / REJECTED |
| rights_status | STORAGE_ALLOWED / LINK_ONLY / MANUAL_REVIEW / BLOCKED |
| discovery_status | DISCOVERED / FETCHABLE / LINK_ONLY / BLOCKED |
| discovered_at | Discovery timestamp |

### 6.3 cv_documents

| Column | Purpose |
|---|---|
| id | Document primary key |
| owner_id | Authorized user / workspace |
| candidate_id | Associated candidate |
| source_candidate_id | Verified source candidate |
| original_filename | Original filename |
| detected_mime_type | MIME verified against file signature |
| file_size_bytes | Original file size |
| sha256 | Integrity and deduplication |
| storage_bucket | Private bucket |
| storage_path | Private object path |
| source_url | Original document URL |
| source_page_url | Page linking to the CV |
| source_type | Origin adapter |
| retrieval_status | QUARANTINED / AVAILABLE / BLOCKED / DELETED |
| scan_status | PENDING / PASS / FAIL |
| rights_status | STORAGE_ALLOWED / LINK_ONLY / etc. |
| retrieved_at | Retrieval timestamp |
| retention_until | Retention deadline |
| deleted_at | Deletion timestamp |

### 6.4 cv_access_events

Record:
- User ID.
- CV document ID.
- Action (VIEW / DOWNLOAD / DELETE / REVIEW / LINK_OPEN).
- Timestamp.
- Result.
- Minimal request metadata required for security auditing.

Do not log document content, signed URL tokens or source authentication credentials.

### 6.5 Storage layout

Use a private bucket, for example:

- Bucket: candidate-cv-private
- Object path: workspace_id / candidate_id / document_id / original_filename

Object paths must not expose personal information unnecessarily. Prefer opaque IDs over candidate names or email addresses.

---

## 7. Queue and Job State Machine

~~~mermaid
stateDiagram-v2
    [*] --> QUEUED
    QUEUED --> SEARCHING
    SEARCHING --> FOUND_LINK
    SEARCHING --> NOT_FOUND
    SEARCHING --> FAILED
    FOUND_LINK --> MANUAL_REVIEW
    FOUND_LINK --> LINK_ONLY
    FOUND_LINK --> DOWNLOADING
    MANUAL_REVIEW --> DOWNLOADING: approved
    MANUAL_REVIEW --> LINK_ONLY: no copy permission
    DOWNLOADING --> SCANNING
    DOWNLOADING --> FAILED
    SCANNING --> AVAILABLE: checks pass
    SCANNING --> BLOCKED: checks fail
    AVAILABLE --> DELETED
    LINK_ONLY --> [*]
    NOT_FOUND --> [*]
    FAILED --> QUEUED: bounded retry
    BLOCKED --> [*]
    DELETED --> [*]
~~~

### Queue guarantees

- Atomic claim with SKIP LOCKED or equivalent.
- Lease-based recovery after worker interruption.
- Idempotency key per candidate + discovery scope + policy version.
- Exponential backoff for transient network and 5xx failures.
- Respect Retry-After for 429.
- No retries that attempt to bypass 401 / 403 / CAPTCHA / paywall.
- Dead-letter / terminal state after bounded attempts.
- No duplicate object write for identical SHA-256.
- UNKNOWN / partial outcomes require verification before another download attempt.

---

## 8. Vercel + Supabase Deployment Strategy

### 8.1 Initial topology

- Vercel hosts Next.js UI and authenticated Route Handlers.
- Supabase Auth handles user sessions.
- Supabase PostgreSQL stores candidate references, source evidence, jobs and metadata.
- Supabase Storage stores original CV files in a private bucket.
- Vercel Cron triggers bounded job processing.
- DeepSeek is called server-side only for supported semantic tasks.
- No dedicated Worker server is required at the start.

### 8.2 File transfer constraints

Vercel documents a 4.5 MB request / response payload limit for Functions. This means the application must not proxy the CV binary through a browser-facing JSON API request or response.

Preferred pattern:
- The server-side retrieval processor fetches the source file.
- The processor streams or uploads the original file directly to Supabase Storage using a server-side credential path.
- The browser receives only metadata and a short-lived authorized download URL.
- The implementation must test memory, duration and storage upload behavior with representative PDF / DOCX files.

If the selected Vercel execution path cannot reliably stream or process the target file sizes within its actual plan limits, move only the file-fetch / scan job to an independent Worker. Do not migrate the entire application.

### 8.3 When to add an independent Worker

Do not rent a server before evidence exists.

Evaluate a Worker only when measured conditions show:
- CV source crawling / link discovery regularly exceeds Vercel function duration.
- File scanning or parsing exceeds function memory / CPU budgets.
- Large file transfers are unreliable in the current execution environment.
- Queue backlog cannot be controlled with bounded Vercel jobs and appropriate scheduling.
- Required retry / concurrency controls cannot be met by the current platform.

Before approving a Worker, document task volume, duration, file-size distribution, failure rates, expected monthly cost, monitoring, secrets management, deployment and recovery procedures.

---

## 9. DeepSeek Integration Boundary

DeepSeek is not a crawler and must not receive unrestricted network access.

Permitted future uses:
- JD extraction and structured requirement analysis.
- Search-term expansion based on the JD.
- Optional classification of page text / anchor labels as a likely CV link, with deterministic validation afterward.

Not permitted:
- Generating a replacement CV.
- Filling missing education or employment details.
- Guessing document URLs or candidate contact details.
- Deciding legal storage permission.
- Downloading arbitrary model-suggested URLs.
- Treating model output as proof that a document belongs to a candidate.

All source retrieval, URL validation, MIME checking, file hashing and storage decisions must be deterministic server-side code with auditable rules.

---

## 10. Privacy, Compliance and Data Governance

CV files contain personal data. Public availability does not remove the need for a documented lawful basis and transparent processing.

Before Production:
- Define the controller and processor roles.
- Document the recruitment sourcing purpose and lawful basis.
- Assess legitimate-interest balancing where applicable; do not assume it automatically applies.
- Define candidate transparency / notice process.
- Define retention and deletion schedule.
- Provide a way to remove a CV and associated source records.
- Restrict access to authorized recruiters and administrators.
- Avoid sensitive-category data and unrelated personal information.
- Respect source terms, copyright and database rights.
- Record whether the source permits copying or only linking.
- Conduct legal / privacy review for target markets, including GDPR where applicable.

### ORCID restriction

ORCID's Public API Terms of Service grant a non-commercial license and explicitly prohibit use in connection with a revenue-generating product or service. Recruit Mail must not use the ORCID Public API as a production commercial data adapter unless the organization has an appropriate ORCID Member API / membership arrangement and has confirmed the applicable terms.

ORCID profile links may be treated as a human-review clue, but the product must not silently route around API restrictions by scraping the registry.

---

## 11. Observability and Operations

Track:
- Discovery jobs by source and status.
- CV links found per source.
- Link-only / manual-review / blocked rates.
- Download success and failure categories.
- File-size distribution.
- Scan failures and quarantine count.
- Hash duplicate rate.
- Function duration, memory and queue backlog.
- Storage usage and retention cleanup.
- Per-user access and deletion events.

Alerts:
- Repeated source 429 / 403.
- Sudden increase in fetch failures.
- Unexpected file type or size spikes.
- Malware scan unavailable or failing.
- Queue lease recovery failures.
- Storage deletion failures.
- Unauthorized download attempts.

Logs must use opaque IDs and sanitized error codes. Do not log CV contents, access tokens, signed URLs or personal data unnecessarily.

---

## 12. Implementation Phases

### Phase 0 — Source, Legal and Security Feasibility

Deliver:
- Select initial CV sources.
- Confirm search provider and source terms.
- Confirm commercial-use rights.
- Define candidate identity proof.
- Select file safety / malware scanning approach.
- Confirm initial file formats and size limits.
- Define retention and deletion policy.

Exit criteria:
- At least one permitted source can reliably surface CV links for real candidate profiles.
- Storage and privacy policy are documented.
- SSRF and file-security threat model reviewed.
- ORCID Public API is not used for commercial production without the correct membership / contract.

### Phase 1 — CV Link Discovery

Deliver:
- CV discovery job model.
- First source adapters.
- Candidate-owned page link extraction.
- CV link classifier.
- Source evidence and status UI.
- NOT_FOUND / LINK_ONLY / MANUAL_REVIEW states.

Exit criteria:
- Discovery works on a manually curated test set.
- False candidate-document associations are measured.
- No file download is required to complete link discovery.

### Phase 2 — Original CV Retrieval

Deliver:
- Safe Fetch Gateway.
- PDF retrieval.
- DOCX support after validation.
- MIME and magic-byte checks.
- SHA-256 hashing.
- Quarantine / scanning.
- Private Supabase Storage.
- Authorized download and audit.

Exit criteria:
- Original bytes preserved.
- Files are private and access-controlled.
- Security checks pass.
- Link-only and blocked policies work.
- Delete and retention cleanup are tested.

### Phase 3 — Candidate Profile Integration

Deliver:
- Original CV panel.
- Search / retry controls.
- Multiple CV version list.
- Source and retrieval metadata.
- Candidate-level CV status.

Exit criteria:
- Candidate record and CV document remain correctly associated.
- User can inspect source and download the original.
- No AI-generated document appears.

### Phase 4 — Controlled Beta

Deliver:
- Real JD / candidate sample evaluation.
- Retrieval precision and recall measurement.
- Source quality report.
- Storage / Worker cost report.
- Privacy and security review.
- Operational dashboards.

Exit criteria:
- Product owner approves pilot.
- No unresolved critical security or privacy blocker.
- Retrieval metrics meet the agreed threshold.

---

## 13. Test Strategy

### Unit tests
- URL parser and normalizer.
- SSRF address blocking.
- Redirect validation.
- CV link classification.
- Identity evidence scoring.
- Rights-state transitions.
- MIME / magic-byte validation.
- Size-limit enforcement.
- SHA-256 deduplication.
- Job idempotency and retry policy.

### Integration tests
- GitHub known-repository tree enumeration.
- Personal / institutional page link discovery using fixtures.
- Public PDF retrieval.
- DOCX container validation.
- Supabase private bucket upload.
- Signed URL authorization.
- RLS cross-user isolation.
- File deletion and metadata cleanup.
- Scanner pass / fail / timeout.

### E2E tests
- Candidate profile → Search CV → AVAILABLE → Download Original.
- Candidate profile → Search CV → NOT_FOUND.
- CV link found → LINK_ONLY.
- Ambiguous identity → MANUAL_REVIEW.
- Malicious / invalid file → BLOCKED.
- Unauthorized user cannot download another user's CV.
- No AI CV generation endpoint or button exists.

---

## 14. Official References

- GitHub REST API — Search: https://docs.github.com/en/rest/search/search
- GitHub REST API — Git Trees: https://docs.github.com/en/rest/git/trees
- ORCID API — Read a record: https://info.orcid.org/documentation/api-tutorials/api-tutorial-read-data-on-a-record/
- ORCID Public API Terms: https://info.orcid.org/public-client-terms-of-service/
- OpenAlex API: https://help.openalex.org/api/
- Supabase Storage: https://supabase.com/docs/guides/storage
- Supabase Storage access control: https://supabase.com/docs/guides/storage/security/access-control
- Vercel Function limits: https://vercel.com/docs/functions/limitations
- GDPR Regulation: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
- European Commission GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en

---

## 15. Change Log

| Date | Change |
|---|---|
| 2026-12-13 | Initial V2.0 CV Retrieval architecture drafted after product owner selected original CV retrieval only. |

---

**Architecture status:** Proposed — Pending Product Approval.  
**Implementation status:** Not implemented. This document is not implementation authorization.
