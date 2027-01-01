import { IconHelp } from "@/components/icons";
import { useState, type ReactNode } from "react";

import { branchColor, type CardColors, type LinkMode } from "@/lib/tree/cardColors";

import { t } from "@lingui/core/macro";
/**
 * Bảng "Cách xem" nổi ở góc dưới-trái biểu đồ cây 2D: cách thao tác (máy tính / điện thoại) và
 * chú thích màu. Dùng CHUNG cho trang Cây và trang Chia sẻ — sửa nội dung ở đây là cả hai trang theo.
 * Đặt trong khung `relative` bọc biểu đồ. Mặc định thu gọn thành nút "Cách xem".
 */
export function TreeGuide({
  defaultOpen = false,
  cardColors = {},
  linkMode = "gender",
  clickAction = "center",
  variant = "tree",
  fanDirection = "ancestors",
  storageKey: storageKeyProp,
  extra,
  corner = false,
}: {
  defaultOpen?: boolean;
  /** Màu thẻ người xem đã chọn (trống = màu mặc định của giao diện). */
  cardColors?: CardColors;
  /** Cách tô đường nối đang dùng — chú thích khớp với cây. */
  linkMode?: LinkMode;
  /** "menu": bấm thẻ hiện hộp thoại chọn việc; "center": bấm thẻ đặt người đó làm trung tâm. */
  clickAction?: "menu" | "center";
  /** "fan": hướng dẫn riêng cho biểu đồ quạt (cùng khung nổi, cùng kiểu với cây 2D). */
  variant?: "tree" | "fan";
  /** Chỉ dùng khi variant = "fan": nội dung theo hướng đang xem. */
  fanDirection?: "ancestors" | "descendants";
  /** Khoá localStorage nhớ ẩn / hiện. Mặc định dùng CHUNG cho mọi cây (2D, Chia sẻ, cộng đồng): tắt một lần thì không tự hiện lại ở đâu, đến khi người dùng bấm "Cách xem". */
  storageKey?: string;
  /** Dòng hướng dẫn thêm riêng của từng trang (ví dụ chú giải vạch màu thời đại). */
  extra?: ReactNode;
  corner?: boolean;
}) {
  const storageKey = storageKeyProp ?? `family-tree:tree-guide:${variant}`;
  const [showGuide, setShowGuideState] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(storageKey);
      return v === null ? defaultOpen : v === "1";
    } catch {
      return defaultOpen;
    }
  });
  const setShowGuide = (v: boolean) => {
    setShowGuideState(v);
    try {
      localStorage.setItem(storageKey, v ? "1" : "0");
    } catch {
      /* chế độ riêng tư — bỏ qua */
    }
  };
  return (
    <>
      {showGuide ? (
        <div className={`pointer-events-none absolute z-20 max-w-[16rem] space-y-1 rounded-lg border bg-card px-3 py-2 text-xs text-muted-foreground shadow-sm print-hide ${corner ? "bottom-[60px] right-2.5" : "bottom-3 left-3"}`}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">{t`Cách xem`}</span>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="pointer-events-auto -mr-1 -mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
              aria-label={t`Ẩn hướng dẫn`}
              title={t`Ẩn hướng dẫn`}
            >
              ✕
            </button>
          </div>
          {variant === "fan" ? (
            <FanGuideBody direction={fanDirection} cardColors={cardColors} />
          ) : (
            <>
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
          {extra && (
            <div className="mt-1.5 space-y-1 border-t border-border pt-1.5 text-foreground">
              {extra}
            </div>
          )}
            </>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`pointer-events-auto absolute z-20 inline-flex items-center justify-center border bg-card text-foreground hover:bg-hover print-hide ${corner
            ? "bottom-2.5 right-2.5 size-10 rounded-full"
            : "bottom-3 left-3 gap-1 rounded-lg px-2.5 py-1.5 text-xs"}`}
          aria-label={t`Hiện hướng dẫn`}
          title={t`Hiện hướng dẫn`}
        >
          <IconHelp aria-hidden="true" className="size-4" />
          {!corner && t`Cách xem`}
        </button>
      )}
    </>
  );
}

/** Nội dung "Cách xem" của biểu đồ quạt: cùng giọng văn và cỡ chữ với phần hướng dẫn cây 2D ("Kéo — di chuyển"). */
function FanGuideBody({
  direction,
  cardColors,
}: {
  direction: "ancestors" | "descendants";
  cardColors: CardColors;
}) {
  return (
    <>
      <div className="space-y-1">
        <div>
          <b className="text-foreground">{t`Ô giữa`}</b> {t`— người gốc`}
        </div>
        {direction === "ancestors" ? (
          <>
            <div>
              <b className="text-foreground">{t`Mỗi vòng`}</b> {t`— một đời tổ tiên, càng ra ngoài càng xa`}
            </div>
            <div>
              <b className="text-foreground">{t`Từ đỉnh, theo kim đồng hồ`}</b>{" "}
              {t`— nửa phải bên cha (nội), nửa trái bên mẹ (ngoại); cha đứng trước mẹ`}
            </div>
            <div>
              <b className="text-foreground">{t`Ô nét đứt`}</b> {t`— chưa có người`}
            </div>
          </>
        ) : (
          <>
            <div>
              <b className="text-foreground">{t`Mỗi vòng`}</b> {t`— một đời con cháu`}
            </div>
            <div>
              <b className="text-foreground">{t`Thứ tự`}</b>{" "}
              {t`— theo từng bà vợ (vợ cả trước), rồi thứ tự con; nhánh đông chiếm góc rộng hơn`}
            </div>
            <div>
              <b className="text-foreground">{t`Chỉ con cháu ruột`}</b> {t`— kể cả con của con gái; không có vợ/chồng`}
            </div>
          </>
        )}
        {/* Máy tính */}
        <div className="hidden space-y-1 sm:block">
          <div>
            <b className="text-foreground">{t`Kéo`}</b> {t`— di chuyển`}
          </div>
          <div>
            <b className="text-foreground">{t`Lăn chuột`}</b> {t`— phóng to / thu nhỏ`}
          </div>
          <div>
            <b className="text-foreground">{t`Bấm một ô`}</b> {t`— đặt làm gốc; rê chuột để xem tên, năm sinh – mất`}
          </div>
        </div>
        {/* Điện thoại */}
        <div className="space-y-1 sm:hidden">
          <div>{t`Vuốt 1 ngón để di chuyển`}</div>
          <div>{t`Kéo 2 ngón để phóng to / thu nhỏ`}</div>
          <div>{t`Chạm một ô để đặt làm gốc`}</div>
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-1.5 text-foreground">
        {[
          { label: t`Người gốc`, bg: "hsl(var(--primary))" },
          { label: t`Nam`, bg: cardColors.son ?? "var(--tree-card-male)" },
          { label: t`Nữ`, bg: cardColors.daughter ?? "var(--tree-card-female)" },
        ].map((c) => (
          <span key={c.label} className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-border" style={{ background: c.bg }} /> {c.label}
          </span>
        ))}
      </div>
    </>
  );
}
