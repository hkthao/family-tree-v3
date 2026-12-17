import { describe, expect, it } from "vitest";

import { communityErrorText } from "@/features/community-tree/api";
import {
  mergeF3,
  isEraId,
  mergeWindows,
  capEraHeads,
  eraAxis,
  rootEraData,
  rootViewData,
  toF3,
  VIRTUAL_ROOT_ID,
  virtualRootData,
} from "@/features/community-tree/toF3";
import type { CommunityEra } from "@/features/community-tree/types";
import type {
  CommunityPerson,
  CommunityWindow,
} from "@/features/community-tree/types";

const P = (
  id: string,
  name: string,
  over: Partial<CommunityPerson> = {},
): CommunityPerson => ({
  id,
  full_name: name,
  gender: "M",
  birth_year: null,
  death_year: null,
  is_living: false,
  birth_place: null,
  source: null,
  created_by: "u",
  children_count: 0,
  parent_count: 0,
  ...over,
});

describe("toF3 (cây cộng đồng → family-chart)", () => {
  const w: CommunityWindow = {
    center: "b",
    truncated: false,
    persons: [
      P("a", "Ông A", { gender: "M", children_count: 1 }),
      P("b", "B", {
        gender: "M",
        birth_year: 1930,
        death_year: 2000,
        parent_count: 2,
        children_count: 3,
      }),
      P("m", "Mẹ B", { gender: "F" }),
      P("c", "C", { gender: "F", parent_count: 1 }),
    ],
    parents: [
      { child_id: "b", parent_id: "m", role: "mother" },
      { child_id: "b", parent_id: "a", role: "father" },
      { child_id: "c", parent_id: "b", role: "father" },
    ],
    spouses: [{ a_id: "a", b_id: "m" }],
  };
  const out = toF3(w);
  const byId = new Map(out.map((d) => [d.id, d]));

  it("cha đứng trước mẹ, quan hệ hai chiều khớp", () => {
    expect(byId.get("b")!.rels.parents).toEqual(["a", "m"]);
    expect(byId.get("a")!.rels.children).toEqual(["b"]);
    expect(byId.get("b")!.rels.children).toEqual(["c"]);
    expect(byId.get("a")!.rels.spouses).toEqual(["m"]);
    expect(byId.get("m")!.rels.spouses).toEqual(["a"]);
  });

  it("đánh dấu tâm, năm sinh / mất, và số người còn chưa tải", () => {
    const b = byId.get("b")!.data as Record<string, unknown>;
    expect(b["is_root"]).toBe(true);
    expect(b["birthday"]).toBe("1930");
    expect(b["death_year"]).toBe("2000");
    // B có 3 con thật nhưng cửa sổ chỉ có 1 → còn 2 chưa tải
    expect(b["hidden_children"]).toBe(2);
    expect(
      (byId.get("c")!.data as Record<string, unknown>)["hidden_parents"],
    ).toBe(0);
  });

  it("bỏ liên kết trỏ ra ngoài cửa sổ (không để thư viện vỡ)", () => {
    const w2: CommunityWindow = {
      ...w,
      persons: w.persons.filter((p) => p.id !== "a"),
    };
    const o = new Map(toF3(w2).map((d) => [d.id, d]));
    expect(o.get("b")!.rels.parents).toEqual(["m"]);
    expect(o.get("m")!.rels.spouses).toEqual([]);
  });
});

describe("communityErrorText", () => {
  it("đổi mã lỗi server sang tiếng Việt, lạ thì báo chung", () => {
    expect(communityErrorText("ERROR: community_parent_younger")).toMatch(
      /sinh trước/,
    );
    expect(communityErrorText("boom")).toMatch(/Có lỗi/);
  });
});

describe("communityErrorText (P1)", () => {
  it("báo cáo / giới hạn có thông báo riêng", () => {
    expect(communityErrorText("community_already_reported")).toMatch(
      /đã báo cáo/,
    );
    expect(communityErrorText("community_account_too_new")).toMatch(/24 giờ/);
    expect(communityErrorText("community_restricted")).toMatch(/giới hạn/);
  });
});

