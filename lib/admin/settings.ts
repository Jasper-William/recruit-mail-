import { supabaseAdmin } from "@/lib/db/supabase";

/**
 * Admin-tunable send limits stored in public.app_settings (migration 0006).
 * Until that migration is applied in production the table does not exist,
 * so every read falls back to the existing env defaults and never throws.
 */

export interface AppSettings {
  /** Max bulk recipients per user per Shanghai calendar day. */
  bulkDailyLimitPerUser: number;
  /** Max AI draft generations per user per hour. */
  aiHourlyLimitPerUser: number;
}

export interface AppSettingsResult {
  settings: AppSettings;
  /** "db" when app_settings was readable, "env" when falling back. */
  source: "db" | "env";
  tableReady: boolean;
}

export const SETTING_KEYS = {
  bulkDailyLimitPerUser: "bulk_daily_limit_per_user",
  aiHourlyLimitPerUser: "ai_hourly_limit_per_user",
} as const;

export const SETTING_BOUNDS = {
  bulkDailyLimitPerUser: { min: 1, max: 100000 },
  aiHourlyLimitPerUser: { min: 1, max: 10000 },
} as const;

export function envDefaultSettings(): AppSettings {
  return {
    bulkDailyLimitPerUser: positiveInt(process.env.BULK_MAX_RECIPIENTS, 500),
    aiHourlyLimitPerUser: positiveInt(process.env.AI_RATE_LIMIT_PER_HOUR, 30),
  };
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

/** Clamp a candidate setting value; returns null when not a usable integer. */
export function sanitizeSettingValue(
  field: keyof AppSettings,
  value: unknown,
): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n)) return null;
  const { min, max } = SETTING_BOUNDS[field];
  if (n < min || n > max) return null;
  return n;
}

/** Pure merge of app_settings rows over env defaults (unit-testable). */
export function mergeSettings(
  rows: Array<{ key: string; value: unknown }> | null | undefined,
  defaults: AppSettings = envDefaultSettings(),
): AppSettings {
  const out = { ...defaults };
  for (const row of rows ?? []) {
    if (row.key === SETTING_KEYS.bulkDailyLimitPerUser) {
      const v = sanitizeSettingValue("bulkDailyLimitPerUser", row.value);
      if (v !== null) out.bulkDailyLimitPerUser = v;
    } else if (row.key === SETTING_KEYS.aiHourlyLimitPerUser) {
      const v = sanitizeSettingValue("aiHourlyLimitPerUser", row.value);
      if (v !== null) out.aiHourlyLimitPerUser = v;
    }
  }
  return out;
}

/** Read settings; missing table / any DB error falls back to env defaults. */
export async function getAppSettings(): Promise<AppSettingsResult> {
  const defaults = envDefaultSettings();
  try {
    const { data, error } = await supabaseAdmin()
      .from("app_settings")
      .select("key,value");
    if (error) return { settings: defaults, source: "env", tableReady: false };
    return { settings: mergeSettings(data ?? [], defaults), source: "db", tableReady: true };
  } catch {
    return { settings: defaults, source: "env", tableReady: false };
  }
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Active announcements for logged-in users; [] until migration 0006 runs. */
export async function getActiveAnnouncements(limit = 3): Promise<Announcement[]> {
  try {
    const { data, error } = await supabaseAdmin()
      .from("announcements")
      .select("id,title,body,is_active,created_at,updated_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) return [];
    return (data ?? []) as Announcement[];
  } catch {
    return [];
  }
}

/** Shanghai calendar-day start as an ISO instant (for daily bulk usage). */
export function shanghaiDayStartIso(now = new Date()): string {
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const startUtcMs =
    Date.UTC(shanghai.getUTCFullYear(), shanghai.getUTCMonth(), shanghai.getUTCDate()) -
    8 * 60 * 60 * 1000;
  return new Date(startUtcMs).toISOString();
}

/** Pure daily-limit decision (unit-testable). */
export function checkDailyBulkLimit(
  usedToday: number,
  requested: number,
  limit: number,
): { allowed: boolean; remaining: number } {
  const remaining = Math.max(0, limit - usedToday);
  return { allowed: requested <= remaining, remaining };
}
