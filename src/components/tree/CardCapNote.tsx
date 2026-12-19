import { useState } from "react";
import { t } from "@lingui/core/macro";

/** "Đang hiện X/Y người" ở góc trên trái khung cây, kèm "Vì sao?" khi chưa hiện hết. */
export function CardCapNote({
  count,
  view = "2d",
  book,
}: {
  count: { shown: number; total: number } | null;
  view?: "2d" | "3d";
  /** Trong app (thành viên) mới có nút "Xuất sổ". */
  book?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!count) return null;
  const { shown, total } = count;
  const partial = shown < total;
  const reasons =
    view === "2d"
      ? [
          t`Dòng họ đông: cây chỉ tự vẽ khoảng 300 người (điện thoại 150) để máy không bị đứng.`,
          t`Đang giới hạn số đời, hoặc có nhánh đang thu gọn.`,
          t`Người chưa nối tới Thuỷ tổ đang ẩn: bật "Hiện nhánh chưa nối" trong Tuỳ chọn cây.`,
          t`Cây xoay quanh người đang chọn, nên một số người bên vợ / chồng chỉ hiện khi bạn chọn họ.`,
        ]
      : [
          t`Có nhánh đang thu gọn, hoặc đang giới hạn số đời.`,
          t`Người chưa được nối quan hệ với dòng họ không hiện trên cây 3D.`,
        ];
  const steps =
    view === "2d"
      ? [
          t`Bấm +N trên thẻ để mở thêm nhánh.`,
          t`Trong Tuỳ chọn cây, chọn số đời lớn hơn.`,
          t`Tìm theo tên để đưa người cần xem vào giữa cây.`,
          t`Xuất ảnh chỉ gồm phần đang hiện: hãy mở nhánh cần in trước.`,
        ]
      : [
          t`Bấm vào thẻ để bung nhánh, hoặc tắt "Mở rộng dần".`,
          t`Muốn thấy người chưa nối quan hệ, xem cây 2D.`,
        ];
  return (
    <div
      data-no-export
      className="print-hide pointer-events-none absolute left-2 top-2 z-20 flex max-w-[min(85%,22rem)] flex-col items-start gap-1 text-xs text-muted-foreground"
    >
      <p className="pointer-events-auto rounded-md border bg-background/90 px-2.5 py-1 shadow-sm">
        {t`Đang hiện ${shown}/${total} người.`}
        {partial && (
          <button
            type="button"
            className="ml-1.5 text-primary underline underline-offset-2"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {t`Vì sao?`}
          </button>
        )}
      </p>
      {partial && open && (
        <div className="pointer-events-auto space-y-1.5 rounded-md border bg-background px-3 py-2 shadow-md">
          <p className="font-medium text-foreground">{t`Vì sao chưa hiện hết`}</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="font-medium text-foreground">{t`Cách xem và xuất`}</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {steps.map((r) => (
              <li key={r}>{r}</li>
            ))}
            {book && (
              <li>{t`Cần đủ cả dòng họ: dùng "Xuất sổ" để tạo sổ gia phả PDF.`}</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
