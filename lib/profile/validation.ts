export const AVATAR_MAX_BYTES = 512 * 1024;

export function validateDisplayName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name || name.length > 40) return null;
  if (/[<>\u0000-\u001f\u007f]/.test(name)) return null;
  return name;
}

const MAGIC: Record<string, (b: Buffer) => boolean> = {
  "image/png": (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/jpeg": (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/webp": (b) => b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP",
};

/** Validate avatar data URL: png/jpeg/webp only, magic bytes must match, ≤512KB decoded. */
export function validateAvatarDataUrl(raw: unknown): { ok: true; dataUrl: string; mime: string; bytes: number } | { ok: false; message: string } {
  if (typeof raw !== "string") return { ok: false, message: "请选择头像图片" };
  const m = raw.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return { ok: false, message: "头像仅支持 PNG、JPG 或 WebP 图片" };
  let buf: Buffer;
  try { buf = Buffer.from(m[2], "base64"); } catch { return { ok: false, message: "头像图片数据无效" }; }
  if (!buf.length || buf.length > AVATAR_MAX_BYTES)
    return { ok: false, message: "头像图片不能超过 512KB，请换一张小图" };
  if (!MAGIC[m[1]](buf)) return { ok: false, message: "头像文件内容与图片格式不符" };
  return { ok: true, dataUrl: raw, mime: m[1], bytes: buf.length };
}
