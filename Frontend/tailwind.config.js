import animate from "tailwindcss-animate";

const color = (name) => `oklch(var(--${name}) / <alpha-value>)`;
const names = ["background","foreground","card","primary","primary-foreground","muted","muted-foreground","accent","accent-foreground","destructive","border","ring"];

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: Object.fromEntries(names.map((name) => [name, color(name)])),
      fontFamily: {
        sans: ["Manrope", "system-ui", "sans-serif"],
        serif: ["Fraunces", "Georgia", "serif"],
      },
      boxShadow: { soft: "0 1px 2px rgb(15 40 30 / .05), 0 12px 32px -14px rgb(15 40 30 / .22)" },
    },
  },
  plugins: [animate],
};