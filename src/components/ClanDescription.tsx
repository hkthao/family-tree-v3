import { useId, useLayoutEffect, useRef, useState } from "react";

import { t } from "@lingui/core/macro";

/**
 * Clan description block. Long family histories (multi-paragraph)
 * push the rest of the dashboard below the fold on mobile, so we
 * clamp to ~3 lines + a "Xem thêm" toggle. Desktop (sm+) shows
 * the whole text — there's plenty of vertical room.
 */
export function ClanDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const preview = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const typography = "text-[15px] leading-[1.45] text-muted-foreground whitespace-pre-line [overflow-wrap:anywhere]";

  useLayoutEffect(() => {
    const node = preview.current;
    if (!node) return;
    const measure = () => setOverflow(node.scrollHeight > node.clientHeight);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(node);
    // A font change can alter wrapping without changing the clamped height.
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [text]);

  return (
    <div className="relative">
      <p ref={preview} aria-hidden="true" className={`pointer-events-none invisible absolute inset-x-0 top-0 line-clamp-3 ${typography}`}>
        {text}
      </p>
      <p id={id} className={`${typography} ${expanded ? "" : "line-clamp-3 sm:line-clamp-none"}`}>{text}</p>
      {overflow && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className="text-[15px] font-semibold text-primary hover:underline sm:hidden"
        >
          {expanded ? t`Thu gọn` : t`Xem thêm`}
        </button>
      )}
    </div>
  );
}
