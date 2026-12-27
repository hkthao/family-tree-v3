import { t } from "@lingui/core/macro";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { IconArrowRight, IconSparkles, IconX } from "@/components/icons";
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
 * dấu × chỉ ẩn gợi ý đó 14 ngày rồi chuyển sang gợi ý kế. Không nổi, không chồng lên nội dung.
 * Bố cục ép MỘT dòng cho tiêu đề và phụ đề (truncate) để điện thoại màn nhỏ không bị rớt dòng.
 */
export function NextStepCard({
  clanId,
  input,
  wrap = false,
}: {
  clanId: string;
  input: NextStepInput;
  /** Ở cột phụ hẹp: cho chữ xuống dòng thay vì cắt "…". */
  wrap?: boolean;
}) {
  const [, setTick] = useState(0);
  // Một hạt giống mỗi lần vào trang: mỗi lượt gặp một tính năng khác, nhưng không đổi khi dữ liệu tải dần.
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const step = useMemo(
    () =>
      computeNextSteps(input, seededRng(seed)).find(
        (s) => !isSnoozed(clanId, s.id),
      ),
    // `tick` buộc tính lại sau khi ẩn một gợi ý.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clanId, input, seed, setTick],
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
      className="flex items-stretch overflow-hidden rounded-[18px] bg-card"
      data-testid="next-step-card"
    >
      <Link
        to={`/clans/${clanId}/${step.to}`}
        // Mở tính năng = đã khám phá: không mời lại. Việc bổ sung dữ liệu thì hiện tới khi hết thiếu.
        onClick={() => {
          track("next_step_click", { id: step.id, kind: step.kind });
          if (step.kind === "discover") snooze(clanId, step.id, 365);
        }}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-3.5 py-2.5 hover:bg-muted/45 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="overview-row-icon" aria-hidden="true"><IconSparkles /></span>
        <span className="min-w-0 flex-1">
          <span className={`block text-sm font-semibold leading-tight ${wrap ? "" : "truncate"}`}>
            {step.title}
          </span>
          <span className={`block text-xs leading-tight text-muted-foreground ${wrap ? "" : "truncate"}`}>
            {step.hint}
          </span>
        </span>
        <IconArrowRight className="h-4 w-4 shrink-0 text-primary" />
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
        className="h-auto w-11 self-stretch rounded-none text-muted-foreground hover:bg-muted/45 hover:text-foreground focus-visible:-outline-offset-2"
      >
        <IconX className="h-4 w-4" />
      </Button>
    </div>
  );
}
