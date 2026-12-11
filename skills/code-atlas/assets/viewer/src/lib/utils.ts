import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function plural(n: number, word: string, pluralWord?: string) {
  return `${n.toLocaleString()} ${n === 1 ? word : pluralWord ?? word + "s"}`;
}
