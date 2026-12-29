import { expect, type Page, test } from "@playwright/test";

import { createPath, PATH_TITLE, register } from "./helpers";

// Gemini and YouTube are replaced by backend/gemini_stub.py. YouTube's player is replaced here,
// because the tests must not depend on the internet.

const PLAYER = `
  window.YT = {
    Player: class {
      constructor(frame, { events }) {
        window.seeks = [];
        this.at = 42;
        setTimeout(() => events.onReady({ target: this }));
      }
      getCurrentTime() { return this.at; }
      seekTo(seconds) { this.at = seconds; window.seeks.push(seconds); }
      playVideo() {}
    },
  };
  window.onYouTubeIframeAPIReady();
`;

test.beforeEach(async ({ page }) => {
  await page.route(/youtube\.com\/iframe_api/, (route) =>
    route.fulfill({ contentType: "text/javascript", body: PLAYER }),
  );
  await page.route(/youtube-nocookie\.com|ytimg\.com/, (route) => route.fulfill({ body: "" }));
});

async function openFirstLesson(page: Page) {
  await createPath(page);
  await page.getByRole("link", { name: "Start learning" }).click();
  await expect(page.getByRole("heading", { name: "Variables and types", level: 1 })).toBeVisible();
}

const watch = (page: Page) =>
  page.getByRole("button", { name: "Watch Types, step by step" }).click();

/** The link must lead to a real PDF, which only the learner who owns it can open. */
async function expectPdf(page: Page, name: string) {
  const url = await page.getByRole("link", { name, exact: true }).getAttribute("href");
  const response = await page.request.get(url ?? "");
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
}

test("a lesson has videos, a summary, notes, answers and a test", async ({ page, request }) => {
  await register(page, request);
  await openFirstLesson(page);

  // Videos are looked for without being asked.
  await expect(page.getByText(/views/).first()).toBeVisible();
  await expect(page.getByText("It covers the whole lesson.").first()).toBeVisible();
  await watch(page);
  await expect(page.locator("iframe")).toHaveAttribute("src", /embed\/\w{9}02\?/);

  await page.getByRole("button", { name: "Write the summary and notes" }).click();
  await expect(page.getByText("How Python names values")).toBeVisible();
  await expect(page.getByRole("list", { name: "The video, part by part" })).toBeVisible();

  await page.getByRole("tab", { name: "Notes" }).click();
  await page.getByRole("button", { name: "Play from 1:15" }).first().click();
  expect(await page.evaluate("window.seeks")).toEqual([75]);
  await expectPdf(page, "Open the notes (PDF)");
  await expect(page.getByRole("heading", { name: "Names and values" })).toBeVisible();
  await page.getByLabel("Write a note").fill("Try this with my own bill");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Try this with my own bill")).toBeVisible();

  await page.getByRole("tab", { name: "Ask" }).click();
  await page.getByLabel("Ask about this lesson").fill("What is a float?");
  await page.keyboard.press("Enter");
  await expect(page.getByText("About your question: What is a float?")).toBeVisible();

  await page.getByRole("tab", { name: "Test" }).click();
  await page.getByRole("button", { name: "Start the test" }).click();
  for (let number = 1; number <= 9; number += 1) {
    await expect(page.getByRole("heading", { name: `Question ${number}:` })).toBeVisible();
    const level = ["Basic", "Medium", "Advanced"][Math.ceil(number / 3) - 1];
    await expect(page.locator('[aria-current="step"]')).toHaveText(level ?? "");
    await page.getByLabel(number === 9 ? "I don't know yet" : "int", { exact: true }).check();
    await page.getByRole("button", { name: number === 9 ? "Finish" : "Next" }).click();
  }
  await expect(page.getByRole("heading", { name: "8 of 9 right" })).toBeFocused();
  await expect(page.getByRole("heading", { name: /^Your weak points/ })).toBeVisible();
  await expect(page.getByText("2 of 3")).toBeVisible();
  await expect(page.locator("mark").first()).toBeVisible();
  await expectPdf(page, "Open the marked notes (PDF)");
  await expect(page.getByText('You chose "I don\'t know yet".')).toBeVisible();

  await page.getByRole("link", { name: "Tests", exact: true }).click();
  await expect(page.getByText("8 of 9 right")).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await expect(page.getByText("Try this with my own bill")).toBeVisible();
});

test("a learner can look for a video and finish the lesson", async ({ page, request }) => {
  await register(page, request);
  await openFirstLesson(page);
  await page.getByLabel(/Search YouTube/).fill(`a whole course ${crypto.randomUUID()}`);
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("button", { name: "Watch A whole course" }).click();
  await expect(page.getByText(/too long for a summary/)).toBeVisible();

  await page.getByRole("button", { name: "Mark as completed" }).click();
  await expect(page.getByRole("button", { name: "Completed" })).toBeVisible();
  await page.getByRole("link", { name: /^Next lesson/ }).click();
  await expect(page.getByRole("heading", { name: "A tip calculator", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: PATH_TITLE }).click();
  await expect(page.getByText("1 of 4 lessons done")).toBeVisible();
});

test("a test before the path shows what can be skipped", async ({ page, request }) => {
  await register(page, request);
  await createPath(page);
  await page.getByRole("button", { name: "Test what I know" }).click();
  for (let number = 1; number <= 12; number += 1) {
    await expect(page.getByRole("heading", { name: `Question ${number}:` })).toBeVisible();
    // The twelve questions go through the four lessons in turn. Only the first is known.
    await page.getByLabel(number % 4 === 1 ? "int" : "I don't know yet", { exact: true }).check();
    await page.getByRole("button", { name: number === 12 ? "Finish" : "Next" }).click();
  }
  await expect(page.getByRole("heading", { name: "3 of 12 right" })).toBeVisible();
  await page.getByRole("button", { name: "Mark Variables and types as completed" }).click();
  await page.getByRole("link", { name: "Go to the path" }).click();
  await expect(page.getByText("1 of 4 lessons done")).toBeVisible();
});

test("a topic from Explore goes straight to the questions about it", async ({ page, request }) => {
  await register(page, request);
  await page.getByRole("link", { name: "Explore", exact: true }).click();
  await page.getByRole("link", { name: "Stock market basics" }).click();
  await page.getByText("Just explore").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("New to it")).toBeVisible();
  // The topic is kept. The answer about it is asked again.
  await page.reload();
  await page.getByText("Just explore").click();
  await page.getByText("New to it").click();
  await page.getByRole("button", { name: "Create my path" }).click();
  await expect(page.getByText("Not investment advice.")).toBeVisible();
});

test("a typed topic gets the category it belongs to", async ({ page, request }) => {
  await register(page, request);
  await createPath(page, "Trading");
  await expect(page.getByText("Not investment advice.")).toBeVisible();
});
