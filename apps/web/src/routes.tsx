import { Navigate, type RouteObject } from "react-router";
import { FullPageLoading } from "@/components/FullPageLoading";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { LandingPage } from "@/pages/LandingPage";

// Every page except the landing page loads on first visit, so the public page downloads neither
// the app nor zod (used by the login and register forms). Each import becomes its own chunk.

// Shared by the real browser router (main.tsx) and the memory router in tests.
export const routes: RouteObject[] = [
  {
    // Shown when the first page opened is one whose code still has to load.
    HydrateFallback: FullPageLoading,
    children: [
      // The public page explains the product; the app lives behind login.
      { path: "/", element: <LandingPage /> },
      { path: "/login", lazy: async () => ({ Component: (await import("@/pages/LoginPage")).LoginPage }) },
      { path: "/register", lazy: async () => ({ Component: (await import("@/pages/RegisterPage")).RegisterPage }) },
      {
        element: <ProtectedRoute />,
        children: [
          // The findings queue is the app's home: lead with problems, not calls.
          { path: "findings", lazy: async () => ({ Component: (await import("@/pages/FindingsPage")).FindingsPage }) },
          { path: "calls", lazy: async () => ({ Component: (await import("@/pages/CallsPage")).CallsPage }) },
          { path: "calls/:id", lazy: async () => ({ Component: (await import("@/pages/CallDetailPage")).CallDetailPage }) },
          { path: "tickets", lazy: async () => ({ Component: (await import("@/pages/TicketsPage")).TicketsPage }) },
          { path: "menu", lazy: async () => ({ Component: (await import("@/pages/MenuPage")).MenuPage }) },
          { path: "stats", lazy: async () => ({ Component: (await import("@/pages/StatsPage")).StatsPage }) },
        ],
      },
      // Unknown URLs go to the public page.
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
];
