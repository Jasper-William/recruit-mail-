import { isValidUsername, normalizeUsername } from "./accounts";

/** Preset consultant roster for one-click batch account creation. */
export const PRESET_CONSULTANTS = [
  "Amy", "Jack", "Susan", "Ella", "Lily", "Walter", "Roya",
  "Jane", "Ivy", "Robin", "Ethan", "May", "Tracy",
] as const;

export interface BatchAccountInput {
  name: string;
  role: "ADMIN" | "USER";
}

export interface DerivedBatchAccount {
  /** Display name, first letter upper / rest lower (e.g. "Amy"). */
  displayName: string;
  /** Login username, lowercase English name (e.g. "amy"). */
  username: string;
  /**
   * Predictable initial password requested by the product owner:
   * capitalized English name + "LinkHR" (e.g. "AmyLinkHR").
   * Predictable by design; product owner decided batch accounts are
   * NOT forced to change password (must_change_password=false), so the
   * UI only suggests changing it.
   */
  initialPassword: string;
  role: "ADMIN" | "USER";
}

/** "aMY" -> "Amy"; non-letters are stripped by validation upstream. */
export function capitalizeName(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function deriveBatchAccount(input: BatchAccountInput): DerivedBatchAccount | null {
  const displayName = capitalizeName(input.name);
  const username = normalizeUsername(displayName);
  if (!/^[A-Za-z]+$/.test(displayName) || !isValidUsername(username)) return null;
  return {
    displayName,
    username,
    initialPassword: `${displayName}LinkHR`,
    role: input.role,
  };
}

export interface PreparedBatch {
  accounts: DerivedBatchAccount[];
  /** Entries dropped before creation, with the reason shown to the admin. */
  rejected: { name: string; reason: string }[];
}

/**
 * Validate + de-duplicate a batch request. Duplicate names inside one
 * request are skipped (reported), invalid names are rejected (reported);
 * neither aborts the whole batch.
 */
export function prepareBatchAccounts(inputs: BatchAccountInput[]): PreparedBatch {
  const accounts: DerivedBatchAccount[] = [];
  const rejected: PreparedBatch["rejected"] = [];
  const seen = new Set<string>();
  for (const input of inputs) {
    const derived = deriveBatchAccount(input);
    if (!derived) {
      rejected.push({ name: input.name, reason: "英文名不合法（须为 3-32 位英文字母）" });
      continue;
    }
    if (seen.has(derived.username)) {
      rejected.push({ name: derived.displayName, reason: "本次名单内重复，已跳过" });
      continue;
    }
    seen.add(derived.username);
    accounts.push(derived);
  }
  return { accounts, rejected };
}
