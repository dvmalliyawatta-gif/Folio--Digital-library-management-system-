import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useLocation } from "react-router-dom";
import PasswordField from "@/components/auth/PasswordField";
import AuthLayout from "@/components/layout/AuthLayout";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import FormField from "@/components/ui/FormField";
import { AUTH_STATUS, login } from "@/features/auth/authSlice";

export default function LoginPage() {
  const dispatch = useDispatch();
  const signedIn = useSelector((state) => state.auth.status === AUTH_STATUS.SIGNED_IN);
  const from = useLocation().state?.from ?? "/account";
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (signedIn) return <Navigate to={from} replace />;

  const field = (name) => ({
    name,
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await dispatch(login(form)).unwrap();
    } catch (message) {
      setError(message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to manage your reservations and loans.">
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <FormField label="Email" type="email" autoComplete="email" {...field("email")} />
        <PasswordField autoComplete="current-password" {...field("password")} />
        <Button loading={loading}>Log in</Button>
      </form>
      <div className="space-y-2 text-sm">
        <p>New here? <Link to="/register" className="font-bold text-primary underline">Create an account</Link></p>
        <p><Link to="/forgot-password" className="text-primary underline">Forgot your password?</Link></p>
        <p><Link to="/resend-verification" className="text-primary underline">Resend the verification email</Link></p>
      </div>
    </AuthLayout>
  );
}