import type { F3Datum } from "@/lib/familyChartAdapter";

import type {
  CommunityListItem,
  CommunityPerson,
  CommunityWindow,
} from "./types";

/**
 * Đổi cửa sổ cây cộng đồng sang đúng dạng dữ liệu của thư viện family-chart (cùng kiểu F3Datum với cây 2D của dòng họ).
 *
 * Quan hệ chỉ lấy trong phạm vi cửa sổ: cha / mẹ nằm ngoài cửa sổ không được nhắc tới (nếu không thư viện sẽ vỡ vì
 * trỏ tới thẻ không có). Nhánh còn chưa tải được báo riêng qua `hiddenChildren`.
 */
export function toF3(w: CommunityWindow): F3Datum[] {
  const byId = new Map(w.persons.map((p) => [p.id, p]));
  const parents = new Map<string, string[]>();
  const children = new Map<string, string[]>();
  for (const l of w.parents) {
    if (!byId.has(l.child_id) || !byId.has(l.parent_id)) continue;
    // cha trước mẹ, để thẻ đặt ổn định
    const arr = parents.get(l.child_id) ?? [];
    if (l.role === "father") arr.unshift(l.parent_id);
    else arr.push(l.parent_id);
    parents.set(l.child_id, arr);
    const ch = children.get(l.parent_id) ?? [];
    ch.push(l.child_id);
    children.set(l.parent_id, ch);
  }
  const spouses = new Map<string, string[]>();
  for (const s of w.spouses) {
    if (!byId.has(s.a_id) || !byId.has(s.b_id)) continue;
    spouses.set(s.a_id, [...(spouses.get(s.a_id) ?? []), s.b_id]);
    spouses.set(s.b_id, [...(spouses.get(s.b_id) ?? []), s.a_id]);
  }

  return w.persons.map((p) => ({
    id: p.id,
    data: {
      gender: p.gender,
      "full name": p.full_name,
      birthday: p.birth_year != null ? String(p.birth_year) : "",
      death_year: p.death_year != null ? String(p.death_year) : "",
      is_living: p.is_living,
      is_root: p.id === w.center,
      hidden: p.hidden === true,
      hidden_children: hiddenChildren(w, p),
      hidden_parents: hiddenParents(w, p),
      avatar:
        p.gender === "M"
          ? "/avatars/male-royal.svg"
          : "/avatars/female-royal.svg",
    },
    rels: {
      parents: parents.get(p.id) ?? [],
      spouses: spouses.get(p.id) ?? [],
      children: children.get(p.id) ?? [],
    },
  }));
}

/** Số con còn chưa tải của một người trong cửa sổ (để hiện nút "+N"). */
export function hiddenChildren(w: CommunityWindow, p: CommunityPerson): number {
  const shown = w.parents.filter(
    (l) => l.parent_id === p.id && w.persons.some((x) => x.id === l.child_id),
  ).length;
  return Math.max(0, p.children_count - shown);
}

/** Số cha mẹ còn chưa tải (0–2). */
export function hiddenParents(w: CommunityWindow, p: CommunityPerson): number {
  const shown = w.parents.filter(
    (l) => l.child_id === p.id && w.persons.some((x) => x.id === l.parent_id),
  ).length;
  return Math.max(0, p.parent_count - shown);
}

/** Id của nút gốc chung ảo ("Các nhánh chưa nối"): không phải người, không có trong DB. */
export const VIRTUAL_ROOT_ID = "__community_root__";

/**
 * Cây mặc định khi chưa chọn ai làm tâm: nút gốc chung ảo, và MỌI nhánh (người đầu nhánh) nối vào gốc làm con.
 * Chỉ vẽ một trang đầu `heads`; số còn lại (total - heads.length) hiện ở "+N" trên gốc, xem hết ở danh sách các nhánh.
 */
export function virtualRootData(
  heads: CommunityListItem[] = [],
  total = heads.length,
): F3Datum[] {
  const root = {
    gender: "" as unknown as "M",
    "full name": "Gốc chung của cây",
    birthday: "",
    death_year: "",
    is_virtual_root: true,
    hidden_children: Math.max(0, total - heads.length),
    avatar: "/avatars/male-royal.svg",
  };
  return [
    {
      id: VIRTUAL_ROOT_ID,
      data: root as F3Datum["data"],
      rels: { parents: [], spouses: [], children: heads.map((h) => h.id) },
    },
    ...heads.map((h): F3Datum => ({
      id: h.id,
      data: {
        gender: h.gender,
        "full name": h.full_name,
        birthday: h.birth_year != null ? String(h.birth_year) : "",
        death_year: h.death_year != null ? String(h.death_year) : "",
        is_living: h.is_living === true,
        hidden: h.hidden === true,
        hidden_children: h.children_count,
        avatar:
          h.gender === "M"
            ? "/avatars/male-royal.svg"
            : "/avatars/female-royal.svg",
      } as F3Datum["data"],
      rels: { parents: [VIRTUAL_ROOT_ID], spouses: [], children: [] },
    })),
  ];
}

