import { Link } from "react-router-dom";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/layout/ThemeToggle";

const SPINES = [["h-40", "#c9a45c"], ["h-52", "#e8e0cc"], ["h-44", "#7fa894"], ["h-56", "#b8694d"], ["h-48", "#d9b96e"], ["h-36", "#a8c0b2"]];

/** Split screen for account pages. Phones show the form only. */
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="bg-hero hidden flex-col justify-between p-12 text-white lg:flex">
        <Link to="/" className="w-fit rounded-md"><Logo /></Link>
        <div aria-hidden="true" className="flex items-end justify-center gap-2 border-b-8 border-accent">
          {SPINES.map(([height, fill]) => (
            <span key={fill} className={`${height} w-11 rounded-t-md shadow-lg`} style={{ background: fill }} />
          ))}
        </div>
        <p className="max-w-md font-serif text-3xl leading-snug">Reserve a book online, collect it at the desk.</p>
      </aside>
      <main className="flex flex-col px-6 py-5 sm:px-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="rounded-md text-sm font-bold text-muted-foreground">Back to library</Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <h1 className="text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-7 space-y-4">{children}</div>
        </div>
      </main>
    </div>
  );
}