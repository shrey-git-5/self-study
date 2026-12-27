import { expect, type Page, test } from "@playwright/test";

import { startOnboarding, submitCredentials, uniqueEmail } from "./helpers";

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
  await page.getByText("College or university student").click();
  await page.getByLabel("What is your course? (optional)").fill("B.Sc. Chemistry");
  await next(page);

  await heading(page, "What do you want to study?");
  await next(page);
  await expect(page.getByRole("alert")).toContainText("Add at least one topic");
  await page.getByRole("button", { name: "Languages & communication" }).click();
  await page.getByRole("button", { name: "Spanish", exact: true }).click();
  await page.getByLabel("Subject, topic or qualification").fill("organic");
  await page.getByRole("button", { name: "Organic chemistry" }).click();
  await page.getByRole("button", { name: "Plan Organic chemistry first" }).click();
  await next(page);
  await heading(page, "What would you like to achieve?");

  // A reload stands for coming back another day.
  await page.goto("/learning");
  await heading(page, "What would you like to achieve?");
  await expect(page.getByText("For Organic chemistry.")).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByRole("link", { name: "Continue setting up" }).click();

  await page.getByText("Prepare for an exam").click();
  await page.getByLabel(/Which exam/).fill("IIT JAM");
  await next(page);
  await heading(page, "Learn at your own pace.");
  await page.goBack();
  await expect(page.getByLabel(/Which exam/)).toHaveValue("IIT JAM");
  await next(page);
  await page.getByText("Some knowledge").click();
  await page.getByText("Flexible").click();
  await page.getByRole("button", { name: "Create my learning path" }).click();

  // The stub always answers with the same path.
  await heading(page, "Python for a first data project");
  await expect(page.getByText("3 h 15 min in all, at your own pace.")).toBeVisible();
  await page.getByLabel("Study time").selectOption("60 min a day");
  await page.getByRole("button", { name: "Update dates" }).click();
  await expect(page.getByText("after 4 days")).toBeVisible();

  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/learning$/);
  await page.getByRole("link", { name: "Plan Spanish" }).click();
  await expect(page.getByText("For Spanish.")).toBeVisible();

  await page.goto("/account");
  await expect(page.getByLabel("What is your course? (optional)")).toHaveValue("B.Sc. Chemistry");
  await page.getByText("Recent graduate").click();
  await page.getByRole("button", { name: "Save" }).last().click();
  await expect(page.getByText("Saved. New paths will use this.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Recent graduate")).toBeChecked();
});
