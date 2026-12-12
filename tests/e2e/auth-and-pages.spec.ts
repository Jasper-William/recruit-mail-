import { expect, test } from "@playwright/test";

test("SEC-01 unauthenticated business pages redirect to login", async ({ page }) => {
  for (const path of ["/", "/bulk-send", "/ai-send", "/email-accounts", "/history", "/admin/users"]) {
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
