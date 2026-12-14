// Test double for Supabase Auth + PostgREST, used ONLY by E2E/screenshot
// runs. It never ships in the product and must not be used to claim real
// integration verification.
import { createServer } from "node:http";

const USER = {
  id: "11111111-1111-4111-8111-111111111111",
  aud: "authenticated",
  role: "authenticated",
  email: "admin@example.com",
  email_confirmed_at: new Date().toISOString(),
  app_metadata: {},
  user_metadata: {},
  created_at: new Date().toISOString(),
};
const PROFILE = { id: USER.id, email: USER.email, role: "ADMIN", status: "ACTIVE", display_name: "Admin", created_at: USER.created_at };
const ORG_MEMBER = { organization_id: "org-1", organizations: { name: "邻客咨询" } };
const CANDIDATE = {
  id: "33333333-3333-4333-8333-333333333333", organization_id: "org-1",
  full_name: "张三", email: "zhangsan@example.com", phone: "13800000000",
  current_title: "机器人算法工程师", current_company: "示例机器人公司",
  location: "深圳", summary: "具身智能方向候选人。", source: "MANUAL",
  status: "NEW", created_by: USER.id,
  created_at: USER.created_at, updated_at: USER.created_at,
};
const SESSION = {
  access_token: "test-access-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "test-refresh-token",
  user: USER,
};

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "*",
  });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (req.method === "OPTIONS") return send(res, 200, {});
  if (url.pathname === "/auth/v1/token") return send(res, 200, SESSION);
  if (url.pathname === "/auth/v1/user") {
    if (req.method === "PUT") return send(res, 200, USER);
    return send(res, 200, USER);
  }
  if (url.pathname === "/auth/v1/logout") return send(res, 204, {});
  if (url.pathname.startsWith("/rest/v1/profiles")) {
    const accept = req.headers.accept || "";
    return send(res, 200, accept.includes("vnd.pgrst.object") ? PROFILE : [PROFILE]);
  }
  if (url.pathname.startsWith("/rest/v1/organization_members")) {
    const accept = req.headers.accept || "";
    return send(res, 200, accept.includes("vnd.pgrst.object") ? ORG_MEMBER : [ORG_MEMBER]);
  }
  if (url.pathname.startsWith("/rest/v1/candidates")) {
    const accept = req.headers.accept || "";
    res.setHeader("Content-Range", "0-0/1");
    if (req.method === "HEAD") { res.writeHead(200, { "Access-Control-Allow-Origin": "*" }); return res.end(); }
    return send(res, 200, accept.includes("vnd.pgrst.object") ? CANDIDATE : [CANDIDATE]);
  }
  if (url.pathname.startsWith("/rest/v1/email_accounts")) return send(res, 200, []);
  if (url.pathname.startsWith("/rest/v1/email_messages")) {
    res.setHeader("Content-Range", "0-0/0");
    return send(res, 200, []);
  }
  if (url.pathname.startsWith("/rest/v1/")) return send(res, 200, []);
  return send(res, 404, { message: "not found" });
});

const port = Number(process.env.MOCK_SUPABASE_PORT || 54321);
server.listen(port, "127.0.0.1", () => console.log(`mock-supabase on ${port}`));
