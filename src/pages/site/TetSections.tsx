import { Link } from "react-router-dom";

import { TetCountdown } from "@/components/TetCountdown";
import { currentLocale } from "@/lib/i18n";
import { sitePagePath } from "@/lib/siteSections";
import { useActiveTheme } from "@/lib/themes/runtime";

import { t } from "@lingui/core/macro";

const GOLD_LINE =
  "linear-gradient(90deg,transparent,#c8962e,#e7c873,#c8962e,transparent)";
const PLAYFAIR = '"Playfair Display", Georgia, serif';
// Playfair mặc định dùng chữ số kiểu cổ (3, 8 lệch dòng) → ép chữ số đều dòng.
const LINING = { fontVariantNumeric: "lining-nums" } as const;
const SANS = '"Be Vietnam Pro", system-ui, sans-serif';
const CHARM = '"Charm", cursive';

/** Vạch vàng mảnh dưới thanh menu trong mùa Tết (theo thiết kế "Trang chủ chia sẻ – mùa Tết"). */
export function TetGoldLine() {
  return (
    <div
      aria-hidden="true"
      className="print-hide h-px"
      style={{ background: GOLD_LINE }}
    />
  );
}

/**
 * Hero trang chủ chia sẻ trong mùa Tết, bám artboard "Trang chủ chia sẻ – mùa Tết" (máy tính) và "Trang chủ – điện thoại":
 * ảnh hoa đào phủ đỏ sẫm, kicker vàng, tiêu đề Charm, lời chúc có tên họ, đồng hồ đếm ngược, hai nút, ba ô số liệu
 * (ẩn trên điện thoại như thiết kế). Màu cố định vì nền luôn tối.
 */
export function TetHero({
  base,
  clanName,
  total,
  generations,
  rootName,
  eventsOn,
}: {
  base: string;
  clanName: string;
  total: number;
  generations: number | null;
  rootName: string | null;
  eventsOn: boolean;
}) {
  // Lời chúc riêng của chủ đề (Ông Công Ông Táo, Giao thừa…); chủ đề Tết giữ lời chúc có tên họ.
  const theme = useActiveTheme();
  const g = theme?.greeting as { vi?: string; en?: string } | undefined;
  const themedGreeting =
    theme && theme.slug !== "tet"
      ? currentLocale() === "en"
        ? g?.en
        : g?.vi
      : undefined;
  const stats: [string, string, boolean?][] = [
    [String(total), t`người`],
    [generations != null ? String(generations) : "—", t`đời`],
    [rootName ?? "—", t`thuỷ tổ`, true],
  ];
  return (
    <section className="relative flex min-h-[520px] items-end text-white sm:min-h-[460px]">
      <img
        src="/tet/photos/hoa-dao-1.webp"
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: "center 28%" }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg,rgba(60,6,10,.6) 0%,rgba(40,5,8,.78) 55%,#1a1612 100%)",
        }}
      />
      <div className="relative flex w-full flex-wrap items-end justify-between gap-8 px-5 pb-6 pt-14 sm:px-14 sm:pb-12">
        <div className="max-w-[620px]">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e7c873] sm:text-xs sm:tracking-[0.22em]">
            {t`Xuân Đinh Mùi · 2027`}
          </div>
          <h1
            className="mt-2 text-[46px] font-bold leading-[1.05] sm:mt-3 sm:text-[68px]"
            style={{
              fontFamily: CHARM,
              textShadow: "0 2px 18px rgba(0,0,0,.5)",
            }}
          >
            {t`Chúc mừng năm mới`}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#f3e6dc] sm:mt-3.5 sm:text-base sm:leading-relaxed">
            {themedGreeting ??
              t`${clanName} kính chúc toàn thể con cháu một năm mới an khang, thịnh vượng, sum họp đủ đầy.`}
          </p>
          {/* Điện thoại dùng cỡ nhỏ (đồng hồ cỡ thường rộng hơn màn 390px nên bị cắt), máy tính dùng cỡ thường. */}
          <TetCountdown size="sm" className="mt-4 sm:hidden" />
          <TetCountdown className="mt-[18px] hidden sm:inline-block" />
          <div className="mt-4 flex flex-wrap gap-2.5 sm:mt-[18px]">
            {eventsOn && (
              <Link
                to={sitePagePath(base, "events")}
                className="max-sm:flex-1 max-sm:text-center rounded-[10px] bg-[#c23a3a] px-5 py-3 text-sm font-semibold text-white shadow-[0_2px_0_#7e1419] hover:bg-[#d24545]"
              >
                {t`Xem sự kiện & giỗ`}
              </Link>
            )}
            <Link
              to={sitePagePath(base, "tree")}
              className="max-sm:flex-1 max-sm:text-center rounded-[10px] border border-white/40 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              {t`Xem cây gia phả`}
            </Link>
          </div>
        </div>
        <div className="hidden grid-cols-3 gap-2.5 sm:grid sm:w-[420px]">
          {stats.map(([v, l, small]) => (
            <div
              key={l}
              className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-white/20 bg-black/35 px-3 py-3.5 text-center"
            >
              <div
                className={
                  small
                    ? "line-clamp-2 w-full text-lg leading-tight [text-wrap:balance]"
                    : "text-[30px]"
                }
                style={{
                  fontFamily: small ? PLAYFAIR : SANS,
                  fontWeight: 700,
                  color: "#e7c873",
                  ...LINING,
                }}
              >
                {v}
              </div>
              <div className="text-xs text-[#e8dccd] first-letter:uppercase">
                {l}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Footer trong mùa Tết: một khối nền đỏ sẫm phủ toàn bộ. Hoa đào (góc phải trên) và hoa mai + đèn lồng (góc trái dưới)
 * CHỈ nằm trong phần chúc ở đầu khối (`TetGreeting`), không đè lên cột liên kết / bản quyền bên dưới. Footer ghi `dark`
 * để token màu của phần còn lại chuyển sang bảng màu tối.
 */
export function TetFooterBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{ background: "linear-gradient(180deg,#1a1612,#2a0f12)" }}
    />
  );
}

/** Lời chúc ở đầu footer mùa Tết: kicker vàng + một câu chúc, hoa trang trí ở hai bên. Không lặp tên họ hay lối tắt (đã có ở cột bên dưới). */
export function TetGreeting() {
  return (
    <div className="relative overflow-hidden">
      <img
        src="/tet/decor/hoa-dao-canh.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 w-[120px] opacity-90 sm:w-[200px] lg:w-[300px]"
        style={{ transform: "scaleX(-1)" }}
      />
      <img
        src="/tet/decor/hoa-mai-den-long.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 w-[100px] opacity-90 sm:w-[170px] lg:w-[260px]"
      />
      <div className="relative mx-auto flex max-w-xl flex-col items-center gap-3 px-[110px] py-10 text-center text-[#efe9db] sm:px-[190px] sm:py-12 lg:px-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#e7c873]">
          {t`Xuân Đinh Mùi · 2027`}
        </div>
        <div
          className="text-xl font-bold leading-snug sm:text-2xl"
          style={{ fontFamily: PLAYFAIR, ...LINING }}
        >
          {t`Chúc mừng năm mới`}
        </div>
        <div className="text-[13.5px] leading-relaxed text-[#e6dccb]">
          {t`Kính chúc con cháu một năm mới an khang, thịnh vượng, sum họp đủ đầy.`}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mx-auto h-px w-full max-w-6xl"
        style={{ background: GOLD_LINE }}
      />
    </div>
  );
}
