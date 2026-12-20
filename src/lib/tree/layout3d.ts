/**
 * Bố cục cây 3D "tháp đời": cụ tổ ở trục giữa, mỗi đời là một vòng tròn rộng dần
 * xuống dưới, mỗi nhánh chiếm một cung riêng; vợ chồng đứng cạnh nhau theo
 * phương tiếp tuyến. Trước hết chia bề ngang như cây phẳng, rồi cuộn thành vòng.
 */

export type LayoutNode = { id: string; inLaw: boolean };
export type LayoutLink = {
  source: string;
  target: string;
  kind: "parent" | "marriage";
};

/** Khoảng cách tâm hai thẻ vợ chồng, và khoảng hở thêm giữa hai nhánh. */
export const SPOUSE_STEP = 18;
export const BRANCH_GAP = 14;

/** Một người trên tháp: toạ độ mặt bằng (x, z) và đời (0 = trên cùng). */
export type Placed = { x: number; z: number; depth: number };
/** Vòng đời sau rộng hơn vòng trước ít nhất chừng này. */
export const RING_STEP = 24;

export function layoutFamilyTree(
  /** Theo thứ tự muốn xếp từ trái sang (thường là theo năm sinh). */
  nodes: LayoutNode[],
  links: LayoutLink[],
): Map<string, Placed> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const order = new Map(nodes.map((n, i) => [n.id, i]));
  const kids = new Map<string, string[]>();
  const hasParent = new Set<string>();
  const spouses = new Map<string, string[]>();
  const push = (m: Map<string, string[]>, k: string, v: string) => {
    const list = m.get(k);
    if (list) list.push(v);
    else m.set(k, [v]);
  };
  for (const l of links) {
    if (!byId.has(l.source) || !byId.has(l.target)) continue;
    if (l.kind === "parent") {
      push(kids, l.source, l.target);
      hasParent.add(l.target);
    } else {
      push(spouses, l.source, l.target);
      push(spouses, l.target, l.source);
    }
  }

  type Unit = { members: string[]; children: Unit[]; width: number };
  const used = new Set<string>();
  const build = (head: string): Unit => {
    used.add(head);
    const members = [head];
    // Người kết hôn vào đứng cạnh, con của họ cũng thuộc hộ này.
    for (const s of spouses.get(head) ?? []) {
      if (used.has(s) || hasParent.has(s) || !byId.get(s)!.inLaw) continue;
      used.add(s);
      members.push(s);
    }
    const children: Unit[] = [];
    const down = members
      .flatMap((m) => kids.get(m) ?? [])
      .sort((a, b) => order.get(a)! - order.get(b)!);
    for (const c of down) if (!used.has(c)) children.push(build(c));
    const own = members.length * SPOUSE_STEP;
    const below =
      children.reduce((sum, c) => sum + c.width, 0) +
      BRANCH_GAP * Math.max(0, children.length - 1);
    return { members, children, width: Math.max(own, below) };
  };

  const roots: Unit[] = [];
  // Huyết thống không có cha/mẹ trước, rồi tới ai còn sót (vòng quan hệ, mồ côi).
  for (const n of nodes)
    if (!used.has(n.id) && !n.inLaw && !hasParent.has(n.id))
      roots.push(build(n.id));
  for (const n of nodes) if (!used.has(n.id)) roots.push(build(n.id));

  // Nhánh lớn đứng trước, người lẻ chưa nối dồn về cuối.
  roots.sort((a, b) => b.width - a.width);
  const total =
    roots.reduce((sum, r) => sum + r.width, 0) + BRANCH_GAP * roots.length;
  // Mỗi hộ: góc trên vòng tròn lấy theo vị trí của nó trên dải phẳng.
  const rings: { members: string[]; angle: number }[][] = [];
  const place = (u: Unit, left: number, depth: number) => {
    const center = left + u.width / 2;
    (rings[depth] ??= []).push({
      members: u.members,
      angle: (center / total) * Math.PI * 2,
    });
    const below =
      u.children.reduce((sum, c) => sum + c.width, 0) +
      BRANCH_GAP * Math.max(0, u.children.length - 1);
    let x = center - below / 2;
    for (const c of u.children) {
      place(c, x, depth + 1);
      x += c.width + BRANCH_GAP;
    }
  };
  let x = 0;
  for (const r of roots) {
    place(r, x, 0);
    x += r.width + BRANCH_GAP;
  }

  const out = new Map<string, Placed>();
  let radius = 0;
  rings.forEach((ring, depth) => {
    // Bán kính đủ để hai hộ liền nhau trên vòng không chạm nhau.
    let need = 0;
    if (ring.length > 1) {
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const gap = (b.angle - a.angle + Math.PI * 2) % (Math.PI * 2);
        const room =
          ((a.members.length + b.members.length) / 2) * SPOUSE_STEP + 4;
        // Dây cung = 2r·sin(gap/2).
        need = Math.max(
          need,
          room / (2 * Math.sin(Math.min(gap, Math.PI) / 2)),
        );
      });
    }
    radius = Math.max(need, depth === 0 ? 0 : radius + RING_STEP);
    for (const unit of ring) {
      const sin = Math.sin(unit.angle);
      const cos = Math.cos(unit.angle);
      unit.members.forEach((id, i) => {
        const side = (i - (unit.members.length - 1) / 2) * SPOUSE_STEP;
        out.set(id, {
          x: radius * sin + side * cos,
          z: radius * cos - side * sin,
          depth,
        });
      });
    }
  });
  return out;
}
