import { compareBySpouseOrder } from "@/lib/queries/families";
import type { InlawGhostSpouse } from "@/lib/queries/person-links";
import type { FamilyForTree, PersonForTree } from "@/lib/queries/tree";
import { formatPartialDate } from "@/lib/partialDate";
import { lifespanPhrase } from "@/lib/lifespan";

/**
 * family-chart datum shape. The library wants this exact structure.
 * gender must be "M" or "F" — schema enforces that already.
 *
 * `avatar` is a data-URI SVG that family-chart renders inside the
 * card's image area. The library's default SVG card hard-codes the
 * "genderless" silhouette and ignores gender — supplying an explicit
 * `avatar` is the documented way to override per-row.
 */
export interface F3Datum {
  id: string;
  data: {
    gender: "M" | "F";
    "first name"?: string;
    "last name"?: string;
    "full name": string;
    /** Year of birth (string, 4 digits). */
    birthday?: string;
    /** Year of death (string, 4 digits) — kept separate so onCardUpdate
     *  can render "YYYY - YYYY" / "? - ?" without re-parsing the date. */
    death_year?: string;
    /** Ngày sinh đầy đủ (dd/mm/yyyy theo độ chính xác). Dùng cho tuỳ
     *  chọn "hiện ngày-tháng-năm sinh" của người sống. "" nếu không có. */
    birth_full?: string;
    /** Ngày giỗ âm lịch dạng "D/M âm lịch". Dùng cho tuỳ chọn hiện
     *  chi tiết người đã mất. "" nếu chưa ghi. */
    death_anniv?: string;
    /** "Thọ 82 tuổi" / "Hưởng dương 45 tuổi" (tự ghi hoặc tính). ""
     *  nếu không tính được. */
    lifespan_text?: string;
    /** Custom — we use it to render the muted "đã mất" footer. */
    is_living?: boolean;
    is_root?: boolean;
    role?: string | null;
    /** 1, 2, 3, … null when unknown. Rendered as a corner badge. */
    generation?: number | null;
    /** SVG data-URI consumed by family-chart's <image href=…/> path. */
    avatar?: string;
    /** Ghost-spouse fields. Set ONLY on synthetic nodes representing a
     *  spouse who lives in a peer clan via a confirmed inlaw link. The
     *  tree's onCardUpdate hook styles these with a dashed border + a
     *  "Họ X" tag and routes clicks to the inlaw badge dialog. */
    /** Thẻ ảo "Chưa rõ": nối các nhánh chưa gắn được vào thuỷ tổ. Không phải người, không bấm được. */
    is_unknown?: boolean;
    is_ghost?: boolean;
    ghost_link_id?: string;
    ghost_peer_clan_name?: string;
    ghost_local_person_id?: string;
  };
  rels: {
    /** At most 2 — birth_family's husband + wife. */
    parents: string[];
    /** Every spouse across every family the person belongs to. */
    spouses: string[];
    /** All persons whose birth_family belongs to any of this person's families. */
    children: string[];
  };
}

/**
 * Per-gender placeholder PNG served from /public. family-chart's SVG
 * card uses <image href=…/> when `data.avatar` is set, which trumps
 * the library's default genderless silhouette.
 */
export type AvatarStyle = "royal" | "classic";
export const AVATAR_STYLE_KEY = "family-tree:avatar-style";

/** Kiểu avatar mặc định (khi chưa có ảnh): hoàng gia (mặc định) hoặc cổ điển. */
export function readAvatarStyle(): AvatarStyle {
  try {
    return localStorage.getItem(AVATAR_STYLE_KEY) === "classic"
      ? "classic"
      : "royal";
  } catch {
    return "royal";
  }
}

export function genderAvatar(gender: "M" | "F", style: AvatarStyle = "royal"): string {
  if (style === "classic") {
    return gender === "M" ? "/avatars/male.png" : "/avatars/female.png";
  }
  return gender === "M"
    ? "/avatars/male-royal.svg"
    : "/avatars/female-royal.svg";
}

/**
 * Build a person-relationship view that's easy to consume from React
 * components: for each person, who are their parents / spouses / children.
 *
 * Source of truth:
 * - parents  ← from `persons.birth_family_id` → families.husband_id/wife_id
 * - spouses  ← all families where person is husband_id OR wife_id
 * - children ← persons whose birth_family_id ∈ this person's families
 */
