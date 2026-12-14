# Link-HR V2.0.1 第一阶段

> 状态：IMPLEMENTED + TESTED（本地），未推送、未上线、未执行生产迁移。
> 负责人决策（2026-12-14）：JD 智能寻访 + 指定候选人/关键词搜索；Exa 优先 PoC；
> 用户名全平台唯一；老账号作废不迁移（生产切换时另行审批，本阶段不动生产数据）；
> 每家公司完全独立、预留接口、先只做 Link 一家；独立 ClamAV Worker 无预算；
> 候选人 = AI 搜索 + 手动添加 + 邮件联系人手动导入；
> Dashboard 入口 = AI 寻访 / 候选人库 / 邮件触达，花朵 Logo。

## 本阶段交付

- 组织/成员/用户名登录基础：迁移 `0007_v2_phase1.sql`（加法式、组织隔离 RLS）、
  管理员建号 API（随机初始密码一次性展示、强制改密）、登录页用户名（兼容邮箱）、
  强制改密页与守卫、`scripts/create-v2-admin.mjs`（默认 dry-run，生产执行需另行审批）。
- Dashboard 新首页：Hello 问候、三入口、花朵 Logo、中文、跟随系统明暗主题基础。
- 候选人库：手动添加、列表/搜索、详情/状态、邮件联系人手动导入，组织内共享。
- 邮件触达入口保留现有批量/AI/连接/历史/队列，未改邮件发送路径。
- Exa 搜索接口抽象与 PoC：双模式手动触发；无 `EXA_API_KEY` 明确报错不假装结果；
  结果不自动建档、不自动联系。
- ClamAV Worker 接口与独立 worker 骨架（`workers/clamav`）；未配置时
  `NOT_CONFIGURED`，文件不可下载、绝不假装已扫描。

## 上线前置（下一阶段/审批）

1. 非生产 Supabase 执行迁移 0007 并验证 RLS/建号/改密/候选人隔离。
2. Exa API key + 供应商条款审核（PoC 后再生产使用）。
3. ClamAV worker 部署（clamd + freshclam）与 `CLAMAV_WORKER_URL/TOKEN`。
4. 老账号作废与新管理员生成：生产切换单独审批、备份与回滚方案。
5. CV Discovery 全链路（来源 Gate、私有存储、30 天删除）属后续阶段。
