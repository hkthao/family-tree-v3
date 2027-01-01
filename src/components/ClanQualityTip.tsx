import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { CLAN_EXTRA_ROW, ClanExtraLabel } from "@/components/ClanExtraRow";
import { IconChevronDown, IconInfo, IconSparkles, IconX } from "@/components/icons";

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
 * Một hàng ở nhóm cuối trang danh sách dòng họ; bấm vào thì mở ra cách nâng chất lượng gia phả. Danh sách
 * mặc định xếp theo điểm chất lượng hồ sơ (xem migration clan_quality_score) nên các gợi ý bám đúng các nhóm điểm:
 * quy mô, đầy đủ, cấu trúc, phong phú, sinh hoạt. Tắt được (nút X); nhớ lựa chọn trên máy.
 */
export function ClanQualityTip({
  visible = true,
  onDismiss,
  renderRows = (row) => row,
}: {
  visible?: boolean;
  onDismiss?: () => void;
  renderRows?: (tip: ReactNode) => ReactNode;
}) {
  const [dismissed, setDismissed] = useState(readDismissed);
  const [open, setOpen] = useState(false);

  const contentId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const restoreToggleFocus = useRef(false);
  useLayoutEffect(() => {
    if (restoreToggleFocus.current) toggleRef.current?.focus();
    restoreToggleFocus.current = false;
  }, [open]);

  const showTip = visible && !dismissed;

  const toggle = () => {
    restoreToggleFocus.current = true;
    setOpen((value) => !value);
  };

  const dismiss = () => {
    onDismiss?.();
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* bỏ qua */
    }
  };

  const tips = [
    t`Thêm đủ thành viên các đời.`,
    t`Điền năm sinh, năm mất; viết vài dòng tiểu sử và thêm ảnh chân dung.`,
    t`Nối quan hệ cha mẹ, vợ chồng, con cái để cây liền mạch.`,
    t`Thêm di sản, mộ phần và sự kiện (giỗ, họp họ).`,
    t`Mời người thân cùng cập nhật, và cập nhật thường xuyên.`,
  ];

  const title = t`Tăng chất lượng gia phả`;

  const collapsedRow = showTip && !open ? (
    <button ref={toggleRef} type="button" onClick={toggle} aria-expanded={false} className={CLAN_EXTRA_ROW}>
      <ClanExtraLabel icon={<IconSparkles />} description={t`Gợi ý thêm người thân, ảnh và thông tin.`}>
        {title}
      </ClanExtraLabel>
    </button>
  ) : null;

  return (
    <>
      {showTip && open && (
        <section className="rounded-[18px] bg-card px-3.5" aria-label={title}>
          <div className="flex items-center border-b-[0.5px] border-[color:var(--ke)]">
            <button
              ref={toggleRef}
              type="button"
              onClick={toggle}
              aria-expanded
              aria-controls={contentId}
              className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left font-semibold text-primary"
            >
              <IconInfo className="size-4 shrink-0" />
              {title}
              <IconChevronDown className="ml-auto size-4 shrink-0 rotate-180" />
            </button>
            <button
              type="button"
              onClick={dismiss}
              aria-label={t`Tắt gợi ý`}
              title={t`Tắt gợi ý`}
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground"
            >
              <IconX className="size-4" />
            </button>
          </div>
          <div id={contentId} className="py-3 text-[15px]">
            <p>{t`Danh sách xếp theo điểm chất lượng hồ sơ, tự cập nhật vài giờ một lần. Gia phả đầy đủ sẽ hiện lên trên:`}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {renderRows(collapsedRow)}
    </>
  );
}
