import { expect, type Page, test } from "@playwright/test";

import { register } from "./helpers";

// The AI service is replaced by backend/gemini_stub.py. Everything else is real.

async function createPath(page: Page, statement = "Analyse my spending with Python") {
  await page.goto("/goals/new");
  await page.getByText("Learn a subject properly").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Type what you want to learn").fill(statement);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("New to it").click();
  await page.getByText("60 min a day").click();
  await page.getByRole("button", { name: "Create my path" }).click();
}

const title = "Python for a first data project";

test("the landing page leads to registration", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Create an account" }).first().click();
  await expect(page).toHaveURL(/\/sign-up$/);
});

test("the product film plays in view, and not for people who prefer less motion", async ({
  page,
}) => {
  const film = page.getByLabel("A short film about Self Study, without sound");
  const paused = () => film.evaluate((video: HTMLVideoElement) => video.paused);
  await page.goto("/");
  await film.scrollIntoViewIfNeeded();
  await expect.poll(paused).toBe(false);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await film.scrollIntoViewIfNeeded();
  await expect(film).toBeInViewport({ ratio: 0.6 });
  expect(await paused()).toBe(true);
});

test("the public site works without the server", async ({ page }) => {
  await page.route(/\/(api|_allauth)\//, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Learn anything, with direction.",
  );

  await page.getByText("Spoken Spanish").click();
  await expect(page.getByText("Sounds and greetings").first()).toBeVisible();

  // 9 h 30 min of lessons.
  await page.getByLabel("45 minutes a day").fill("60");
  await expect(page.getByText("10 days", { exact: true })).toBeVisible();
  await expect(page.getByText("Days 1 to 2")).toBeVisible();

  await page.getByRole("button", { name: "Move Everyday present tense down" }).click();
  await expect(page.getByText(/^Builds on "Everyday present tense"/)).toBeVisible();
});

test("a goal becomes a path that can be accepted", async ({ page, request }) => {
  await register(page, request);
  await createPath(page);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("3 h 15 min in all.")).toBeVisible();
  await expect(page.getByText("after 4 days")).toBeVisible();

  await page.getByRole("button", { name: "Use this path" }).click();
  await expect(page.getByRole("button", { name: "Use this path" })).toHaveCount(0);

  await page.getByRole("link", { name: "My learning", exact: true }).click();
  await expect(page.getByText("2 modules, 3 h 15 min")).toBeVisible();

  // The next goal starts with the same preferences.
  await page.getByRole("link", { name: "New path" }).first().click();
  await page.getByText("Get better at my work").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Data and analytics").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Statistics", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("60 min a day")).toBeChecked();
});

test("a path can be edited", async ({ page, request }) => {
  await register(page, request);
  await createPath(page);
  await page.getByRole("button", { name: "Edit" }).click();

  await page.getByRole("button", { name: "Move Language basics down" }).click();
  await expect(page.getByText(/"Working with files" now comes before/)).toBeVisible();
  await page.getByRole("button", { name: "Move Language basics up" }).click();
  await expect(page.getByText(/now comes before/)).toHaveCount(0);

  await page.getByRole("button", { name: "Add a lesson to Working with files" }).click();
  await page.getByLabel("Lesson title").fill("Draw a chart");
  await page.getByLabel("Minutes", { exact: true }).fill("45");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("4 h in all.")).toBeVisible();

  await page.getByRole("button", { name: "Remove A tip calculator" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("3 h 15 min in all.")).toBeVisible();

  await page.getByRole("button", { name: "Finish editing" }).click();
  await page.reload();
  await expect(page.getByText("Draw a chart").first()).toBeVisible();
  await expect(page.getByText("A tip calculator")).toHaveCount(0);
});

test("a new version leaves the accepted path in place", async ({ page, request }) => {
  await register(page, request);
  await createPath(page);
  await page.getByRole("button", { name: "Use this path" }).click();
  await expect(page.getByRole("button", { name: "Use this path" })).toHaveCount(0);
  const accepted = page.url();

  await page.getByRole("button", { name: "New version" }).click();
  await page.getByLabel(/What should be different/).fill("More practice");
  await page.getByRole("button", { name: "Make a new version" }).click();
  await expect(page.getByText("You are still following your current path.")).toBeVisible();
  await page.getByRole("link", { name: "Open the current path" }).click();
  await expect(page).toHaveURL(accepted);
});

test("a goal that cannot be taught is explained", async ({ page, request }) => {
  await register(page, request);
  await createPath(page, "nonsense");
  await expect(page.getByRole("alert")).toContainText("Describe a subject or skill to learn.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose a different topic" })).toBeVisible();
});

test("a goal can be deleted", async ({ page, request }) => {
  await register(page, request);
  await createPath(page);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.getByRole("link", { name: "My learning", exact: true }).click();
  await page.getByRole("button", { name: `Delete ${title}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: "Create my first path" })).toBeVisible();
});
