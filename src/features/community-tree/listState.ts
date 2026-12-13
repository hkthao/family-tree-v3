import { useSearchParams } from "react-router-dom";

import { useUrlPatch } from "@/hooks/useUrlState";

import type { ListGender, ListSort } from "./types";

export type ViewMode =
  "cay" | "danhba" | "nhanh" | "hoatdong" | "thongbao" | "xuly";
export const PAGE_SIZES = [10, 20, 50] as const;
/** Số đời hiển thị của cách xem Cây (giống cây 2D); 0 = tất cả (tối đa 8 đời mỗi phía). */
export const TREE_DEPTHS = [3, 4, 5, 8, 0] as const;
export const DEFAULT_TREE_DEPTH = 4;

/**
 * Trạng thái tìm / lọc / trang của cây cộng đồng — nằm trên URL (?q, ?gt, ?xep, ?tl, ?trang, ?xem).
 * Một chỗ đọc cho cả trang (ô tìm + ngăn kéo Tuỳ chọn) lẫn danh sách, để hai bên luôn khớp nhau.
 */
export function useCommunityState() {
  const [sp] = useSearchParams();
  const patch = useUrlPatch();
  // "Đề xuất nối" không còn là cách xem riêng: gộp vào Thông báo (đường dẫn cũ ?xem=denoi vẫn mở Thông báo).
  const rawView = sp.get("xem");
  const view =
    ((rawView === "denoi" ? "thongbao" : rawView) as ViewMode | null) ?? "cay";
  const defaultSort: ListSort = view === "nhanh" ? "moi" : "ten";
  const sort = ((sp.get("xep") as ListSort | null) ?? defaultSort) as ListSort;
  return {
    patch,
    view,
    center: sp.get("p"),
    q: sp.get("q") ?? "",
    gender: (sp.get("gt") ?? "") as ListGender,
    sort,
    /** Bộ lọc của Thông báo / Hàng chờ (?loc). */
    filter: sp.get("loc") ?? "",
    depth: (TREE_DEPTHS as readonly number[]).includes(
      Number(sp.get("doi")) || -1,
    )
      ? Number(sp.get("doi"))
      : sp.get("doi") === "0"
        ? 0
        : DEFAULT_TREE_DEPTH,
    size: PAGE_SIZES.find((s) => s === Number(sp.get("tl"))) ?? 20,
    page: Math.max(1, Number(sp.get("trang")) || 1),
    /** Số bộ lọc khác mặc định (hiện trên phễu). */
    activeCount: (sp.get("gt") ? 1 : 0) + (sort !== defaultSort ? 1 : 0),
  };
}