describe("toF3 — người bị ẩn", () => {
  it("giữ cấu trúc cây, đánh dấu hidden để thẻ mờ đi", () => {
    const w: CommunityWindow = {
      center: "a",
      truncated: false,
      persons: [
        { ...P("a", "Nội dung đã ẩn"), hidden: true, children_count: 1 },
        P("b", "B", { parent_count: 1 }),
      ],
      parents: [{ child_id: "b", parent_id: "a", role: "father" }],
      spouses: [],
    };
    const out = toF3(w);
    expect((out[0].data as Record<string, unknown>)["hidden"]).toBe(true);
    expect(out[1].rels.parents).toEqual(["a"]);
  });
});

describe("virtualRootData — mọi nhánh nối vào gốc chung", () => {
  const head = (id: string) => ({
    id,
    full_name: id,
    gender: "M" as const,
    birth_year: null,
    death_year: null,
    birth_place: null,
    source: null,
    created_at: "2026-01-01",
    children_count: 2,
  });

  it("gốc có mọi đầu nhánh làm con; đầu nhánh có gốc làm cha mẹ; +N = phần chưa vẽ", () => {
    const d = virtualRootData([head("a"), head("b")], 5);
    const root = d.find((x) => x.id === VIRTUAL_ROOT_ID)!;
    expect(root.rels.children).toEqual(["a", "b"]);
    expect(root.data["hidden_children" as never]).toBe(3);
    for (const id of ["a", "b"]) {
      expect(d.find((x) => x.id === id)!.rels.parents).toEqual([
        VIRTUAL_ROOT_ID,
      ]);
    }
  });

  it("chưa có nhánh nào: chỉ còn nút gốc", () => {
    expect(virtualRootData()).toHaveLength(1);
  });
});

describe("Mở rộng nhánh tại chỗ — gộp cửa sổ", () => {
  const person = (id: string, kids = 0, parents = 0) => ({
    id,
    full_name: id,
    gender: "M" as const,
    birth_year: null,
    death_year: null,
    is_living: false,
    birth_place: null,
    source: null,
    created_by: "u",
    children_count: kids,
    parent_count: parents,
  });
  const win = (
    center: string,
    persons: ReturnType<typeof person>[],
    parents: { c: string; p: string }[],
  ) => ({
    center,
    truncated: false,
    persons,
    parents: parents.map((x) => ({
      child_id: x.c,
      parent_id: x.p,
      role: "father" as const,
    })),
    spouses: [],
  });

  it("gộp không nhân đôi người / quan hệ, và số +N đúng sau khi mở thêm", () => {
    const a = win(
      "a",
      [person("a", 2), person("b", 0, 1)],
      [{ c: "b", p: "a" }],
    );
    const b = win(
      "a",
      [person("a", 2), person("c", 0, 1)],
      [{ c: "c", p: "a" }],
    );
    const m = mergeWindows([a, b]);
    expect(m.persons.map((p) => p.id).sort()).toEqual(["a", "b", "c"]);
    expect(m.parents).toHaveLength(2);
    const a1 = toF3(a).find((d) => d.id === "a")!;
    expect(a1.data["hidden_children" as never]).toBe(1);
    const am = toF3(m).find((d) => d.id === "a")!;
    expect(am.data["hidden_children" as never]).toBe(0);
  });

  it("mergeF3 giữ liên kết với gốc ảo và thêm con cháu mở rộng", () => {
    const base = virtualRootData(
      [
        {
          id: "h",
          full_name: "h",
          gender: "M",
          birth_year: null,
          death_year: null,
          birth_place: null,
          source: null,
          created_at: "",
          children_count: 1,
        },
      ],
      1,
    );
    const ext = toF3(
      win("h", [person("h", 1), person("k", 0, 1)], [{ c: "k", p: "h" }]),
    );
    const out = mergeF3(base, ext);
    const h = out.find((d) => d.id === "h")!;
    expect(h.rels.parents).toEqual([VIRTUAL_ROOT_ID]);
    expect(h.rels.children).toEqual(["k"]);
    expect(out.find((d) => d.id === VIRTUAL_ROOT_ID)!.rels.children).toEqual([
      "h",
    ]);
  });
});

