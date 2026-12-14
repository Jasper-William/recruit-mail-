// Bootstrap the first V2 admin account. DESIGN/SCRIPT ONLY in Phase 1:
// production execution requires separate owner approval (old accounts are
// retired at cutover, not by this script). Default is dry-run.
//
// Usage (non-production first):
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//   V2_ADMIN_USERNAME=admin V2_ADMIN_DISPLAY_NAME=管理员 \
//   node scripts/create-v2-admin.mjs            # dry-run, prints plan
//   ... CONFIRM_V2_ADMIN_CREATE=yes node scripts/create-v2-admin.mjs --execute
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const username = (process.env.V2_ADMIN_USERNAME || "").trim().toLowerCase();
const displayName = process.env.V2_ADMIN_DISPLAY_NAME || "管理员";
const execute = process.argv.includes("--execute");
if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(username)) {
  console.error("Set V2_ADMIN_USERNAME (3-32 chars, starts with a letter).");
  process.exit(1);
}
console.log(`Plan: create V2 admin username=${username} displayName=${displayName} org=link must_change_password=true`);
if (!execute) { console.log("Dry-run only. Re-run with --execute after approval."); process.exit(0); }
if (process.env.CONFIRM_V2_ADMIN_CREATE !== "yes") {
  console.error("Refusing: set CONFIRM_V2_ADMIN_CREATE=yes to execute.");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Missing Supabase env."); process.exit(1); }
const admin = createClient(url, key, { auth: { persistSession: false } });
const { data: org } = await admin.from("organizations").select("id").eq("slug", "link").single();
if (!org) { console.error("Link organization missing; apply migration 0007 first."); process.exit(1); }
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
const password = Array.from(randomBytes(16), (b) => alphabet[b % alphabet.length]).join("");
// Usernames may repeat: synthetic auth email carries a random suffix.
const email = `${username}.${randomBytes(8).toString("hex")}@${process.env.V2_USERNAME_DOMAIN || "users.link-hr.local"}`;
const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (error || !data.user) { console.error("Create failed:", error?.message); process.exit(1); }
const { error: profileError } = await admin.from("profiles").insert({
  id: data.user.id, email, username, display_name: displayName,
  role: "ADMIN", status: "ACTIVE", must_change_password: true, organization_id: org.id,
});
if (profileError) { await admin.auth.admin.deleteUser(data.user.id); console.error(profileError.message); process.exit(1); }
await admin.from("organization_members").insert({ organization_id: org.id, user_id: data.user.id, role: "OWNER" });
console.log(`Created admin ${username}. One-time initial password (hand over securely, shown once): ${password}`);
