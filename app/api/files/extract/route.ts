import { requireUser } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MAX_UPLOAD_BYTES,
  UploadValidationError,
  validateUpload,
} from "@/lib/security/file-upload";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

/** Extract text from an uploaded JD/resume in memory. Files are not stored. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`file-extract:${user.id}`, 60, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "文件解析次数已达上限，请稍后再试");

    // Reject oversized bodies before buffering them (multipart overhead slack).
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_UPLOAD_BYTES + 1024 * 1024)
      throw new ApiError(400, "FILE_TOO_LARGE", "文件过大，请控制在 5MB 以内");

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "VALIDATION_ERROR", "请选择文件");
    if (file.size > MAX_UPLOAD_BYTES)
      throw new ApiError(400, "FILE_TOO_LARGE", "文件过大，请控制在 5MB 以内");

    const buffer = Buffer.from(await file.arrayBuffer());
    let kind;
    try {
      kind = validateUpload(file.name, buffer);
    } catch (error) {
      if (error instanceof UploadValidationError)
        throw new ApiError(400, error.code, error.message);
      throw error;
    }

    let text = "";
    try {
      if (kind === "txt") {
        text = buffer.toString("utf8");
      } else if (kind === "docx") {
        const mammoth = (await import("mammoth")).default;
        text = (await mammoth.extractRawText({ buffer })).value;
      } else {
        const pdfParse = (await import("pdf-parse")).default;
        text = (await pdfParse(buffer)).text;
      }
    } catch {
      // Corrupt/encrypted parser input is a client error, not a 500.
      throw new ApiError(400, "INVALID_FILE", "无法解析该文件，请确认文件未损坏或粘贴文本");
    }
    text = text.trim();
    if (!text) throw new ApiError(400, "EMPTY_FILE", "无法读取文件内容，请粘贴文本");
    if (text.length > 30000) text = text.slice(0, 30000);
    return ok({ text });
  } catch (error) {
    return fail(error);
  }
}
