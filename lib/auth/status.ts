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
  return false;
}

/** Where a signed-in profile belongs when it hits a business page. */
export function pageRedirectFor(status: ProfileStatus | null): string | null {
  if (status === "ACTIVE") return null;
  if (status === "INVITED") return "/auth/set-password";
  if (status === "DISABLED") return "/login?disabled=1";
  return "/login";
}

/**
 * Guard for the forced first-login password change page. Only ACTIVE
 * accounts still flagged must_change_password may stay; everyone else is
 * sent to the flow that fits them (regular password change lives in
 * personal settings and verifies the current password).
 */
export function changePasswordRedirectFor(
  profile: { status: ProfileStatus; must_change_password?: boolean } | null,
): string | null {
  if (!profile) return "/login";
  if (profile.status === "DISABLED") return "/login?disabled=1";
  if (profile.status === "INVITED") return "/auth/set-password";
  if (!profile.must_change_password) return "/settings#change-password";
  return null;
}
