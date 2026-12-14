import { timingSafeEqual } from "node:crypto";
import { ApiError, configMissing } from "@/lib/utils/api";

/** Verify Vercel Cron Bearer <redacted> in constant time. */
export function requireCronAuth(request: Request): void {
  const secret = process.env.CRON_SECRET;
  if (!secret) configMissing("CRON_SECRET");
  const auth = request.headers.get("authorization") || "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(auth);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw new ApiError(401, "UNAUTHORIZED", "未授权");
}
