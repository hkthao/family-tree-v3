import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Số trên nhãn đếm: tối đa "99+" — số dài làm vỡ nhãn và đè lên biểu tượng. */
export function formatBadge(n: number): string {
  return n > 99 ? "99+" : String(n);
}
