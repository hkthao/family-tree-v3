// ⚠️ FILE ĐƯỢC SAO CHÉP — KHÔNG SỬA Ở ĐÂY.
//
// Bản sao nguyên văn của src/lib/kinship.ts, để Edge Function dùng được
// mà không phải viết lại logic xưng hô tiếng Việt (LLM đoán chú/bác/cậu/dì
// sẽ sai — xem docs/plan-ai-tro-ly.md §Tính năng A).
//
// Vì sao phải chép: deploy edge function là scp riêng thư mục
// supabase/functions/ lên VPS, nên import ra ngoài thư mục đó sẽ không
// được đóng gói theo.
//
// Chống trôi: src/test/lib/kinshipVendorCopy.test.ts so sánh hai file phải
// GIỐNG HỆT nhau. Sửa bản gốc rồi chạy:
//     cp src/lib/kinship.ts supabase/functions/_shared/vendor/kinship.ts
// và chèn lại khối chú thích này lên đầu.

// ─── nguyên văn src/lib/kinship.ts ────────────────────────────────────
/**
 * Vietnamese kinship lookup — "tra cứu xưng hô".
 *
 * Given two persons in the same clan, returns what each calls the
 * other in Vietnamese kinship terms (chú / bác / cô / cậu / dì /
 * anh / em / cháu / etc.).
 *
 * Pure function — no React, no IO. The caller fetches the persons
 * + family structure once and feeds them in.
 *
 * Cách tính: tìm tổ tiên chung gần nhất, lấy số đời mỗi bên. Độ lệch đời quyết định vai
 * (ngang hàng, chú bác, ông bà, cụ…); vai trên / dưới giữa hai chi theo "trọng chi, không trọng
 * tuổi": xét thứ tự hai người con của tổ tiên chung nơi hai nhánh tách ra (birth_order, thiếu thì
 * tạm tính theo năm sinh). Vai lệch đời thì không xét tuổi hai người đang hỏi.
 *
 * Không chung huyết thống thì đi qua hôn nhân (một người hoặc cả hai là dâu / rể): suy từ cách
 * gọi người bạn đời, ra thím / mợ / dượng / chị dâu / anh rể…, và gọi lại theo chồng / vợ.
 */

export interface KinshipPerson {
  id: string;
  full_name: string;
  gender: "M" | "F";
  /** Used for anh/chị/em comparisons and bác (older) vs chú (younger). */
  birth_year: number | null;
  death_year?: number | null;
  is_root?: boolean;
  /** Thứ tự con trong gia đình sinh ra; thiếu thì so theo năm sinh. */
  birth_order?: number | null;
  /** From birth_family_id → husband_id. Null = unknown father. */
  father_id: string | null;
  /** From birth_family_id → wife_id. Null = unknown mother. */
  mother_id: string | null;
  /** Vợ / chồng (mọi gia đình người này đứng tên). Thiếu thì không suy được dâu / rể. */
  spouse_ids?: string[];
}

export type KinshipKind =
  | "same" // A === B
  | "unrelated" // no common ancestor in this clan
  | "direct_descendant" // A is ancestor of B (or vice versa)
  | "sibling" // share at least one parent
  | "uncle_aunt" // A is sibling of B's parent, OR mirror
  | "cousin" // A and B share a grandparent (not parent)
  | "great_uncle_aunt" // 1 generation higher than uncle/aunt
  | "distant" // common ancestor 3+ generations up — fall back
  | "spouse" // vợ chồng
  | "in_law"; // liên hệ qua hôn nhân (dâu / rể / thím / mợ / dượng…)

export interface KinshipResult {
  kind: KinshipKind;
  /** What person A would call person B in Vietnamese. */
  aCallsB: string;
  /** What person B would call person A. */
  bCallsA: string;
  /**
   * Plain-language path explanation for the UI debug pane. Always
   * present so the UI can show the reasoning without re-deriving it.
   */
  reason: string;
}

