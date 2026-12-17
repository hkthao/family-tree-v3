import { personDisplayName, eraDisplayName } from "./displayText";
import { t } from "@lingui/core/macro";
import type { F3Datum } from "@/lib/familyChartAdapter";

import type {
  CommunityEra,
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
      "full name": personDisplayName(p),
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
    "full name": t`Gốc chung của cây`,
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
        "full name": personDisplayName(h),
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

/** Tiền tố id của thẻ "Chưa rõ" (nút ảo, không phải người, không có trong DB). */
export const UNKNOWN_PREFIX = "unknown:";
export const isUnknownId = (id: string) => id.startsWith(UNKNOWN_PREFIX);

/**
 * Cây xem theo một người: thuỷ tổ chưa nối được với ai (không có cha mẹ) thì thêm thẻ "Chưa rõ" nét đứt phía trên, rồi nối
 * lên "Gốc chung của cây" để xem được đủ đường từ gốc. Chỉ vẽ trên giao diện, không ghi vào dữ liệu. Cây đã chứa người gốc
 * (tổ tiên nối thật) thì giữ nguyên.
 */
export function withUnknownAncestors(
  data: F3Datum[],
  rootId: string | null,
): F3Datum[] {
  if (!data.length || (rootId && data.some((d) => d.id === rootId))) return data;
  const byId = new Map(data.map((d) => [d.id, d]));
  const heads = data.filter(
    (d) =>
      (d.rels.parents ?? []).length === 0 &&
      // vợ / chồng của người đã có cha mẹ thì không phải thuỷ tổ
      !(d.rels.spouses ?? []).some(
        (sp) => (byId.get(sp)?.rels.parents ?? []).length > 0,
      ),
  );
  if (!heads.length) return data;
  const virt = (id: string, name: string, extra: Record<string, unknown>) =>
    ({
      id,
      data: {
        gender: "" as unknown as "M",
        "full name": name,
        birthday: "",
        death_year: "",
        unlinked: true,
        avatar: "/avatars/male-royal.svg",
        ...extra,
      } as F3Datum["data"],
      rels: { parents: [], spouses: [], children: [] },
    }) as F3Datum;
  const root = virt(VIRTUAL_ROOT_ID, t`Gốc chung của cây`, {
    is_virtual_root: true,
    unlinked: false,
  });
  const unknowns = heads.map((h) => {
    const u = virt(UNKNOWN_PREFIX + h.id, t`Chưa rõ`, {});
    u.rels = { parents: [VIRTUAL_ROOT_ID], spouses: [], children: [h.id] };
    return u;
  });
  root.rels.children = unknowns.map((u) => u.id);
  const headIds = new Set(heads.map((h) => h.id));
  return [
    root,
    ...unknowns,
    ...data.map((d) =>
      headIds.has(d.id)
        ? { ...d, rels: { ...d.rels, parents: [UNKNOWN_PREFIX + d.id] } }
        : d,
    ),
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
        "full name": personDisplayName(h),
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

/** Id các nút thời đại (nút ảo, không phải người, không có trong DB). */
export const ERA_PREFIX = "era:";
export const isEraId = (id: string) => id.startsWith(ERA_PREFIX);

function eraSubtitle(year: number): string {
  if (year >= 9000) return t`Thời nay`;
  return year < 0 ? t`Từ năm ${-year} TCN` : t`Từ năm ${year}`;
}

/**
 * Đẩy nút "Thời nay" xuống dưới MỌI hàng của phần lịch sử (thẻ dòng họ, đầu nhánh, con cháu đã mở) bằng một chuỗi nút đệm
 * tàng hình giữa nó và nút cuối trục `anchorId`. Cây xếp hàng theo độ sâu nên đây là cách duy nhất ép được hàng.
 */
function pushNowBelow(
  eraDatums: F3Datum[],
  persons: Map<string, F3Datum>,
  anchorId: string,
): void {
  const nowId = ERA_PREFIX + ERA_NOW_KEY;
  const all = new Map([...persons, ...eraDatums.map((d) => [d.id, d] as const)]);
  const depth = new Map<string, number>();
  const path = new Set<string>();
  // Độ sâu lớn nhất của mỗi nút tính từ nút thời đại đầu tiên; không đi vào phần thời nay.
  const walk = (id: string, level: number) => {
    if (id === nowId || path.has(id) || (depth.get(id) ?? -1) >= level) return;
    depth.set(id, level);
    path.add(id);
    for (const c of all.get(id)?.rels.children ?? []) walk(c, level + 1);
    path.delete(id);
  };
  for (const d of eraDatums)
    if (!d.rels.parents?.some((p) => isEraId(p))) walk(d.id, 0);
  const gap = Math.max(0, ...depth.values()) - (depth.get(anchorId) ?? 0);
  if (gap <= 0) return;

  const anchor = eraDatums.find((d) => d.id === anchorId)!;
  const now = eraDatums.find((d) => d.id === nowId)!;
  const ids = Array.from({ length: gap }, (_, i) => `${nowId}:gap${i}`);
  anchor.rels.children = anchor.rels.children.map((c) =>
    c === nowId ? ids[0] : c,
  );
  ids.forEach((id, i) =>
    eraDatums.push({
      id,
      data: {
        gender: "" as unknown as "M",
        "full name": "",
        birthday: "",
        death_year: "",
        is_era: true,
        is_spacer: true,
        unlinked: true,
      } as F3Datum["data"],
      rels: {
        parents: [i ? ids[i - 1] : anchorId],
        spouses: [],
        children: [ids[i + 1] ?? nowId],
      },
    }),
  );
  now.rels.parents = [ids[gap - 1]];
}

/** Khoá của nút nhóm "Thời nay" (không phải một thời đại trong DB). */
export const ERA_NOW_KEY = "__now";

/**
 * Trục thời đại: chỉ các triều đại NỐI TIẾP nhau xếp dọc. Triều cùng thời (bắt đầu trước khi triều trên trục kết thúc) đứng
 * CẠNH nhau bên dưới triều đó; dòng họ không phải hoàng tộc đứng cạnh dưới triều đang trị vì vào lúc họ khởi đầu. Nhờ vậy
 * hai họ cùng thời không bị hiểu là trước – sau. `sorted` đã xếp theo năm bắt đầu; mốc chỉ biết thế kỷ thì so bằng giữa thế kỷ.
 * Gia phả THỜI NAY (không có mốc năm: dòng họ của người dùng, "Nhánh của thành viên") treo dưới một nút nhóm "Thời nay" ở
 * cuối trục: chung MỘT hàng, THẤP hơn mọi thẻ lịch sử đang hiện, kể cả người (xem chỗ chèn nút đệm trong rootEraData).
 */
export function eraAxis(sorted: CommunityEra[]) {
  const at = (e: CommunityEra) =>
    e.century ? e.start_year + 50 : e.start_year;
  const present = (e: CommunityEra) => e.start_year >= 9000;
  const royal = (e: CommunityEra) =>
    !present(e) && (!e.category || e.category === "royal");
  const parentOf = new Map<string, string>();
  const spine: CommunityEra[] = [];
  for (const e of sorted.filter(royal)) {
    const top = spine[spine.length - 1];
    if (top) parentOf.set(e.key, top.key);
    if (!(top && top.end_year != null && at(e) < top.end_year)) spine.push(e);
  }
  for (const e of sorted.filter((x) => !royal(x) && !present(x))) {
    const host =
      [...spine].reverse().find((s) => s.start_year <= at(e)) ?? spine[0];
    if (host) parentOf.set(e.key, host.key);
    else spine.push(e); // không có triều nào trong dữ liệu: dòng họ đầu tiên làm trục
  }
  // Không có nút nào trên trục thì chúng không có cha: cùng treo thẳng dưới cặp gốc.
  const last = spine[spine.length - 1];
  const nowKeys = last ? sorted.filter(present).map((e) => e.key) : [];
  if (last && nowKeys.length) {
    for (const k of nowKeys) parentOf.set(k, ERA_NOW_KEY);
    parentOf.set(ERA_NOW_KEY, last.key);
  }
  const childrenOf = new Map<string, string[]>();
  // Nút nhóm thêm sau cùng để đứng cuối hàng của nó.
  const keys = [...sorted.map((e) => e.key), ERA_NOW_KEY];
  for (const key of keys) {
    const parent = parentOf.get(key);
    if (parent)
      childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), key]);
  }
  return { parentOf, childrenOf };
}

