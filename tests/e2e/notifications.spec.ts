import { test, expect, type Page } from "@playwright/test";

const USER = process.env.E2E_USER ?? "admin";
const PASS = process.env.E2E_PASS ?? "admin123";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel(/username/i).fill(USER);
  await page.getByLabel(/password/i).fill(PASS);
  await page.getByRole("button", { name: /sign in|login/i }).click();
  await page.waitForURL(/\/dashboard|\/$/);
}

async function totalFiltered(page: Page): Promise<number> {
  const txt = await page
    .locator("text=/Total \\(filtered\\)/i")
    .locator("..")
    .locator("div.text-2xl")
    .innerText()
    .catch(() => "0");
  return Number(txt.trim()) || 0;
}

test.describe("Notifications delivery log", () => {
  test("Send test appends two 'test' rows with expected statuses", async ({ page }) => {
    await login(page);
    await page.goto("/notifications");

    // Filter to 'test' events so the count is deterministic.
    await page.getByLabel(/^event$/i).selectOption("test");
    await page.getByRole("button", { name: /apply/i }).click();
    await page.waitForTimeout(400);
    const before = await totalFiltered(page);

    // Fire the test send.
    await page.getByRole("button", { name: /send test/i }).click();
    await expect(page.getByTestId("test-result")).toBeVisible({ timeout: 8000 });
    const resultText = (await page.getByTestId("test-result").innerText()).toLowerCase();

    // Refresh filtered list.
    await page.getByRole("button", { name: /apply/i }).click();
    await page.waitForTimeout(500);
    const after = await totalFiltered(page);

    // Two rows (claim + appointment) must have been recorded.
    expect(after).toBeGreaterThanOrEqual(before + 2);

    // Inspect the two most recent 'test' rows and confirm their statuses are valid.
    const rows = page.locator("tbody tr[data-notif-status]");
    await expect(rows.first()).toBeVisible();
    const statuses = await rows.evaluateAll(
      (els) => els.slice(0, 2).map((e) => (e as HTMLElement).dataset.notifStatus),
    );
    for (const s of statuses) {
      expect(["sent", "failed", "not_configured"]).toContain(s);
    }

    // Cross-check: banner text and log status agree on whether delivery succeeded.
    if (resultText.includes("not sent")) {
      expect(statuses.some((s) => s !== "sent")).toBeTruthy();
    }
  });

  test("Retry button appears on non-sent rows and re-invokes delivery", async ({ page }) => {
    await login(page);
    await page.goto("/notifications");

    // Prime the log so at least one row exists.
    await page.getByRole("button", { name: /send test/i }).click();
    await expect(page.getByTestId("test-result")).toBeVisible({ timeout: 8000 });
    await page.getByRole("button", { name: /apply/i }).click();
    await page.waitForTimeout(500);

    const nonSentRow = page
      .locator('tbody tr[data-notif-status]:not([data-notif-status="sent"])')
      .first();
    const rowExists = await nonSentRow.count();
    test.skip(rowExists === 0, "No non-sent notifications available to retry.");

    await nonSentRow.getByRole("button", { name: /retry/i }).click();
    await expect(page.getByText(/Last retry:/i)).toBeVisible({ timeout: 8000 });
  });
});