/** Vợ / chồng của từng người, đọc từ các gia đình. */
export function spouseIndex(
  families: { husband_id: string | null; wife_id: string | null }[],
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const { husband_id: h, wife_id: w } of families) {
    if (!h || !w) continue;
    out.set(h, [...(out.get(h) ?? []), w]);
    out.set(w, [...(out.get(w) ?? []), h]);
  }
  return out;
}

// ─── Ancestry walk ──────────────────────────────────────────────────

interface AncestorHit {
  depth: number;
  /**
   * Step-by-step path A → LCA. Each entry is whether the next step
   * went via father ("F") or mother ("M"). Length = depth.
   */
  path: ("F" | "M")[];
}

/**
 * Walk up from a person collecting every ancestor reachable through
 * father AND mother branches, không giới hạn số đời (họ lịch sử dài hàng chục đời).
 * Cycle-safe via the visited set.
 */
function ancestors(
  startId: string,
  persons: Map<string, KinshipPerson>,
): Map<string, AncestorHit> {
  const out = new Map<string, AncestorHit>();
  // Each frame = (personId, depth, path-to-reach)
  const queue: Array<{ id: string; depth: number; path: ("F" | "M")[] }> = [
    { id: startId, depth: 0, path: [] },
  ];
  // De-dup so the same ancestor reached by multiple paths only keeps
  // the SHORTEST path (which is what kinship cares about).
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const prev = out.get(cur.id);
    if (prev && prev.depth <= cur.depth) continue;
    out.set(cur.id, { depth: cur.depth, path: cur.path });
    const person = persons.get(cur.id);
    if (!person) continue;
    if (person.father_id) {
      queue.push({
        id: person.father_id,
        depth: cur.depth + 1,
        path: [...cur.path, "F"],
      });
    }
    if (person.mother_id) {
      queue.push({
        id: person.mother_id,
        depth: cur.depth + 1,
        path: [...cur.path, "M"],
      });
    }
  }
  return out;
}

/**
 * Lowest common ancestor (lowest combined depth). When multiple
 * ancestors tie, prefers the one closer to A — matters when A and
 * B are full siblings (both parents are LCAs at depth 1; either
 * is fine — they yield the same kinship label).
 */
function findLCA(
  a: Map<string, AncestorHit>,
  b: Map<string, AncestorHit>,
): { id: string; depthA: number; depthB: number; pathA: ("F" | "M")[]; pathB: ("F" | "M")[] } | null {
  let best: {
    id: string;
    depthA: number;
    depthB: number;
    pathA: ("F" | "M")[];
    pathB: ("F" | "M")[];
  } | null = null;
  for (const [id, hitA] of a) {
    const hitB = b.get(id);
    if (!hitB) continue;
    const combined = hitA.depth + hitB.depth;
    if (
      !best ||
      combined < best.depthA + best.depthB ||
      (combined === best.depthA + best.depthB && hitA.depth < best.depthA)
    ) {
      best = {
        id,
        depthA: hitA.depth,
        depthB: hitB.depth,
        pathA: hitA.path,
        pathB: hitB.path,
      };
    }
  }
  return best;
}

// ─── Label generation ───────────────────────────────────────────────

type Gender = "M" | "F";

/** Gọi người dưới mình `depth` đời (trực hệ). */
function descendantTerm(gender: Gender, depth: number): string {
  const sex = gender === "M" ? "trai" : "gái";
  if (depth === 1) return `con ${sex}`;
  if (depth === 2) return `cháu ${sex}`;
  if (depth === 3) return `chắt ${sex}`;
  if (depth === 4) return `chút ${sex}`;
  if (depth === 5) return `chít ${sex}`;
  return `cháu đời thứ ${depth}`;
}

