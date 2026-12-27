import { SearchInput } from "@/components/SearchInput";
import { t } from "@lingui/core/macro";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { track } from "@/lib/analytics";

/**
 * Ô "Tìm người trong họ" ở ĐẦU Tổng quan. Số liệu Umami: tìm người (`people_searched`) là thao tác dùng nhiều thứ
 * hai của app (770 lần/90 ngày, hơn cả mở cây) nhưng trước đây phải vào Danh bạ mới có ô tìm. Nhập rồi Enter → mở
 * Danh bạ với từ khoá đã điền sẵn (`?q=`), dùng lại đúng bộ tìm không dấu của Danh bạ.
 *
 */
export function OverviewSearch({
  clanId,
  rightSlot,
}: {
  clanId: string;
  /** Nút nhỏ (h-8 w-8) nằm trong ô, sát phải — vd. Làm mới. */
  rightSlot?: React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = q.trim();
    track("overview_search", { hasQuery: text.length > 0 });
    navigate(
      text
        ? `/clans/${clanId}/people?q=${encodeURIComponent(text)}`
        : `/clans/${clanId}/people`,
    );
  }

  return (
    <div className="space-y-1.5">
      <form onSubmit={submit} role="search">
        <SearchInput
          label={t`Tìm người trong họ`}
          enterKeyHint="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t`Tìm người trong họ…`}
          rightSlot={rightSlot}
        />
      </form>
    </div>
  );
}
