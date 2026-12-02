import { plural, t } from "@lingui/core/macro";

import { useTetSeason } from "@/lib/season";

/** Dải đếm ngược "Còn N ngày đến Tết" — chỉ hiện khi giao diện Tết đang bật. Dùng cả trong app lẫn trang chia sẻ. */
export function TetBanner({ className = "" }: { className?: string }) {
  const { active, days } = useTetSeason();
  if (!active) return null;
  let text: string;
  if (days === null) text = t`Chúc mừng năm mới Đinh Mùi 2027`;
  else if (days > 1)
    text = plural(days, {
      other: "Còn # ngày nữa đến Tết Đinh Mùi",
    });
  else if (days === 1) text = t`Đêm nay giao thừa — mai là mùng 1 Tết`;
  else if (days === 0) text = t`Mùng 1 Tết — chúc mừng năm mới Đinh Mùi`;
  else text = t`Chúc mừng năm mới Đinh Mùi 2027`;
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2 border-b border-[hsl(var(--gold))]/60 bg-primary px-3 py-1.5 text-center text-sm font-medium text-primary-foreground ${className}`}
    >
      <img
        src="/tet/icons/den-long.svg"
        alt=""
        aria-hidden="true"
        className="h-5 w-5"
      />
      <span>{text}</span>
      <img
        src="/tet/icons/hoa-dao.svg"
        alt=""
        aria-hidden="true"
        className="h-5 w-5"
      />
    </div>
  );
}
