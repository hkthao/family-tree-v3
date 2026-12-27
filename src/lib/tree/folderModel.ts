import { msg, t } from "@lingui/core/macro";

import { lazyMessages } from "@/lib/i18n/lazy";
import type { FamilyForTree, PersonForTree } from "@/lib/queries/tree";

/**
 * Gom con theo từng cuộc hôn nhân cho kiểu xem "cây thư mục".
 *
 * Ba luật, đều rút ra từ DỮ LIỆU THẬT (đo trên production 01/09/2026,
 * 9.309 người) chứ không từ cảm giác:
 *
 * 1. **Một vợ/chồng → KHÔNG thêm tầng.** 92% người đã kết hôn chỉ có một
 *    cuộc hôn nhân; cho ai cũng một tầng "hôn nhân" là cây cao gấp đôi
 *    mà không thêm thông tin nào, và phải bấm thêm một lần mới thấy con.
 *
 * 2. **Không bịa thứ bậc vợ.** `spouse_order` mới ghi ở 1.078/4.466 gia
 *    đình — 76% bỏ trống. Có ghi thì gọi "Vợ cả / Vợ hai"; không ghi thì
 *    chỉ nêu tên. Gọi bừa "vợ cả" trong gia phả là chuyện đụng chạm thật.
 *
 * 3. **"Chưa ghi vợ/chồng" là ca PHỔ BIẾN NHẤT, không phải ngoại lệ.**
 *    793 gia đình chỉ có chồng → 1.588 người con không rõ mẹ, gấp năm
 *    lần số ca đa thê. Nên nó phải có nhãn tử tế, không phải chỗ vá víu.
 */

export interface FolderChild {
  id: string;
  name: string;
  gender: "M" | "F";
  generation: number | null;
  birthYear: number | null;
  deathYear: number | null;
  isLiving: boolean;
  /** Đường dẫn ảnh trong Storage; đổi sang URL ký ở tầng hiển thị. */
  photoPath: string | null;
  /** Có con hay không — để biết có vẽ mũi tên bung hay không. */
  hasChildren: boolean;
  /**
   * Vợ/chồng của chính người này, tải SẴN cùng dòng.
   *
   * Vì sao không đợi bung ra mới tải: người không có con thì không có mũi
   * tên, tức không bao giờ bung được — vợ/chồng của họ sẽ không bao giờ
   * hiện. Mà dâu/rể kết hôn vào họ rồi chưa có con là chuyện thường.
   */
  spouses: FolderSpouse[];
}

/** Vợ/chồng hiển thị CHUNG một dòng với người trong họ. */
export interface FolderSpouse {
  id: string;
  name: string;
  gender: "M" | "F";
  birthYear: number | null;
  deathYear: number | null;
  isLiving: boolean;
  photoPath: string | null;
}

export interface FolderGroup {
  /** id gia đình; dùng làm khoá React. */
  familyId: string;
  /** Vợ/chồng trong cuộc hôn nhân này; null = chưa ghi. */
  spouse: FolderSpouse | null;
  spouseName: string | null;
  spouseId: string | null;
  /** "Vợ cả", "Vợ hai"… chỉ khi spouse_order có ghi. */
  rankLabel: string | null;
  children: FolderChild[];
}

export interface FolderNodeContent {
  /**
   * Con hiện THẲNG dưới người này, không qua tầng hôn nhân. Chỉ dùng khi
   * người đó có đúng một cuộc hôn nhân có con.
   */
  directChildren: FolderChild[];
  /** Vợ/chồng ghi CHUNG DÒNG với người đó (ca một cuộc hôn nhân). */
  inlineSpouse: FolderSpouse | null;
  inlineSpouseName: string | null;
  /** Các nhóm theo cuộc hôn nhân (ca hai cuộc trở lên). */
  groups: FolderGroup[];
}

const RANK_LABEL: Record<number, string> = {
  1: "Vợ cả",
  2: "Vợ hai",
  3: "Vợ ba",
  4: "Vợ tư",
  5: "Vợ năm",
};

/** Nhãn thứ bậc — chỉ khi dữ liệu THẬT SỰ có ghi. */
export function rankLabelFor(
  spouseOrder: number | null,
  spouseGender: "M" | "F" | null,
): string | null {
  if (spouseOrder == null) return null;
  if (spouseGender === "M") return spouseOrder === 1 ? "Chồng cả" : "Chồng sau";
  return RANK_LABEL[spouseOrder] ?? `Vợ thứ ${spouseOrder}`;
}

