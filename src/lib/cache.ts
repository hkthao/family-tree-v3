import type { QueryClient } from "@tanstack/react-query";

/**
 * Invalidate every query keyed by this clan after a mutation succeeds.
 *
 * Covers: persons (paginated lists with arbitrary filters), tree-data,
 * person-relationships, individual person details. The clan detail row
 * itself bumps data_version via DB trigger but we don't refetch it here —
 * the RefreshButton handles that on demand.
 *
 * Use this from any mutation onSuccess instead of writing predicate logic
 * inline; keeping it centralized prevents the easy bug of forgetting to
 * invalidate the tree when a person changes.
 */
export async function invalidateClanData(
  qc: QueryClient,
  clanId: string,
): Promise<void> {
  await qc.invalidateQueries({
    predicate: (q) => {
      const key = q.queryKey;
      if (!Array.isArray(key)) return false;
      const [head, second] = key;
      if (head === "persons" && second === clanId) return true;
      if (head === "tree-data" && second === clanId) return true;
      if (head === "clan-stats" && second === clanId) return true;
      if (head === "branches" && second === clanId) return true;
      if (head === "audit" && second === clanId) return true;
      if (head === "events" && second === clanId) return true;
      if (head === "anniversaries" && second === clanId) return true;
      if (head === "relatives-index" && second === clanId) return true;
      if (head === "clan-todo-summary" && second === clanId) return true;
      if (head === "clan-todo-items" && second === clanId) return true;
      if (head === "clan-todo-count" && second === clanId) return true;
      if (head === "clan-completion" && second === clanId) return true;
      // Bản đồ + cây thư mục + địa chỉ: nhập hàng loạt / đổi địa chỉ phải thấy ngay,
      // không phải đăng xuất rồi đăng nhập lại (cache còn được lưu trong máy 24 giờ).
      if (
        (head === "clan-map-stats" ||
          head === "map-people" ||
          head === "map-graves" ||
          head === "map-heritage" ||
          head === "folder-roots" ||
          head === "folder-node" ||
          head === "folder-search" ||
          head === "folder-unlinked" ||
          head === "folder-ghosts") &&
        second === clanId
      )
        return true;
      // Chỉ mục dòng họ (ô chọn cha / mẹ / vợ chồng / con trong form) + quan hệ hiện có của người đang sửa.
      if (head === "kinship-index" && second === clanId) return true;
      if (head === "person-relations-current") return true;
      if (head === "person-address") return true;
      // person + person-relationships are keyed by personId, not clanId,
      // so we invalidate broadly. Cheap — these queries are small.
      if (head === "person" || head === "person-relationships") return true;
      return false;
    },
  });
}