/** Gọi tổ tiên trực hệ. `firstStep` là đi lên qua cha hay mẹ (quyết định nội / ngoại). */
function ancestorTerm(
  gender: Gender,
  depth: number,
  firstStep: "F" | "M",
): string {
  const male = gender === "M";
  if (depth === 1) return male ? "cha" : "mẹ";
  if (depth === 2) {
    const side = firstStep === "F" ? "nội" : "ngoại";
    return male ? `ông ${side}` : `bà ${side}`;
  }
  if (depth === 3) return male ? "cụ ông" : "cụ bà";
  if (depth === 4) return male ? "kỵ ông" : "kỵ bà";
  // Từ đời thứ 5 tên gọi mỗi nơi một khác (bờ, bích, trời…): ghi số đời cho chắc.
  return `tổ đời trên thứ ${depth}`;
}

type Seniority = "older" | "younger" | "unknown";

/**
 * `x` so với `y`. Thứ tự con chỉ so được trong cùng một gia đình (cùng cha, cùng mẹ);
 * ngoài ra, hoặc khi thiếu, thì so năm sinh và báo `byAge`.
 */
function seniority(
  x: KinshipPerson | undefined,
  y: KinshipPerson | undefined,
): { rank: Seniority; byAge: boolean } {
  if (!x || !y) return { rank: "unknown", byAge: false };
  if (
    x.father_id === y.father_id &&
    x.mother_id === y.mother_id &&
    x.birth_order != null &&
    y.birth_order != null &&
    x.birth_order !== y.birth_order
  ) {
    return {
      rank: x.birth_order < y.birth_order ? "older" : "younger",
      byAge: false,
    };
  }
  if (
    x.birth_year == null ||
    y.birth_year == null ||
    x.birth_year === y.birth_year
  )
    return { rank: "unknown", byAge: false };
  return {
    rank: x.birth_year < y.birth_year ? "older" : "younger",
    byAge: true,
  };
}

/** Anh / chị / em, theo vai của người được gọi. */
function peerTerm(gender: Gender, rank: Seniority): string {
  const male = gender === "M";
  if (rank === "older") return male ? "anh" : "chị";
  if (rank === "younger") return male ? "em trai" : "em gái";
  return male ? "anh/em trai" : "chị/em gái";
}

/** Người đứng trên `id` đúng `steps` đời, theo đường `path`. */
function climb(
  id: string,
  path: ("F" | "M")[],
  steps: number,
  persons: Map<string, KinshipPerson>,
): KinshipPerson | undefined {
  let cur = persons.get(id);
  for (let i = 0; i < steps && cur; i++) {
    const next = path[i] === "F" ? cur.father_id : cur.mother_id;
    cur = next ? persons.get(next) : undefined;
  }
  return cur;
}

/**
 * Hai người lệch đời nhau, không trực hệ: `senior` cách tổ tiên chung `k` đời, `junior` cách
 * `k + gap` đời. Trả về cách junior gọi senior và ngược lại.
 */
function collateralTerms(
  senior: KinshipPerson,
  junior: KinshipPerson,
  k: number,
  gap: number,
  juniorPath: ("F" | "M")[],
  rank: Seniority,
): { juniorCalls: string; seniorCalls: string } {
  const male = senior.gender === "M";
  // Người đời ngang với senior bên phía junior là cha/mẹ (gap 1) hay ông/bà (gap 2) của junior.
  const viaFather = juniorPath[gap - 1] === "F";
  const paternalRank =
    rank === "older" ? "bác" : rank === "younger" ? "chú" : "bác/chú";
  let juniorCalls: string;
  if (gap === 1)
    juniorCalls = viaFather ? (male ? paternalRank : "cô") : male ? "cậu" : "dì";
  else if (gap === 2)
    juniorCalls = viaFather
      ? male
        ? `ông ${paternalRank}`
        : "bà cô"
      : male
        ? "ông cậu"
        : "bà dì";
  else juniorCalls = ancestorTerm(senior.gender, gap, "F");

  // Dưới một đời là "cháu"; từ đó mỗi đời lùi một bậc như trực hệ (cháu, chắt, chút).
  const seniorCalls = descendantTerm(junior.gender, Math.max(gap, 2));
  // Từ đời anh em họ trở ra thì thêm "họ".
  const far = k >= 2 ? " họ" : "";
  return { juniorCalls: juniorCalls + far, seniorCalls: seniorCalls + far };
}

