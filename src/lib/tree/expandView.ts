import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { UNKNOWN_BRANCH_ID, type F3Datum } from "@/lib/familyChartAdapter";

/**
 * "Mở rộng nhánh" tại chỗ — dùng chung cho cây 2D, trang Chia sẻ (và cùng ý với cây cộng đồng).
 *
 * family-chart chỉ có MỘT giới hạn số đời chung cho cả cây (setProgenyDepth / setAncestryDepth). Muốn mở thêm đúng một nhánh
 * mà không đổi người trung tâm thì ta tự cắt dữ liệu: giữ lại những người nằm trong giới hạn đời quanh người trung tâm CỘNG
 * thêm phần đã mở rộng của từng nút, rồi đưa cho thư viện với giới hạn "không giới hạn". Khi CHƯA mở rộng nút nào thì không
 * cắt gì và dữ liệu / giới hạn đời đi nguyên như trước — tính năng này không đổi hành vi cũ.
 */

/** Mỗi lần mở rộng một nút: thêm bấy nhiêu đời con cháu và đời cha mẹ. */
export const EXPAND_DOWN = 2;
export const EXPAND_UP = 1;

/**
 * Trần số thẻ vẽ mặc định: mỗi người là một cụm phần tử SVG, vài nghìn thẻ là trình duyệt đứng. Vượt trần thì dừng theo
 * từng nhà (cả đàn con hoặc không ai), cha mẹ còn con bị ẩn hiện "+N".
 */
export const CARD_BUDGET = { phone: 150, desktop: 300 };

export function cardBudget(): number {
  return typeof window !== "undefined" &&
    window.matchMedia?.("(max-width: 639px)").matches
    ? CARD_BUDGET.phone
    : CARD_BUDGET.desktop;
}

interface Hit {
  visible: Set<string>;
  /** Số người thân (cha mẹ + con) còn bị ẩn của từng người đang hiện. */
  hidden: Map<string, number>;
  /**
   * Thẻ vợ / chồng (không thuộc dòng đang xem): thư viện không vẽ được con riêng của họ dưới thẻ này, nên "+N" chỉ là
   * nhãn, không bấm được.
   */
  labelOnly: Set<string>;
  /** Có người bị bỏ lại vì chạm trần số thẻ. */
  capped: boolean;
}

function relsOf(d: F3Datum | undefined) {
  return {
    parents: d?.rels.parents ?? [],
    spouses: d?.rels.spouses ?? [],
    children: d?.rels.children ?? [],
  };
}

