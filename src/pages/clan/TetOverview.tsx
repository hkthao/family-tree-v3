import { Link } from "react-router-dom";

import { SeasonToggle } from "@/components/SeasonToggle";
import { TetCountdown } from "@/components/TetCountdown";
import { useClanContext } from "@/hooks/useClanContext";
import { HUB_PARAM } from "@/lib/clanHubs";
import { daysUntilNextTet } from "@/lib/season";

import { t } from "@lingui/core/macro";

/** Tab "Tổng quan" của mục Tết: đếm ngược, đường tắt sang các tab, công tắc giao diện Tết. */
export default function TetOverview() {
  const { clan } = useClanContext();
  const days = daysUntilNextTet(new Date());
  const go = (tab: string) => `/clans/${clan.id}/tet?${HUB_PARAM}=${tab}`;
  const tiles = [
    {
      tab: "chuc-tet",
      title: t`Lời chúc`,
      desc: t`Chọn người nhận, app gợi ý lời chúc đúng vai vế.`,
    },
    {
      tab: "thiep",
      title: t`Thiệp`,
      desc: t`Làm thiệp chúc Tết để gửi Zalo, Facebook.`,
    },
    {
      tab: "cau-hoi",
      title: t`Câu hỏi họ hàng`,
      desc: t`Trả lời khéo những câu hỏi hay gặp ngày Tết.`,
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
            <TetCountdown className="rounded-xl bg-gradient-to-b from-[#1a1612] to-[#2a0f12] p-4" />
            <p className="mt-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              {t`đến mùng 1 Tết Đinh Mùi (6/2/2027)`}
            </p>
          </>
        )}
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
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
      <div className="rounded-lg border bg-card p-4">
        <SeasonToggle />
      </div>
    </div>
  );
}
