import { useId } from "react";

/** Label, input and error message, linked for screen readers. */
export default function FormField({ label, error, children, ...props }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">{label}</label>
      <div className="relative">
        <input id={id} className="h-11 w-full rounded-xl border border-muted-foreground/70 bg-card px-3.5 aria-[invalid=true]:border-destructive" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} required {...props} />
        {children}
      </div>
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-destructive">{error}</p>}
    </div>
  );
}