/** Số đầu nhánh của mỗi triều hiện sẵn trên cây; bấm "+N" trên thẻ triều để hiện hết. */
export const ERA_HEADS_SHOWN = 12;
/** Điện thoại hiện ít hơn cho đỡ giật. */
export const ERA_HEADS_SHOWN_PHONE = 5;

/**
 * Cắt bớt đầu nhánh của những triều chưa được mở (`expanded` chứa id nút thời đại đã mở). `shown = 0` (điện thoại): thu gọn
 * hẳn, chỉ còn thẻ dòng họ kèm "+N" để cây không phải vẽ hàng trăm thẻ.
 */
export function capEraHeads(
  eras: CommunityEra[],
  expanded: string[],
  shown = ERA_HEADS_SHOWN,
): CommunityEra[] {
  return eras.map((e) =>
    expanded.includes(ERA_PREFIX + e.key) || e.heads.length <= shown
      ? e
      : { ...e, heads: e.heads.slice(0, shown) },
  );
}

export interface EraLegendItem {
  idx: number;
  name: string;
  start: number;
  /** Đầu nhánh đầu tiên — bấm chú giải để nhảy tới đây. */
  headId: string;
}

/** Chú giải thời đại, cùng thứ tự / chỉ số với rootEraData. */
export function eraLegend(eras: CommunityEra[]): EraLegendItem[] {
  return [...eras]
    .filter((e) => e.heads.length > 0 || e.total > 0 || e.descent_ancestor_name || e.descent_anchor)
    .sort((a, b) => a.start_year - b.start_year || a.name.localeCompare(b.name))
    .flatMap((e, idx) => e.heads[0] ? [{
      idx,
      name: eraDisplayName(e),
      start: e.start_year,
      headId: e.heads[0].id,
    }] : []);
}

