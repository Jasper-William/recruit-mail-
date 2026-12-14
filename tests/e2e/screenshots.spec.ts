import { expect, test } from "@playwright/test";

const viewports = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
];
const pages = [
  { name: "home", path: "/" },
  { name: "bulk-send", path: "/bulk-send" },
  { name: "ai-send", path: "/ai-send" },
  { name: "email-accounts", path: "/email-accounts" },
  { name: "history", path: "/history" },
  { name: "admin-users", path: "/admin/users" },
];

test("capture visual acceptance screenshots", async ({ page }) => {
  // 25 full-page captures; under parallel E2E load this exceeds the
  // default 60s test timeout without anything being broken.
  test.setTimeout(240_000);
  await page.setViewportSize(viewports[0]);
  await page.goto("/login");
  await page.screenshot({ path: "docs/screenshots/login-1440x900.png" });
  await page.getByLabel("用户名").fill("admin@example.com");
  await page.getByLabel("密码").fill("test-password-123");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const target of pages) {
      await page.goto(target.path);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `docs/screenshots/${target.name}-${viewport.name}.png` });
    }
  }
});