describe("rootViewData — cặp gốc + nhánh độc lập treo nét đứt", () => {
  const person = (id: string, kids = 0, parents = 0, g: "M" | "F" = "M") => ({
    id,
    full_name: id,
    gender: g,
    birth_year: null,
    death_year: null,
    is_living: false,
    birth_place: null,
    source: null,
    created_by: "u",
    children_count: kids,
    parent_count: parents,
  });
  const head = (id: string) => ({
    id,
    full_name: id,
    gender: "M" as const,
    birth_year: null,
    death_year: null,
    birth_place: null,
    source: null,
    created_at: "",
    children_count: 0,
  });
  // kdv → llq ⚭ ac → hv ; hv ⚭ khong liên quan
  const win = {
    center: "llq",
    truncated: false,
    persons: [
      person("kdv", 1),
      person("llq", 1, 1),
      person("ac", 1, 0, "F"),
      person("hv", 0, 2),
    ],
    parents: [
      { child_id: "llq", parent_id: "kdv", role: "father" as const },
      { child_id: "hv", parent_id: "llq", role: "father" as const },
      { child_id: "hv", parent_id: "ac", role: "mother" as const },
    ],
    spouses: [{ a_id: "llq", b_id: "ac" }],
  };

  it("đầu nhánh khác treo dưới CẶP gốc và đánh dấu unlinked; tổ tiên của gốc thì không", () => {
    const d = rootViewData(win, "llq", [head("thuc"), head("trieu")], 2);
    const thuc = d.find((x) => x.id === "thuc")!;
    expect(thuc.rels.parents.sort()).toEqual(["ac", "llq"]);
    expect(thuc.data["unlinked" as never]).toBe(true);
    expect(
      d.find((x) => x.id === "kdv")!.data["unlinked" as never],
    ).toBeUndefined();
    for (const id of ["llq", "ac"]) {
      const kids = d.find((x) => x.id === id)!.rels.children;
      expect(kids).toEqual(expect.arrayContaining(["thuc", "trieu", "hv"]));
    }
  });

  it("Âu Cơ (vợ của người gốc) không bị coi là đầu nhánh", () => {
    const d = rootViewData(win, "llq", [], 0);
    expect(d.find((x) => x.id === "ac")!.rels.parents).toEqual([]);
    expect(
      d.find((x) => x.id === "ac")!.data["unlinked" as never],
    ).toBeUndefined();
  });
});

describe("eraAxis — họ cùng thời đứng cạnh nhau", () => {
  const item = (
    key: string,
    start_year: number,
    end_year: number | null,
    category = "royal",
    century: string | null = null,
  ) =>
    ({
      key,
      clan_id: key,
      name: key,
      category,
      start_year,
      end_year,
      century,
      total: 1,
      heads: [],
    }) as CommunityEra;

  it("triều nối tiếp xếp dọc; triều và dòng họ cùng thời đứng cạnh dưới triều đang trị vì", () => {
    const { parentOf } = eraAxis([
      item("ly", 1009, 1225),
      item("tran", 1225, 1400),
      item("ho", 1400, 1407),
      item("le", 1428, 1789),
      item("mac", 1527, 1677),
      item("ngo-thi", 1601, null, "official", "XVII"),
      item("tayson", 1771, 1802),
    ]);
    expect(Object.fromEntries(parentOf)).toEqual({
      tran: "ly",
      ho: "tran",
      le: "ho",
      mac: "le",
      "ngo-thi": "le",
      tayson: "le",
    });
  });

  it("mốc chỉ biết thế kỷ so bằng giữa thế kỷ; họ không phải hoàng tộc đứng cạnh, không nằm trên trục", () => {
    const { parentOf } = eraAxis([
      item("ho", 1400, 1407),
      item("nguyen-huy", 1401, null, "official", "XV"),
      item("le", 1428, 1789),
    ]);
    expect(Object.fromEntries(parentOf)).toEqual({
      "nguyen-huy": "le",
      le: "ho",
    });
  });
});

