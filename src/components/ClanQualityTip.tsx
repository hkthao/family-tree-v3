import { useEffect, useRef, useState } from "react";

import { IconChevronDown, IconX } from "@/components/icons";
import { Callout } from "@/components/ui/callout";

import { t } from "@lingui/core/macro";

const DISMISS_KEY = "clan-quality-tip-dismissed";

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Ghi chú một dòng ở trang danh sách dòng họ; bấm vào dòng thì hiện tooltip cách nâng chất lượng gia phả. Danh sách
 * mặc định xếp theo điểm chất lượng hồ sơ (xem migration clan_quality_score) nên các gợi ý bám đúng các nhóm điểm:
 * quy mô, đầy đủ, cấu trúc, phong phú, sinh hoạt. Tắt được (nút X); nhớ lựa chọn trên máy.
 */
export function ClanQualityTip() {
  const [dismissed, setDismissed] = useState(readDismissed);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (dismissed) return null;

  const tips = [
    t`Thêm đủ thành viên các đời.`,
    t`Điền năm sinh, năm mất; viết vài dòng tiểu sử và thêm ảnh chân dung.`,
    t`Nối quan hệ cha mẹ, vợ chồng, con cái để cây liền mạch.`,
    t`Thêm di sản, mộ phần và sự kiện (giỗ, họp họ).`,
    t`Mời người thân cùng cập nhật, và cập nhật thường xuyên.`,
  ];

  return (
    <div ref={ref} className="relative">
      <Callout
        tone="info"
        className="items-center py-2"
        action={
          <button
            type="button"
            aria-label={t`Tắt gợi ý`}
            onClick={() => {
              setDismissed(true);
              try {
                localStorage.setItem(DISMISS_KEY, "1");
              } catch {
                /* bỏ qua */
              }
            }}
            className="-mr-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            <IconX className="h-4 w-4" />
          </button>
        }
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="truncate">{t`Tăng chất lượng gia phả`}</span>
          <IconChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      </Callout>
      {open && (
        <div
          role="tooltip"
          className="absolute left-0 right-0 z-30 mt-1.5 rounded-xl border bg-card p-4 text-sm shadow-lg"
        >
          <p>{t`Danh sách xếp theo điểm chất lượng hồ sơ, tự cập nhật vài giờ một lần. Gia phả đầy đủ sẽ hiện lên trên:`}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