// ─── Public API ─────────────────────────────────────────────────────

export function computeKinship(
  aId: string,
  bId: string,
  persons: Map<string, KinshipPerson>,
): KinshipResult {
  const a = persons.get(aId);
  const b = persons.get(bId);
  if (a && b && aId !== bId) {
    if (a.spouse_ids?.includes(bId) || b.spouse_ids?.includes(aId))
      return {
        kind: "spouse",
        aCallsB: spouseWord(b.gender),
        bCallsA: spouseWord(a.gender),
        reason: `${a.full_name} và ${b.full_name} là vợ chồng.`,
      };
  }
  const blood = bloodKinship(aId, bId, persons);
  if (!a || !b || blood.kind !== "unrelated") return blood;
  return marriageKinship(a, b, persons) ?? blood;
}

const spouseWord = (gender: Gender) => (gender === "M" ? "chồng" : "vợ");

/** Cách gọi vợ / chồng của một người mà mình gọi là `term`. `gender` là của dâu / rể. */
export function inLawTerm(term: string, gender: Gender): string {
  const far = term.endsWith(" họ") ? " họ" : "";
  const base = term
    .slice(0, term.length - far.length)
    .replace(/ (ruột|cùng cha|cùng mẹ)$/, "");
  const male = gender === "M";
  const inLaw = male ? "rể" : "dâu";
  const fixed: Record<string, string> = {
    cha: "mẹ kế",
    mẹ: "dượng",
    bác: "bác gái",
    chú: "thím",
    "bác/chú": "bác gái/thím",
    cô: "dượng",
    cậu: "mợ",
    dì: "dượng",
    "ông bác": "bà bác",
    "ông chú": "bà thím",
    "ông bác/chú": "bà bác/thím",
    "bà cô": "ông dượng",
    "ông cậu": "bà mợ",
    "bà dì": "ông dượng",
    "ông nội": "bà nội",
    "bà nội": "ông nội",
    "ông ngoại": "bà ngoại",
    "bà ngoại": "ông ngoại",
    "cụ ông": "cụ bà",
    "cụ bà": "cụ ông",
    "kỵ ông": "kỵ bà",
    "kỵ bà": "kỵ ông",
    anh: "chị dâu",
    chị: "anh rể",
    "em trai": "em dâu",
    "em gái": "em rể",
    "anh/em trai": "chị/em dâu",
    "chị/em gái": "anh/em rể",
  };
  if (fixed[base]) return fixed[base] + far;
  const young = /^(con|cháu|chắt|chút|chít) (trai|gái)$/.exec(base);
  if (young) return `${young[1]} ${inLaw}${far}`;
  const farYoung = /^cháu (đời thứ \d+)$/.exec(base);
  if (farYoung) return `cháu ${inLaw} ${farYoung[1]}${far}`;
  return term;
}

/**
 * Dâu / rể gọi người trong họ của chồng / vợ mình: theo đúng cách chồng / vợ gọi; cha mẹ, ông bà,
 * anh chị em thì thêm "chồng" / "vợ" cho rõ.
 */
function followSpouse(term: string, gender: Gender): string {
  const spouse = gender === "F" ? "chồng" : "vợ";
  const base = term.replace(/ (ruột|cùng cha|cùng mẹ)$/, "");
  if (
    /^(cha|mẹ|ông nội|bà nội|ông ngoại|bà ngoại|anh|chị|em trai|em gái|anh\/em trai|chị\/em gái)$/.test(
      base,
    )
  )
    return `${base} ${spouse}`;
  const child = /^con (trai|gái)$/.exec(base);
  return child ? "con" : term;
}

/**
 * Đi qua một cuộc hôn nhân ở một hoặc cả hai phía. Nhiều đường thì lấy đường ít cuộc hôn nhân
 * nhất, rồi đường huyết thống gần nhất.
 */
