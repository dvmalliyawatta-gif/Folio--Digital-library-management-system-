import { useSelector } from "react-redux";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AUTH_STATUS } from "@/features/auth/authSlice";

/**
 * Keeps pages for signed-in users. This only guides the visitor: the server
 * still checks every request.
 *
 * @param {{roles?: string[]}} props - Allowed roles; any role if left out.
 */
export default function ProtectedRoute({ roles }) {
  const { status, user } = useSelector((state) => state.auth);
  const location = useLocation();

  if (status === AUTH_STATUS.CHECKING) return <p role="status">Checking your login…</p>;
  if (status === AUTH_STATUS.SIGNED_OUT) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return <p role="alert">Your account does not have access to this page.</p>;
  }
  return <Outlet />;
}
