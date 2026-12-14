import { expect, test } from "@playwright/test";

test("SEC-01 unauthenticated business pages redirect to login", async ({ page }) => {
  for (const path of ["/", "/bulk-send", "/ai-send", "/email-accounts", "/history", "/admin", "/admin/users", "/admin/history", "/admin/audit", "/admin/settings", "/admin/suppression", "/admin/announcements", "/admin/invites", "/admin/queue", "/admin/exports", "/candidates", "/talent", "/mail", "/settings", "/auth/change-password"]) {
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

async function loginAsAdmin(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
}

test("login ?disabled=1 shows the disabled notice", async ({ page }) => {
  await page.goto("/login?disabled=1");
  await expect(page.getByText("账号已被停用，请联系管理员处理后再登录。")).toBeVisible();
});

test("change-password page redirects non-must-change users to settings", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/auth/change-password");
  await expect(page).toHaveURL(/\/settings#change-password/);
  await expect(page.getByRole("heading", { name: "修改密码" })).toBeVisible();
  await expect(page.getByRole("link", { name: "去管理" })).toHaveAttribute("href", "/email-accounts");
});

test("candidate detail edits profile and AI draft carries recipient", async ({ page }) => {
  await loginAsAdmin(page);
  let patchBody: Record<string, unknown> | null = null;
  await page.route("**/api/candidates/33333333-3333-4333-8333-333333333333", async (route) => {
    patchBody = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: {} }) });
  });
  await page.goto("/candidates/33333333-3333-4333-8333-333333333333");
  await expect(page.getByRole("heading", { name: "张三" })).toBeVisible();
  await page.getByLabel("当前职位", { exact: true }).fill("具身智能算法负责人");
  await page.getByLabel("当前公司", { exact: true }).fill("新公司");
  await page.getByLabel("候选人简介", { exact: true }).fill("更新后的简介。");
  await page.getByRole("button", { name: "保存候选人信息" }).click();
  await expect(page.getByText("候选人信息已保存")).toBeVisible();
  expect(patchBody).toEqual({
    currentTitle: "具身智能算法负责人", currentCompany: "新公司", summary: "更新后的简介。",
  });
  await page.getByRole("link", { name: "用 AI 起草触达邮件" }).click();
  await expect(page).toHaveURL(/\/ai-send\?candidateEmail=zhangsan%40example\.com/);
  await expect(page.getByLabel(/候选人邮箱/)).toHaveValue("zhangsan@example.com");
  await expect(page.getByLabel(/候选人姓名/)).toHaveValue("张三");
});

test("candidate add form submits phone, location and summary", async ({ page }) => {
  await loginAsAdmin(page);
  let postBody: Record<string, unknown> | null = null;
  await page.route("**/api/candidates", async (route) => {
    if (route.request().method() === "POST") {
      postBody = route.request().postDataJSON();
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ success: true, data: { id: "x" } }) });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [] }) });
    }
  });
  await page.goto("/candidates");
  await page.getByLabel("候选人姓名（必填）").fill("李四");
  await page.getByLabel("候选人电话").fill("13900000000");
  await page.getByLabel("候选人城市").fill("上海");
  await page.getByLabel("候选人简介").fill("机器人感知背景。");
  await page.getByRole("button", { name: "添加", exact: true }).click();
  await expect(page.getByText("候选人已添加")).toBeVisible();
  expect(postBody).toMatchObject({ fullName: "李四", phone: "13900000000", location: "上海", summary: "机器人感知背景。" });
});

test("history date filter sends dateFrom/dateTo", async ({ page }) => {
  await loginAsAdmin(page);
  const urls: string[] = [];
  await page.route("**/api/history**", async (route) => {
    urls.push(route.request().url());
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ success: true, data: { items: [], page: 1, pageSize: 20, total: 0 } }),
    });
  });
  await page.goto("/history");
  await page.getByLabel("开始日期").fill("2026-12-01");
  await page.getByLabel("结束日期").fill("2026-12-14");
  await expect.poll(() => urls.some((u) => u.includes("dateFrom=") && u.includes("dateTo="))).toBe(true);
  const last = new URL(urls.filter((u) => u.includes("dateTo=")).at(-1)!);
  const from = new Date(last.searchParams.get("dateFrom")!);
  const to = new Date(last.searchParams.get("dateTo")!);
  expect(to.getTime() - from.getTime()).toBeGreaterThan(13 * 24 * 3600 * 1000);
  await page.getByRole("button", { name: "清除日期" }).click();
  await expect(page.getByLabel("开始日期")).toHaveValue("");
});