/**
 * Màu viền ảnh theo ĐỜI — cùng đời thì cùng màu, để lướt mắt là biết ai
 * ngang hàng với ai mà không phải đọc chữ "đời 4" ở từng dòng.
 *
 * Tám màu xoay vòng: đủ để hai đời liền nhau (và cả ông–cháu) không bao
 * giờ trùng, mà vẫn ít để mắt còn phân biệt được. Chọn tông đủ đậm để
 * chữ trắng trên huy hiệu "Đời N" còn đọc được, mà vẫn nổi trên cả nền
 * giấy lẫn nền tối.
 */
export const GENERATION_COLORS = [
  "#C0392B",
  "#C2741A",
  "#9A8514",
  "#2F8A42",
  "#17877F",
  "#2F7FD1",
  "#7A5BD6",
  "#C2479A",
] as const;

/** null = chưa ghi đời → không tô, chứ không gán bừa một màu. */
export function generationColor(generation: number | null): string | null {
  if (generation == null || !Number.isFinite(generation)) return null;
  const n = GENERATION_COLORS.length;
  return GENERATION_COLORS[(((Math.trunc(generation) - 1) % n) + n) % n];
}

/** Một kết quả tìm kiếm: người + tên cha mẹ để biết họ thuộc nhánh nào. */
export interface FolderSearchHit {
  person: FolderChild;
  parentNames: string[];
}

const year = (d: string | null): number | null =>
  d ? Number(d.slice(0, 4)) || null : null;

export function toFolderChild(
  p: PersonForTree,
  hasChildren: boolean,
  spouses: FolderSpouse[] = [],
): FolderChild {
  return {
    id: p.id,
    name: p.full_name,
    gender: p.gender,
    generation: p.generation,
    birthYear: year(p.birth_date),
    deathYear: year(p.death_date),
    isLiving: p.is_living,
    photoPath: p.photo_path ?? null,
    hasChildren,
    spouses,
  };
}

export function toFolderSpouse(p: PersonForTree): FolderSpouse {
  return {
    id: p.id,
    name: p.full_name,
    gender: p.gender,
    birthYear: year(p.birth_date),
    deathYear: year(p.death_date),
    isLiving: p.is_living,
    photoPath: p.photo_path ?? null,
  };
}

/**
 * Dựng phần nội dung dưới một người.
 *
 * `families` là các gia đình mà người đó là vợ hoặc chồng; `childrenOf`
 * tra con theo family id; `personById` tra tên vợ/chồng.
 */
export function buildFolderNode(
  personId: string,
  families: FamilyForTree[],
  childrenOf: Map<string, FolderChild[]>,
  personById: Map<string, PersonForTree>,
): FolderNodeContent {
  // Gia đình KHÔNG có con và KHÔNG có vợ/chồng thì chẳng nói lên điều gì
  // — bỏ đi cho đỡ rác. Có vợ mà chưa có con thì vẫn giữ: đó là thông tin.
  const useful = families.filter((f) => {
    const spouseId = f.husband_id === personId ? f.wife_id : f.husband_id;
    return spouseId || (childrenOf.get(f.id) ?? []).length > 0;
  });

  const groups: FolderGroup[] = useful
    .map((f) => {
      const spouseId = f.husband_id === personId ? f.wife_id : f.husband_id;
      const spouse = spouseId ? personById.get(spouseId) : undefined;
      return {
        familyId: f.id,
        spouse: spouse ? toFolderSpouse(spouse) : null,
        spouseId: spouseId ?? null,
        spouseName: spouse?.full_name ?? null,
        rankLabel: rankLabelFor(f.spouse_order, spouse?.gender ?? null),
        children: childrenOf.get(f.id) ?? [],
      };
    })
    // Thứ tự: có ghi thứ bậc thì theo thứ bậc, còn lại giữ nguyên thứ tự
    // đã tải (theo created_at) — đừng tự sắp lại theo tên.
    .sort((a, b) => {
      const ra = families.find((f) => f.id === a.familyId)?.spouse_order;
      const rb = families.find((f) => f.id === b.familyId)?.spouse_order;
      if (ra != null && rb != null) return ra - rb;
      if (ra != null) return -1;
      if (rb != null) return 1;
      return 0;
    });

  // MỘT cuộc hôn nhân → phẳng: con nằm thẳng dưới, tên vợ/chồng ghi ngay
  // trên dòng của người đó.
  if (groups.length <= 1) {
    const only = groups[0];
    return {
      directChildren: only?.children ?? [],
      inlineSpouse: only?.spouse ?? null,
      inlineSpouseName: only?.spouseName ?? null,
      groups: [],
    };
  }

  return {
    directChildren: [],
    inlineSpouse: null,
    inlineSpouseName: null,
    groups,
  };
}

