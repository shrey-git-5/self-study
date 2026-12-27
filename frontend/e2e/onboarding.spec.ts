import { expect, type Page, test } from "@playwright/test";

import {
  enterCode,
  readCode,
  startOnboarding,
  submitCredentials,
  submitRegistration,
  uniqueEmail,
} from "./helpers";

const next = (page: Page) => page.getByRole("button", { name: "Continue" }).click();
const heading = (page: Page, name: string) =>
  expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

test("an account needs the 18+ confirmation", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Asha Verma");
  await submitCredentials(page, uniqueEmail());
  await expect(page).toHaveURL(/\/sign-up$/);
  expect(
    await page
      .getByLabel("I am 18 or older")
      .evaluate((box: HTMLInputElement) => box.validity.valueMissing),
  ).toBe(true);
});

test("the questions can be left, resumed, finished and edited", async ({ page, request }) => {
  await startOnboarding(page, request);
  await page.getByText("College student").click();
  await page.getByLabel("What is your course? (optional)").fill("B.Sc. Chemistry");
  await next(page);

  await heading(page, "What do you want from this?");
  await page.getByText("Prepare for an exam").click();
  await next(page);

  await heading(page, "What do you want to learn?");
  await next(page);
  await expect(page.getByRole("alert")).toContainText("Choose a category");
  await page.getByText("Academic subjects").click();
  await next(page);
  await heading(page, "Which subject?");

  // A reload stands for coming back another day.
  await page.goto("/learning");
  await heading(page, "Which subject?");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByRole("link", { name: "Continue setting up" }).click();

  await page.getByText("Chemistry", { exact: true }).click();
  await next(page);
  await heading(page, "Learn at your own pace.");
  await page.goBack();
  await expect(page.getByLabel("Chemistry", { exact: true })).toBeChecked();
  await next(page);
  await page.getByLabel(/Which exam/).fill("IIT JAM");
  await page.getByText("Some knowledge").click();
  await page.getByText("Flexible").click();
  await page.getByRole("button", { name: "Create my path" }).click();

  // The stub always answers with the same path.
  await heading(page, "Python for a first data project");
  await expect(page.getByText("3 h 15 min in all, at your own pace.")).toBeVisible();
  await page.getByLabel("Study time").selectOption("60 min a day");
  await page.getByRole("button", { name: "Update dates" }).click();
  await expect(page.getByText("after 4 days")).toBeVisible();

  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/learning$/);

  await page.goto("/account");
  await expect(page.getByLabel("What is your course? (optional)")).toHaveValue("B.Sc. Chemistry");
  await page.getByText("Homemaker").click();
  await page.getByRole("button", { name: "Save" }).last().click();
  await expect(page.getByText("Saved. New paths will use this.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Homemaker")).toBeChecked();
});

test("a topic chosen on the public site is waiting after sign-up", async ({ page, request }) => {
  await page.goto("/");
  await page.getByLabel("Type what you want to learn").fill("sourd");
  await page.getByRole("button", { name: "Sourdough bread" }).click();
  await page.getByRole("button", { name: "Start learning" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);

  const email = uniqueEmail();
  await submitRegistration(page, email);
  await enterCode(page, await readCode(request, email));
  await page.getByText("Homemaker").click();
  await next(page);
  await page.getByText("Learn one thing today").click();
  await next(page);
  await heading(page, "What do you want to learn?");
  await expect(page.getByLabel("Cooking and home")).toBeChecked();
  await next(page);
  await heading(page, "What would you like to make or do?");
  await expect(page.getByLabel("Sourdough bread")).toBeChecked();
  await next(page);

  // One lesson today needs no daily time or finish date.
  await heading(page, "One last question.");
  await expect(page.getByText("How much time do you have?")).toHaveCount(0);
});