/** Gộp nhiều cửa sổ thành một (người / quan hệ trùng chỉ giữ một): dùng cho "Mở rộng nhánh" trên cây đang xem. */
export function mergeWindows(
  wins: CommunityWindow[],
  center = wins[0]?.center ?? "",
): CommunityWindow {
  const persons = new Map<string, CommunityPerson>();
  const parents = new Map<string, CommunityWindow["parents"][number]>();
  const spouses = new Map<string, CommunityWindow["spouses"][number]>();
  for (const w of wins) {
    for (const p of w.persons) if (!persons.has(p.id)) persons.set(p.id, p);
    for (const l of w.parents) parents.set(`${l.child_id}|${l.role}`, l);
    for (const sp of w.spouses)
      spouses.set([sp.a_id, sp.b_id].sort().join("|"), sp);
  }
  return {
    center,
    truncated: wins.some((w) => w.truncated),
    persons: [...persons.values()],
    parents: [...parents.values()],
    spouses: [...spouses.values()],
  };
}

/** Gộp thẻ của `extra` vào `base`: người đã có thì lấy dữ liệu mới (số "+N" đúng hơn) và HỢP các quan hệ. */
export function mergeF3(base: F3Datum[], extra: F3Datum[]): F3Datum[] {
  const out = new Map(base.map((d) => [d.id, d]));
  for (const e of extra) {
    const b = out.get(e.id);
    if (!b) {
      out.set(e.id, e);
      continue;
    }
    const union = (x: string[], y: string[]) => [...new Set([...x, ...y])];
    out.set(e.id, {
      ...e,
      rels: {
        parents: union(b.rels.parents ?? [], e.rels.parents ?? []),
        spouses: union(b.rels.spouses ?? [], e.rels.spouses ?? []),
        children: union(b.rels.children ?? [], e.rels.children ?? []),
      },
    });
  }
  return [...out.values()];
}

/**
 * Cây mặc định có GỐC THẬT (cặp Lạc Long Quân + Âu Cơ): vẽ cửa sổ quanh người gốc, rồi treo MỌI đầu nhánh khác (người chưa có
 * cha mẹ, trừ tổ tiên của chính gốc) dưới cặp gốc bằng nét đứt (`unlinked`) — nghĩa là "chưa nối được bằng quan hệ thật".
 * `heads` là một trang đầu các đầu nhánh; số còn lại hiện ở "+N" trên người gốc.
 */
export function rootViewData(
  win: CommunityWindow,
  rootId: string,
  heads: CommunityListItem[],
  total: number,
): F3Datum[] {
  const base = toF3(win);
  const byId = new Map(base.map((d) => [d.id, d]));
  const rootDatum = byId.get(rootId);
  if (!rootDatum) return base;

  // Tổ tiên của người gốc (vd Kinh Dương Vương): đã nối thật, không treo nét đứt.
  const ancestors = new Set<string>();
  const stack = [...(rootDatum.rels.parents ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (ancestors.has(id)) continue;
    ancestors.add(id);
    stack.push(...(byId.get(id)?.rels.parents ?? []));
  }

  const spouse = (rootDatum.rels.spouses ?? [])[0];
  const couple = spouse ? [rootId, spouse] : [rootId];

  // Đầu nhánh: người trong cửa sổ không có cha mẹ + các đầu nhánh tải riêng.
  const headIds = new Set<string>();
  for (const d of base)
    if (
      d.id !== rootId &&
      d.id !== spouse &&
      !ancestors.has(d.id) &&
      (d.rels.parents ?? []).length === 0 &&
      // vợ / chồng của người trong cây (vd Chử Đồng Tử) không phải đầu nhánh
      !(d.rels.spouses ?? []).some(
        (s) => (byId.get(s)?.rels.parents ?? []).length > 0,
      )
    )
      headIds.add(d.id);
  const extra: F3Datum[] = [];
  for (const h of heads) {
    if (byId.has(h.id) || h.id === rootId) continue;
    headIds.add(h.id);
    extra.push({
      id: h.id,
      data: {
        gender: h.gender,
        "full name": h.full_name,
        birthday: h.birth_year != null ? String(h.birth_year) : "",
        death_year: h.death_year != null ? String(h.death_year) : "",
        is_living: h.is_living === true,
        hidden: h.hidden === true,
        hidden_children: h.children_count,
        avatar:
          h.gender === "M"
            ? "/avatars/male-royal.svg"
            : "/avatars/female-royal.svg",
      } as F3Datum["data"],
      rels: { parents: [], spouses: [], children: [] },
    });
  }

  const out = [...base, ...extra].map((d) =>
    headIds.has(d.id)
      ? {
          ...d,
          data: { ...d.data, unlinked: true } as F3Datum["data"],
          rels: { ...d.rels, parents: couple },
        }
      : d,
  );
  const ids = [...headIds];
  return out.map((d) => {
    if (!couple.includes(d.id)) return d;
    const kids = new Set([...(d.rels.children ?? []), ...ids]);
    return {
      ...d,
      data:
        d.id === rootId
          ? ({
              ...d.data,
              hidden_children:
                Number(
                  (d.data as Record<string, unknown>)["hidden_children"] ?? 0,
                ) + Math.max(0, total - heads.length),
            } as F3Datum["data"])
          : d.data,
      rels: { ...d.rels, children: [...kids] },
    };
  });
}
