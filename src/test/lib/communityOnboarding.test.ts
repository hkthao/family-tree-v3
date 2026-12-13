import { describe, expect, it, vi } from "vitest";

import { communityOnboarding } from "@/features/community-tree/onboarding";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const [start, clan, person, place, contribution] = communityOnboarding.steps;

function context(signedIn = true) {
  return {
    signedIn,
    mayWrite: signedIn,
    go: vi.fn(),
    openAdd: vi.fn(),
    importClan: vi.fn(async () => {}),
  };
}

async function run(result: ReturnType<typeof start.next>) {
  if (typeof result === "string" || typeof result.done !== "function") {
    throw new Error("Cần hành động kết thúc");
  }
  await result.done();
}

describe("Hướng dẫn Đại gia phả", () => {
  it("dẫn từ bốn lựa chọn đến đúng bước kế và mở cây ngay khi xem lịch sử", async () => {
    const ctx = context();
    for (const step of [clan, person, place, contribution]) {
      expect(start.next(step.id, ctx)).toBe(step.id);
    }
    await run(start.next("lich-su", ctx));
    expect(ctx.go).toHaveBeenCalledWith({ p: null, xem: "cay", q: null });
  });

  it("chỉ mở Các nhánh khi đã thêm dòng họ thành công", async () => {
    const ctx = context();
    ctx.importClan.mockRejectedValueOnce(new Error("Thêm thất bại"));
    expect(clan.canContinue?.("", ctx)).toBe(false);
    await expect(run(clan.next("clan-id", ctx))).rejects.toThrow(
      "Thêm thất bại",
    );
    expect(ctx.go).not.toHaveBeenCalled();
    await run(clan.next("clan-id", ctx));
    expect(ctx.importClan).toHaveBeenLastCalledWith("clan-id");
    expect(ctx.go).toHaveBeenCalledWith({ p: null, xem: "nhanh", q: null });
  });

  it("mở cây quanh người đã chọn và tìm từ khoá họ, quê trong Danh bạ", async () => {
    const ctx = context();
    expect(person.canContinue?.("", ctx)).toBe(false);
    expect(place.canContinue?.({ surname: "", hometown: " " }, ctx)).toBe(
      false,
    );
    await run(person.next("person-id", ctx));
    await run(place.next({ surname: " Huỳnh ", hometown: "Quảng Nam " }, ctx));
    expect(ctx.go.mock.calls).toEqual([
      [{ p: "person-id", xem: "cay", q: null }],
      [{ p: null, xem: "danhba", q: "Huỳnh Quảng Nam" }],
    ]);
  });

  it("mời khách đăng nhập khi muốn thêm và mở nhóm nút Thêm cho người đã đăng nhập", async () => {
    const guest = context(false);
    const login = {
      done: { to: "/login?next=%2Fdai-gia-pha%3Fhuong-dan%3D1" },
    };
    expect(clan.next(undefined, guest)).toEqual(login);
    expect(contribution.next(undefined, guest)).toEqual(login);
    expect(guest.importClan).not.toHaveBeenCalled();
    const member = context();
    await run(contribution.next(undefined, member));
    expect(member.openAdd).toHaveBeenCalledOnce();
  });
});
