import { useEffect, useState } from "react";

export const DIALOG_ENTER = "motion-safe:animate-in motion-safe:fade-in";
export const DIALOG_EXIT = "pointer-events-none motion-safe:animate-out motion-safe:fade-out motion-safe:duration-200 motion-safe:fill-mode-forwards";

/** Keep the last dialog content mounted while the backdrop fades out. */
export function useDialogExit<T>(value: T | null) {
  const [previous, setPrevious] = useState(value);
  useEffect(() => {
    if (value !== null) {
      setPrevious(value);
    } else if (previous !== null) {
      const duration = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 200;
      const timeout = window.setTimeout(() => setPrevious(null), duration);
      return () => window.clearTimeout(timeout);
    }
  }, [value, previous]);
  return { content: value ?? previous, exiting: value === null && previous !== null };
}
