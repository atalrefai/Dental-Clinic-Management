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

async function countAuditRows(page: Page, action: string): Promise<number> {
  await page.goto("/audit");
  await page.getByLabel(/action/i).selectOption(action).catch(() => {});
  await page.getByRole("button", { name: /apply/i }).click();
  // Allow the mutation query to resolve.
  await page.waitForTimeout(500);
  const rows = await page.locator("tbody tr").count();
  return rows;
}

test.describe("Invoices bulk actions", () => {
  test("bulk approve/issue writes bulk_status_change audit rows", async ({ page }) => {
    await login(page);
    const before = await countAuditRows(page, "bulk_status_change");

    await page.goto("/invoices");
    const rowCheckboxes = page.locator('tbody input[type="checkbox"]:not(:disabled)');
    const available = await rowCheckboxes.count();
    if (available < 1) test.skip(true, "No open invoices – create one before running this test.");
    // Select up to two.
    for (let i = 0; i < Math.min(2, available); i++) await rowCheckboxes.nth(i).check();

    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /approve.*issue/i }).click();
    await expect(page.getByText(/Updated \d+ row/i)).toBeVisible({ timeout: 5000 });

    const after = await countAuditRows(page, "bulk_status_change");
    expect(after).toBeGreaterThanOrEqual(before + 1);
  });

  test("bulk mark as paid writes bulk_payment audit rows and flips invoice status", async ({ page }) => {
    await login(page);
    const before = await countAuditRows(page, "bulk_payment");

    await page.goto("/invoices");
    const rowCheckboxes = page.locator('tbody input[type="checkbox"]:not(:disabled)');
    const available = await rowCheckboxes.count();
    if (available < 1) test.skip(true, "No unpaid invoices available.");
    await rowCheckboxes.first().check();

    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /mark as paid/i }).click();
    await expect(page.getByText(/Updated \d+ row/i)).toBeVisible({ timeout: 5000 });

    // A 'paid' badge must now appear on the first row.
    await expect(page.locator("tbody tr").first().getByText(/paid/i)).toBeVisible();

    const after = await countAuditRows(page, "bulk_payment");
    expect(after).toBeGreaterThanOrEqual(before + 1);
  });
});
