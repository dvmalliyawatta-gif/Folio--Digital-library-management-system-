const TONES = {
  error: "border-destructive/30 bg-destructive/10 text-destructive",
  success: "border-primary/30 bg-primary/10 text-primary",
};

/** Announces the result of an action. Renders nothing without a message. */
export default function Alert({ tone = "error", children }) {
  if (!children) return null;
  return <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${TONES[tone]}`}>{children}</p>;
}