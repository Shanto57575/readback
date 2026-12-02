import { Navigate, type RouteObject } from "react-router";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { CallDetailPage } from "@/pages/CallDetailPage";
import { CallsPage } from "@/pages/CallsPage";
import { FindingsPage } from "@/pages/FindingsPage";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { MenuPage } from "@/pages/MenuPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { StatsPage } from "@/pages/StatsPage";
import { TicketsPage } from "@/pages/TicketsPage";

// Shared by the real browser router (main.tsx) and the memory router in tests.
export const routes: RouteObject[] = [
  // The public page explains the product; the app lives behind login.
  { path: "/", element: <LandingPage /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      // The findings queue is the app's home: lead with problems, not calls.
      { path: "findings", element: <FindingsPage /> },
      { path: "calls", element: <CallsPage /> },
      { path: "calls/:id", element: <CallDetailPage /> },
      { path: "tickets", element: <TicketsPage /> },
      { path: "menu", element: <MenuPage /> },
      { path: "stats", element: <StatsPage /> },
    ],
  },
  // Unknown URLs go to the public page.
  { path: "*", element: <Navigate to="/" replace /> },
];
