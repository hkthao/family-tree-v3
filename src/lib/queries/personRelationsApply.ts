import type { QueryClient } from "@tanstack/react-query";

import {
  applyRelationDraft,
  type CurrentParents,
  isDraftEmpty,
  type RelationApi,
  type RelationDraft,
  type RelationFailure,
} from "@/lib/personRelationsDraft";
import { assignExistingSpouse, assignPersonToFamily, findOrCreateFamily } from "@/lib/queries/families";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";

const api: RelationApi = { findOrCreateFamily, assignPersonToFamily, assignExistingSpouse };

const index = (qc: QueryClient, clanId: string, userId: string) =>
  qc.ensureQueryData({ queryKey: queryKeys.kinshipIndex(clanId, userId), queryFn: () => getKinshipIndex(clanId), staleTime: 5 * 60_000 });

/**
 * Gắn quan hệ chọn trong form Thêm / Sửa người cho `person` (đã lưu). Trả danh sách bước lỗi (rỗng = xong hết hoặc không có gì để gắn).
 * Giới tính người đã chọn lấy từ chỉ mục dòng họ (cùng cache với ô chọn người).
 */
export async function applyDraftForPerson(
  queryClient: QueryClient,
  clanId: string,
  userId: string,
  person: { id: string; gender: "M" | "F" },
  draft: RelationDraft,
  current?: CurrentParents,
): Promise<RelationFailure[]> {
  if (isDraftEmpty(draft)) return [];
  const idx = await index(queryClient, clanId, userId);
  return applyRelationDraft(api, clanId, person, draft, (id) => idx.byId.get(id)?.gender, current);
}

/** Văn bản lỗi quan hệ (kèm tên người) cho thông báo. */
export async function relationFailureText(queryClient: QueryClient, clanId: string, userId: string, failures: RelationFailure[]): Promise<string> {
  const idx = await index(queryClient, clanId, userId);
  return failures.map((f) => `${f.what} ${idx.byId.get(f.personId)?.full_name ?? ""}: ${f.message}`.replace(/\s+:/, ":")).join("\n");
}
