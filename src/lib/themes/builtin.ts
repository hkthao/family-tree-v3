import type { Theme } from "./types";

/**
 * Chủ đề gốc dự phòng, gói sẵn trong bản build: dùng khi chưa tải được danh sách chủ đề (lần đầu, mất mạng) để Tết vẫn đúng.
 * Giữ khớp bản ghi `tet` trong migration 20261208100000_themes.sql.
 */
export const BUILTIN_THEMES: Theme[] = [
  {
    id: "builtin-tet",
    slug: "tet",
    name: "Tết Nguyên Đán",
    nameEn: "Lunar New Year",
    status: "published",
    priority: 0,
    schedule: [
      {
        calendar: "solar",
        from: { y: 2027, m: 1, d: 27 },
        to: { y: 2027, m: 2, d: 15 },
        repeat: "once",
      },
    ],
    tokens: {
      light: {
        background: "38 28% 89%",
        primary: "0 68% 38%",
        ring: "0 68% 38%",
        accent: "40 82% 30%",
        gold: "43 78% 50%",
      },
      dark: {
        background: "0 16% 8%",
        card: "0 12% 12%",
        primary: "2 72% 56%",
        ring: "2 72% 56%",
        accent: "44 85% 62%",
        gold: "44 85% 60%",
      },
    },
    slots: {
      backgrounds: [
        { builtin: "tet-hoa-dao" },
        { builtin: "tet-hoa-mai" },
        { builtin: "tet-cau-doi" },
        { builtin: "tet-mam-ngu-qua" },
        { builtin: "tet-banh-chung" },
        { builtin: "tet-sum-hop" },
      ],
    },
    greeting: {},
    countdown: {},
    version: 1,
  },
];
