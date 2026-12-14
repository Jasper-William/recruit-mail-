import { randomBytes } from "node:crypto";

export const USERNAME_RE = /^[a-z][a-z0-9_.-]{2,31}$/;

/**
 * Upper bound on same-name accounts checked during one login. This bounds
 * password-verification work (and brute-force amplification) while leaving
 * ample room for intentional duplicate usernames.
 */
export const MAX_USERNAME_LOGIN_CANDIDATES = 20;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}
export function isValidUsername(raw: string): boolean {
  return USERNAME_RE.test(normalizeUsername(raw));
}

function usernameDomain(): string {
  return (process.env.V2_USERNAME_DOMAIN || "users.link-hr.local").trim().toLowerCase();
}

/**
 * Legacy synthetic Supabase Auth email used by accounts created before
 * duplicate usernames were allowed. Kept only so those accounts can still
 * be resolved at login; new accounts must use uniqueUsernameAuthEmail().
 */
export function usernameToAuthEmail(username: string): string {
  return `${normalizeUsername(username)}@${usernameDomain()}`;
}

/**
 * Synthetic Supabase Auth email for a NEW username account. Usernames may
 * repeat, so the auth identity carries a random suffix and is unique even
 * when several profiles share one username. Never mailed or shown as the
 * login name; login resolves username -> candidate profiles server-side
 * and distinguishes same-name accounts by password.
 */
export function uniqueUsernameAuthEmail(username: string): string {
  const suffix = randomBytes(8).toString("hex");
  return `${normalizeUsername(username)}.${suffix}@${usernameDomain()}`;
}

/** Login accepts a username (V2) or an email (V1 compatibility). */
export function loginIdentifierToEmail(identifier: string): string {
  const value = identifier.trim().toLowerCase();
  return value.includes("@") ? value : usernameToAuthEmail(value);
}

export interface UsernameLoginCandidate {
  id: string;
  email: string;
  status: string;
  created_at?: string | null;
}

const STATUS_PRIORITY: Record<string, number> = {
  ACTIVE: 0,
  INVITED: 1,
  DISABLED: 2,
};

/**
 * Pick the account to sign in when several same-name accounts match the
 * supplied password (only possible if their passwords were set identically;
 * initial passwords are random per account). Usable accounts win over
 * invited/disabled ones, then the earliest-created account wins, so the
 * result is deterministic.
 */
export function chooseUsernameLoginCandidate<T extends UsernameLoginCandidate>(
  matches: T[],
): T | null {
  if (matches.length === 0) return null;
  return [...matches].sort((a, b) => {
    const byStatus = (STATUS_PRIORITY[a.status] ?? 3) - (STATUS_PRIORITY[b.status] ?? 3);
    if (byStatus !== 0) return byStatus;
    return String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
  })[0];
}

const PW_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
/** One-time initial password, shown once to the creating admin only. */
export function generateInitialPassword(length = 16): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => PW_ALPHABET[b % PW_ALPHABET.length]).join("");
}