export const eraColor = (idx: number) => `hsl(${(idx * 47) % 360} 62% 52%)`;

/**
 * Cây mặc định có TRỤC THỜI GIAN: cặp gốc → các thời đại xếp từ cổ tới kim (mỗi triều / dòng họ một nút thời đại, nút ảo nét đứt) →
 * các đầu nhánh của triều đó. Nhờ vậy nhân vật thế kỷ XIX không còn nằm cùng hàng với Hùng Vương. Quan hệ qua nút thời đại KHÔNG phải
 * cha–con thật; mọi cạnh qua đó vẽ nét đứt (`unlinked`).
 */
export function rootEraData(
  win: CommunityWindow,
  rootId: string,
  eras: CommunityEra[],
): F3Datum[] {
  return attachEraCards(toF3(win), rootId, eras);
}

export function attachEraCards(base: F3Datum[], rootId: string, eras: CommunityEra[]): F3Datum[] {
  const byId = new Map(base.map((d) => [d.id, d]));
  const rootDatum = byId.get(rootId);
  if (!rootDatum) return base;
  const spouse = (rootDatum.rels.spouses ?? [])[0];
  const couple = spouse ? [rootId, spouse] : [rootId];

  // Triều đang thu gọn không còn đầu nhánh nào nhưng vẫn phải có thẻ (total > 0).
  const sorted = [...eras]
    .filter((e) => e.heads.length > 0 || e.total > 0 || e.descent_ancestor_name || e.descent_anchor)
    .sort(
      (a, b) => a.start_year - b.start_year || a.name.localeCompare(b.name),
    );
  const out = new Map(byId);
  const eraDatums: F3Datum[] = [];
  const attached = new Set<string>(); // người đã gắn vào một nút thời đại

  const { parentOf, childrenOf } = eraAxis(sorted);

  // Vợ chồng cùng là đầu nhánh thì chỉ treo MỘT người, người kia đứng cạnh: treo cả hai sẽ vẽ cặp đó và toàn bộ con cháu
  // hai lần. Ưu tiên người có nhiều hôn phối để mọi người vợ / chồng đều đứng quanh họ.
  const spousesOf = (id: string) => byId.get(id)?.rels.spouses ?? [];
  const placed = new Set<string>();
  const besideSpouse = new Set<string>();
  for (const h of sorted
    .flatMap((e) => e.heads)
    .sort((a, b) => spousesOf(b.id).length - spousesOf(a.id).length)) {
    if (placed.has(h.id)) {
      besideSpouse.add(h.id);
      continue;
    }
    placed.add(h.id);
    for (const sp of spousesOf(h.id)) placed.add(sp);
  }

  sorted.forEach((e) => {
    const id = ERA_PREFIX + e.key;
    const prevId = parentOf.get(e.key);
    const headIds: string[] = [];
    for (const h of e.heads) {
      if (attached.has(h.id) || besideSpouse.has(h.id)) continue;
      attached.add(h.id);
      headIds.push(h.id);
      const existing = out.get(h.id);
      if (existing) {
        out.set(h.id, {
          ...existing,
          data: { ...existing.data, unlinked: true } as F3Datum["data"],
          rels: { ...existing.rels, parents: [id] },
        });
      } else {
        out.set(h.id, {
          id: h.id,
          data: {
            gender: h.gender,
            "full name": personDisplayName(h),
            birthday: h.birth_year != null ? String(h.birth_year) : "",
            death_year: h.death_year != null ? String(h.death_year) : "",
            is_living: h.is_living,
            hidden: h.hidden,
            hidden_children: h.children_count,
            unlinked: true,
            avatar:
              h.gender === "M"
                ? "/avatars/male-royal.svg"
                : "/avatars/female-royal.svg",
          } as F3Datum["data"],
          rels: { parents: [id], spouses: [], children: [] },
        });
      }
    }
    // Đầu nhánh cùng họ trong một thời đại gom dưới một thẻ "Chưa rõ" để cây liền mạch (chỉ vẽ, không ghi dữ liệu).
    const bySurname = new Map<string, string[]>();
    for (const h of e.heads) {
      if (!headIds.includes(h.id)) continue;
      const sn = personDisplayName(h).trim().split(/\s+/)[0] ?? "";
      bySurname.set(sn, [...(bySurname.get(sn) ?? []), h.id]);
    }
    for (const [sn, ids] of bySurname) {
      if (ids.length < 2) continue;
      const gid = `${UNKNOWN_PREFIX}${e.key}:${sn}`;
      for (const hid of ids) {
        const d = out.get(hid)!;
        out.set(hid, { ...d, rels: { ...d.rels, parents: [gid] } });
      }
      eraDatums.push({
        id: gid,
        data: {
          gender: "" as unknown as "M",
          "full name": t`Chưa rõ`,
          birthday: sn,
          death_year: "",
          unlinked: true,
          avatar: "/avatars/male-royal.svg",
        } as F3Datum["data"],
        rels: { parents: [id], spouses: [], children: ids },
      });
      const first = headIds.indexOf(ids[0]);
      for (const hid of ids) headIds.splice(headIds.indexOf(hid), 1);
      headIds.splice(first, 0, gid);
    }
    eraDatums.push({
      id,
      data: {
        gender: "" as unknown as "M",
        "full name": eraDisplayName(e),
        birthday: e.century
          ? t`Thế kỷ ${e.century}`
          : eraSubtitle(e.start_year),
        death_year: "",
        is_era: true,
        era_key: e.key,
        era_category: e.category ?? null,
        descent_ancestor_name: e.descent_ancestor_name,
        unlinked: true,
        hidden_children: Math.max(0, e.total - e.heads.length),
        avatar: "/avatars/male-royal.svg",
      } as F3Datum["data"],
      rels: {
        parents: prevId ? [ERA_PREFIX + prevId] : couple,
        spouses: [],
        children: [
          ...(childrenOf.get(e.key) ?? []).map((k) => ERA_PREFIX + k),
          ...headIds,
        ],
      },
    });
  });

  const nowChildren = childrenOf.get(ERA_NOW_KEY);
  if (nowChildren) {
    eraDatums.push({
      id: ERA_PREFIX + ERA_NOW_KEY,
      data: {
        gender: "" as unknown as "M",
        "full name": t`Thời nay`,
        birthday: "",
        death_year: "",
        is_era: true,
        era_key: ERA_NOW_KEY,
        era_category: null,
        unlinked: true,
        hidden_children: 0,
        avatar: "/avatars/male-royal.svg",
      } as F3Datum["data"],
      rels: {
        parents: [ERA_PREFIX + parentOf.get(ERA_NOW_KEY)!],
        spouses: [],
        children: nowChildren.map((k) => ERA_PREFIX + k),
      },
    });
    pushNowBelow(eraDatums, out, ERA_PREFIX + parentOf.get(ERA_NOW_KEY)!);
  }

  // Mỗi người mang chỉ số thời đại của đầu nhánh gốc (con cháu và người hôn phối kế thừa) để thẻ tô màu theo thời kỳ.
  sorted.forEach((e, i) => {
    const queue = e.heads.map((h) => h.id);
    const seen = new Set<string>();
    while (queue.length) {
      const id = queue.shift()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const d = out.get(id);
      if (!d) continue;
      const cur = (d.data as Record<string, unknown>)["era_idx"];
      if (cur !== undefined && cur !== i) continue; // thuộc thời đại khác (đã nối từ đó)
      out.set(id, { ...d, data: { ...d.data, era_idx: i } as F3Datum["data"] });
      queue.push(...(d.rels.children ?? []), ...(d.rels.spouses ?? []));
    }
  });

  // Cặp gốc: con thêm các nút thời đại đứng đầu (không có thời đại cha)
  if (eraDatums.length) {
    const tops = sorted
      .filter((e) => !parentOf.has(e.key))
      .map((e) => ERA_PREFIX + e.key);
    for (const id of couple) {
      const d = out.get(id)!;
      out.set(id, {
        ...d,
        rels: {
          ...d.rels,
          children: [...new Set([...(d.rels.children ?? []), ...tops])],
        },
      });
    }
  }
  return [...out.values(), ...eraDatums];
}
