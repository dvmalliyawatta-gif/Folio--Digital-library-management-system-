import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Joins class names, letting later Tailwind classes win (used by shadcn/ui). */
export const cn = (...inputs) => twMerge(clsx(inputs));
