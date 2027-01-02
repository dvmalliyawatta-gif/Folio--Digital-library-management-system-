/** The Folio mark: an open book with a gold page. */
export default function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-serif text-xl font-semibold">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#2c6350" />
        <path d="M8 9.5c3-1.2 5.6-.9 8 .9v13c-2.4-1.8-5-2.1-8-.9z" fill="#fbf9f2" />
        <path d="M24 9.5c-3-1.2-5.6-.9-8 .9v13c2.4-1.8 5-2.1 8-.9z" fill="#ecbd54" />
      </svg>
      Folio
    </span>
  );
}