"use client";

import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch } from "@/components/ui/client-api";

interface SettingsResponse {
  settings: { bulkDailyLimitPerUser: number; aiHourlyLimitPerUser: number };
  source: "db" | "env";
  tableReady: boolean;
}

export function SettingsClient() {
  const [bulk, setBulk] = useState("");
  const [ai, setAi] = useState("");
  const [meta, setMeta] = useState<SettingsResponse | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = useCallback((r: SettingsResponse) => {
    setMeta(r);
    setBulk(String(r.settings.bulkDailyLimitPerUser));
    setAi(String(r.settings.aiHourlyLimitPerUser));
  }, []);

  useEffect(() => {
    apiFetch<SettingsResponse>("/api/admin/settings").then(apply).catch((e: Error) => setError(e.message));
  }, [apply]);

  async function save() {
    setError(""); setNotice(""); setBusy(true);
    try {
      const r = await apiFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          bulkDailyLimitPerUser: Number(bulk),
          aiHourlyLimitPerUser: Number(ai),
        }),
      });
      apply(r);
      setNotice("限额已保存，立即生效。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      {meta && !meta.tableReady && (
        <Notice kind="error">
          设置表尚未就绪（迁移 0006 未在 Supabase 执行），当前使用环境变量默认值，保存将失败。执行迁移后即可在此调整。
        </Notice>
      )}
      <div className="glass space-y-5 rounded-[36px] px-7 py-8 sm:px-10">
        <h2 className="text-[19px] font-semibold">发送限额</h2>
        <label className="block text-[15px] font-semibold">
          每人每日批量上限（人）
          <input className="field mt-2" type="number" min={1} value={bulk}
            onChange={(e) => setBulk(e.target.value)} />
          <span className="mt-1 block text-[13px] font-normal text-[#6e6e73] dark:text-[#b8b8c0]">
            按 Asia/Shanghai 自然日统计每位用户创建的批量任务收件人数。
          </span>
        </label>
        <label className="block text-[15px] font-semibold">
          每人每小时 AI 生成上限（次）
          <input className="field mt-2" type="number" min={1} value={ai}
            onChange={(e) => setAi(e.target.value)} />
        </label>
        <button className="btn-primary" type="button" disabled={busy} onClick={save}>
          {busy ? "保存中…" : "保存限额"}
        </button>
        {meta && (
          <p className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">
            当前来源：{meta.source === "db" ? "数据库设置" : "环境变量默认值"}
          </p>
        )}
      </div>
    </div>
  );
}
