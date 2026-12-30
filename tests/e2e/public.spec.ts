import { expect, test } from "@playwright/test";

test("validates sign-in, toggles the password, and opens the privacy notice", async ({ page }) => {
  await page.goto("/login");
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await submit.click();
  await expect(page.getByRole("alert").filter({ hasText: /valid email/i })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill("tester@example.test");
  await submit.click();
  await expect(page.getByRole("alert").filter({ hasText: /enter your password/i })).toBeVisible();

  const password = page.locator("#login-password");
  await password.fill("test-password");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");

  await page.getByRole("link", { name: "Privacy notice" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Privacy notice", exact: true })).toBeVisible();
});

test("protects signed-out pages and returns a generic OAuth refusal", async ({ page }) => {
  for (const path of ["/chat", "/settings", "/admin/users", "/admin/audit", "/admin/requests", "/discover", "/coach", "/set-password", "/reset-password", "/unauthorized"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  await page.goto("/auth/callback?error=access_denied&error_description=not+authorized+by+the+provider");
  await expect(page).toHaveURL(/\/login\?error=not_authorized$/);
  await expect(page.getByRole("alert").filter({ hasText: /couldn’t sign in/i })).toBeVisible();
});

test("publishes the app manifest and favicon", async ({ page, request }) => {
  await page.goto("/login");
  const favicon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect(favicon).toBeTruthy();
  expect((await request.get(favicon!)).ok()).toBe(true);
  const manifest = await request.get("/manifest.webmanifest");
  expect((await manifest.json()).start_url).toBe("/chat");
});

for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
  test(`sign-in fits at ${width}px in dark and light mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/login");
    for (const theme of ["dark", "light"]) {
      await page.evaluate((value) => localStorage.setItem("theme", value), theme);
      await page.reload();
      await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.locator("html").evaluate((html) => html.classList.contains("dark"))).toBe(theme === "dark");
    }
  });
}

test("shows the public homepage and lets visitors open public sign-up", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "A little space for two." })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.locator("main").getByRole("link", { name: "Get started", exact: true }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByRole("heading", { name: "Create your Loveline account" })).toBeVisible();
  await page.getByRole("link", { name: "Back to sign in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
});

test("partner invite continues to sign-up without exposing the token on login", async ({ page }) => {
  await page.goto("/join/919da5d7-7306-4f85-ae92-e6b04e2ae562");
  await expect(page).toHaveURL(/\/join\/accept$/);
  await page.getByRole("link", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.getByRole("link", { name: "Back to sign in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  const cookie = (await page.context().cookies()).find(cookie => cookie.name === "loveline-partner-invite");
  expect(cookie?.httpOnly).toBe(true);
});

test("device QR branding can be removed without regenerating the pairing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/device-link", route => {
    const action = route.request().postDataJSON().action;
    return route.fulfill({ json: action === "start" ? { id: "92757d1a-9cf7-4aae-87c3-e3b014735aba", code: "123456" } : { pending: true } });
  });
  await page.goto("/login/link-device");
  await page.getByRole("button", { name: "Show QR code" }).click();
  const qr = page.getByRole("img", { name: "Scan this device-link QR code" });
  await expect(qr.locator("image")).toHaveAttribute("href", "/icon.svg");
  await expect(page.getByText("123456", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Use plain QR code" }).click();
  await expect(qr.locator("image")).toHaveCount(0);
  await expect(page.getByText("123456", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const width of [320, 360, 375, 390, 768, 1440]) {
  test(`public pages fit at ${width}px in both themes`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/", "/signup", "/forgot-password", "/login/link-device", "/terms", "/privacy", "/unknown-public-page"]) {
      for (const theme of ["dark", "light"]) {
        await page.goto(path);
        await page.evaluate(value => localStorage.setItem("theme", value), theme);
        await page.reload();
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} in ${theme}`).toBe(width);
      }
    }
  });
}

for (const width of [360, 390]) {
  test(`landing, terms and 404 fit at ${width}px and links remain usable`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "A little space for two." })).toBeVisible();
    await expect(page.getByText("not end-to-end encrypted", { exact: true })).toBeVisible();
    await expect(page.getByText("Free to get started.", { exact: true })).toBeVisible();
    await page.getByText("How much does Loveline cost?", { exact: true }).click();
    await expect(page.getByText(/Creating an account is free\. Loveline Plus is optional/)).toBeVisible();
    await expect(page.getByText(/Pricing placeholder/)).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav.getByRole("link", { name: "Get started" })).toBeInViewport();
    await page.getByRole("link", { name: "Terms (draft)" }).click();
    await expect(page.getByRole("heading", { name: "Terms of use" })).toBeVisible();
    await expect(page.getByText("Draft · Owner review only")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.goto("/signup");
    await expect(page.getByRole("link", { name: "Loveline home" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Privacy notice" })).toBeVisible();
    await expect(page.getByRole("link", { name: "draft Terms of use" })).toBeVisible();
    const response = await page.goto("/unknown-public-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();
    await page.goto("/chat");
    await expect(page).toHaveURL(/\/login$/);
  });
}

test("Obsidian and Evergreen palettes fit at 390px and reduced motion is respected", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  await page.evaluate(() => {
    localStorage.removeItem("loveline:palette");
    localStorage.setItem("theme", "dark");
  });
  await page.reload();
  const palette = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--background").trim());
  expect(await palette()).toBe("#101014");
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute("content", "#101014");
  await expect(page.locator(".seasonal-snow")).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("loveline:palette", "evergreen"));
  await page.reload();
  expect(await palette()).toBe("#0a110e");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "evergreen");
  await page.evaluate(() => {
    localStorage.removeItem("loveline:palette");
    localStorage.setItem("theme", "light");
  });
  await page.reload();
  expect(await palette()).toBe("#fbf7f8");
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute("content", "#fbf7f8");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const motion = await page.evaluate(() => {
    const control = document.createElement("button");
    control.className = "loveline-filter";
    document.body.append(control);
    const duration = getComputedStyle(control).transitionDuration;
    control.remove();
    return duration;
  });
  expect(motion.split(",").every(value => parseFloat(value) <= 0.001)).toBe(true);
});