const marriageRankText: Record<string, string> = lazyMessages({
  "Vợ cả": msg`Vợ cả`,
  "Vợ hai": msg`Vợ hai`,
  "Vợ ba": msg`Vợ ba`,
  "Vợ tư": msg`Vợ tư`,
  "Vợ năm": msg`Vợ năm`,
  "Chồng cả": msg`Chồng cả`,
  "Chồng sau": msg`Chồng sau`,
});

/** Nhãn của một nhóm hôn nhân, ví dụ "Vợ cả · Lê Thị F" hay "chưa ghi vợ". */
export function groupLabel(
  g: FolderGroup,
  personGender: "M" | "F" = "M",
): string {
  if (!g.spouseName) {
    return personGender === "F" ? t`chưa ghi chồng` : t`chưa ghi vợ`;
  }
  if (!g.rankLabel) return g.spouseName;
  const order = /^Vợ thứ (\d+)$/u.exec(g.rankLabel)?.[1];
  const rank = order ? t`Vợ thứ ${order}` : marriageRankText[g.rankLabel] ?? g.rankLabel;
  return `${rank} · ${g.spouseName}`;
}


// ───────── Dâu/rể ở dòng họ thông gia ("ghost") ─────────────────────

/**
 * Một vợ/chồng mà bản ghi nằm ở DÒNG HỌ BÊN KIA, nối sang qua liên kết
 * thông gia đã xác nhận. Cây 2D đã vẽ họ bằng ô viền đứt; cây thư mục
 * cũng phải có, nếu không cùng một cuộc hôn nhân lại "mất tích" khi đổi
 * kiểu xem — và người dùng sẽ tưởng dữ liệu hỏng.
 */
export interface GhostSpouseSource {
  linkId: string;
  peerClanId: string;
  peerClanName: string;
  spouseId: string;
  spouseFullName: string | null;
  spouseGender: "M" | "F";
  spouseBirthYear: number | null;
  spouseDeathYear: number | null;
  spouseIsLiving: boolean;
  /** Bên kia che tên người còn sống với người ngoài dòng họ. */
  masked: boolean;
}

export interface FolderGhostSpouse {
  /** Khoá React, ổn định giữa các lần tải. */
  key: string;
  spouse: FolderSpouse;
  peerClanId: string;
  peerClanName: string;
  masked: boolean;
}

/** Tên thay thế khi dòng họ bên kia che tên người còn sống. */
export const MASKED_SPOUSE_NAME = "Người còn sống";

const norm = (s: string): string =>
  s.trim().toLowerCase().replace(/\s+/g, " ");

export function toFolderGhost(g: GhostSpouseSource): FolderGhostSpouse {
  return {
    key: `ghost:${g.linkId}:${g.spouseId}`,
    spouse: {
      id: g.spouseId,
      name: g.masked ? MASKED_SPOUSE_NAME : (g.spouseFullName ?? "?"),
      gender: g.spouseGender,
      birthYear: g.spouseBirthYear,
      deathYear: g.spouseDeathYear,
      isLiving: g.spouseIsLiving,
      photoPath: null,
    },
    peerClanId: g.peerClanId,
    peerClanName: g.peerClanName,
    masked: g.masked,
  };
}

/**
 * Lọc ra những dâu/rể bên kia THẬT SỰ cần vẽ thêm.
 *
 * Bỏ đi người đã có mặt ngay tại dòng họ này: rất nhiều dòng họ tự ghi
 * sẵn cô dâu/chàng rể của mình rồi mới nối thông gia. Vẽ cả hai thì cùng
 * một người xuất hiện hai lần cạnh nhau — trông như dữ liệu trùng.
 *
 * So khớp bằng tên (chuẩn hoá khoảng trắng, chữ hoa) và chỉ đòi trùng
 * năm sinh KHI CẢ HAI BÊN đều có ghi: bên kia thường bỏ trống năm, đòi
 * bằng nhau thì hoá ra không bao giờ khớp và lại vẽ trùng. Tên bị che
 * thì không so được → cứ vẽ, thà thừa còn hơn giấu mất một cuộc hôn nhân.
 */
export function visibleGhostSpouses(
  localSpouses: FolderSpouse[],
  ghosts: GhostSpouseSource[],
): FolderGhostSpouse[] {
  const out: FolderGhostSpouse[] = [];
  const seen = new Set<string>();

  for (const g of ghosts) {
    const key = `ghost:${g.linkId}:${g.spouseId}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const name = g.masked ? "" : norm(g.spouseFullName ?? "");
    if (
      name &&
      localSpouses.some((s) => {
        if (norm(s.name) !== name) return false;
        if (g.spouseBirthYear && s.birthYear) {
          return g.spouseBirthYear === s.birthYear;
        }
        return true;
      })
    ) {
      continue;
    }
    out.push(toFolderGhost(g));
  }
  return out;
}
