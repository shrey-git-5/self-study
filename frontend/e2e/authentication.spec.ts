import { expect, test } from "@playwright/test";

import {
  enterCode,
  PASSWORD,
  readCode,
  readEmail,
  register,
  submitCredentials,
  submitRegistration,
  uniqueEmail,
} from "./helpers";

test("registering requires the emailed code", async ({ page, request }) => {
  const email = uniqueEmail();
  await page.goto("/sign-up");
  await submitRegistration(page, email);
  await expect(page.getByRole("heading", { name: "Confirm your email address" })).toBeVisible();

  await page.goto("/account");
  await expect(page).toHaveURL(/\/verify-email$/);

  await enterCode(page, await readCode(request, email));
  await expect(page.getByRole("heading", { name: "What do you want to learn?" })).toBeVisible();
  await page.goto("/account");
  await expect(page.getByLabel("Name")).toHaveValue("Asha Verma");
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("Account created")).toBeVisible();
});

test("a weak password is explained next to the field", async ({ page }) => {
  await page.goto("/sign-up");
  await submitRegistration(page, uniqueEmail(), "123456789012");
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/too common|entirely numeric/)).toBeVisible();
});

test("signing in needs the password and then the code", async ({ page, request }) => {
  const email = await register(page, request);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await submitCredentials(page, email, "not-the-password");
  await expect(page.getByRole("alert")).toContainText("not correct");

  await submitCredentials(page, email);
  await expect(page.getByRole("heading", { name: "Enter your sign-in code" })).toBeVisible();
  const code = await readCode(request, email, 2);
  await enterCode(page, code === "000000" ? "111111" : "000000");
  await expect(page.getByText("Incorrect code.")).toBeVisible();
  await enterCode(page, code);
  await expect(page.getByRole("heading", { name: "What do you want to learn?" })).toBeVisible();

  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === "sessionid")?.httpOnly).toBe(true);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test("using up the attempts returns to sign-in with an explanation", async ({ page, request }) => {
  const email = await register(page, request);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await submitCredentials(page, email);
  const code = await readCode(request, email, 2);
  const wrong = code === "000000" ? "111111" : "000000";
  for (let attempt = 0; attempt < 5; attempt++) {
    const answered = page.waitForResponse(/code\/confirm/);
    await enterCode(page, wrong);
    await answered;
  }
  await enterCode(page, code);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("no longer valid");
});

test("a new code can be requested and the attempt can be abandoned", async ({ page, request }) => {
  test.setTimeout(90_000);
  const email = await register(page, request);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await submitCredentials(page, email);
  await expect(page.getByRole("button", { name: /^Send a new code in \d+s$/ })).toBeDisabled();
  // Waits out the real cooldown, which the server enforces too.
  await page.getByRole("button", { name: "Send a new code", exact: true }).click({ timeout: 65_000 });
  await expect(page.getByRole("status")).toContainText("A new code is on its way");
  await readCode(request, email, 3);
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("a forgotten password can be replaced, once per link", async ({ page, request }) => {
  const email = await register(page, request);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("link", { name: "Forgot password" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const link = /http\S+/.exec(await readEmail(request, email, 2))?.[0] ?? "";

  await page.goto(link);
  // The key is removed from the address bar and history.
  await expect(page).toHaveURL(/\/reset-password$/);
  const replacement = `${PASSWORD}-2`;
  await page.getByLabel("New password").fill(replacement);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("status")).toContainText("password has been changed");

  await submitCredentials(page, email, replacement);
  await expect(page.getByRole("heading", { name: "Enter your sign-in code" })).toBeVisible();

  await page.goto(link);
  await page.getByLabel("New password").fill(`${PASSWORD}-3`);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("heading", { name: "This link no longer works" })).toBeVisible();
});

test("another browser can be signed out remotely", async ({ page, request, browser }) => {
  const email = await register(page, request);
  const context = await browser.newContext({ baseURL: "http://localhost:5273" });
  const other = await context.newPage();
  await other.goto("/sign-in");
  await submitCredentials(other, email);
  await enterCode(other, await readCode(request, email, 2));
  await expect(other.getByRole("heading", { name: "What do you want to learn?" })).toBeVisible();

  await page.goto("/account");
  await page.getByRole("button", { name: /^Sign out .+ on / }).click();
  await expect(page.getByRole("button", { name: /^Sign out .+ on / })).toHaveCount(0);
  await other.reload();
  await expect(other.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await context.close();
});

test("Google controls say when Google is not configured", async ({ page }) => {
  await page.route("**/browser/v1/config", (route) =>
    route.fulfill({ json: { data: { socialaccount: { providers: [] } } } }),
  );
  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
  await expect(page.getByText("Google sign-in is not set up on this server.")).toBeVisible();
});

test("a server outage is reported and can be retried", async ({ page }) => {
  await page.route("**/browser/v1/auth/session", (route) => route.abort());
  await page.goto("/learning");
  await expect(page.getByText("The server could not be reached.")).toBeVisible();
  await page.unroute("**/browser/v1/auth/session");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
