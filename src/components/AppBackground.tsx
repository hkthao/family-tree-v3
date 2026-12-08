import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { backgroundSuppressed } from "@/lib/background";
import { getTheme, subscribeTheme, type Theme } from "@/lib/theme";
import { useActiveBackground } from "@/lib/themes/runtime";

/** Trang công khai / chia sẻ giữ nền trơn (ngoài phạm vi hình nền). */
const PLAIN_PREFIXES = [
  "/share",
  "/xem",
  "/khoe",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

function isDark(t: Theme): boolean {
  return (
    t === "dark" ||
    (t === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

/**
 * Lớp nền cố định dưới toàn app: hình nền CỦA CHỦ ĐỀ (do quản trị dòng họ chọn) + một lớp phủ bằng chính màu nền.
 * Thẻ vẫn đặc nên nội dung không đổi; chỉ lề, khe giữa thẻ và header/menu (bán trong suốt) lộ tranh.
 */
export function AppBackground() {
  const { pathname } = useLocation();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [theme, setLocalTheme] = useState<Theme>(() => getTheme());
  useEffect(() => subscribeTheme(setLocalTheme), []);

  const { background, dim, blur, saturate } = useActiveBackground(
    isDark(theme),
  );

  const plain = PLAIN_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/"),
  );
  const on = !!background && !plain && !backgroundSuppressed();
  useEffect(() => {
    if (on) document.documentElement.dataset.bg = "on";
    else delete document.documentElement.dataset.bg;
    return () => {
      delete document.documentElement.dataset.bg;
    };
  }, [on]);

  if (!on || !background) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 print:hidden"
      style={{ zIndex: -1 }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${background.url(isDark(theme), desktop)})`,
          // Mờ + giảm bão hoà để hình lùi ra sau nội dung; phóng nhẹ để viền mờ không lộ mép.
          filter: `blur(${blur}px) saturate(${saturate})`,
          transform: blur > 0 ? "scale(1.06)" : undefined,
        }}
      />
      <div
        className="absolute inset-0"
        style={{ backgroundColor: `hsl(var(--background) / ${dim})` }}
      />
    </div>
  );
}