describe("eraAxis — gia phả thời nay chung một hàng", () => {
  const e = (key: string, start_year: number, category: string | null) =>
    ({
      key,
      clan_id: key,
      name: key,
      start_year,
      end_year: null,
      category,
      total: 1,
      heads: [],
    }) as unknown as CommunityEra;

  it("dòng họ không mốc năm và nhánh thành viên chung một hàng, dưới nút Thời nay", () => {
    const { parentOf } = eraAxis([
      e("ly", 1009, "royal"),
      e("nguyen", 1558, "royal"),
      e("phan-huy", 1501, "official"),
      e("huynh", 9998, null),
      e("tran-nay", 9998, null),
      e("members", 9999, null),
    ]);
    expect(
      ["huynh", "tran-nay", "members"].map((k) => parentOf.get(k)),
    ).toEqual(["__now", "__now", "__now"]);
    // nút nhóm ngang hàng họ lịch sử, nên gia phả thời nay thấp hơn chúng một hàng
    expect(parentOf.get("__now")).toBe("nguyen");
  });

  it("chỉ có gia phả thời nay thì không họ nào là cha họ nào", () => {
    const { parentOf } = eraAxis([
      e("huynh", 9998, null),
      e("members", 9999, null),
    ]);
    expect(parentOf.size).toBe(0);
  });
});

describe("capEraHeads — thẻ triều mở được hết đầu nhánh", () => {
  const big = {
    key: "trinh",
    total: 30,
    heads: Array.from({ length: 30 }, (_, i) => ({ id: `h${i}` })),
  } as unknown as CommunityEra;

  it("chưa mở thì chỉ 12 nhánh đầu; mở thẻ triều thì đủ, triều khác không đổi", () => {
    expect(capEraHeads([big], [])[0].heads).toHaveLength(12);
    expect(capEraHeads([big], ["era:khac"])[0].heads).toHaveLength(12);
    expect(capEraHeads([big], ["era:trinh"])[0].heads).toHaveLength(30);
  });
});

