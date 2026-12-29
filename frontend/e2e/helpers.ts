import { type APIRequestContext, expect, type Page } from "@playwright/test";

const MAILPIT = `http://127.0.0.1:${process.env.MAILPIT_WEB_PORT ?? 8025}/api/v1`;
export const PASSWORD = "correct-horse-battery-staple";

export const uniqueEmail = () => `e2e-${crypto.randomUUID()}@example.com`;

/** Waits until `count` emails have reached the address and returns the newest one's text. */
export async function readEmail(request: APIRequestContext, to: string, count = 1) {
  let id = "";
  await expect
    .poll(async () => {
      const response = await request.get(`${MAILPIT}/search`, { params: { query: `to:${to}` } });
      const { messages } = (await response.json()) as { messages: { ID: string }[] };
      id = messages[0]?.ID ?? "";
      return messages.length;
    })
    .toBe(count);
  const message = await request.get(`${MAILPIT}/message/${id}`);
  return ((await message.json()) as { Text: string }).Text;
}

export async function readCode(request: APIRequestContext, to: string, count = 1) {
  const code = /^\d{6}$/m.exec(await readEmail(request, to, count))?.[0];
  if (!code) throw new Error("No six-digit code in the email.");
  return code;
}

export async function enterCode(page: Page, code: string) {
  await page.getByLabel("Six-digit code").fill(code);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

export async function submitCredentials(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: /^(Sign in|Create account)$/ }).click();
}

export async function submitRegistration(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Name").fill("Asha Verma");
  await page.getByLabel("I am 18 or older").check();
  await submitCredentials(page, email, password);
}

/** Creates an account and stops at the first question. */
export async function startOnboarding(page: Page, request: APIRequestContext) {
  const email = uniqueEmail();
  await page.goto("/sign-up");
  await submitRegistration(page, email);
  await enterCode(page, await readCode(request, email));
  await expect(page.getByRole("heading", { name: "What describes you best?" })).toBeVisible();
  return email;
}

export async function register(page: Page, request: APIRequestContext) {
  const email = await startOnboarding(page, request);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { name: "What are we learning today?" })).toBeVisible();
  return email;
}

export const PATH_TITLE = "Python for a first data project";

export async function createPath(page: Page, statement = "Analyse my spending with Python") {
  await page.goto("/goals/new");
  await page.getByText("Learn a subject properly").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Type what you want to learn").fill(statement);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("New to it").click();
  await page.getByText("60 min a day").click();
  await page.getByRole("button", { name: "Create my path" }).click();
}
