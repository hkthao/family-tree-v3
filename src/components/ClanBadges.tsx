import {
  IconBell,
  IconCheck,
  IconShield,
  IconSparkles,
  IconTree,
  IconUserPlus,
} from "@/components/icons";
import type { ClanLeaderboardStat, ClanSummary } from "@/lib/queries/clans";

import { t } from "@lingui/core/macro";
/**
 * Huy hiệu "ganh đua" cho danh sách dòng họ — biến số liệu khô thành
 * hạng/nhãn nổi bật để các họ có động lực bổ sung dữ liệu, mời thêm
 * thành viên. Dùng icon outline (đồng bộ toàn app), không dùng emoji.
 */

interface Tier {
  label: string;
  /** màu chip (light + dark). */
  className: string;
}

/** Mốc thành viên → hạng (Đồng → Kim cương). null nếu < 50. */
export function memberTier(count: number): Tier | null {
  if (count >= 5000)
    return {
      label: t`Kim cương`,
      className:
        "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
    };
  if (count >= 1000)
    return {
      label: t`Bạch kim`,
      className:
        "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    };
  if (count >= 500)
    return {
      label: t`Vàng`,
      className:
        "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    };
  if (count >= 200)
    return {
      label: t`Bạc`,
      className:
        "bg-zinc-400/15 text-zinc-600 dark:text-zinc-300 border-zinc-400/30",
    };
  if (count >= 50)
    return {
      label: t`Đồng`,
      className:
        "bg-orange-700/15 text-orange-800 dark:text-orange-300 border-orange-700/30",
    };
  return null;
}

const DAY = 86_400_000;

function isRecent(iso: string | null | undefined, days: number): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t <= days * DAY;
}

const ICON_CLS = "h-3 w-3 shrink-0";

function Chip({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-muted px-[9px] py-0.5 text-[13px] font-semibold leading-[1.4] text-muted-foreground"
    >
      {children}
    </span>
  );
}

/**
 * Hàng huy hiệu cho một dòng họ.
 * - rank: thứ hạng trong danh sách (1-based) — chỉ truyền khi đang sắp
 *   theo "số thành viên" ở tab Cộng đồng để huy chương có ý nghĩa.
 * - stat: số liệu chất lượng (số đời, % năm sinh, tăng trưởng).
 */
export function ClanBadges({
  clan,
  rank,
  rankSort = "members",
  stat,
}: {
  clan: ClanSummary;
  rank?: number;
  rankSort?: "quality" | "members";
  stat?: ClanLeaderboardStat;
}) {
  const tier = memberTier(clan.person_count);
  const showTop = rank != null && rank <= 3;
  // Chỉ giữ "Đang sôi nổi" (có cập nhật gần đây) — bỏ "Mới nổi" vì gần
  // như họ nào mới tạo cũng có, không phân biệt được gì.
  const isActive = isRecent(clan.updated_at, 7);

  // Huy hiệu chất lượng (từ batch stats).
  const doi =
    stat?.max_generation != null
      ? stat.max_generation - clan.generation_offset
      : null;
  const showDoi = doi != null && doi >= 5;
  const pctBirth =
    stat && stat.persons_total > 0
      ? Math.round((stat.persons_with_birth / stat.persons_total) * 100)
      : null;
  const showComplete =
    stat != null &&
    stat.persons_total >= 10 &&
    pctBirth != null &&
    pctBirth >= 80;
  const grow = stat?.persons_30d ?? 0;
  const showGrow = grow >= 1;

  if (!tier && !showTop && !isActive && !showDoi && !showComplete && !showGrow)
    return null;

  // Cho huy hiệu tự xuống hàng để đọc đủ trên màn hình hẹp.
  return (
    <div className="mt-[5px] flex flex-wrap items-center gap-[5px]">
      {showTop && (
        <Chip
          title={rankSort === "quality" ? t`Hạng ${rank} theo mức độ đầy đủ` : t`Hạng ${rank} theo số thành viên`}
        >
          <IconShield className={ICON_CLS} /> {t`Top ${rank}`}
        </Chip>
      )}
      {tier && (
        <Chip
          title={t`${clan.person_count} thành viên`}
        >
          <IconSparkles className={ICON_CLS} /> {tier.label}
        </Chip>
      )}
      {showDoi && (
        <Chip
          title={t`Cây sâu ${doi} đời`}
        >
          <IconTree className={ICON_CLS} /> {t`${doi} đời`}
        </Chip>
      )}
      {showComplete && (
        <Chip
          title={t`${pctBirth}% thành viên đã có năm sinh`}
        >
          <IconCheck className={ICON_CLS} /> {t`Đầy đủ ${pctBirth}%`}
        </Chip>
      )}
      {showGrow && (
        <Chip
          title={t`Thêm ${grow} người trong 30 ngày qua`}
        >
          <IconUserPlus className={ICON_CLS} /> {t`+${grow} tháng này`}
        </Chip>
      )}
      {isActive && (
        <Chip
          title={t`Có cập nhật trong 7 ngày qua`}
        >
          <IconBell className={ICON_CLS} /> {t`Đang sôi nổi`}
        </Chip>
      )}
    </div>
  );
}
