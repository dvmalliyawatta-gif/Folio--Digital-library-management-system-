import { useDispatch, useSelector } from "react-redux";
import { Link, Outlet } from "react-router-dom";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { AUTH_STATUS, logout } from "@/features/auth/authSlice";

const linkStyle = "rounded-sm underline-offset-4 hover:underline";

function AccountArea() {
  const { status, user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  if (status === AUTH_STATUS.CHECKING) return null;
  if (status === AUTH_STATUS.SIGNED_OUT) {
    return (
      <Link to="/login" className={linkStyle}>
        Log in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-4">
      <Link to="/account" className={linkStyle}>
        {user.fullName}
      </Link>
      <button type="button" className={linkStyle} onClick={() => dispatch(logout())}>
        Log out
      </button>
    </div>
  );
}

export default function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
        <nav className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-3">
          <Link to="/" className="rounded-md" aria-label="Folio home">
            <Logo />
          </Link>
          <div className="flex items-center gap-3 text-sm font-bold">
            <ThemeToggle />
            <AccountArea />
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-12">
        <Outlet />
      </main>
    </div>
  );
}