export function toFamilyChart(
  persons: PersonForTree[],
  families: FamilyForTree[],
  /**
   * Map of `photo_path` → signed URL for persons who have uploaded a
   * photo. If a person isn't in the map (or their photo_path is null),
   * the card falls back to the gendered illustration.
   */
  photoUrlByPath?: Map<string, string>,
  avatarStyle: AvatarStyle = "royal",
): F3Datum[] {
  const familyById = new Map(families.map((f) => [f.id, f]));
  // Set of LIVE person ids (already filtered by the query to
  // deleted_at IS NULL). Families don't have their husband_id/wife_id
  // cleared when a person is soft-deleted, so we defensively skip any
  // family-side reference that no longer resolves — otherwise
  // family-chart crashes with "Cannot read properties of undefined
  // (reading 'id')" when it tries to render the missing partner.
  const livePersonIds = new Set(persons.map((p) => p.id));

  // For each person, find the families they belong to as a partner,
  // ordered by spouse_order (vợ cả/hai/ba) then created_at so the tree
  // lists spouses the same way PersonDetail does.
  const familiesOf = new Map<string, FamilyForTree[]>();
  for (const f of families) {
    for (const pid of [f.husband_id, f.wife_id]) {
      if (!pid) continue;
      const arr = familiesOf.get(pid) ?? [];
      arr.push(f);
      familiesOf.set(pid, arr);
    }
  }
  for (const arr of familiesOf.values()) {
    arr.sort(compareBySpouseOrder);
  }

  // Children index: family_id → list of child person ids, sorted by
  // birth_order ("con thứ mấy") first, then birth_date asc — matches
  // queries/families.ts's ORDER BY exactly so PersonDetail's children
  // list and tree-card sibling order stay aligned. Birth_order is
  // the explicit Vietnamese sibling rank when set; legacy data
  // without the column falls back to birth_date then full_name.
  const personMeta = new Map<
    string,
    {
      birth_order: number | null;
      birth_date: string | null;
      full_name: string;
    }
  >();
  for (const p of persons) {
    personMeta.set(p.id, {
      birth_order: p.birth_order ?? null,
      birth_date: p.birth_date,
      full_name: p.full_name,
    });
  }
  const childrenByFamily = new Map<string, string[]>();
  for (const p of persons) {
    if (!p.birth_family_id) continue;
    const arr = childrenByFamily.get(p.birth_family_id) ?? [];
    arr.push(p.id);
    childrenByFamily.set(p.birth_family_id, arr);
  }
  for (const arr of childrenByFamily.values()) {
    arr.sort((a, b) => {
      const ma = personMeta.get(a);
      const mb = personMeta.get(b);
      const oa = ma?.birth_order ?? null;
      const ob = mb?.birth_order ?? null;
      if (oa !== null && ob !== null) return oa - ob;
      if (oa !== null) return -1;
      if (ob !== null) return 1;
      const da = ma?.birth_date ?? null;
      const db = mb?.birth_date ?? null;
      if (da && db) return da < db ? -1 : da > db ? 1 : 0;
      if (da) return -1;
      if (db) return 1;
      const na = ma?.full_name ?? "";
      const nb = mb?.full_name ?? "";
      return na.localeCompare(nb, "vi");
    });
  }

  return persons.map((p) => {
    const parents: string[] = [];
    if (p.birth_family_id) {
      const fam = familyById.get(p.birth_family_id);
      if (fam) {
        if (fam.husband_id && livePersonIds.has(fam.husband_id))
          parents.push(fam.husband_id);
        if (fam.wife_id && livePersonIds.has(fam.wife_id))
          parents.push(fam.wife_id);
      }
    }

    const myFamilies = familiesOf.get(p.id) ?? [];
    const spouses = myFamilies
      .map((f) => (f.husband_id === p.id ? f.wife_id : f.husband_id))
      .filter((id): id is string => id !== null && livePersonIds.has(id));
    const children = myFamilies
      .flatMap((f) => childrenByFamily.get(f.id) ?? [])
      .filter((id) => livePersonIds.has(id));

    const uploaded = p.photo_path && photoUrlByPath?.get(p.photo_path);
    return {
      id: p.id,
      data: {
        gender: p.gender,
        "full name": p.full_name,
        birthday: p.birth_date?.slice(0, 4),
        death_year: p.death_date?.slice(0, 4),
        birth_full: formatPartialDate({
          date: p.birth_date,
          precision: p.birth_date_precision ?? null,
        }),
        // Compact form for the tight tree card ("15/8 ÂL"); the full
        // "… âm lịch" string lives on PersonDetail.
        death_anniv:
          p.death_anniv_lunar_month && p.death_anniv_lunar_day
            ? `${p.death_anniv_lunar_day}/${p.death_anniv_lunar_month} ÂL`
            : "",
        // "Thọ 82 tuổi" / "Hưởng dương 45 tuổi" theo phong tục.
        lifespan_text: lifespanPhrase(
          p.lifespan_years,
          p.birth_date,
          p.death_date,
        ),
        is_living: p.is_living,
        is_root: p.is_root,
        generation: p.generation,
        role: p.role ?? null,
        avatar: uploaded || genderAvatar(p.gender, avatarStyle),
      },
      rels: { parents, spouses, children },
    } satisfies F3Datum;
  });
}