function marriageKinship(
  a: KinshipPerson,
  b: KinshipPerson,
  persons: Map<string, KinshipPerson>,
): KinshipResult | null {
  const spousesOf = (p: KinshipPerson) =>
    (p.spouse_ids ?? [])
      .map((id) => persons.get(id))
      .filter((s): s is KinshipPerson => !!s);
  const near: Partial<Record<KinshipKind, number>> = {
    direct_descendant: 0,
    sibling: 1,
    uncle_aunt: 2,
    cousin: 3,
    great_uncle_aunt: 4,
    distant: 5,
  };
  const best = (pairs: [KinshipPerson, KinshipPerson][]) =>
    pairs
      .map(([x, y]) => ({ x, y, r: bloodKinship(x.id, y.id, persons) }))
      .filter((h) => h.r.kind !== "unrelated" && h.r.kind !== "same")
      .sort((p, q) => near[p.r.kind]! - near[q.r.kind]!)[0];

  // b là dâu / rể: tìm người bạn đời y có họ với a.
  const viaB = best(spousesOf(b).map((y) => [a, y]));
  if (viaB)
    return {
      kind: "in_law",
      aCallsB: inLawTerm(viaB.r.aCallsB, b.gender),
      bCallsA: followSpouse(viaB.r.bCallsA, b.gender),
      reason: `${b.full_name} là ${spouseWord(b.gender)} của ${viaB.y.full_name}. ${viaB.r.reason}`,
    };
  // a là dâu / rể.
  const viaA = best(spousesOf(a).map((x) => [x, b]));
  if (viaA)
    return {
      kind: "in_law",
      aCallsB: followSpouse(viaA.r.aCallsB, a.gender),
      bCallsA: inLawTerm(viaA.r.bCallsA, a.gender),
      reason: `${a.full_name} là ${spouseWord(a.gender)} của ${viaA.x.full_name}. ${viaA.r.reason}`,
    };
  // Cả hai đều là dâu / rể (chị em dâu, anh em cột chèo…).
  const both = best(
    spousesOf(a).flatMap((x) =>
      spousesOf(b).map((y): [KinshipPerson, KinshipPerson] => [x, y]),
    ),
  );
  if (both)
    return {
      kind: "in_law",
      aCallsB: inLawTerm(both.r.aCallsB, b.gender),
      bCallsA: inLawTerm(both.r.bCallsA, a.gender),
      reason: `${a.full_name} là ${spouseWord(a.gender)} của ${both.x.full_name}, ${b.full_name} là ${spouseWord(b.gender)} của ${both.y.full_name}. ${both.r.reason}`,
    };
  return null;
}

