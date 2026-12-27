import "./styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";

import { App } from "./App";
import { SessionProvider } from "./auth/session";
import { Landing } from "./landing/Landing";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element.");

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        {/* The public site works without the server, so it sits outside the session. */}
        <Route path="/" element={<Landing />} />
        <Route
          path="*"
          element={
            <SessionProvider>
              <App />
            </SessionProvider>
          }
        />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
