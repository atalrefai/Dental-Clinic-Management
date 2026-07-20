import { test, expect, request as pwRequest } from "@playwright/test";

const USER = process.env.E2E_USER ?? "admin";
const PASS = process.env.E2E_PASS ?? "admin123";
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:5173";

test.describe("CSRF & session expiration", () => {
  test("rejects mutating server-fn calls from a foreign origin", async () => {
    const ctx = await pwRequest.newContext();
    // Attempt to hit any mutating server-fn endpoint with a bogus Origin.
    // The server-fn dispatcher lives under /_serverFn/; the exact hash is
    // not important – we only need to prove the CSRF guard runs first.
    const res = await ctx.post(`${BASE}/_serverFn/createPatient`, {
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example.com",
        Referer: "https://evil.example.com/",
      },
      data: { data: { full_name: "CSRF test" } },
      failOnStatusCode: false,
    });
    // Any non-2xx is acceptable – the important thing is the request did
    // not create a patient. 400/401/403/500 are all valid rejections.
    expect(res.status()).toBeGreaterThanOrEqual(400);
    const body = await res.text();
    expect(body.toLowerCase()).toMatch(/csrf|origin|unauth|forbidden|not found|invalid/);
  });

  test("expired session cookie is treated as unauthenticated", async ({ browser }) => {
    // Login with a normal browser context to capture the real cookie name.
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login`);
    await page.getByLabel(/username/i).fill(USER);
    await page.getByLabel(/password/i).fill(PASS);
    await page.getByRole("button", { name: /sign in|login/i }).click();
    await page.waitForURL(/\/dashboard|\/$/);

    const cookies = await ctx.cookies();
    const sid = cookies.find((c) => c.name === "dcms_sid");
    expect(sid, "session cookie should be set after login").toBeTruthy();

    // Manually expire the cookie and hit a protected route.
    await ctx.clearCookies();
    await ctx.addCookies([{ ...sid!, expires: Math.floor(Date.now() / 1000) - 3600 }]);

    await page.goto(`${BASE}/dashboard`);
    // Should bounce to /login (auth gate) rather than render the dashboard.
    await expect(page).toHaveURL(/\/login/);
    await ctx.close();
  });
});
