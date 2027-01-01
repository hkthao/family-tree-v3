import { useEffect, useRef, useState } from "react";

import { t } from "@lingui/core/macro";
import { IconHelp } from "@/components/icons";

/** Nút trợ giúp nổi trên khung bậc thang, theo mẫu Cách xem trong thiết kế. */
export function LadderHelp() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [open]);

  return (
    <div ref={root} className="absolute bottom-2.5 right-2.5 z-20 print-hide">
      {open && (
        <section
          role="dialog"
          aria-label={t`Cách xem bậc thang`}
          className="absolute bottom-[calc(100%+8px)] right-0 w-[min(272px,calc(100vw-32px))] rounded-2xl border border-border bg-background p-3 text-[15px] leading-5 text-foreground shadow-xl sm:w-[290px]"
        >
          <h2 className="mb-2 font-serif text-lg font-bold">{t`Cách xem`}</h2>
          <ul className="space-y-1.5">
            <li><strong>{t`Mỗi bậc`}</strong> — {t`một đời, từ Thuỷ tổ xuống Nhị tôn`}</li>
            <li><strong>{t`Mũi tên`}</strong> — {t`người đang chọn ở ô phía trên`}</li>
            <li><strong>{t`Rê chuột / chạm`}</strong> — {t`làm nổi người đó và biển tên`}</li>
            <li className="hidden sm:list-item"><strong>{t`Bấm vào hình rồi lăn chuột`}</strong> {t`— phóng to / thu nhỏ, kéo để di chuyển`}</li>
            <li><strong>{t`Ô chọn người`}</strong> — {t`đổi người đang chọn`}</li>
            <li><strong>{t`Bên nội / Bên ngoại`}</strong> — {t`đổi nhánh tổ tiên`}</li>
          </ul>
        </section>
      )}
      <button
        type="button"
        aria-label={t`Cách xem bậc thang`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid size-11 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
      >
        <IconHelp aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
