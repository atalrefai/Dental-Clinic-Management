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

test.describe("Appointment conflict detection", () => {
  test("blocks overlapping bookings for the same dentist", async ({ page }) => {
    await login(page);
    await page.goto("/appointments");

    // Create first appointment (implementation-specific selectors; adjust
    // to your form). This test asserts server behavior surfaces to UI.
    const when = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16);

    await page.getByRole("button", { name: /new appointment|add/i }).first().click();
    await page.getByLabel(/patient/i).selectOption({ index: 1 });
    await page.getByLabel(/dentist/i).selectOption({ index: 1 });
    await page.getByLabel(/scheduled|when|date/i).fill(when);
    await page.getByRole("button", { name: /^save$/i }).click();
    await expect(page.getByText(/scheduled|created|success/i).first()).toBeVisible({ timeout: 5000 });

    // Attempt an overlapping booking – must be rejected with APPT_CONFLICT.
    await page.getByRole("button", { name: /new appointment|add/i }).first().click();
    await page.getByLabel(/patient/i).selectOption({ index: 1 });
    await page.getByLabel(/dentist/i).selectOption({ index: 1 });
    await page.getByLabel(/scheduled|when|date/i).fill(when);
    await page.getByRole("button", { name: /^save$/i }).click();

    await expect(page.getByText(/APPT_CONFLICT|overlapping|conflict/i)).toBeVisible({ timeout: 5000 });
  });
});
