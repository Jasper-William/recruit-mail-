import { requireUser } from "@/lib/auth/session";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;

/** Extract text from an uploaded JD/resume in memory. Files are not stored. */
export async function POST(request: Request) {
  try {
    await requireUser();
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "VALIDATION_ERROR", "请选择文件");
    if (file.size > MAX_BYTES) throw new ApiError(400, "FILE_TOO_LARGE", "文件过大，请控制在 5MB 以内");
    const name = file.name.toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());
    let text = "";
    if (name.endsWith(".txt")) {
      text = buffer.toString("utf8");
    } else if (name.endsWith(".docx")) {
      if (buffer.subarray(0, 2).toString() !== "PK") throw new ApiError(400, "INVALID_FILE", "文件格式不正确");
      const mammoth = (await import("mammoth")).default;
      text = (await mammoth.extractRawText({ buffer })).value;
    } else if (name.endsWith(".pdf")) {
      if (buffer.subarray(0, 4).toString() !== "%PDF") throw new ApiError(400, "INVALID_FILE", "文件格式不正确");
      const pdfParse = (await import("pdf-parse")).default;
      text = (await pdfParse(buffer)).text;
    } else {
      throw new ApiError(400, "UNSUPPORTED_FILE", "仅支持 TXT / PDF / DOCX，请粘贴文本");
    }
    text = text.trim();
    if (!text) throw new ApiError(400, "EMPTY_FILE", "无法读取文件内容，请粘贴文本");
    if (text.length > 30000) text = text.slice(0, 30000);
    return ok({ text });
  } catch (error) {
    return fail(error);
  }
}
