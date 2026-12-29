import "./styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import { App } from "./App";
import { SessionProvider } from "./auth/session";
import { Landing } from "./landing/Landing";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element.");

const router = createBrowserRouter([
  // The public site works without the server, so it sits outside the session.
  { path: "/", element: <Landing /> },
  {
    path: "*",
    element: (
      <SessionProvider>
        <App />
      </SessionProvider>
    ),
  },
]);

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
