import { useParams } from "react-router-dom";
import ActionForm from "@/pages/auth/ActionForm";
import { verifyEmail } from "@/services/authApi";

// A click, not page load: the link works once, and email scanners open links.
export default function VerifyEmailPage() {
  const { token } = useParams();
  return <ActionForm title="Verify your email" subtitle="Confirm that this address is yours." button="Verify my email" action={() => verifyEmail(token)} />;
}