import { useState } from "react";

import { CLAN_EXTRA_ROW, ClanExtraLabel } from "@/components/ClanExtraRow";
import { IconChevronDown, IconSparkles, IconX } from "@/components/icons";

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
export function ClanQualityTip() {
  const [dismissed, setDismissed] = useState(readDismissed);
  const [open, setOpen] = useState(false);

  if (dismissed) return null;

  const tips = [
    t`Thêm đủ thành viên các đời.`,
    t`Điền năm sinh, năm mất; viết vài dòng tiểu sử và thêm ảnh chân dung.`,
    t`Nối quan hệ cha mẹ, vợ chồng, con cái để cây liền mạch.`,
    t`Thêm di sản, mộ phần và sự kiện (giỗ, họp họ).`,
    t`Mời người thân cùng cập nhật, và cập nhật thường xuyên.`,
  ];

  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={CLAN_EXTRA_ROW}>
        <ClanExtraLabel
          icon={<IconSparkles />}
          description={t`Gợi ý thêm người thân, ảnh và thông tin.`}
          trailing={<IconChevronDown className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />}
        >
          {t`Tăng chất lượng gia phả`}
        </ClanExtraLabel>
      </button>
      {open && (
        <div className="mx-3.5 border-t-[0.5px] border-[color:var(--ke)] py-3 text-[15px]">
          <p>{t`Danh sách xếp theo điểm chất lượng hồ sơ, tự cập nhật vài giờ một lần. Gia phả đầy đủ sẽ hiện lên trên:`}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              setDismissed(true);
              try {
                localStorage.setItem(DISMISS_KEY, "1");
              } catch {
                /* bỏ qua */
              }
            }}
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <IconX className="size-4" />
            {t`Tắt gợi ý`}
          </button>
        </div>
      )}
    </div>
  );
}
