import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { t } from "@lingui/core/macro";

export function ExpandableDescription({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [children]);
  return (
    <div>
      <div ref={contentRef} className={expanded ? "" : "max-h-32 overflow-hidden"}>{children}</div>
      {overflows && <button type="button" className="mt-2 font-semibold text-primary" onClick={() => setExpanded((value) => !value)}>
        {expanded ? t`Thu gọn` : t`Xem thêm`} {expanded ? "▴" : "▾"}
      </button>}
    </div>
  );
}
