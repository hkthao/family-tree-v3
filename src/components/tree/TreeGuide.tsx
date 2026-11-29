import { useState } from "react";

import { branchColor, type CardColors, type LinkMode } from "@/lib/tree/cardColors";

import { t } from "@lingui/core/macro";
/**
 * Bảng "Cách xem" nổi ở góc dưới-trái biểu đồ cây 2D: cách thao tác (máy tính / điện thoại) và
 * chú thích màu. Dùng CHUNG cho trang Cây và trang Chia sẻ — sửa nội dung ở đây là cả hai trang theo.
 * Đặt trong khung `relative` bọc biểu đồ. `defaultOpen=false` để bắt đầu thu gọn thành nút "Cách xem".
 */
export function TreeGuide({
  defaultOpen = true,
  cardColors = {},
  linkMode = "gender",
  clickAction = "center",
}: {
  defaultOpen?: boolean;
  /** Màu thẻ người xem đã chọn (trống = màu mặc định của giao diện). */
  cardColors?: CardColors;
  /** Cách tô đường nối đang dùng — chú thích khớp với cây. */
  linkMode?: LinkMode;
  /** "menu": bấm thẻ hiện hộp thoại chọn việc; "center": bấm thẻ đặt người đó làm trung tâm. */
  clickAction?: "menu" | "center";
}) {
  const [showGuide, setShowGuide] = useState(defaultOpen);
  return (
    <>
      {showGuide ? (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[16rem] space-y-1 rounded-lg border border-border bg-background/85 px-3 py-2 text-xs text-muted-foreground shadow-sm backdrop-blur print-hide">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">{t`Cách xem`}</span>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="pointer-events-auto -mr-1 -mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t`Ẩn hướng dẫn`}
              title={t`Ẩn hướng dẫn`}
            >
              ✕
            </button>
          </div>
          {/* Máy tính */}
          <div className="hidden space-y-1 sm:block">
            <div>
              <b className="text-foreground">{t`Kéo`}</b> {t`— di chuyển`}
            </div>
            <div>
              <b className="text-foreground">{t`Lăn chuột`}</b> {t`— phóng to / thu nhỏ`}
            </div>
            <div>
              <b className="text-foreground">{t`Bấm một thẻ`}</b>{" "}
              {clickAction === "menu" ? t`— chọn xem hồ sơ / xem nhánh` : t`— đặt làm trung tâm`}
            </div>
          </div>
          {/* Điện thoại */}
          <div className="space-y-1 sm:hidden">
            <div>{t`Vuốt 1 ngón để di chuyển`}</div>
            <div>{t`Kéo 2 ngón để phóng to / thu nhỏ`}</div>
            <div>{clickAction === "menu" ? t`Chạm thẻ để xem hồ sơ / xem nhánh` : t`Chạm thẻ để đặt trung tâm`}</div>
          </div>
          {/* Chú thích màu: thẻ theo vai (đúng màu người xem đã chọn); dâu/rể viền đứt; đường nối theo kiểu đang dùng. */}
          <div className="mt-1.5 space-y-1 border-t border-border pt-1.5 text-foreground">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {[
                { label: t`Con trai`, bg: cardColors.son ?? "var(--tree-card-male)", dashed: false },
                { label: t`Con gái`, bg: cardColors.daughter ?? "var(--tree-card-female)", dashed: false },
                { label: t`Con dâu`, bg: cardColors.daughterInLaw ?? "var(--tree-card-female)", dashed: true },
                { label: t`Con rể`, bg: cardColors.sonInLaw ?? "var(--tree-card-male)", dashed: true },
              ].map((c) => (
                <span key={c.label} className="inline-flex items-center gap-1">
                  <span
                    className={`h-2.5 w-2.5 rounded-full border ${c.dashed ? "border-dashed" : "border-border"}`}
                    style={{ background: c.bg, ...(c.dashed ? { borderColor: "#B8862A" } : {}) }}
                  />{" "}
                  {c.label}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {linkMode === "branch" ? (
                <span className="inline-flex items-center gap-1">
                  <span className="inline-flex gap-0.5">
                    {["a", "b", "c", "d"].map((k) => (
                      <span key={k} className="h-0.5 w-2.5 rounded" style={{ background: branchColor(k + "x", false) }} />
                    ))}
                  </span>{" "}
                  {t`Mỗi nhà một màu`}
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-0.5 w-4 rounded" style={{ background: "#B8862A" }} /> {t`Đường xuống con trai`}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-0.5 w-4 rounded" style={{ background: "#C27B6A" }} /> {t`Đường xuống con gái`}
                  </span>
                </>
              )}
              <span className="inline-flex items-center gap-1">
                <span className="h-0.5 w-4 rounded" style={{ background: "#9B3535" }} /> {t`Vợ chồng`}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="pointer-events-auto absolute bottom-3 left-3 z-10 inline-flex items-center gap-1 rounded-lg border border-border bg-background/85 px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm backdrop-blur hover:text-foreground print-hide"
          aria-label={t`Hiện hướng dẫn`}
          title={t`Hiện hướng dẫn`}
        >
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-bold">
            ?
          </span>
          {t`Cách xem`}
        </button>
      )}
    </>
  );
}