test("AI page mailbox load failure is not reported as no mailbox", async ({ page }) => {
  await loginAsAdmin(page);
  await page.route("**/api/email-accounts", async (route) => {
    await route.fulfill({
      status: 500, contentType: "application/json",
      body: JSON.stringify({ success: false, error: { code: "INTERNAL_ERROR", message: "邮箱服务暂时异常" } }),
    });
  });
  await page.route("**/api/ai/generate-email", async (route) => {
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ success: true, data: { subject: "邀约", body: "正文", notes: [] } }),
    });
  });
  await page.goto("/ai-send");
  await expect(page.getByText(/发件邮箱加载失败/).first()).toBeVisible();
  await page.getByRole("button", { name: "生成邮件草稿" }).click();
  await expect(page.getByText("草稿（可编辑）")).toBeVisible();
  await expect(page.getByText(/发件邮箱加载失败/).first()).toBeVisible();
  await expect(page.getByText(/暂无可用邮箱/)).toHaveCount(0);
});

test("expired mailbox row reconnects through Gmail", async ({ page }) => {
  await loginAsAdmin(page);
  await page.route("**/api/email-accounts", async (route) => {
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: [{
          id: "acc-1", provider: "GMAIL", email_address: "me@example.com",
          connection_status: "REAUTH_REQUIRED", is_default: true, last_verified_at: null,
        }],
      }),
    });
  });
  await page.route("**/api/email-accounts/oauth/google", async (route) => {
    await route.fulfill({ status: 200, contentType: "text/html", body: "<p>google oauth</p>" });
  });
  await page.goto("/email-accounts");
  await expect(page.getByText(/授权失效，需重新连接/)).toBeVisible();
  await page.getByRole("button", { name: "重新连接" }).click();
  await expect(page).toHaveURL(/\/api\/email-accounts\/oauth\/google/);
});

test("username login resolves same-name candidates server-side", async ({ page }) => {
  // Mock Supabase returns one candidate profile for the username query;
  // the server verifies the password against that account and sets the
  // session cookie. Duplicate usernames use the same path per candidate.
  await page.goto("/login");
  await page.getByLabel("用户名").fill("calloway");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.getByText(/用户名可以重复/)).toBeVisible();
});

test("admin batch-creates consultant accounts with per-person results", async ({ page }) => {
  await page.route("**/api/admin/accounts/batch", async (route) => {
    const body = route.request().postDataJSON();
    expect(body.accounts).toHaveLength(13);
    expect(body.accounts[0]).toEqual({ name: "Amy", role: "USER" });
    expect(body.accounts[12]).toEqual({ name: "Tracy", role: "USER" });
    await route.fulfill({
      status: 201, contentType: "application/json",
      body: JSON.stringify({ success: true, data: {
        results: [
          { name: "Amy", username: "amy", status: "created" },
          { name: "Jack", username: "jack", status: "skipped", reason: "账号已存在，已跳过" },
          { name: "Tracy", username: "tracy", status: "failed", reason: "创建失败，请重试" },
        ],
        summary: { created: 1, skipped: 1, failed: 1 },
      } }),
    });
  });
  await loginAsAdmin(page);
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "批量创建顾问账号" })).toBeVisible();
  await expect(page.getByText(/AmyLinkHR/)).toBeVisible();
  await expect(page.getByLabel("勾选 Amy")).toBeChecked();
  await expect(page.getByLabel("勾选 Tracy")).toBeChecked();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /一键批量创建/ }).click();
  await expect(page.getByText(/批量建号完成：成功 1，跳过 1，失败 1/)).toBeVisible();
  await expect(page.getByText(/Amy（amy） 创建成功/)).toBeVisible();
  await expect(page.getByText(/Jack（jack） 账号已存在/)).toBeVisible();
});
