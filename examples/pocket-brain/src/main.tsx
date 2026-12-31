import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, redirect, RouterProvider } from "react-router-dom";
import "./styles/globals.css";
import BaseLayout from "./components/Layout/BaseLayout";
import LandingPage from "./pages/LandingPage";
import Chat from "./pages/Chat";
import { RoutePath } from "./config/routes";
import { setUpOfflineApp } from "./features/shared/offline/offlineApp";

const router = createBrowserRouter([
  // vercel.json redirects this too, but the saved app answers without asking the server
  { path: RoutePath.LEGACY_CHAT, loader: () => redirect(RoutePath.CHAT) },
  {
    element: <BaseLayout />,
    children: [
      {
        path: RoutePath.HOME,
        element: <LandingPage />,
      },
      {
        path: RoutePath.CHAT,
        element: <Chat />,
      },
    ],
  },
]);

setUpOfflineApp();

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
