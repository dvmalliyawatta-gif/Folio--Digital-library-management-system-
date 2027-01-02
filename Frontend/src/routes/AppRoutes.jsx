import { Route, Routes } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import EmailRequestPage from "@/pages/auth/EmailRequestPage";
import LoginPage from "@/pages/auth/LoginPage";
import RegisterPage from "@/pages/auth/RegisterPage";
import ResetPasswordPage from "@/pages/auth/ResetPasswordPage";
import VerifyEmailPage from "@/pages/auth/VerifyEmailPage";
import HomePage from "@/pages/HomePage";
import NotFoundPage from "@/pages/NotFoundPage";
import ProtectedRoute from "@/routes/ProtectedRoute";
import { forgotPassword, resendVerification } from "@/services/authApi";

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="verify-email/:token" element={<VerifyEmailPage />} />
      <Route path="reset-password/:token" element={<ResetPasswordPage />} />
      <Route
        path="forgot-password"
        element={<EmailRequestPage key="forgot" title="Forgot password" subtitle="We will email you a reset link." send={forgotPassword} />}
      />
      <Route
        path="resend-verification"
        element={<EmailRequestPage key="resend" title="Verify your account" subtitle="We will email you a new verification link." send={resendVerification} />}
      />
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route element={<ProtectedRoute />}>
          {/* Task 17 builds the reader's pages here. */}
          <Route path="account" element={<p>Your account pages are coming soon.</p>} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}