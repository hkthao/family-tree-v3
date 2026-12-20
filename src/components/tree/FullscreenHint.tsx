import { useEffect, useState } from "react";

import { t } from "@lingui/core/macro";

import { cn } from "@/lib/utils";

const SHOW_MS = 4000;
const TOP_EDGE = 60;

/**
 * Nhắc cách thoát toàn màn hình, như F11 của Chrome: hiện ở giữa mép trên vài giây rồi mờ đi,
 * đưa chuột lên mép trên thì hiện lại. Chỉ dựng khi đang toàn màn hình.
 */
export function FullscreenHint({ onExit }: { onExit: () => void }) {
  const [shown, setShown] = useState(true);
  const [touch] = useState(
    () => window.matchMedia?.("(pointer: coarse)").matches ?? false,
  );

  useEffect(() => {
    let timer = window.setTimeout(() => setShown(false), SHOW_MS);
    const onMove = (e: PointerEvent) => {
      if (e.clientY > TOP_EDGE) return;
      setShown(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setShown(false), SHOW_MS);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <button
      type="button"
      data-no-export
      onClick={onExit}
      tabIndex={shown ? 0 : -1}
      className={cn(
        "print-hide fixed left-1/2 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[70] -translate-x-1/2 whitespace-nowrap rounded-full border bg-background/95 px-4 py-2 text-sm font-medium text-foreground shadow-lg transition-opacity duration-500",
        shown ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      {touch ? t`Thoát toàn màn hình` : t`Nhấn Esc để thoát toàn màn hình`}
    </button>
  );
}