/**
 * Build the synthetic ghost-spouse F3Datum id for a ghost. Stable +
 * unique across reloads — keyed off (linkId, peerSpouseId) which the
 * RPC already returns.
 */
export function ghostSpouseId(linkId: string, peerSpouseId: string): string {
  return `ghost:${linkId}:${peerSpouseId}`;
}

/**
 * Mutate the F3Datum array in-place:
 *  - append one synthetic node per ghost candidate,
 *  - register the ghost id as a spouse of the local person.
 *
 * Skips a ghost when the local anchor already has a non-ghost local
 * spouse with the same full_name + birth_year — that's almost always
 * the same real-world person already represented on this tree
 * (e.g. the local rể) but without a confirmed inlaw link establishing
 * the formal mirror. Without this guard the ghost duplicates an
 * existing card and family-chart renders them side-by-side.
 *
 * Returns the same array so callers can chain. Idempotent — calling
 * twice with the same input no-ops the second time.
 */
export function addInlawGhosts(
  data: F3Datum[],
  ghosts: InlawGhostSpouse[],
  avatarStyle: AvatarStyle = "royal",
): F3Datum[] {
  if (ghosts.length === 0) return data;

  const byId = new Map(data.map((d) => [d.id, d]));
  for (const g of ghosts) {
    const local = byId.get(g.localPersonId);
    if (!local) continue;

    const id = ghostSpouseId(g.linkId, g.spouseId);
    if (byId.has(id)) continue;

    // Heuristic dedup: same full_name (+ year when both present) on
    // an existing local spouse → skip. Covers the case where the
    // inlaw link for THIS person wasn't (or was un-)confirmed but the
    // local mirror still exists on the tree.
    const ghostName = (g.spouseFullName ?? "").trim();
    const ghostYear = g.spouseBirthYear ? String(g.spouseBirthYear) : null;
    if (ghostName) {
      const localSpouseDuplicates = local.rels.spouses
        .map((sid) => byId.get(sid))
        .filter((d): d is F3Datum => !!d && d.data.is_ghost !== true)
        .some((d) => {
          if ((d.data["full name"] ?? "").trim() !== ghostName) return false;
          // If both sides have a year, require exact match; if either
          // is missing, accept the name match alone (Vietnamese
          // full names are specific enough that collisions are rare).
          if (ghostYear && d.data.birthday) {
            return d.data.birthday === ghostYear;
          }
          return true;
        });
      if (localSpouseDuplicates) continue;
    }

    const displayName = g.masked ? "Người còn sống" : (g.spouseFullName ?? "?");

    const ghost: F3Datum = {
      id,
      data: {
        gender: g.spouseGender,
        "full name": displayName,
        birthday: g.spouseBirthYear ? String(g.spouseBirthYear) : undefined,
        death_year: g.spouseDeathYear ? String(g.spouseDeathYear) : undefined,
        is_living: g.spouseIsLiving,
        is_root: false,
        // Vợ/chồng hiển thị cùng ĐỜI với người bạn đời trong cây NÀY, không
        // dùng generation gốc của họ ở clan khác (số đời khác hệ quy chiếu →
        // vô nghĩa). Lấy generation của người local (đã theo offset clan này).
        generation: local.data.generation ?? null,
        avatar: genderAvatar(g.spouseGender, avatarStyle),
        is_ghost: true,
        ghost_link_id: g.linkId,
        ghost_peer_clan_name: g.peerClanName,
        ghost_local_person_id: g.localPersonId,
      },
      // Ghost is a stub — no parents/children in this clan; only
      // attached to the local anchor as a spouse.
      rels: { parents: [], spouses: [g.localPersonId], children: [] },
    };
    data.push(ghost);
    byId.set(id, ghost);

    // Wire ghost as a spouse of the local person, dedupe to avoid
    // doubling on re-render.
    if (!local.rels.spouses.includes(id)) {
      local.rels.spouses.push(id);
    }
  }
  return data;
}

/** Id thẻ ảo "Chưa rõ" (không có trong DB). */
export const UNKNOWN_BRANCH_ID = "unknown:branches";

