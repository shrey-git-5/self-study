import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const backend = process.env.BACKEND_ORIGIN ?? "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Loopback only. Django admin and the API schema are deliberately not proxied.
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    // The browser's Host header is kept, so Django sees one origin for cookies, CSRF
    // checks and the Google redirect URI.
    proxy: { "/api/v1": backend, "/_allauth": backend, "/accounts": backend },
  },
});
