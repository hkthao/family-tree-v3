import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { TetCountdown } from "@/components/TetCountdown";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { HUB_PARAM } from "@/lib/clanHubs";
import { KIND_LABEL, type OccasionKind } from "@/lib/occasions/templates";
import { listOccasionPlans, occasionKeys } from "@/lib/queries/occasions";
import { daysUntilNextTet } from "@/lib/season";

import { t } from "@lingui/core/macro";

/** Tab "Tổng quan" của mục Dịp lễ: đếm ngược tới Tết, các lịch sắp tới của họ, đường tắt sang các tab, công tắc giao diện Tết. */
export default function TetOverview() {
  const { clan } = useClanContext();
  const days = daysUntilNextTet(new Date());
  const isMember = effectiveRole(clan) !== null;
  const plansQ = useQuery({
    queryKey: occasionKeys.plans(clan.id),
    queryFn: () => listOccasionPlans(clan.id),
    enabled: isMember,
  });
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const upcoming = (plansQ.data ?? [])
    .filter((p) => p.anchor_date >= todayIso)
    .sort((a, b) => a.anchor_date.localeCompare(b.anchor_date))
    .slice(0, 4);
  const daysTo = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Math.round(
      (Date.UTC(y, m - 1, d) -
        Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
        86_400_000,
    );
  };
  const go = (tab: string) => `/clans/${clan.id}/dip-le?${HUB_PARAM}=${tab}`;
  const tiles = [
    {
      tab: "lich",
      title: t`Lịch`,
      desc: t`Tạo lịch từ mẫu (Tết, giỗ, Vu Lan, Trung thu, Noel…), chia việc và theo dõi tiến độ cả họ.`,
    },
    {
      tab: "gui-thiep",
      title: t`Gửi thiệp`,
      desc: t`Chọn người nhận, app gợi ý lời chúc đúng vai vế và làm thiệp để gửi Zalo, Facebook.`,
    },
    {
      tab: "da-gui",
      title: t`Đã gửi`,
      desc: t`Xem lại các thiệp đã tạo, gửi cho ai và sao chép lại link.`,
    },
  ];
  return (
    <div className="space-y-5">
      <div className="rounded-lg border bg-primary/5 p-5 text-center">
        {days === 0 ? (
          <p className="text-2xl font-semibold text-primary">
            {t`Hôm nay mùng 1 Tết — chúc mừng năm mới!`}
          </p>
        ) : (
          <>
            {/* Điện thoại: cỡ nhỏ (cỡ thường rộng hơn màn 360px nên tràn). */}
            <TetCountdown
              size="sm"
              className="rounded-xl bg-gradient-to-b from-[#1a1612] to-[#2a0f12] p-3 sm:hidden"
            />
            <TetCountdown className="hidden rounded-xl bg-gradient-to-b from-[#1a1612] to-[#2a0f12] p-4 sm:inline-block" />
            <p className="mt-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              {t`đến mùng 1 Tết Đinh Mùi (6/2/2027)`}
            </p>
          </>
        )}
      </div>
      {upcoming.length > 0 && (
        <div className="rounded-lg border bg-card p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t`Lịch sắp tới`}
          </div>
          <ul className="divide-y">
            {upcoming.map((p) => {
              const n = daysTo(p.anchor_date);
              return (
                <li key={p.id}>
                  <Link
                    to={go("lich")}
                    className="flex items-center justify-between gap-3 py-2.5 hover:text-primary"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {p.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {KIND_LABEL[p.kind as OccasionKind]}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-primary">
                      {n === 0 ? t`Hôm nay` : t`Còn ${n} ngày`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {tiles.map((x) => (
          <li key={x.tab}>
            <Link
              to={go(x.tab)}
              className="block h-full rounded-lg border bg-card p-4 transition-colors hover:border-primary"
            >
              <span className="font-medium">{x.title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {x.desc}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        {t`Muốn đổi màu app theo dịp lễ (Tết đỏ–vàng)? Chỉnh ở`}{" "}
        <Link to="/account" className="font-medium text-primary underline">
          {t`Tài khoản › Giao diện Tết`}
        </Link>
        {t` — chọn riêng cho thiết bị này.`}
      </p>
    </div>
  );
}
