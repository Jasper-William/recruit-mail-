import { randomBytes } from "node:crypto";

export const USERNAME_RE = /^[a-z][a-z0-9_.-]{2,31}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}
export function isValidUsername(raw: string): boolean {
  return USERNAME_RE.test(normalizeUsername(raw));
}

/** Synthetic Supabase Auth email for username accounts (never mailed). */
export function usernameToAuthEmail(username: string): string {
  const domain = (process.env.V2_USERNAME_DOMAIN || "users.link-hr.local").trim().toLowerCase();
  return `${normalizeUsername(username)}@${domain}`;
}

/** Login accepts a username (V2) or an email (V1 compatibility). */
export function loginIdentifierToEmail(identifier: string): string {
  const value = identifier.trim().toLowerCase();
  return value.includes("@") ? value : usernameToAuthEmail(value);
}

const PW_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
/** One-time initial password, shown once to the creating admin only. */
export function generateInitialPassword(length = 16): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => PW_ALPHABET[b % PW_ALPHABET.length]).join("");
}
