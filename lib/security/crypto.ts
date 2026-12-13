import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { configMissing } from "@/lib/utils/api";

/**
 * AES-256-GCM encryption for OAuth refresh tokens and SMTP passwords.
 * TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key, server-only.
 * Format: v1.<iv b64>.<authTag b64>.<ciphertext b64>
 */
function key(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw) configMissing("TOKEN_ENCRYPTION_KEY");
  const buf = Buffer.from(raw!, "base64");
  if (buf.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY must decode to 32 bytes");
  return buf;
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}

export function decryptSecret(payload: string): string {
  const [version, ivB64, tagB64, dataB64] = payload.split(".");
  if (version !== "v1" || !ivB64 || !tagB64 || !dataB64) throw new Error("Unsupported credential format");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}