/**
 * Nhánh chưa gắn được với thuỷ tổ (người không có cha mẹ, không phải tổ tiên / vợ chồng của thuỷ tổ) thì treo dưới MỘT thẻ
 * "Chưa rõ" nét đứt, thẻ này là con của thuỷ tổ, để cây hiện đủ mọi người từ thuỷ tổ xuống. Chỉ vẽ trên giao diện, không ghi
 * vào dữ liệu. Không có thuỷ tổ thì giữ nguyên. Sửa trực tiếp mảng `data` và trả lại chính nó.
 */
export function addUnknownBranch(
  data: F3Datum[],
  rootId: string | null | undefined,
  label: string,
  avatar?: string,
): F3Datum[] {
  const byId = new Map(data.map((d) => [d.id, d]));
  const root = rootId ? byId.get(rootId) : undefined;
  if (!root || byId.has(UNKNOWN_BRANCH_ID)) return data;
  const ancestors = new Set<string>();
  const stack = [...root.rels.parents];
  while (stack.length) {
    const id = stack.pop()!;
    if (ancestors.has(id)) continue;
    ancestors.add(id);
    stack.push(...(byId.get(id)?.rels.parents ?? []));
  }
  const taken = new Set<string>([root.id, ...root.rels.spouses, ...ancestors]);
  const heads: F3Datum[] = [];
  for (const d of data) {
    if (taken.has(d.id) || d.rels.parents.length > 0) continue;
    // vợ / chồng của người đã có cha mẹ, hoặc của người đã được chọn làm đầu nhánh, đi theo người đó
    if (d.rels.spouses.some((sp) => (byId.get(sp)?.rels.parents.length ?? 0) > 0 || heads.some((h) => h.id === sp)))
      continue;
    heads.push(d);
  }
  if (!heads.length) return data;
  data.push({
    id: UNKNOWN_BRANCH_ID,
    data: {
      gender: "M",
      "full name": label,
      is_unknown: true,
      is_living: false,
      generation: null,
      avatar,
    },
    rels: { parents: [root.id], spouses: [], children: heads.map((h) => h.id) },
  } as F3Datum);
  root.rels.children.push(UNKNOWN_BRANCH_ID);
  for (const h of heads) h.rels.parents = [UNKNOWN_BRANCH_ID];
  return data;
}

/**
 * Pick a sensible default focal person: prefer an `is_root` person if one
 * exists (the Thuỷ tổ — the natural root of the tree). Otherwise fall back
 * to the person with the smallest known generation, then to the first row.
 */
export function pickDefaultFocal(
  persons: PersonForTree[],
  families: FamilyForTree[] = [],
): string | null {
  if (persons.length === 0) return null;
  const root = persons.find((p) => p.is_root);
  if (root) return root.id;

  // Chưa đánh dấu Thuỷ tổ: chọn người đứng đầu dòng máu — không có cha mẹ trong cây,
  // nhiều hậu duệ nhất (tránh rơi vào "con cả" chỉ vì thứ tự dữ liệu).
  if (families.length > 0) {
    const famById = new Map(families.map((f) => [f.id, f]));
    const childrenOf = new Map<string, string[]>();
    for (const p of persons) {
      const f = p.birth_family_id ? famById.get(p.birth_family_id) : undefined;
      if (!f) continue;
      for (const par of [f.husband_id, f.wife_id]) {
        if (!par) continue;
        const arr = childrenOf.get(par) ?? [];
        arr.push(p.id);
        childrenOf.set(par, arr);
      }
    }
    const memo = new Map<string, number>();
    const count = (id: string, seen: Set<string>): number => {
      const hit = memo.get(id);
      if (hit !== undefined) return hit;
      if (seen.has(id)) return 0;
      seen.add(id);
      let n = 0;
      for (const c of childrenOf.get(id) ?? []) n += 1 + count(c, seen);
      seen.delete(id);
      memo.set(id, n);
      return n;
    };
    const hasParents = (p: PersonForTree) =>
      !!p.birth_family_id && famById.has(p.birth_family_id);
    const tops = persons
      .filter((p) => !hasParents(p) && (childrenOf.get(p.id)?.length ?? 0) > 0)
      .map((p) => ({ p, n: count(p.id, new Set()) }))
      .sort(
        (a, b) =>
          b.n - a.n ||
          (a.p.generation ?? 99) - (b.p.generation ?? 99) ||
          (a.p.gender === "M" ? 0 : 1) - (b.p.gender === "M" ? 0 : 1),
      );
    if (tops.length > 0) return tops[0].p.id;
  }

  const withGen = persons
    .filter((p) => p.generation !== null)
    .sort((a, b) => (a.generation ?? 99) - (b.generation ?? 99));
  if (withGen.length > 0) return withGen[0].id;
  return persons[0].id;
}
