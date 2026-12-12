export type ProfileStatus = "INVITED" | "ACTIVE" | "DISABLED";
export type ProfileRole = "ADMIN" | "USER";

/** Only ACTIVE accounts may use business pages and APIs. */
export function canAccessBusiness(status: ProfileStatus): boolean {
  return status === "ACTIVE";
}

/**
 * Admin-driven transitions. Activation (INVITED -> ACTIVE) is deliberately
 * NOT admin-driven: the invited user must set their own password first and
 * the server flips the status in POST /api/auth/activate.
 */
export function isAllowedAdminTransition(from: ProfileStatus, to: ProfileStatus): boolean {
  if (from === "ACTIVE" && to === "DISABLED") return true;
  if (from === "DISABLED" && to === "ACTIVE") return true;
  if (from === "INVITED" && to === "DISABLED") return true;
  return false;
}

/** Where a signed-in profile belongs when it hits a business page. */
export function pageRedirectFor(status: ProfileStatus | null): string | null {
  if (status === "ACTIVE") return null;
  if (status === "INVITED") return "/auth/set-password";
  if (status === "DISABLED") return "/login?disabled=1";
  return "/login";
}