/** Những ai nằm trong cửa sổ: `tiers` đời quanh `focal` (cả lên và xuống) + phần mở rộng của từng nút trong `expanded`. */
export function computeVisible(
  data: F3Datum[],
  focal: string,
  tiers: number,
  expanded: string[],
  budget = Number.POSITIVE_INFINITY,
): Hit {
  const byId = new Map(data.map((d) => [d.id, d]));
  const visible = new Set<string>();
  const addWithSpouses = (id: string) => {
    if (!byId.has(id)) return;
    visible.add(id);
    for (const s of relsOf(byId.get(id)).spouses)
      if (byId.has(s)) visible.add(s);
  };
  // Thẻ "Chưa rõ" gom mọi nhánh chưa nối vào thuỷ tổ, có thể tới hàng trăm người: thu gọn sẵn, bấm "+N" mới mở.
  const unknownOpen = expanded.includes(UNKNOWN_BRANCH_ID);
  let capped = false;
  /** Số thẻ sẽ thêm nếu hiện nhóm này (kể cả vợ / chồng). */
  const cost = (ids: string[]) => {
    const add = new Set<string>();
    for (const id of ids)
      for (const x of [id, ...relsOf(byId.get(id)).spouses])
        if (byId.has(x) && !visible.has(x)) add.add(x);
    return add.size;
  };
  // Đi theo đời (rộng trước). Đời đầu luôn hiện đủ; từ đời sau, nhà nào làm vượt `limit` thì để lại.
  // Mỗi người chỉ duyệt MỘT lần mỗi lượt: cưới trong họ (nhiều đường tới cùng một người) hay dữ liệu vòng lặp mà không
  // nhớ thì danh sách nhân lên theo từng đời tới tràn bộ nhớ.
  const walk = (
    from: string,
    n: number,
    rel: "parents" | "children",
    limit: number,
  ) => {
    const done = new Set([from]);
    let layer = [from];
    for (let i = 0; i < n && layer.length; i++) {
      const next: string[] = [];
      for (const id of layer) {
        if (rel === "children" && id === UNKNOWN_BRANCH_ID && !unknownOpen)
          continue;
        const group = relsOf(byId.get(id))[rel].filter(
          (x) => byId.has(x) && !done.has(x),
        );
        if (!group.length) continue;
        if (i > 0 && visible.size + cost(group) > limit) {
          capped = true;
          continue;
        }
        for (const x of group) {
          done.add(x);
          addWithSpouses(x);
          next.push(x);
        }
      }
      layer = next;
    }
  };

  addWithSpouses(focal);
  walk(focal, tiers, "parents", budget);
  // Anh chị em của người trung tâm (thư viện hiện họ khi đã có cha mẹ).
  for (const p of relsOf(byId.get(focal)).parents.filter(
    (x) => x !== UNKNOWN_BRANCH_ID || unknownOpen,
  ))
    for (const c of relsOf(byId.get(p)).children)
      if (byId.has(c)) visible.add(c);
  walk(focal, tiers, "children", budget);

  // Chỉ áp phần mở rộng của người ĐANG hiện: thu gọn nhánh cha thì nhánh đã mở bên trong không còn treo lại.
  const pending = expanded.filter((e) => byId.has(e));
  for (let i = 0; i < pending.length;) {
    const e = pending[i];
    if (!visible.has(e)) {
      i++;
      continue;
    }
    // Mở thẻ "Chưa rõ" là mở cả nhánh theo số đời đang chọn, không chỉ vài đời (vẫn trong trần số thẻ).
    const limit = visible.size + budget;
    walk(e, e === UNKNOWN_BRANCH_ID ? tiers : EXPAND_DOWN, "children", limit);
    walk(e, EXPAND_UP, "parents", limit);
    pending.splice(i, 1);
    i = 0;
  }

  // 3) "+N" chỉ đếm người thư viện VẼ ĐƯỢC: con cháu ở nhánh dưới người trung tâm, cha mẹ ở dòng trực hệ bên trên.
  // Cha mẹ của dâu / rể, hay cô bác (anh em của tổ tiên) không vẽ được, đếm vào thì bấm chẳng thấy gì.
  const reach = (rel: "parents" | "children") => {
    const seen = new Set([focal]);
    const stack = [focal];
    while (stack.length)
      for (const n of relsOf(byId.get(stack.pop()!))[rel])
        if (byId.has(n) && !seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
    return seen;
  };
  const below = reach("children");
  const blood = new Set(below);
  for (const id of [...below])
    for (const sp of relsOf(byId.get(id)).spouses)
      if (id !== focal) below.add(sp);
  const above = reach("parents");

  const labelOnly = new Set(
    [...below].filter((id) => !blood.has(id) && !above.has(id)),
  );

  const hidden = new Map<string, number>();
  for (const id of visible) {
    const r = relsOf(byId.get(id));
    const n =
      (below.has(id)
        ? r.children.filter((c) => byId.has(c) && !visible.has(c)).length
        : 0) +
      (above.has(id)
        ? r.parents.filter((p) => byId.has(p) && !visible.has(p)).length
        : 0);
    hidden.set(id, n);
  }
  return { visible, hidden, labelOnly, capped };
}

/** Cắt dữ liệu theo `computeVisible`; quan hệ trỏ ra ngoài bị bỏ, `hidden_more` ghi số người thân còn ẩn (hiện "+N"). */
export function pruneForExpansion(
  data: F3Datum[],
  focal: string,
  tiers: number,
  expanded: string[],
  budget?: number,
): {
  data: F3Datum[];
  hidden: Map<string, number>;
  labelOnly: Set<string>;
  capped: boolean;
} {
  const { visible, hidden, labelOnly, capped } = computeVisible(
    data,
    focal,
    tiers,
    expanded,
    budget,
  );
  const keep = (ids: string[]) => ids.filter((i) => visible.has(i));
  return {
    hidden,
    labelOnly,
    capped,
    data: data
      .filter((d) => visible.has(d.id))
      .map((d) => ({
        ...d,
        data: {
          ...d.data,
          hidden_more: hidden.get(d.id) ?? 0,
        } as F3Datum["data"],
        rels: {
          ...d.rels,
          parents: keep(d.rels.parents ?? []),
          spouses: keep(d.rels.spouses ?? []),
          children: keep(d.rels.children ?? []),
        },
      })),
  };
}

/**
 * Trạng thái "mở rộng nhánh" cho một cây. `chartData` / `chartDepth` là thứ đưa cho thư viện: chưa mở rộng gì thì CHÍNH là
 * `data` / `depth` gốc. Đổi người trung tâm hoặc số đời thì danh sách mở rộng được xoá.
 */
export function useTreeExpansion(
  data: F3Datum[] | null,
  focal: string | null,
  depth: number,
) {
  const [expanded, setExpanded] = useState<string[]>([]);
  // Hàng đợi: mở rộng một nút NGAY SAU khi người trung tâm đổi (xem queueExpand).
  const queued = useRef<string | null>(null);
  useEffect(() => {
    setExpanded(queued.current ? [queued.current] : []);
    queued.current = null;
  }, [focal, depth, data]);
  const tiers = depth === 0 ? 999 : depth - 1;
  const [budget] = useState(cardBudget);

  const pruned = useMemo(
    () =>
      data && focal && data.some((d) => d.id === focal)
        ? pruneForExpansion(data, focal, tiers, expanded, budget)
        : null,
    [data, focal, tiers, expanded, budget],
  );

  const toggle = useCallback(
    (id: string) =>
      setExpanded((cur) => {
        if (!cur.includes(id)) return [...cur, id];
        const rest = cur.filter((x) => x !== id);
        if (!data || !focal) return rest;
        const { visible } = computeVisible(data, focal, tiers, rest, budget);
        return rest.filter((x) => visible.has(x));
      }),
    [data, focal, tiers, budget],
  );
  const reset = useCallback(() => setExpanded([]), []);
  /** Dùng khi người trung tâm sắp đổi (cây dựng lại): nút này sẽ được mở rộng ngay sau đó thay vì bị xoá cùng danh sách cũ. */
  const queueExpand = useCallback((id: string) => {
    queued.current = id;
  }, []);

  // Có thẻ "Chưa rõ" thì luôn phải cắt dữ liệu (nhánh đó thu gọn sẵn).
  const hasUnknown = useMemo(
    () => !!data?.some((d) => d.id === UNKNOWN_BRANCH_ID),
    [data],
  );
  const active =
    !!pruned && (expanded.length > 0 || hasUnknown || pruned.capped);
  const real = (d: F3Datum) => d.id !== UNKNOWN_BRANCH_ID;
  return {
    /** Số người đang vẽ / tổng số người. */
    count: pruned
      ? {
          shown: pruned.data.filter(real).length,
          total: data!.filter(real).length,
        }
      : null,
    expanded,
    toggle,
    reset,
    queueExpand,
    isExpanded: (id: string) => expanded.includes(id),
    /** Số người thân còn chưa hiện của một người (nút "+N" trên thẻ). */
    hiddenCount: (id: string) => pruned?.hidden.get(id) ?? 0,
    canExpand: (id: string) =>
      expanded.includes(id) ||
      (!pruned?.labelOnly.has(id) && (pruned?.hidden.get(id) ?? 0) > 0),
    /** Thẻ chỉ hiện nhãn "+N", không bấm được. */
    isLabelOnly: (id: string) => !!pruned?.labelOnly.has(id),
    chartData: active ? pruned!.data : data,
    /** 0 = không giới hạn (dữ liệu đã được cắt sẵn). */
    chartDepth: active ? 0 : depth,
    /** Có mở rộng thì thẻ hiện "+N"; chưa thì không đổi giao diện cũ. */
    showMore: active,
  };
}
