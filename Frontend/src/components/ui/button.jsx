/** Primary action button. While loading it is disabled, which stops double submits. */
export default function Button({ loading = false, children, ...props }) {
  return (
    <button className="h-11 w-full rounded-xl bg-primary px-5 font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60" disabled={loading} {...props}>
      {loading ? "Please wait…" : children}
    </button>
  );
}