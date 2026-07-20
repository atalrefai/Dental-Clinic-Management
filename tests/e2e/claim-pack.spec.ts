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

test.describe("Claim pack generation", () => {
  test("renders a printable pack for the first claim", async ({ page }) => {
    await login(page);
    await page.goto("/claims");

    const firstPdfLink = page.getByRole("link", { name: /pdf|pack/i }).first();
    if (!(await firstPdfLink.count())) {
      test.skip(true, "No claims present – seed demo data or create a claim first.");
    }

    await firstPdfLink.click();
    await page.waitForURL(/\/claims\/pack\//);

    // The pack always contains: patient block, claim summary, and an items or timeline block.
    await expect(page.getByText(/patient/i).first()).toBeVisible();
    await expect(page.getByText(/claim|provider|status/i).first()).toBeVisible();
    // The route contains the numeric claim id.
    await expect(page).toHaveURL(/\/claims\/pack\/\d+/);
  });
});
