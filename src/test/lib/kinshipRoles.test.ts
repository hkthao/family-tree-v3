import { describe, expect, it } from "vitest";

import { computeKinship, inLawTerm, type KinshipPerson } from "@/lib/kinship";
import { roleOfTerm } from "@/lib/kinshipRoles";

describe("vai chuẩn", () => {
  it("quy từ về mã vai, bỏ đuôi bổ nghĩa", () => {
    expect(roleOfTerm("ông chú họ")).toBe("ong_chu");
    expect(roleOfTerm("anh ruột vợ")).toBe("anh");
    expect(roleOfTerm("vợ")).toBe("vo");
    expect(roleOfTerm("tổ đời trên thứ 7")).toBeNull();
  });

  it("mọi từ hàm xưng hô sinh ra cho dâu rể đều có mã vai", () => {
    for (const t of ["bác", "chú", "cậu", "con trai", "anh", "em gái"])
      expect(roleOfTerm(inLawTerm(t, "F"))).not.toBeNull();
  });

  it("đời thứ 5 dưới là chít", () => {
    const m = new Map<string, KinshipPerson>();
    for (let i = 0; i <= 5; i++)
      m.set(`d${i}`, {
        id: `d${i}`,
        full_name: `d${i}`,
        gender: "M",
        birth_year: 1900 + i * 25,
        father_id: i ? `d${i - 1}` : null,
        mother_id: null,
      });
    expect(computeKinship("d0", "d5", m).aCallsB).toBe("chít trai");
  });
});
