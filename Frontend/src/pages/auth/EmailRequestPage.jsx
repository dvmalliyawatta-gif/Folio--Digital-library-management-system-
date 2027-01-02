import { useState } from "react";
import FormField from "@/components/ui/FormField";
import ActionForm from "@/pages/auth/ActionForm";

/** Asks for an email address, then sends a link to it. */
export default function EmailRequestPage({ title, subtitle, send }) {
  const [email, setEmail] = useState("");
  return (
    <ActionForm title={title} subtitle={subtitle} button="Send link" action={() => send(email)}>
      <FormField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
    </ActionForm>
  );
}