/** Xưng hô theo huyết thống; không có tổ tiên chung thì `unrelated`. */
function bloodKinship(
  aId: string,
  bId: string,
  persons: Map<string, KinshipPerson>,
): KinshipResult {
  const a = persons.get(aId);
  const b = persons.get(bId);
  if (!a || !b) {
    return {
      kind: "unrelated",
      aCallsB: "—",
      bCallsA: "—",
      reason: "Không tìm thấy một trong hai người trong dữ liệu dòng họ.",
    };
  }
  if (aId === bId) {
    return {
      kind: "same",
      aCallsB: a.full_name,
      bCallsA: b.full_name,
      reason: "Cùng một người.",
    };
  }

  const ancA = ancestors(aId, persons);
  const ancB = ancestors(bId, persons);
  const lca = findLCA(ancA, ancB);

  if (!lca) {
    return {
      kind: "unrelated",
      aCallsB: "—",
      bCallsA: "—",
      reason: "Không tìm thấy liên hệ huyết thống hay hôn nhân trong gia phả.",
    };
  }

  const { depthA, depthB, pathA, pathB, id: lcaId } = lca;
  const lcaName = persons.get(lcaId)?.full_name ?? "—";

  // Direct lineage: one is ancestor of the other.
  if (depthA === 0) {
    return {
      kind: "direct_descendant",
      aCallsB: descendantTerm(b.gender, depthB),
      bCallsA: ancestorTerm(a.gender, depthB, pathB[0] ?? "F"),
      reason: `${a.full_name} là tổ tiên trực hệ của ${b.full_name} (${depthB} đời).`,
    };
  }
  if (depthB === 0) {
    return {
      kind: "direct_descendant",
      aCallsB: ancestorTerm(b.gender, depthA, pathA[0] ?? "F"),
      bCallsA: descendantTerm(a.gender, depthA),
      reason: `${b.full_name} là tổ tiên trực hệ của ${a.full_name} (${depthA} đời).`,
    };
  }

  if (depthA === 1 && depthB === 1) return resolveSiblings(a, b);

  // Hai người con của tổ tiên chung, nơi hai nhánh tách ra.
  const k = Math.min(depthA, depthB);
  const branchA = climb(aId, pathA, depthA - 1, persons);
  const branchB = climb(bId, pathB, depthB - 1, persons);
  const order = seniority(branchA, branchB);
  const gap = Math.abs(depthA - depthB);
  const guess =
    k >= 2 && order.byAge
      ? " Chưa có thứ tự sinh ở đời tách chi, tạm tính theo tuổi."
      : "";

  if (gap === 0) {
    const inverse: Seniority =
      order.rank === "older"
        ? "younger"
        : order.rank === "younger"
          ? "older"
          : "unknown";
    return {
      kind: depthA === 2 ? "cousin" : "distant",
      aCallsB: `${peerTerm(b.gender, inverse)} họ`,
      bCallsA: `${peerTerm(a.gender, order.rank)} họ`,
      reason: `Có cùng tổ tiên ${lcaName}, ngang đời — anh em họ.${guess}`,
    };
  }

  const bIsSenior = depthB < depthA;
  const terms = collateralTerms(
    bIsSenior ? b : a,
    bIsSenior ? a : b,
    k,
    gap,
    bIsSenior ? pathA : pathB,
    bIsSenior ? inverseOf(order.rank) : order.rank,
  );
  return {
    kind:
      k === 1 && gap === 1
        ? "uncle_aunt"
        : k === 1 && gap === 2
          ? "great_uncle_aunt"
          : "distant",
    aCallsB: bIsSenior ? terms.juniorCalls : terms.seniorCalls,
    bCallsA: bIsSenior ? terms.seniorCalls : terms.juniorCalls,
    reason: `Có cùng tổ tiên ${lcaName}; ${bIsSenior ? b.full_name : a.full_name} ở vai trên ${gap} đời.${guess}`,
  };
}

const inverseOf = (rank: Seniority): Seniority =>
  rank === "older" ? "younger" : rank === "younger" ? "older" : "unknown";

// ─── Resolvers ──────────────────────────────────────────────────────

function resolveSiblings(a: KinshipPerson, b: KinshipPerson): KinshipResult {
  const sameFather = !!a.father_id && a.father_id === b.father_id;
  const sameMother = !!a.mother_id && a.mother_id === b.mother_id;

  let suffix = "";
  if (sameFather && sameMother) suffix = " ruột";
  else if (sameFather) suffix = " cùng cha";
  else if (sameMother) suffix = " cùng mẹ";
  // else: still siblings via at least one shared parent (LCA found),
  // but the person record is missing the other side — leave suffix empty.

  return {
    kind: "sibling",
    aCallsB: peerTerm(b.gender, seniority(b, a).rank) + suffix,
    bCallsA: peerTerm(a.gender, seniority(a, b).rank) + suffix,
    reason: sameFather && sameMother
      ? "Cùng cha cùng mẹ."
      : sameFather
        ? "Cùng cha khác mẹ."
        : sameMother
          ? "Cùng mẹ khác cha."
          : "Có ít nhất một cha hoặc mẹ chung.",
  };
}
