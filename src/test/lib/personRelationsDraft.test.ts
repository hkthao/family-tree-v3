import { describe, expect, it, vi } from "vitest";

import { applyRelationDraft, EMPTY_RELATION_DRAFT, isDraftEmpty, type RelationApi } from "@/lib/personRelationsDraft";

const mkApi = (over: Partial<RelationApi> = {}) => {
  const calls: string[] = [];
  const api: RelationApi = {
    findOrCreateFamily: vi.fn(async (a) => (calls.push(`fam:${a.partnerA.id}+${a.partnerB?.id ?? "-"}`), { id: `F(${a.partnerA.id},${a.partnerB?.id ?? "-"})` })),
    assignPersonToFamily: vi.fn(async (p, f) => void calls.push(`child:${p}->${f}`)),
    assignExistingSpouse: vi.fn(async (p, s) => (calls.push(`spouse:${p}+${s}`), "fam")),
    ...over,
  };
  return { api, calls };
};
const genders: Record<string, "M" | "F"> = { dad: "M", mom: "F", w1: "F", w2: "F", k1: "M", k2: "F" };
const genderOf = (id: string) => genders[id];
const me = { id: "me", gender: "M" as const };

describe("applyRelationDraft", () => {
  it("bản nháp rỗng thì không gọi gì", async () => {
    const { api, calls } = mkApi();
    expect(isDraftEmpty(EMPTY_RELATION_DRAFT)).toBe(true);
    expect(await applyRelationDraft(api, "c1", me, EMPTY_RELATION_DRAFT, genderOf)).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("chỉ cha (hoặc chỉ mẹ): chuyển người này vào gia đình chỉ có cha (mẹ) đó", async () => {
    const { api, calls } = mkApi();
    await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, fatherId: "dad" }, genderOf);
    expect(calls).toEqual(["fam:dad+-", "child:me->F(dad,-)"]);
    const m2 = mkApi();
    await applyRelationDraft(m2.api, "c1", me, { ...EMPTY_RELATION_DRAFT, motherId: "mom" }, genderOf);
    expect(m2.calls).toEqual(["fam:mom+-", "child:me->F(mom,-)"]);
  });

  describe("form Sửa: chọn lại cha mẹ", () => {
    const cur = { fatherId: "dad", motherId: "mom" };
    it("không đổi so với hiện tại thì KHÔNG gọi gì (không tạo gia đình thừa)", async () => {
      const { api, calls } = mkApi();
      await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, fatherId: "dad", motherId: "mom" }, genderOf, cur);
      expect(calls).toEqual([]);
    });
    it("đổi cha: dùng gia đình (cha mới, mẹ cũ) và chuyển RIÊNG người này", async () => {
      const { api, calls } = mkApi();
      const g = { ...genders, dad2: "M" as const };
      await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, fatherId: "dad2", motherId: "mom" }, (id) => g[id as keyof typeof g], cur);
      expect(calls).toEqual(["fam:dad2+mom", "child:me->F(dad2,mom)"]);
    });
    it("bỏ trống cả hai ô khi đang có cha mẹ: giữ nguyên (không gỡ ở đây)", async () => {
      const { api, calls } = mkApi();
      await applyRelationDraft(api, "c1", me, EMPTY_RELATION_DRAFT, genderOf, cur);
      expect(calls).toEqual([]);
    });
    it("đổi mẹ nhưng bỏ trống cha: gia đình chỉ có mẹ mới", async () => {
      const { api, calls } = mkApi();
      const g = { ...genders, mom2: "F" as const };
      await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, fatherId: null, motherId: "mom2" }, (id) => g[id as keyof typeof g], cur);
      expect(calls).toEqual(["fam:mom2+-", "child:me->F(mom2,-)"]);
    });
  });

  it("cả cha và mẹ: dùng ĐÚNG gia đình của hai người (không tạo gia đình trùng)", async () => {
    const { api, calls } = mkApi();
    await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, fatherId: "dad", motherId: "mom" }, genderOf);
    expect(calls).toEqual(["fam:dad+mom", "child:me->F(dad,mom)"]);
  });

  it("nhiều vợ: gắn lần lượt theo thứ tự chọn; con thuộc gia đình với vợ ĐẦU", async () => {
    const { api, calls } = mkApi();
    await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, spouseIds: ["w1", "w2"], childIds: ["k1", "k2"] }, genderOf);
    expect(calls).toEqual(["spouse:me+w1", "spouse:me+w2", "fam:me+w1", "child:k1->F(me,w1)", "child:k2->F(me,w1)"]);
  });

  it("con mà chưa có vợ/chồng: gia đình chỉ có người này", async () => {
    const { api, calls } = mkApi();
    await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, childIds: ["k1"] }, genderOf);
    expect(calls).toEqual(["fam:me+-", "child:k1->F(me,-)"]);
  });

  it("một bước lỗi không chặn các bước còn lại và được báo lại", async () => {
    const { api, calls } = mkApi({
      assignExistingSpouse: vi.fn(async (_p, s) => {
        if (s === "w1") throw new Error("Vòng lặp tổ tiên");
        return "fam";
      }),
    });
    const fails = await applyRelationDraft(api, "c1", me, { ...EMPTY_RELATION_DRAFT, spouseIds: ["w1", "w2"], childIds: ["k1"] }, genderOf);
    expect(fails).toEqual([{ what: "Vợ/chồng", personId: "w1", message: "Vòng lặp tổ tiên" }]);
    expect(calls).toContain("child:k1->F(me,w1)");
  });
});
