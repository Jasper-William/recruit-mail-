/**
 * Upload validation for JD/resume text extraction (SEC-12/SEC-13).
 * Extension alone is never trusted: magic bytes and container structure
 * are checked, and DOCX (zip) uncompressed size is capped against
 * zip-bomb style expansion before any parser runs.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_DOCX_UNCOMPRESSED_BYTES = 20 * 1024 * 1024;

export type UploadKind = "txt" | "docx" | "pdf";

export class UploadValidationError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Sum of uncompressed entry sizes from a zip central directory, or null. */
export function zipUncompressedSize(buffer: Buffer): number | null {
  // End of central directory record: signature PK\x05\x06, searched from tail.
  const minEocd = 22;
  if (buffer.length < minEocd) return null;
  let eocd = -1;
  for (let i = buffer.length - minEocd; i >= Math.max(0, buffer.length - minEocd - 65536); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const entries = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  let total = 0;
  for (let n = 0; n < entries; n++) {
    if (offset + 46 > buffer.length) return null;
    if (buffer.readUInt32LE(offset) !== 0x02014b50) return null; // PK\x01\x02
    total += buffer.readUInt32LE(offset + 24); // uncompressed size
    if (total > MAX_DOCX_UNCOMPRESSED_BYTES) return total;
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return total;
}

function looksLikeText(buffer: Buffer): boolean {
  const sample = buffer.subarray(0, Math.min(buffer.length, 8192));
  if (sample.includes(0)) return false; // NUL byte: binary, not text
  const decoded = sample.toString("utf8");
  const replacements = (decoded.match(/\uFFFD/g) ?? []).length;
  return replacements <= Math.max(4, decoded.length * 0.02);
}

export function validateUpload(fileName: string, buffer: Buffer): UploadKind {
  if (buffer.length === 0)
    throw new UploadValidationError("EMPTY_FILE", "文件为空，请重新选择");
  if (buffer.length > MAX_UPLOAD_BYTES)
    throw new UploadValidationError("FILE_TOO_LARGE", "文件过大，请控制在 5MB 以内");

  const name = fileName.toLowerCase();
  if (name.endsWith(".txt")) {
    if (!looksLikeText(buffer))
      throw new UploadValidationError("INVALID_FILE", "文件格式不正确，请上传纯文本文件");
    return "txt";
  }
  if (name.endsWith(".docx")) {
    if (buffer.subarray(0, 2).toString() !== "PK")
      throw new UploadValidationError("INVALID_FILE", "文件格式不正确");
    // A real DOCX is an OOXML zip containing word/document.xml.
    if (!buffer.includes("word/document.xml") || !buffer.includes("[Content_Types].xml"))
      throw new UploadValidationError("INVALID_FILE", "文件格式不正确，请上传标准 DOCX 文件");
    const uncompressed = zipUncompressedSize(buffer);
    if (uncompressed === null)
      throw new UploadValidationError("INVALID_FILE", "文件格式不正确，请上传标准 DOCX 文件");
    if (uncompressed > MAX_DOCX_UNCOMPRESSED_BYTES)
      throw new UploadValidationError("FILE_TOO_LARGE", "文件解压后过大，请精简后重试");
    return "docx";
  }
  if (name.endsWith(".pdf")) {
    if (!buffer.subarray(0, 1024).includes("%PDF-"))
      throw new UploadValidationError("INVALID_FILE", "文件格式不正确");
    return "pdf";
  }
  throw new UploadValidationError("UNSUPPORTED_FILE", "仅支持 TXT / PDF / DOCX，请粘贴文本");
}
