/**
 * Quan hệ chọn NGAY TRONG form Thêm / Sửa người (danh bạ) — thuần TypeScript để test được.
 *
 * Người dùng chọn người ĐÃ CÓ trong dòng họ làm cha / mẹ / vợ-chồng / con; sau khi lưu người, hàm này gắn từng quan hệ bằng các RPC
 * sẵn có (assign_*), mỗi bước độc lập: một quan hệ lỗi (vd. vòng lặp tổ tiên) KHÔNG làm mất người đã lưu và không chặn các quan hệ còn lại.
 */
export interface RelationDraft {
  fatherId: string | null;
  motherId: string | null;
  /** Vợ/chồng, theo thứ tự chọn (vợ cả trước). */
  spouseIds: string[];
  /** Con (người đã có, chưa có cha mẹ). */
  childIds: string[];
}

export const EMPTY_RELATION_DRAFT: RelationDraft = { fatherId: null, motherId: null, spouseIds: [], childIds: [] };

export const isDraftEmpty = (d: RelationDraft): boolean => !d.fatherId && !d.motherId && d.spouseIds.length === 0 && d.childIds.length === 0;

export interface RelationApi {
  findOrCreateFamily(args: {
    clanId: string;
    partnerA: { id: string; gender: "M" | "F" };
    partnerB: { id: string; gender: "M" | "F" } | null;
  }): Promise<{ id: string }>;
  assignPersonToFamily(personId: string, familyId: string): Promise<void>;
  assignExistingSpouse(personId: string, spouseId: string): Promise<string>;
}

/** Cha / mẹ HIỆN CÓ của người đang sửa (form Sửa). Có truyền thì chỉ đổi cha mẹ khi lựa chọn KHÁC hiện tại. */
export interface CurrentParents {
  fatherId: string | null;
  motherId: string | null;
}

export interface RelationFailure {
  /** Nhãn ngắn của bước lỗi, vd. "Cha", "Vợ/chồng". */
  what: string;
  personId: string;
  message: string;
}

/**
 * Gắn các quan hệ của `draft` cho `person`. `genderOf` tra giới tính người đã chọn (cần để dựng gia đình đúng cột chồng/vợ).
 * `current`: cha mẹ hiện có (form Sửa) — chọn LẠI cha mẹ = chuyển người này sang gia đình (cha, mẹ) mới; các anh chị em không bị ảnh hưởng.
 * Bỏ trống cả hai ô khi đang có cha mẹ thì giữ nguyên (gỡ cha mẹ làm ở trang chi tiết). Trả danh sách bước lỗi (rỗng = xong hết).
 */
export async function applyRelationDraft(
  api: RelationApi,
  clanId: string,
  person: { id: string; gender: "M" | "F" },
  draft: RelationDraft,
  genderOf: (id: string) => "M" | "F" | undefined,
  current?: CurrentParents,
): Promise<RelationFailure[]> {
  const failures: RelationFailure[] = [];
  const step = async (what: string, personId: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      failures.push({ what, personId, message: (e as Error).message });
    }
  };

  // Cha / mẹ: luôn dựng (hoặc dùng lại) ĐÚNG gia đình (cha, mẹ) rồi chuyển RIÊNG người này vào đó — không sửa gia đình chung của anh chị em.
  const changed = !current || (draft.fatherId ?? null) !== (current.fatherId ?? null) || (draft.motherId ?? null) !== (current.motherId ?? null);
  if (changed && (draft.fatherId || draft.motherId)) {
    const fg = draft.fatherId ? genderOf(draft.fatherId) : undefined;
    const mg = draft.motherId ? genderOf(draft.motherId) : undefined;
    const A = draft.fatherId && fg ? { id: draft.fatherId, gender: fg } : draft.motherId && mg ? { id: draft.motherId, gender: mg } : null;
    const B = draft.fatherId && draft.motherId && fg && mg ? { id: draft.motherId, gender: mg } : null;
    if (A) {
      const what = B ? "Cha mẹ" : draft.fatherId ? "Cha" : "Mẹ";
      await step(what, A.id, async () => {
        const fam = await api.findOrCreateFamily({ clanId, partnerA: A, partnerB: B });
        await api.assignPersonToFamily(person.id, fam.id);
      });
    }
  }

  for (const sid of draft.spouseIds) await step("Vợ/chồng", sid, () => api.assignExistingSpouse(person.id, sid));

  if (draft.childIds.length > 0) {
    // Con thuộc gia đình của người này với vợ/chồng ĐẦU TIÊN được chọn (nếu có); không có thì gia đình chỉ có người này.
    const firstSpouse = draft.spouseIds[0];
    const sg = firstSpouse ? genderOf(firstSpouse) : undefined;
    let famId: string | null = null;
    await step("Con", person.id, async () => {
      const fam = await api.findOrCreateFamily({
        clanId,
        partnerA: person,
        partnerB: firstSpouse && sg ? { id: firstSpouse, gender: sg } : null,
      });
      famId = fam.id;
    });
    if (famId) {
      for (const cid of draft.childIds) await step("Con", cid, () => api.assignPersonToFamily(cid, famId!));
    }
  }
  return failures;
}
