import { defineConfig, devices } from "@playwright/test";

// Runs against the real stack: Django, PostgreSQL, Redis and Mailpit. Start the
// infrastructure first with `docker compose up -d --wait`.
const origin = "http://localhost:5273";
const env = {
  FRONTEND_ORIGIN: origin,
  CELERY_QUEUE: "e2e",
  GEMINI_API_KEY: "not-a-real-key",
  GOOGLE_GEMINI_BASE_URL: "http://127.0.0.1:8101",
  // Repeated runs share a day's limit, though no money is spent.
  AI_DAILY_SPEND_LIMIT_INR: "100000",
  YOUTUBE_API_KEY: "not-a-real-key",
  YOUTUBE_API_URL: "http://127.0.0.1:8101/youtube/v3",
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 2,
  reporter: "list",
  use: {
    baseURL: origin,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH },
  },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  // These servers use their own ports and job queue, so the tests can run beside a normal
  // development setup and never call the real AI service or YouTube.
  webServer: [
    {
      command: "uv run python gemini_stub.py 8101",
      cwd: "../backend",
      url: "http://127.0.0.1:8101",
    },
    {
      command: "uv run python manage.py runserver --noreload 127.0.0.1:8100",
      cwd: "../backend",
      url: "http://127.0.0.1:8100/api/v1/health/",
      env,
    },
    {
      command: "uv run celery -A config worker --pool=threads --concurrency=2 --loglevel=info",
      cwd: "../backend",
      env,
      wait: { stderr: /ready\./ },
    },
    // The built client, because Vite allows one development server for each project.
    {
      command: "npm run build && npx vite preview --host 127.0.0.1 --port 5273 --strictPort",
      url: origin,
      env: { BACKEND_ORIGIN: "http://127.0.0.1:8100" },
    },
  ],
});
