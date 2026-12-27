import { t } from "@lingui/core/macro";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { SIDE_COLUMN_LINK } from "@/components/SideColumn";
import { Button } from "@/components/ui/button";
import { IconSparkles, IconX } from "@/components/icons";
import { track } from "@/lib/analytics";
import {
  computeNextSteps,
  seededRng,
  isSnoozed,
  snooze,
  type NextStepInput,
} from "@/lib/nextSteps";

/**
 * Thẻ "Bước tiếp theo" ở Tổng quan — một việc, một dòng. Cả thẻ là liên kết (vùng bấm cao ≥ 48px);
 * dấu × (ở góc, để chữ được rộng) chỉ ẩn gợi ý đó 14 ngày rồi chuyển sang gợi ý kế. Không nổi, không chồng lên nội dung.
 * Bố cục ép MỘT dòng cho tiêu đề và phụ đề (truncate) để điện thoại màn nhỏ không bị rớt dòng.
 */
export function NextStepCard({
  clanId,
  input,
  wrap = false,
  sideColumn = false,
}: {
  clanId: string;
  input: NextStepInput;
  /** Ở cột phụ hẹp: cho chữ xuống dòng thay vì cắt "…". */
  wrap?: boolean;
  sideColumn?: boolean;
}) {
  const [tick, setTick] = useState(0);
  // Một hạt giống mỗi lần vào trang: mỗi lượt gặp một tính năng khác, nhưng không đổi khi dữ liệu tải dần.
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const step = useMemo(
    () =>
      computeNextSteps(input, seededRng(seed)).find(
        (s) => !isSnoozed(clanId, s.id),
      ),
    // `tick` buộc tính lại sau khi ẩn một gợi ý.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clanId, input, seed, tick],
  );
  // Đo: gợi ý nào được HIỆN (mỗi id một lần mỗi lượt vào trang), nào được bấm, nào bị "Để sau". Chỉ gửi khoá gợi ý
  // và loại gợi ý, không có dữ liệu cá nhân — để sau này xếp trọng số theo số liệu thật chứ không đoán.
  const shownId = step?.id;
  const shownKind = step?.kind;
  useEffect(() => {
    if (shownId) track("next_step_shown", { id: shownId, kind: shownKind });
  }, [shownId, shownKind]);

  if (!step) return null;

  return (
    <div
      className={sideColumn ? "flex items-center" : "relative flex overflow-hidden rounded-[18px] bg-card"}
      data-testid="next-step-card"
    >
      <Link
        to={`/clans/${clanId}/${step.to}`}
        // Mở tính năng = đã khám phá: không mời lại. Việc bổ sung dữ liệu thì hiện tới khi hết thiếu.
        onClick={() => {
          track("next_step_click", { id: step.id, kind: step.kind });
          if (step.kind === "discover") snooze(clanId, step.id, 365);
        }}
        className={sideColumn ? `${SIDE_COLUMN_LINK} min-w-0 flex-1 !pr-0` : "flex min-h-12 min-w-0 flex-1 items-center gap-3 px-3.5 py-2.5 hover:bg-muted/45 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"}
      >
        <span className={sideColumn ? "mt-0.5 shrink-0 text-primary [&>svg]:size-5" : "overview-row-icon"} aria-hidden="true"><IconSparkles /></span>
        <span className="min-w-0 flex-1">
          <span className={sideColumn ? "block" : `block pr-8 text-sm font-semibold leading-tight ${wrap ? "" : "truncate"}`}>
            {step.title}
          </span>
          <span className={sideColumn ? "block text-[13px] text-muted-foreground" : `block text-xs leading-tight text-muted-foreground ${wrap ? "" : "truncate"}`}>
            {step.hint}
          </span>
        </span>
      </Link>
      <Button
        variant="ghost"
        size="icon-sm"
        type="button"
        aria-label={t`Để sau`}
        title={t`Để sau`}
        onClick={() => {
          track("next_step_snooze", { id: step.id, kind: step.kind });
          snooze(clanId, step.id);
          setTick((n) => n + 1);
        }}
        className={sideColumn ? "size-[46px] shrink-0 rounded-none text-muted-foreground hover:bg-muted/45 focus-visible:-outline-offset-2" : "absolute right-0 top-0 size-11 rounded-none rounded-bl-[14px] text-muted-foreground hover:bg-muted/45 hover:text-foreground focus-visible:-outline-offset-2"}
      >
        <IconX className="h-4 w-4" />
      </Button>
    </div>
  );
}
