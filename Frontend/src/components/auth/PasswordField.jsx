import { useState } from "react";
import FormField from "@/components/ui/FormField";

// Guidance only, mirroring the server rules. The server makes the real check.
const RULES = [
  ["8 characters or more", (v) => v.length >= 8],
  ["A lowercase letter", (v) => /[a-z]/.test(v)],
  ["An uppercase letter", (v) => /[A-Z]/.test(v)],
  ["A number", (v) => /\d/.test(v)],
];

/** Password input with show/hide and, for new passwords, a live checklist. */
export default function PasswordField({ showRules = false, value, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <FormField label="Password" type={visible ? "text" : "password"} value={value} {...props}>
        <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible} aria-label="Show password" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 text-sm font-bold text-primary">
          {visible ? "Hide" : "Show"}
        </button>
      </FormField>
      {showRules && (
        <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
          {RULES.map(([text, passes]) => (
            <li key={text} className={passes(value) ? "font-bold text-primary" : "text-muted-foreground"}>{passes(value) ? "✓" : "○"} {text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}