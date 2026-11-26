import { Navigate, type RouteObject } from "react-router";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardPage } from "@/pages/DashboardPage";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";

// Shared by the real browser router (main.tsx) and the memory router in tests.
export const routes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  {
    element: <ProtectedRoute />,
    children: [{ index: true, element: <DashboardPage /> }],
  },
  // Unknown URLs go home; ProtectedRoute then sends logged-out visitors to /login.
  { path: "*", element: <Navigate to="/" replace /> },
];
