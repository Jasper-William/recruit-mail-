import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data, requestId: randomUUID() }, { status });
}

export function fail(error: unknown) {
  const requestId = randomUUID();
  if (error instanceof ApiError) {
    return NextResponse.json(
      { success: false, error: { code: error.code, message: error.message }, requestId },
      { status: error.status },
    );
  }
  // Never leak stack traces or provider secrets to the client.
  console.error("api_error", requestId, error instanceof Error ? error.message : "unknown");
  return NextResponse.json(
    { success: false, error: { code: "INTERNAL_ERROR", message: "服务暂时不可用，请稍后重试" }, requestId },
    { status: 500 },
  );
}

export function configMissing(what: string): never {
  throw new ApiError(503, "CONFIG_MISSING", `${what} 尚未配置，无法执行此操作`);
}
