import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { bioToPlainText, hasBioMarkdown, parseBio } from "@/lib/bio";

import { SidePanel } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import { IconArrowLeft } from "@/components/icons";
import { t } from "@lingui/core/macro";
export { bioToPlainText, parseBio } from "@/lib/bio";

/** **đậm**, *nghiêng*, [chữ](https://…) trong một dòng tiểu sử. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*.+?\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        let m: RegExpExecArray | null;
        if ((m = /^\*\*(.+)\*\*$/.exec(p))) return <strong key={i}>{m[1]}</strong>;
        if ((m = /^\*(.+)\*$/.exec(p))) return <em key={i}>{m[1]}</em>;
        if ((m = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(p)))
          return (
            <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline">
              {m[1]}
            </a>
          );
        return p;
      })}
    </>
  );
}

export function BioText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  if (!hasBioMarkdown(text)) {
    return <p className={`whitespace-pre-wrap ${className ?? ""}`}>{text}</p>;
  }
  const blocks = parseBio(text);
  const nodes: ReactNode[] = blocks.map((b, i) => {
    if (b.kind === "h")
      return (
        <h4
          key={i}
          className="mt-4 first:mt-0 text-sm font-semibold text-foreground"
        >
          <Inline text={b.text} />
        </h4>
      );
    if (b.kind === "ul")
      return (
        <ul key={i} className="mt-1 list-disc space-y-1.5 pl-5">
          {b.items.map((x, j) => (
            <li key={j}><Inline text={x} /></li>
          ))}
        </ul>
      );
    if (b.kind === "ol")
      return (
        <ol key={i} className="mt-1 list-decimal space-y-1.5 pl-5">
          {b.items.map((x, j) => (
            <li key={j}><Inline text={x} /></li>
          ))}
        </ol>
      );
    if (b.kind === "q")
      return (
        <blockquote key={i} className="mt-1 whitespace-pre-wrap border-l-4 border-primary/40 pl-3 text-muted-foreground">
          <Inline text={b.text} />
        </blockquote>
      );
    return (
      <p key={i} className="mt-1 whitespace-pre-wrap">
        <Inline text={b.text} />
      </p>
    );
  });
  return <div className={className}>{nodes}</div>;
}

/** Xem trước tối đa năm dòng và đọc toàn văn trong một ngăn riêng. */
export function CollapsibleBio({ text, name, edit }: { text: string; name: string; edit?: ReactNode }) {
  const previewRef = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const preview = previewRef.current;
    if (!preview) return;
    const measure = () => setOverflows(preview.scrollHeight > preview.clientHeight);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(preview);
    return () => observer?.disconnect();
  }, [text]);

  return (
    <>
      <div className="relative">
        <p
          ref={previewRef}
          aria-hidden={!overflows || undefined}
          className={`line-clamp-5 whitespace-pre-line break-words leading-relaxed ${overflows ? "" : "pointer-events-none invisible absolute inset-x-0 top-0"}`}
        >
          {bioToPlainText(text)}
        </p>
        {!overflows && <BioText text={text} className="break-words leading-relaxed" />}
      </div>
      {overflows && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className="min-h-11 text-base font-medium text-primary hover:underline"
        >
          {t`Đọc toàn bộ`}
        </button>
      )}
      <SidePanel open={open} title={t`Tiểu sử`} subtitle={name} guard={false} onClose={() => setOpen(false)}>
        {(close) => (
          <>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background py-2">
              <Button type="button" variant="outline" onClick={close}>
                <IconArrowLeft />
                {t`Quay lại`}
              </Button>
              {edit}
            </div>
            <BioText text={text} className="break-words px-1 pb-6 text-[18px] leading-relaxed" />
          </>
        )}
      </SidePanel>
    </>
  );
}
