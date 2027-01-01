import { useState } from "react";
import { t } from "@lingui/core/macro";

/**
 * Một dòng nằm TRÊN khung cây (không đè lên cây): đang hiện bao nhiêu người, trong mấy đời, kèm "Vì sao?" khi chưa hiện hết.
 */
export function CardCapNote({
  count,
  view = "2d",
  book,
  depth = 0,
  onOptions,
}: {
  count: { shown: number; total: number } | null;
  view?: "2d" | "3d";
  /** Trong app (thành viên) mới có nút "Xuất sổ". */
  book?: boolean;
  /** Số đời quanh người làm tâm; 0 = tất cả. */
  depth?: number;
  onOptions?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const shown = count?.shown ?? 0;
  const total = count?.total ?? 0;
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
          t`Dòng họ đông: cây chỉ tự vẽ khoảng 300 người (điện thoại 150) để máy không bị đứng.`,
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
          t`Bấm vào thẻ, chọn mở thêm nhánh.`,
          t`Muốn thấy người chưa nối quan hệ, xem cây 2D.`,
        ];
  const summary = !count
    ? depth === 0
      ? t`Đang hiển thị tất cả các đời.`
      : t`Đang hiển thị ${depth} đời quanh người làm tâm.`
    : !partial
      ? t`Đang hiện đủ ${total} người.`
      : depth === 0
        ? t`Đang hiện ${shown}/${total} người.`
        : t`Đang hiện ${shown}/${total} người, trong ${depth} đời quanh người làm tâm.`;
  return (
    <div data-no-export className="on-bg print-hide min-w-0">
      <p data-testid="tree-count">
        {summary}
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
        {depth !== 0 && onOptions && (partial || !count) && (
          <>
            {" "}
            {t`Muốn xem thêm, mở`}{" "}
            <button
              type="button"
              onClick={onOptions}
              className="inline font-medium text-primary underline-offset-2 hover:underline"
            >
              {t`Tuỳ chọn`}
            </button>
            .
          </>
        )}
      </p>
      {partial && open && (
        <div className="mt-1 max-w-md space-y-1.5 rounded-md border bg-background px-3 py-2 text-xs shadow-sm">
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
