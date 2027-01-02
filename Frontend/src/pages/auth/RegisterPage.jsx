import { useState } from "react";
import { Link } from "react-router-dom";
import PasswordField from "@/components/auth/PasswordField";
import AuthLayout from "@/components/layout/AuthLayout";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import FormField from "@/components/ui/FormField";
import { errorMessage } from "@/services/apiClient";
import { register } from "@/services/authApi";

const EMPTY = { fullName: "", email: "", phone: "", address: "", password: "" };
const FIELDS = [
  { name: "fullName", label: "Full name", autoComplete: "name", maxLength: 100 },
  { name: "email", label: "Email", type: "email", autoComplete: "email", maxLength: 254 },
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel", maxLength: 20 },
  { name: "address", label: "Address", autoComplete: "street-address", maxLength: 200 },
];

export default function RegisterPage() {
  const [form, setForm] = useState(EMPTY);
  const [result, setResult] = useState({ errors: {}, error: "", done: "" });
  const [loading, setLoading] = useState(false);

  const field = (name) => ({
    name,
    value: form[name],
    error: result.errors[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const done = await register(form);
      setResult({ errors: {}, error: "", done });
    } catch (error) {
      // The server names the field for each validation problem.
      const list = error.response?.data?.errors ?? [];
      const errors = Object.fromEntries(list.map((e) => [e.field, e.message]));
      setResult({ errors, error: errorMessage(error), done: "" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Join the library" subtitle="Create your reader account. We will email you a verification link.">
      {result.done ? (
        <Alert tone="success">{result.done}</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Alert>{result.error}</Alert>
          {FIELDS.map(({ name, ...props }) => (
            <FormField key={name} {...props} {...field(name)} />
          ))}
          <PasswordField showRules autoComplete="new-password" {...field("password")} />
          <Button loading={loading}>Create account</Button>
        </form>
      )}
      <p className="text-sm">Already a member? <Link to="/login" className="font-bold text-primary underline">Log in</Link></p>
    </AuthLayout>
  );
}