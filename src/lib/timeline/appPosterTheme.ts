import { useEffect, useState } from "react";

import { getTheme, subscribeTheme } from "@/lib/theme";
import { TET_FAMILY, useActiveTheme } from "@/lib/themes/runtime";

/** Chế độ tối của app (theo lựa chọn hoặc theo hệ thống). */
export function useAppDark(): boolean {
  const calc = () => {
    const t = getTheme();
    return (
      t === "dark" ||
      (t === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches)
    );
  };
  const [dark, setDark] = useState(calc);
  useEffect(() => subscribeTheme(() => setDark(calc())), []);
  return dark;
}

/**
 * Mẫu nền poster mặc định theo giao diện app: chủ đề mùa Tết → "Đỏ vàng", chế độ tối → "Xanh đêm", còn lại "Giấy kem".
 * Dùng cho mọi nơi hiện poster (trang dòng thời gian, thẻ ở trang dòng họ, thẻ của từng người) khi người xem chưa chọn mẫu.
 */
export function useAppPosterThemeId(): string {
  const theme = useActiveTheme();
  const dark = useAppDark();
  if (theme && TET_FAMILY.includes(theme.slug)) return "do-vang";
  return dark ? "xanh-dem" : "giay-kem";
}
