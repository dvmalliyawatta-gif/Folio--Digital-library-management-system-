import { Route, Routes } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import HomePage from "@/pages/HomePage";
import NotFoundPage from "@/pages/NotFoundPage";
import ProtectedRoute from "@/routes/ProtectedRoute";

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        {/* Task 15 replaces this with the sign-in page. */}
        <Route path="login" element={<p>The sign-in page is the next step.</p>} />
        <Route element={<ProtectedRoute />}>
          {/* Task 17 builds the reader's pages here. */}
          <Route path="account" element={<p>Your account pages are coming soon.</p>} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
