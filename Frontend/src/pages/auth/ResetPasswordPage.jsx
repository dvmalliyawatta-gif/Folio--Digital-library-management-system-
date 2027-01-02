import { useState } from "react";
import { useParams } from "react-router-dom";
import PasswordField from "@/components/auth/PasswordField";
import ActionForm from "@/pages/auth/ActionForm";
import { resetPassword } from "@/services/authApi";

/** Used by password reset links and staff invitations. */
export default function ResetPasswordPage() {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  return (
    <ActionForm title="Choose a password" subtitle="This signs you out on all devices." button="Save password" action={() => resetPassword(token, password)}>
      <PasswordField showRules autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
    </ActionForm>
  );
}