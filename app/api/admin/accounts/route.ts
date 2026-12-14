import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { generateInitialPassword, isValidUsername, normalizeUsername } from "@/lib/v2/accounts";
import { createUsernameAccount } from "@/lib/v2/create-account";
import { ensureLinkOrganizationId } from "@/lib/v2/org";

export const runtime = "nodejs";

const schema = z.object({
  username: z.string().min(3).max(32),
  displayName: z.string().min(1).max(60),
  role: z.enum(["ADMIN", "USER"]).default("USER"),
});

/**
 * Admin creates a username account (V2). Usernames may repeat: there is
 * deliberately NO duplicate-username check. Each account gets a unique
 * synthetic auth email (random suffix), and same-name accounts are
 * distinguished at login by their own password. Random initial password
 * is returned ONCE in this response for the admin to hand over; it is
 * never stored in plaintext, logged, audited, or emailed. First login
 * forces a password change.
 */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查用户名与显示名");
    const username = normalizeUsername(parsed.data.username);
    if (!isValidUsername(username))
      throw new ApiError(400, "INVALID_USERNAME", "用户名须以字母开头，3-32 位小写字母/数字/._-");
    const organizationId = await ensureLinkOrganizationId();
    const initialPassword = generateInitialPassword();
    const created = await createUsernameAccount({
      username, displayName: parsed.data.displayName, role: parsed.data.role,
      initialPassword, organizationId,
    });
    const createdUser = { id: created.id };
    await writeAudit(adminUser.id, "V2_ACCOUNT_CREATED", "profile", createdUser.id, { username, role: parsed.data.role });
    return ok({ id: createdUser.id, username, displayName: parsed.data.displayName, initialPassword }, 201);
  } catch (error) { return fail(error); }
}
