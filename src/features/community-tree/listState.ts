import { useSearchParams } from "react-router-dom";

import { useUrlPatch } from "@/hooks/useUrlState";

import type { ListGender, ListSort } from "./types";

export type ViewMode =
  "cay" | "danhba" | "nhanh" | "hoatdong" | "denoi" | "thongbao" | "xuly";
export const PAGE_SIZES = [10, 20, 50] as const;

/**
 * Trạng thái tìm / lọc / trang của cây cộng đồng — nằm trên URL (?q, ?gt, ?xep, ?tl, ?trang, ?xem).
 * Một chỗ đọc cho cả trang (ô tìm + ngăn kéo Tuỳ chọn) lẫn danh sách, để hai bên luôn khớp nhau.
 */
export function useCommunityState() {
  const [sp] = useSearchParams();
  const patch = useUrlPatch();
  const view = (sp.get("xem") as ViewMode | null) ?? "cay";
  const defaultSort: ListSort = view === "nhanh" ? "moi" : "ten";
  const sort = ((sp.get("xep") as ListSort | null) ?? defaultSort) as ListSort;
  return {
    patch,
    view,
    center: sp.get("p"),
    q: sp.get("q") ?? "",
    gender: (sp.get("gt") ?? "") as ListGender,
    sort,
    size: PAGE_SIZES.find((s) => s === Number(sp.get("tl"))) ?? 20,
    page: Math.max(1, Number(sp.get("trang")) || 1),
    /** Số bộ lọc khác mặc định (hiện trên phễu). */
    activeCount: (sp.get("gt") ? 1 : 0) + (sort !== defaultSort ? 1 : 0),
  };
}