describe("rootEraData — trục thời đại", () => {
  const person = (id: string, g: "M" | "F" = "M", parents = 0) => ({
    id,
    full_name: id,
    gender: g,
    birth_year: null,
    death_year: null,
    is_living: false,
    birth_place: null,
    source: "x",
    created_by: "u",
    children_count: 0,
    parent_count: parents,
  });
  const win = {
    center: "llq",
    truncated: false,
    persons: [person("llq"), person("ac", "F"), person("hv", "M", 2)],
    parents: [
      { child_id: "hv", parent_id: "llq", role: "father" as const },
      { child_id: "hv", parent_id: "ac", role: "mother" as const },
    ],
    spouses: [{ a_id: "llq", b_id: "ac" }],
  };
  const head = (id: string) => ({
    id,
    full_name: id,
    gender: "M" as const,
    birth_year: null,
    death_year: null,
    is_living: false,
    hidden: false,
    children_count: 0,
  });
  const era = (
    key: string,
    start: number,
    ids: string[],
    total = ids.length,
  ) => ({
    key,
    clan_id: key,
    name: `Triều ${key}`,
    start_year: start,
    total,
    heads: ids.map(head),
  });

  it("các triều xếp thành CHUỖI theo năm bắt đầu; đầu nhánh treo dưới nút thời đại của mình, không treo thẳng dưới cặp gốc", () => {
    const d = rootEraData(win, "llq", [
      era("nguyen", 1558, ["n1"]),
      era("thuc", -257, ["t1"]),
      era("ly", 1009, ["l1"]),
    ]);
    const get = (id: string) => d.find((x) => x.id === id)!;
    // chuỗi: gốc → thuc → ly → nguyen
    expect(get("era:thuc").rels.parents.sort()).toEqual(["ac", "llq"]);
    expect(get("era:ly").rels.parents).toEqual(["era:thuc"]);
    expect(get("era:nguyen").rels.parents).toEqual(["era:ly"]);
    expect(get("n1").rels.parents).toEqual(["era:nguyen"]);
    expect(get("t1").rels.parents).toEqual(["era:thuc"]);
    // Hùng Vương vẫn là con thật của cặp gốc; nhánh độc lập KHÔNG là con của cặp gốc
    expect(get("llq").rels.children).toEqual(
      expect.arrayContaining(["hv", "era:thuc"]),
    );
    expect(get("llq").rels.children).not.toContain("n1");
    expect(isEraId("era:ly")).toBe(true);
    expect(isEraId("llq")).toBe(false);
  });

  it("đầu nhánh cùng họ trong một thời đại gom dưới một thẻ Chưa rõ; họ chỉ có một người treo thẳng", () => {
    const d = rootEraData(win, "llq", [
      era("vu", 1600, ["Vũ A", "Vũ B", "Lê C"]),
    ]);
    const get = (id: string) => d.find((x) => x.id === id)!;
    const gid = "unknown:vu:Vũ";
    expect(get(gid).rels.parents).toEqual(["era:vu"]);
    expect(get(gid).rels.children).toEqual(["Vũ A", "Vũ B"]);
    expect(get("Vũ A").rels.parents).toEqual([gid]);
    expect(get("Lê C").rels.parents).toEqual(["era:vu"]);
    expect(get("era:vu").rels.children).toEqual([gid, "Lê C"]);
  });

  it("vợ chồng cùng là đầu nhánh chỉ treo một người, kẻo cả nhánh bị vẽ hai lần", () => {
    const couple = {
      ...win,
      persons: [...win.persons, person("cha"), person("me", "F")],
      spouses: [...win.spouses, { a_id: "cha", b_id: "me" }],
    };
    const d = rootEraData(couple, "llq", [era("trinh", 1545, ["cha", "me"])]);
    expect(d.find((x) => x.id === "era:trinh")!.rels.children).toEqual(["cha"]);
    expect(d.find((x) => x.id === "me")!.rels.parents).toEqual([]);
  });

  it("nút thời đại đánh dấu is_era + unlinked và ghi số đầu nhánh chưa hiện", () => {
    const d = rootEraData(win, "llq", [era("tran", 1225, ["a"], 40)]);
    const e = d.find((x) => x.id === "era:tran")!;
    expect(e.data["is_era" as never]).toBe(true);
    expect(e.data["unlinked" as never]).toBe(true);
    expect(e.data["hidden_children" as never]).toBe(39);
  });

  it("thẻ thời nay nằm thấp hơn mọi người của các dòng họ lịch sử", () => {
    const d = rootEraData(win, "llq", [
      era("nguyen", 1558, ["a"]),
      { ...era("huynh", 9998, ["b"]), category: null },
    ]);
    const byId = new Map(d.map((x) => [x.id, x]));
    const depth = (id: string): number => {
      const p = byId.get(id)!.rels.parents?.[0];
      return p ? depth(p) + 1 : 0;
    };
    expect(depth("era:huynh")).toBeGreaterThan(depth("a"));
    expect(byId.get("era:huynh")!.rels.parents).toEqual(["era:__now"]);
  });

  it("thu gọn hẳn (điện thoại): vẫn còn thẻ dòng họ kèm số người, không vẽ người", () => {
    const d = rootEraData(
      win,
      "llq",
      capEraHeads([era("tran", 1225, ["a", "b"])], [], 0),
    );
    const e = d.find((x) => x.id === "era:tran")!;
    expect(e.data["hidden_children" as never]).toBe(2);
    expect(e.rels.children).toEqual([]);
    expect(d.some((x) => x.id === "a")).toBe(false);
  });

  it("không có thời đại nào thì giữ nguyên cây của cặp gốc", () => {
    expect(
      rootEraData(win, "llq", [])
        .map((x) => x.id)
        .sort(),
    ).toEqual(["ac", "hv", "llq"]);
  });
});
