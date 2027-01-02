import { useEffect, useState } from "react";

const KEY = "folio-theme";

// Storage can be blocked by the browser, and the page must still work.
const initialDark = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved === "dark";
  } catch { /* use the system setting */ }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
};

/** Switches between the light and dark themes. */
export default function ThemeToggle() {
  const [dark, setDark] = useState(initialDark);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem(KEY, dark ? "dark" : "light");
    } catch { /* the choice lasts for this visit only */ }
  }, [dark]);

  return (
    <button type="button" onClick={() => setDark(!dark)} aria-pressed={dark} aria-label="Dark theme" className="rounded-full px-3 py-1.5 text-lg">
      {dark ? "☀" : "☾"}
    </button>
  );
}