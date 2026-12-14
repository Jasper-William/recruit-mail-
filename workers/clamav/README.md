# ClamAV Worker（独立部署）

负责人决策：独立 ClamAV Worker、无预算（自建 clamd）。

- 部署：一台可运行 `clamd` 的主机/容器，旁路运行 `node workers/clamav/worker.mjs`。
- 环境：`CLAMD_HOST`、`CLAMD_PORT=3310`、`PORT=8787`、`CLAMAV_WORKER_TOKEN`（与主应用一致）。
- 主应用设置 `CLAMAV_WORKER_URL=https://<worker>` 与 `CLAMAV_WORKER_TOKEN`。
- 未配置时主应用扫描状态为 `NOT_CONFIGURED`，文件不可下载，绝不假装已扫描。
- 病毒库更新（freshclam）与 worker 监控由部署方负责，属下一阶段运维项。
