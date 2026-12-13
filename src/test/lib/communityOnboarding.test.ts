import { describe, expect, it, vi } from "vitest";

import { communityOnboarding } from "@/features/community-tree/onboarding";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const [start, clan, person, place, contribution] = communityOnboarding.steps;

function context(signedIn = true) {
  return {
    signedIn,
    mayWrite: signedIn,
    importClan: vi.fn(async () => {}),
  };
}

async function run(result: ReturnType<typeof start.next>) {
  if (typeof result === "string") {
    throw new Error("Cần hành động kết thúc");
  }
  return typeof result.done === "function" ? result.done() : result.done;
}

describe("Hướng dẫn Đại gia phả", () => {
  it("dẫn từ bốn lựa chọn đến đúng bước kế và mở cây ngay khi xem lịch sử", async () => {
    const ctx = context();
    for (const step of [clan, person, place, contribution]) {
      expect(start.next(step.id, ctx)).toBe(step.id);
    }
    await expect(run(start.next("lich-su", ctx))).resolves.toEqual({
      to: "/dai-gia-pha?xem=cay",
    });
  });

  it("chỉ mở Các nhánh khi đã thêm dòng họ thành công", async () => {
    const ctx = context();
    ctx.importClan.mockRejectedValueOnce(new Error("Thêm thất bại"));
    expect(clan.canContinue?.("", ctx)).toBe(false);
    await expect(run(clan.next("clan-id", ctx))).rejects.toThrow(
      "Thêm thất bại",
    );
    await expect(run(clan.next("clan-id", ctx))).resolves.toEqual({
      to: "/dai-gia-pha?xem=nhanh",
    });
    expect(ctx.importClan).toHaveBeenLastCalledWith("clan-id");
  });

  it("mở cây quanh người đã chọn và tìm từ khoá họ, quê trong Danh bạ", async () => {
    const ctx = context();
    expect(person.canContinue?.("", ctx)).toBe(false);
    expect(place.canContinue?.({ surname: "", hometown: " " }, ctx)).toBe(
      false,
    );
    await expect(run(person.next("person-id", ctx))).resolves.toEqual({
      to: "/dai-gia-pha?xem=cay&p=person-id",
    });
    await expect(
      run(place.next({ surname: " Huỳnh ", hometown: "Quảng Nam " }, ctx)),
    ).resolves.toEqual({
      to: "/dai-gia-pha?xem=danhba&q=Hu%E1%BB%B3nh+Qu%E1%BA%A3ng+Nam",
    });
  });

  it("mời khách đăng nhập khi muốn thêm và mở nhóm nút Thêm cho người đã đăng nhập", async () => {
    const guest = context(false);
    const login = {
      done: { to: "/login?next=%2Fdai-gia-pha%2Fbat-dau" },
    };
    expect(clan.next(undefined, guest)).toEqual(login);
    expect(contribution.next(undefined, guest)).toEqual(login);
    expect(guest.importClan).not.toHaveBeenCalled();
    const member = context();
    await expect(run(contribution.next(undefined, member))).resolves.toEqual({
      to: "/dai-gia-pha?xem=cay&them=1",
    });
  });
});
