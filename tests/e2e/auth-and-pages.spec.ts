import { expect, test } from "@playwright/test";

test("SEC-01 unauthenticated business pages redirect to login", async ({ page }) => {
  for (const path of ["/", "/bulk-send", "/ai-send", "/email-accounts", "/history", "/admin", "/admin/users", "/admin/history", "/admin/audit", "/admin/settings", "/admin/suppression", "/admin/announcements", "/admin/invites", "/admin/queue", "/admin/exports"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
});

test("login then homepage shows the two core entries only", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: "用更智能的方式，触达合适的人才。" })).toBeVisible();
  await expect(page.getByRole("link", { name: "批量发送" })).toBeVisible();
  await expect(page.getByRole("link", { name: "智能生成并发送" })).toBeVisible();
  await expect(page.getByText("未连接邮箱")).toBeVisible();
});

test("authenticated business pages render inside the protected shell", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: "用更智能的方式，触达合适的人才。" })).toBeVisible();
  await page.getByRole("link", { name: "批量发送" }).click();
  await expect(page.getByRole("heading", { name: "批量发送" })).toBeVisible();
  await expect(page.getByText("未连接邮箱")).toBeVisible();
});

test("admin dashboard renders overview sections for admin", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: "用更智能的方式，触达合适的人才。" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "管理后台" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "概览" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "邮箱连接状态" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "邀请状态" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "队列状态" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "AI 用量" })).toBeVisible();
});

test("admin batch-1 pages render for admin", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: "用更智能的方式，触达合适的人才。" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "发送与 AI 趋势" })).toBeVisible();
  await page.goto("/admin/history");
  await expect(page.getByRole("heading", { name: "全局发送记录" })).toBeVisible();
  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { name: "操作审计" })).toBeVisible();
});

test("admin batch-2 pages render and outlook shows developing notice", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: "用更智能的方式，触达合适的人才。" })).toBeVisible();
  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { name: "系统设置" })).toBeVisible();
  await page.goto("/admin/suppression");
  await expect(page.getByRole("heading", { name: "勿扰名单", exact: true })).toBeVisible();
  await page.goto("/admin/announcements");
  await expect(page.getByRole("heading", { name: "系统公告" })).toBeVisible();
  await page.goto("/admin/invites");
  await expect(page.getByRole("heading", { name: "邀请管理" })).toBeVisible();
  await page.goto("/email-accounts");
  await page.getByRole("button", { name: "连接 Outlook" }).click();
  await expect(page.getByText("功能正在开发中...")).toBeVisible();
  await expect(page).toHaveURL(/\/email-accounts/);
});

test("admin batch-3 pages render for admin", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: "用更智能的方式，触达合适的人才。" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "异常提醒" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "邮箱健康巡检" })).toBeVisible();
  await page.goto("/admin/queue");
  await expect(page.getByRole("heading", { name: "队列任务" })).toBeVisible();
  await page.goto("/admin/exports");
  await expect(page.getByRole("heading", { name: "数据导出", exact: true })).toBeVisible();
});
