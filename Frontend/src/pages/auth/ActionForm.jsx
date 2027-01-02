import { Link } from "react-router-dom";
import AuthLayout from "@/components/layout/AuthLayout";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import useSubmit from "@/features/auth/useSubmit";

/** Shared frame for one-step account forms. */
export default function ActionForm({ title, subtitle, action, button, children }) {
  const { loading, error, done, submit } = useSubmit(action);
  return (
    <AuthLayout title={title} subtitle={subtitle}>
      <Alert tone="success">{done}</Alert>
      {!done && (
        <form onSubmit={submit} className="space-y-4">
          <Alert>{error}</Alert>
          {children}
          <Button loading={loading}>{button}</Button>
        </form>
      )}
      <p className="text-sm"><Link to="/login" className="font-bold text-primary underline">Go to log in</Link></p>
    </AuthLayout>
  );
}