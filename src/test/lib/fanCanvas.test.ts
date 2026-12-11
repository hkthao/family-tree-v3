import { describe, expect, it } from "vitest";

import {
  cellLayout,
  fitView,
  makeHitTest,
  screenToChart,
  zoomAt,
} from "@/lib/tree/fanCanvas";
import { buildAncestorFan, fanGeometry, fanSide } from "@/lib/tree/fanModel";
import type { TreeData } from "@/lib/queries/tree";

const P = (id: string, fam: string | null = null) => ({
  id,
  full_name: id,
  gender: "M" as const,
  is_living: false,
  is_root: false,
  birth_date: null,
  death_date: null,
  generation: null,
  birth_family_id: fam,
  branch_id: null,
  photo_path: null,
});
const data: TreeData = {
  persons: [P("f"), P("m"), P("me", "fam")],
  families: [
    {
      id: "fam",
      husband_id: "f",
      wife_id: "m",
      spouse_order: null,
      created_at: null,
    },
  ],
};

describe("fanCanvas", () => {
  it("vừa khung: quạt nằm giữa, cạnh ngắn của khung vừa đúng cạnh quạt", () => {
    const v = fitView(800, 500, 5);
    expect(v.x).toBe(400);
    expect(v.y).toBe(250);
    expect(v.k * fanSide(5)).toBeCloseTo(500);
  });

  it("phóng quanh con trỏ: điểm dưới con trỏ đứng yên, k bị kẹp", () => {
    const v0 = { k: 1, x: 100, y: 100 };
    const px = 300;
    const py = 220;
    const before = screenToChart(v0, px, py);
    const v1 = zoomAt(v0, 2, px, py, 0.5, 10);
    const after = screenToChart(v1, px, py);
    expect(v1.k).toBe(2);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(zoomAt(v0, 100, px, py, 0.5, 10).k).toBe(10);
    expect(zoomAt(v0, 0.0001, px, py, 0.5, 10).k).toBe(0.5);
  });

  it("tìm ô theo toạ độ: giữa = người gốc, bên phải = cha, bên trái = mẹ, ngoài quạt = null", () => {
    const slots = buildAncestorFan(data, "me", 4);
    const geo = fanGeometry(4);
    const hit = makeHitTest(slots, geo);
    expect(hit(0, 0)?.personId).toBe("me");
    const r1 = (geo.inner(1) + geo.outer(1)) / 2;
    expect(hit(r1, 0)?.personId).toBe("f"); // 3 giờ = nửa phải
    expect(hit(-r1, 0)?.personId).toBe("m"); // 9 giờ = nửa trái
    expect(hit(0, -r1)?.personId).toBe("f"); // đỉnh thuộc nửa đầu (cha)
    expect(hit(geo.radius + 50, 0)).toBeNull();
  });

  it("bố cục chữ: ô rộng chạy theo cung, ô hẹp xoay dọc, ô cực hẹp bỏ chữ cho đến khi phóng to", () => {
    const geo = fanGeometry(6);
    const wide = { gen: 1, a0: 0, a1: 180 };
    expect(cellLayout(wide, geo.inner(1), geo.outer(1), 1, true).kind).toBe(
      "tangent",
    );
    const narrow = { gen: 5, a0: 0, a1: 5.6 };
    const l = cellLayout(narrow, geo.inner(5), geo.outer(5), 1, true);
    expect(l.kind).toBe("radial");
    const tiny = { gen: 5, a0: 0, a1: 0.2 };
    expect(cellLayout(tiny, geo.inner(5), geo.outer(5), 1, true).kind).toBe(
      "none",
    );
    // Phóng to 20 lần thì ô cực hẹp đã đủ chỗ cho chữ.
    expect(cellLayout(tiny, geo.inner(5), geo.outer(5), 20, true).kind).toBe(
      "radial",
    );
    expect(cellLayout({ gen: 0, a0: 0, a1: 360 }, 0, 56, 1, true).kind).toBe(
      "center",
    );
  });
});
