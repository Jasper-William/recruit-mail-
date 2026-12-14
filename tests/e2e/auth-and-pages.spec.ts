import { expect, test } from "@playwright/test";

test("SEC-01 unauthenticated business pages redirect to login", async ({ page }) => {
  for (const path of ["/", "/bulk-send", "/ai-send", "/email-accounts", "/history", "/admin", "/admin/users", "/admin/history", "/admin/audit", "/admin/settings", "/admin/suppression", "/admin/announcements", "/admin/invites", "/admin/queue", "/admin/exports", "/candidates", "/talent", "/mail", "/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
});

test("login then dashboard shows the three V2 entries", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "AI 寻访" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "候选人库" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "邮件触达" }).first()).toBeVisible();
  await expect(page.getByText("未连接邮箱")).toBeVisible();
});

test("authenticated business pages render inside the protected shell", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await page.getByRole("link", { name: "邮件触达" }).last().click();
  await expect(page.getByRole("heading", { name: "邮件触达" })).toBeVisible();
  await expect(page.getByRole("link", { name: "批量发送" })).toBeVisible();
  await expect(page.getByRole("link", { name: "AI 生成邮件（点对点）" })).toBeVisible();
  await page.getByRole("link", { name: "批量发送" }).click();
  await expect(page.getByRole("heading", { name: "批量发送" })).toBeVisible();
  await expect(page.getByText("未连接邮箱")).toBeVisible();
});

test("admin dashboard renders overview sections for admin", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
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
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "发送与 AI 趋势" })).toBeVisible();
  await page.goto("/admin/history");
  await expect(page.getByRole("heading", { name: "全局发送记录" })).toBeVisible();
  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { name: "操作审计" })).toBeVisible();
});

test("admin batch-2 pages render and outlook shows developing notice", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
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
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "异常提醒" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "邮箱健康巡检" })).toBeVisible();
  await page.goto("/admin/queue");
  await expect(page.getByRole("heading", { name: "队列任务" })).toBeVisible();
  await page.goto("/admin/exports");
  await expect(page.getByRole("heading", { name: "数据导出", exact: true })).toBeVisible();
});

test("v2 candidates and talent pages render", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await page.goto("/candidates");
  await expect(page.getByRole("heading", { name: "候选人库" })).toBeVisible();
  await page.goto("/talent");
  await expect(page.getByRole("heading", { name: "AI 寻访" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "JD 智能寻访" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "搜索历史" })).toBeVisible();
  await page.goto("/mail");
  await expect(page.getByRole("heading", { name: "邮件触达" })).toBeVisible();
  await expect(page.getByRole("link", { name: "AI 生成邮件（点对点）" })).toBeVisible();
  await expect(page.getByText("手动发送")).toBeVisible();
});

test("personal settings page renders profile, account and password sections", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await page.getByRole("button", { name: "用户菜单" }).click();
  await page.getByRole("menuitem", { name: "个人设置" }).click();
  await expect(page.getByRole("heading", { name: "个人设置" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "个人资料" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "账号信息" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "修改密码" })).toBeVisible();
  await expect(page.getByLabel("显示名字")).toHaveValue("Admin");
});

test("phase5 dark scheme renders readable dashboard", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  const colors = await page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    return { color: cs.color, scheme: cs.colorScheme };
  });
  expect(colors.color).toBe("rgb(245, 245, 247)");
  expect(colors.scheme).toContain("dark");
});

test("phase5 mobile nav visible and user menu closes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "主导航" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "用户菜单" }).click();
  await expect(page.getByRole("menuitem", { name: "个人设置" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem", { name: "个人设置" })).toHaveCount(0);
});

test("admin creates username account and sees initial password once", async ({ page }) => {
  await page.route("**/api/admin/accounts", async (route) => {
    const body = route.request().postDataJSON();
    expect(body).toEqual({ username: "calloway", displayName: "Calloway", role: "ADMIN" });
    await route.fulfill({
      status: 201, contentType: "application/json",
      body: JSON.stringify({ success: true, data: { id: "22222222-2222-4222-8222-222222222222", username: "calloway", displayName: "Calloway", initialPassword: "Test-Initial-Pw-123" } }),
    });
  });
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "创建用户名账号" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "邮箱邀请（旧方式）" })).toBeVisible();
  await page.getByLabel("用户名", { exact: true }).fill("Calloway");
  await page.getByLabel("显示名").fill("Calloway");
  await page.getByLabel("账号角色").selectOption("ADMIN");
  await page.getByRole("button", { name: "创建账号" }).click();
  await expect(page.getByLabel("初始密码")).toHaveValue("Test-Initial-Pw-123");
  await expect(page.getByText(/只显示这一次/)).toBeVisible();
  await expect(page.getByRole("button", { name: "复制初始密码" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "我已保存，关闭" }).click();
  await expect(page.getByLabel("初始密码")).toHaveCount(0);
});
