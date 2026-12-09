import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

import type { CardGenre } from "@/lib/cards/types";

/**
 * Dữ liệu khởi tạo cho trang thiết kế thiệp khoe/giới thiệu (`/clans/:id/thiep/khoe/new`). Nơi bấm "Khoe" / "Tạo thiệp chia sẻ"
 * (hồ sơ người, sự kiện, di sản…) đóng gói ngữ cảnh vào đây rồi điều hướng; trang đọc lại từ `location.state`. Chỉ chứa dữ liệu thuần
 * (không hàm) để router lưu được. Mở trang thẳng (không có state) thì thiệp trống, người dùng tự nhập.
 */
export interface KhoeSeed {
  initialTitle: string;
  initialExcerpt: string;
  /** Ảnh đã có URL dùng được (vd đã ký sẵn). */
  photoUrls?: string[];
  /** Đường dẫn ảnh trong kho riêng; trang tự ký URL trước khi dùng. */
  photoPaths?: string[];
  dateText?: string | null;
  statText?: string | null;
  defaultGenre?: CardGenre;
  /** URL nhúng vào QR khi KHÔNG ở chế độ khoe (vd trang di sản). */
  shareUrl?: string;
  /** Có thì chế độ "khoe": lưu ảnh + tạo link công khai /khoe/:token (cần là thành viên). */
  publish?: { personId?: string | null; subtitle?: string | null };
}

export const EMPTY_KHOE_SEED: KhoeSeed = { initialTitle: "", initialExcerpt: "" };

export const khoeNewPath = (clanId: string) => `/clans/${clanId}/thiep/khoe/new`;

const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** Đọc seed từ `location.state`; thiếu / sai kiểu thì rơi về thiệp trống. */
export function parseKhoeSeed(state: unknown): KhoeSeed {
  const raw = state && typeof state === "object" ? (state as { seed?: unknown }).seed : null;
  if (!raw || typeof raw !== "object") return EMPTY_KHOE_SEED;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const pub = r.publish && typeof r.publish === "object" ? (r.publish as Record<string, unknown>) : null;
  return {
    initialTitle: str(r.initialTitle),
    initialExcerpt: str(r.initialExcerpt),
    photoUrls: isStrArr(r.photoUrls) ? r.photoUrls : undefined,
    photoPaths: isStrArr(r.photoPaths) ? r.photoPaths : undefined,
    dateText: typeof r.dateText === "string" ? r.dateText : null,
    statText: typeof r.statText === "string" ? r.statText : null,
    defaultGenre: typeof r.defaultGenre === "string" ? (r.defaultGenre as CardGenre) : undefined,
    shareUrl: typeof r.shareUrl === "string" ? r.shareUrl : undefined,
    publish: pub
      ? { personId: typeof pub.personId === "string" ? pub.personId : null, subtitle: typeof pub.subtitle === "string" ? pub.subtitle : null }
      : undefined,
  };
}

/** Trả hàm mở trang thiết kế thiệp khoe kèm ngữ cảnh. */
export function useOpenKhoeDesigner() {
  const navigate = useNavigate();
  return useCallback((clanId: string, seed: KhoeSeed) => navigate(khoeNewPath(clanId), { state: { seed } }), [navigate]);
}
