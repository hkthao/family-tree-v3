import { t } from "@lingui/core/macro";

import {
  childrenOf,
  parentsOf,
  type RelationsIndex,
  type RelPerson,
} from "@/lib/relations";

/**
 * "Bậc thang tổ tông": 18 bậc (9 đời trên, bản thân, 8 đời dưới). Hình nhân vật chọn theo TUỔI + GIỚI + thời đại, không
 * gắn cứng theo bậc (người xem có thể 20 hay 60 tuổi). Năm sinh thiếu được ước tính từ người thân. Hàm thuần, không gọi mạng.
 */
export type LadderSide = "noi" | "ngoai";
export const LADDER_UP = 9;
export const LADDER_DOWN = 8;
export const LADDER_SIZE = LADDER_UP + 1 + LADDER_DOWN;

const PARENT_GAP = { M: 28, F: 25 } as const;
const GENERATION_YEARS = 27;
const DEFAULT_LIFESPAN = 65;

export interface BirthEstimate {
  year: number;
  estimated: boolean;
}

const yearFromDate = (d: string | null | undefined): number | null => {
  const y = d ? Number.parseInt(d.slice(0, 4), 10) : Number.NaN;
  return Number.isFinite(y) ? y : null;
};

/**
 * Năm sinh của mọi người: có sẵn thì dùng; thiếu thì ước tính từ cha mẹ (cha + 28, mẹ + 25), con (con lớn nhất − 28 / − 25),
 * vợ chồng và anh chị em (cùng năm), năm mất (− 65). Lan truyền từng lượt để người xa hơn cũng có số, mỗi lượt chỉ dùng
 * người đã có số ở lượt trước. Người cô lập (không quan hệ, không năm) không có ước tính.
 */
export function estimateBirthYears(
  idx: RelationsIndex,
  nowYear = new Date().getFullYear(),
): Map<string, BirthEstimate> {
  const out = new Map<string, BirthEstimate>();
  for (const p of idx.byId.values()) {
    const y = yearFromDate(p.birth_date);
    if (y !== null) out.set(p.id, { year: y, estimated: false });
  }
  const spouseIds = (id: string): string[] => {
    const res: string[] = [];
    for (const f of idx.familiesOf.get(id) ?? []) {
      const o = f.husband_id === id ? f.wife_id : f.husband_id;
      if (o) res.push(o);
    }
    return res;
  };
  for (let pass = 0; pass < 40; pass++) {
    const next: [string, number][] = [];
    for (const p of idx.byId.values()) {
      if (out.has(p.id)) continue;
      const cands: number[] = [];
      const { father, mother } = parentsOf(idx, p.id);
      if (father && out.has(father.id))
        cands.push(out.get(father.id)!.year + PARENT_GAP.M);
      if (mother && out.has(mother.id))
        cands.push(out.get(mother.id)!.year + PARENT_GAP.F);
      const kids: number[] = [];
      for (const f of idx.familiesOf.get(p.id) ?? [])
        for (const c of idx.childrenOf.get(f.id) ?? [])
          if (out.has(c.id)) kids.push(out.get(c.id)!.year);
      if (kids.length) cands.push(Math.min(...kids) - PARENT_GAP[p.gender]);
      for (const s of spouseIds(p.id))
        if (out.has(s)) cands.push(out.get(s)!.year);
      if (p.birth_family_id)
        for (const s of idx.childrenOf.get(p.birth_family_id) ?? [])
          if (s.id !== p.id && out.has(s.id)) cands.push(out.get(s.id)!.year);
      if (!cands.length) {
        const dy = yearFromDate(p.death_date);
        if (dy !== null) cands.push(dy - DEFAULT_LIFESPAN);
      }
      if (cands.length)
        next.push([
          p.id,
          Math.round(cands.reduce((a, b) => a + b, 0) / cands.length),
        ]);
    }
    if (!next.length) break;
    for (const [id, y] of next)
      out.set(id, { year: Math.min(y, nowYear), estimated: true });
  }
  return out;
}

/** Tuổi theo năm sinh: người đã mất → tuổi lúc mất (không biết thì 65); người còn sống → tuổi hiện tại. */
export function ladderAge(
  p: RelPerson,
  birth: BirthEstimate | undefined,
  nowYear = new Date().getFullYear(),
): number | null {
  if (!birth) return null;
  if (p.is_living) return Math.max(0, Math.min(nowYear - birth.year, 110));
  const dy = yearFromDate(p.death_date);
  if (dy !== null) return Math.max(0, dy - birth.year);
  return p.lifespan_years ?? DEFAULT_LIFESPAN;
}

const BY_AGE: Record<"M" | "F", [number, string][]> = {
  M: [
    [1, "nhi-ton-nam"],
    [2, "lai-ton"],
    [4, "chut"],
    [7, "chat"],
    [12, "chau-nam"],
    [17, "con-nam"],
    [29, "thanh-nien-nam"],
    [44, "ban-than-nam"],
    [59, "to-nam-6"],
    [74, "to-nam-5"],
    [Infinity, "to-nam-4"],
  ],
  F: [
    [1, "nhi-ton-nam"], // tạm: chưa có hình bé gái 0–1 tuổi
    [2, "lai-ton-nu"],
    [7, "chat-nu"], // 3–7 tuổi (chưa có bản riêng cho 3–4)
    [12, "chau-nu"],
    [17, "con-nu"],
    [29, "thanh-nien-nu"],
    [44, "ban-than-nu"],
    [59, "to-nu-5"],
    [74, "to-nu-4"],
    [Infinity, "to-nu-3"],
  ],
};

/** Nhóm hình theo vai trò / nghề nghiệp. */
export type SpriteKind =
  | "vo"
  | "quan"
  | "hoang"
  | "nho"
  | "nong"
  | "bacsi"
  | "thuongnhan"
  | "nuquan"
  | "thaycung"
  | "nhasu";

const noDiacritics = (x: string) =>
  x
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

/** Từ khoá nghề nghiệp (không dấu, khớp nguyên từ) theo thứ tự ưu tiên: nhóm đứng trước thắng. */
const OCCUPATION_WORDS: [SpriteKind, string[]][] = [
  ["hoang", ["hoang", "cong chua", "hoang tu", "vua", "hoang hau", "thai tu"]],
  ["nuquan", ["nu quan", "cung nhan", "cung tan"]],
  [
    "quan",
    [
      "thua tuong",
      "quan",
      "tri huyen",
      "tri phu",
      "tong doc",
      "thuong thu",
      "tien si",
      "cu nhan",
      "dinh nguyen",
      "thai thu",
      "tuan phu",
      "bo chinh",
      "an sat",
      "van quan",
      "tham tri",
    ],
  ],
  [
    "vo",
    [
      "tuong",
      "linh",
      "quan nhan",
      "vo quan",
      "vo tuong",
      "bo doi",
      "chien si",
      "si quan",
      "thong che",
    ],
  ],
  ["thaycung", ["thay cung", "phap su", "dong bong", "thay phap"]],
  ["nhasu", ["nha su", "hoa thuong", "su thay", "tu si"]],
  [
    "bacsi",
    ["bac si", "thay thuoc", "y si", "duoc si", "y ta", "ho ly", "doctor"],
  ],
  [
    "thuongnhan",
    [
      "thuong nhan",
      "buon ban",
      "kinh doanh",
      "chu cua hang",
      "doanh nhan",
      "lai buon",
    ],
  ],
  [
    "nho",
    [
      "thay do",
      "nho",
      "nho si",
      "huong su",
      "hoc gia",
      "giao vien",
      "thay giao",
      "co giao",
      "giang vien",
      "giao su",
      "ky su",
      "nha giao",
    ],
  ],
  [
    "nong",
    [
      "nong dan",
      "nong",
      "lam ruong",
      "tho",
      "tho thu cong",
      "tho ren",
      "tho moc",
      "ngu dan",
      "lam vuon",
      "dan cay",
    ],
  ],
];

/**
 * Suy nhóm hình từ vai trò (ưu tiên) rồi nghề nghiệp ghi tay. Từ khoá so không dấu, theo từ nguyên vẹn để "quan"
 * không khớp nhầm "quang". Không khớp → null (chọn theo tuổi như thường).
 */
export function spriteKind(
  role?: string | null,
  occupation?: string | null,
): SpriteKind | null {
  if (role === "vua" || role === "vua_khai_quoc" || role === "hoang_hau")
    return "hoang";
  if (role === "danh_tuong") return "vo";
  if (role === "thua_tuong" || role === "danh_nhan") return "quan";
  if (!occupation) return null;
  const words = ` ${noDiacritics(occupation).replace(/[^a-z0-9]+/g, " ")} `;
  for (const [kind, list] of OCCUPATION_WORDS)
    if (list.some((w) => words.includes(` ${w} `))) return kind;
  return null;
}

type ByGender = { M?: string; F?: string };
/** Hình theo nhóm: `co` = trước 1900 (trang phục cổ), `moi` = từ 1900, `any` = mọi thời. */
const KIND_SPRITE: Record<
  SpriteKind,
  { co?: ByGender; moi?: ByGender; any?: ByGender }
> = {
  vo: {
    co: { M: "vo-tuong-nam", F: "vo-tuong-nu" },
    moi: { M: "bo-doi-nam", F: "bo-doi-nu" },
  },
  quan: { co: { M: "quan-lai-nam", F: "quan-lai-nu" } },
  hoang: { co: { M: "hoang-toc-nam", F: "hoang-toc-nu" } },
  nho: {
    co: { M: "nho-si-nam", F: "nho-si-nu" },
    moi: { M: "giao-vien-nam", F: "giao-vien-nu" },
  },
  nong: { any: { M: "nong-dan-nam", F: "nong-dan-nu" } },
  bacsi: { moi: { M: "bac-si-nam", F: "bac-si-nu" } },
  thuongnhan: { moi: { M: "thuong-nhan-nam", F: "thuong-nhan-nu" } },
  nuquan: { co: { F: "nu-quan" } },
  thaycung: { any: { M: "thay-cung" } },
  nhasu: { any: { M: "nha-su" } },
};

/** Hình theo nhóm nghề cho người này (đã trưởng thành), hoặc null nếu chưa có hình hợp thời đại / giới tính. */
function kindSprite(
  kind: SpriteKind | null,
  gender: "M" | "F",
  birthYear: number | null,
): string | null {
  if (!kind) return null;
  const e = KIND_SPRITE[kind];
  const era = birthYear === null ? null : birthYear < 1900 ? e.co : e.moi;
  return era?.[gender] ?? e.any?.[gender] ?? null;
}

/** Loại dòng họ lịch sử (cột `clans.historical_category`). */
export type ClanCategory = "royal" | "noble" | "official" | "military";

type Court = Record<"M" | "F", { adult: string[]; elder: string[] }>;
const OFFICIAL_COURT: Court = {
  M: {
    adult: ["quan-lai-nam", "nho-si-nam"],
    elder: ["to-nam-1", "to-nam-2", "to-nam-3"],
  },
  F: {
    adult: ["quan-lai-nu", "nu-quan", "nho-si-nu"],
    elder: ["to-nu-1", "quan-lai-nu", "nu-quan"],
  },
};
/**
 * Trang phục cho dòng họ lịch sử khi người đó chưa ghi vai trò / nghề: chỉ dùng hình hợp địa vị của dòng họ, để dâu và
 * con gái hoàng tộc, nhà quan không bị vẽ thành nông dân áo nâu.
 */
const COURT: Record<ClanCategory, Court> = {
  royal: {
    M: {
      adult: ["hoang-toc-nam", "quan-lai-nam"],
      elder: ["hoang-toc-nam", "to-nam-1", "to-nam-2"],
    },
    F: {
      adult: ["hoang-toc-nu", "quan-lai-nu", "nu-quan"],
      elder: ["to-nu-1", "hoang-toc-nu", "quan-lai-nu"],
    },
  },
  noble: OFFICIAL_COURT,
  official: OFFICIAL_COURT,
  military: {
    M: {
      adult: ["vo-tuong-nam", "quan-lai-nam"],
      elder: ["to-nam-1", "vo-tuong-nam", "to-nam-2"],
    },
    F: OFFICIAL_COURT.F,
  },
};

function courtSprite(
  category: ClanCategory,
  gender: "M" | "F",
  age: number,
  rotate: number,
): string | null {
  const even = Math.abs(rotate) % 2 === 0;
  if (age <= 2) return null;
  if (age < 13) {
    if (category !== "royal") return null;
    return gender === "M" ? "hoang-tu-be" : "cong-chua-be";
  }
  if (category === "royal" && (age < 18 || (age < 30 && even)))
    return gender === "M" ? "hoang-tu" : "cong-chua";
  if (age < 18) return null;
  const pool = COURT[category][gender][age < 60 ? "adult" : "elder"];
  return pool[Math.abs(rotate) % pool.length];
}

/**
 * Hình (không đuôi) cho một người. Người sinh trước 1900 và đã trưởng thành (từ 18 tuổi) luôn mặc trang phục cổ theo
 * năm sinh, dù mất sớm (không thể hiện là thanh niên áo sơ mi): dưới 60 tuổi xoay vòng các hình trung niên cổ trang.
 */
export function pickSprite(
  gender: "M" | "F",
  age: number,
  birthYear: number | null,
  /** Số xoay vòng (vd. số bậc) để các bậc cạnh nhau không cùng một hình khi nhiều hình hợp thời đại. */
  rotate = 0,
  /** Vai trò / nghề nghiệp: người thời cổ có vai trò rõ (quan, võ tướng, vua chúa) mặc đúng trang phục đó. */
  hint?: {
    role?: string | null;
    occupation?: string | null;
    category?: ClanCategory | null;
  },
): string {
  // Dòng họ lịch sử, người thời cổ (hoặc không rõ năm sinh): vai trò / nghề ghi rõ thắng, không thì mặc theo dòng họ.
  if (hint?.category && (birthYear === null || birthYear < 1900)) {
    const own =
      age >= 18
        ? kindSprite(
            spriteKind(hint.role, hint.occupation),
            gender,
            birthYear ?? 1800,
          )
        : null;
    const court = own ?? courtSprite(hint.category, gender, age, rotate);
    if (court) return court;
  }
  if (birthYear !== null && birthYear < 1900 && age >= 18) {
    const byKind = kindSprite(
      spriteKind(hint?.role, hint?.occupation),
      gender,
      birthYear,
    );
    if (byKind) return byKind;
    // 18–29 tuổi: xen kẽ hoàng tử / công chúa với hình trung niên cổ trang.
    if (age < 30)
      return Math.abs(rotate) % 2 === 0
        ? gender === "M"
          ? "hoang-tu"
          : "cong-chua"
        : gender === "M"
          ? "trung-nien-nam-co"
          : "trung-nien-nu-co";
    // Dưới 60 tuổi: xoay vòng các hình trung niên cổ trang (áo dài thường, quan lại, hoàng tộc, võ tướng).
    if (age < 60) {
      const pool =
        gender === "M"
          ? [
              "trung-nien-nam-co",
              "quan-lai-nam",
              "vo-tuong-nam",
              "hoang-toc-nam",
            ]
          : ["trung-nien-nu-co", "quan-lai-nu", "hoang-toc-nu", "vo-tuong-nu"];
      return pool[Math.abs(rotate) % pool.length];
    }
    const pool =
      gender === "M"
        ? birthYear < 1800
          ? ["to-nam-1", "to-nam-2", "to-nam-3", "to-nam-5", "to-nam-4"]
          : ["to-nam-3", "to-nam-4", "to-nam-5", "to-nam-2"]
        : birthYear < 1800
          ? ["to-nu-1", "to-nu-2", "to-nu-4", "to-nu-3"]
          : ["to-nu-2", "to-nu-3", "to-nu-4", "to-nu-1"];
    return pool[Math.abs(rotate) % pool.length];
  }
  // Trẻ em thời cổ (sinh trước 1900): 13–17 tuổi dùng hoàng tử / công chúa trẻ; 3–12 tuổi xen kẽ bản nhỏ.
  if (birthYear !== null && birthYear < 1900 && gender === "F" && age <= 2)
    return "be-gai-co";
  if (birthYear !== null && birthYear < 1900 && age >= 3 && age < 18) {
    if (age >= 13) return gender === "M" ? "hoang-tu" : "cong-chua";
    if (Math.abs(rotate) % 2 === 0)
      return gender === "M" ? "hoang-tu-be" : "cong-chua-be";
  }
  // Người hiện đại có nghề đã có hình (bộ đội, bác sĩ, giáo viên, thương nhân…) hoặc nghề mọi thời (nông dân, nhà sư…).
  if (age >= 18) {
    const byKind = kindSprite(
      spriteKind(hint?.role, hint?.occupation),
      gender,
      birthYear,
    );
    if (byKind) return byKind;
  }
  const base = (BY_AGE[gender].find(([max]) => age <= max) ??
    BY_AGE[gender][0])[1];
  // 30–54 tuổi (hiện đại): bậc lẻ dùng hình "hiện đại" để các bậc cạnh nhau không giống nhau.
  if (age >= 30 && age <= 54 && Math.abs(rotate) % 2 === 1)
    return gender === "M" ? "hien-dai-nam" : "hien-dai-nu";
  // Cụ ông / cụ bà hiện đại (từ 70 tuổi) và thiếu nữ (18–29): bậc lẻ dùng hình thứ hai để đỡ lặp.
  if (age >= 70 && Math.abs(rotate) % 2 === 1)
    return gender === "M" ? "cu-ong-hien-dai" : "cu-ba-hien-dai";
  if (gender === "F" && age >= 18 && age <= 29 && Math.abs(rotate) % 2 === 1)
    return "thanh-nien-nu-hai";
  return base;
}

/** Chiều cao hình so với người lớn (hình đã cắt sát, người lớn = 1). */
export function spriteScale(age: number): number {
  if (age <= 1) return 0.34;
  if (age <= 2) return 0.42;
  if (age <= 4) return 0.5;
  if (age <= 7) return 0.6;
  if (age <= 12) return 0.74;
  if (age <= 17) return 0.9;
  return 1;
}

export interface LadderSlot {
  /** 0 = trên cùng (Thuỷ tổ) … 17 = dưới cùng. */
  index: number;
  person: RelPerson | null;
  birthYear: number | null;
  estimated: boolean;
  age: number | null;
  sprite: string;
  scale: number;
  /** Hình bóng mờ khi chưa có người. */
  empty: boolean;
  /** Người này còn tổ tiên cao hơn nhưng bậc thang không đủ chỗ (chỉ đặt ở người trên cùng). */
  moreAbove?: boolean;
  /** Người trên cùng và không còn cha / mẹ nào ghi phía trên. */
  top?: boolean;
}

/** Số đời tổ tiên tối đa trên bậc thang: cả 18 bậc trừ bậc của chính người đang chọn. */
const UP_KEYS = LADDER_SIZE - 1;

/** Nhãn bậc: index 0 = Thuỷ tổ … 8 = Cha / Mẹ, 9 = Bản thân, 10 = Con … 17 = Nhĩ tôn. */
export function ladderLabel(index: number, side: LadderSide): string {
  const ngoai = side === "ngoai";
  switch (Math.max(0, index)) {
    case 0:
      return t`Thuỷ tổ`;
    case 1:
      return t`Viễn tổ`;
    case 2:
      return t`Thái tổ`;
    case 3:
      return t`Thiên tổ`;
    case 4:
      return t`Cao tổ`;
    case 5:
      return ngoai ? t`Kỵ ngoại` : t`Kỵ nội`;
    case 6:
      return ngoai ? t`Cụ ngoại` : t`Cụ nội`;
    case 7:
      return ngoai ? t`Ông ngoại` : t`Ông nội`;
    case 8:
      return ngoai ? t`Mẹ` : t`Cha`;
    case 9:
      return t`Đang chọn`;
    case 10:
      return t`Con`;
    case 11:
      return t`Cháu nội`;
    case 12:
      return t`Chắt`;
    case 13:
      return t`Chút`;
    case 14:
      return t`Lai tôn`;
    case 15:
      return t`Nhưng tôn`;
    case 16:
      return t`Vân tôn`;
    default:
      return t`Nhĩ tôn`;
  }
}

/**
 * Từ đời tổ tiên thứ 9 trở lên (chỉ số ≤ 0) chỉ người thật sự ở đầu dòng mới là "Thuỷ tổ": không còn cha ghi phía trên
 * và đang là đời 1 (hoặc chưa ghi số đời). Những người còn lại gọi là "Tiên tổ".
 */
export function isMidLineTop(
  slot: Pick<LadderSlot, "index" | "person" | "moreAbove" | "top">,
  genOffset: number,
): boolean {
  if (slot.index > 0 || !slot.person) return false;
  const gen = slot.person.generation;
  return !slot.top || (gen != null && gen - genOffset > 1);
}

/**
 * Cha, mẹ theo GIỚI TÍNH chứ không theo ô "chồng / vợ" của gia đình: dữ liệu nhập tay đôi khi để con gái dòng họ ở ô chồng
 * (chồng ở ô vợ), lấy theo ô thì mẹ bị gọi là "Cha".
 */
function bloodParents(idx: RelationsIndex, id: string) {
  const { father, mother } = parentsOf(idx, id);
  const swapped =
    (father?.gender === "F" && mother?.gender !== "F") ||
    (mother?.gender === "M" && father?.gender !== "M");
  return swapped ? { father: mother, mother: father } : { father, mother };
}

/**
 * Bên mặc định khi người xem chưa chọn: theo cha; nhưng nếu phía cha không ghi ông bà mà phía mẹ có (con gái dòng họ,
 * con mang họ mẹ) thì theo mẹ, để thấy được dòng tổ tiên của họ.
 */
export function defaultLadderSide(
  idx: RelationsIndex,
  selfId: string,
): LadderSide {
  const { father, mother } = bloodParents(idx, selfId);
  if (father && bloodParents(idx, father.id).father) return "noi";
  return mother && bloodParents(idx, mother.id).father ? "ngoai" : "noi";
}

/** Hình bóng mờ mặc định cho bậc chưa có người. */
const EMPTY_SPRITE = [
  "to-nam-1",
  "to-nu-1",
  "to-nam-2",
  "to-nu-2",
  "to-nam-3",
  "to-nu-3",
  "to-nam-4",
  "to-nam-5",
  "to-nam-6",
  "ban-than-nam",
  "con-nam",
  "chau-nam",
  "chat",
  "chut",
  "lai-ton",
  "nhi-ton-nam",
  "nhi-ton-nam",
  "nhi-ton-nam",
];

function ancestorChain(
  idx: RelationsIndex,
  selfId: string,
  side: LadderSide,
): RelPerson[] {
  const chain: RelPerson[] = [];
  const seen = new Set([selfId]);
  const { father, mother } = bloodParents(idx, selfId);
  let cur: RelPerson | null = side === "ngoai" ? mother : father;
  while (cur && chain.length < UP_KEYS && !seen.has(cur.id)) {
    chain.push(cur);
    seen.add(cur.id);
    // ngoại: mẹ → ông ngoại (cha của mẹ) → dòng cha; nội: dòng cha
    cur = bloodParents(idx, cur.id).father;
  }
  return chain;
}

/**
 * Đường con cháu dưới một người: con đầu tiên là `childId` (nếu người xem chọn), các đời sau đi theo người con có nhiều
 * đời con cháu nhất (bằng nhau thì theo thứ tự con) để đường không cụt sớm ở người không có con.
 */
export function descendantLine(
  idx: RelationsIndex,
  selfId: string,
  childId?: string | null,
  max = LADDER_DOWN,
): RelPerson[] {
  // Người xem đã bỏ chọn nhánh (×): không đi xuống.
  if (childId === "") return [];
  const memo = new Map<string, number>();
  const depth = (id: string, path: Set<string>): number => {
    const known = memo.get(id);
    if (known !== undefined) return known;
    path.add(id);
    let best = 0;
    for (const { person } of childrenOf(idx, id))
      if (!path.has(person.id))
        best = Math.max(best, 1 + depth(person.id, path));
    path.delete(id);
    memo.set(id, best);
    return best;
  };
  const line: RelPerson[] = [];
  const seen = new Set([selfId]);
  let cur = selfId;
  while (line.length < max) {
    const kids = childrenOf(idx, cur)
      .map((c) => c.person)
      .filter((p) => !seen.has(p.id));
    let next =
      line.length === 0 ? kids.find((p) => p.id === childId) : undefined;
    if (!next)
      for (const p of kids)
        if (!next || depth(p.id, new Set()) > depth(next.id, new Set()))
          next = p;
    if (!next) break;
    line.push(next);
    seen.add(next.id);
    cur = next.id;
  }
  return line;
}

/** Tuổi tối thiểu để vẽ khi KHÔNG biết tuổi thật, theo số đời con cháu đã có: chưa có, có con, có cháu, có chắt. */
const AGE_BY_DESCENDANTS = [0, 35, 60, 72] as const;

/** Số đời con cháu phía dưới (tối đa 3: đủ để thành cụ). `seen` chặn dữ liệu nối vòng. */
function descendantDepth(
  idx: RelationsIndex,
  id: string,
  seen = new Set<string>(),
): number {
  let depth = 0;
  seen.add(id);
  for (const { person: child } of childrenOf(idx, id)) {
    if (seen.has(child.id) || seen.size > 3) {
      depth = Math.max(depth, 1);
      continue;
    }
    depth = Math.max(depth, 1 + descendantDepth(idx, child.id, seen));
  }
  seen.delete(id);
  return Math.min(depth, 3);
}

/** Chỉ nâng tuổi dùng cho hình, để tuổi của con không đổi vì dữ liệu của cha mẹ. */
function ladderVisualAges(
  idx: RelationsIndex,
  chain: (RelPerson | null)[],
  selfAt: number,
  births: Map<string, BirthEstimate>,
  nowYear: number,
): Map<string, number> {
  const positions = new Map<string, number>();
  chain.forEach((person, at) => {
    if (person) positions.set(person.id, at);
  });
  const ages = new Map<string, number>();
  const visiting = new Set<string>();
  const minParentGap = 18;
  function visit(person: RelPerson): number {
    const known = ages.get(person.id);
    if (known !== undefined) return known;
    const at = positions.get(person.id);
    const fallback =
      at === undefined ? 0 : 35 + (selfAt - at) * GENERATION_YEARS;
    const birth = births.get(person.id);
    // Năm sinh chỉ là ĐOÁN mà cha mẹ cũng không có ngày sinh thì không đủ căn cứ để vẽ thành trẻ con (bản thân và
    // tổ tiên): coi như không biết, lấy tuổi theo bậc.
    const { father, mother } = parentsOf(idx, person.id);
    const guess =
      at !== undefined &&
      at <= selfAt &&
      (birth?.estimated ?? false) &&
      person.lifespan_years == null &&
      yearFromDate(father?.birth_date) === null &&
      yearFromDate(mother?.birth_date) === null &&
      (ladderAge(person, birth, nowYear) ?? 0) < minParentGap;
    const recordedAge = guess ? null : ladderAge(person, birth, nowYear);
    const lifespan = person.is_living ? null : person.lifespan_years;
    let age = Math.max(0, recordedAge ?? lifespan ?? fallback);
    if (at !== undefined && at < selfAt) age = Math.max(age, minParentGap);
    // Tuổi thật (có ngày sinh, và còn sống / biết ngày mất / biết tuổi thọ) thì tin; còn lại dựa thêm số đời con cháu.
    const trusted =
      birth !== undefined &&
      !birth.estimated &&
      (person.is_living ||
        yearFromDate(person.death_date) !== null ||
        person.lifespan_years != null);
    // Đã có con mà ngày sinh cho ra chưa tới 18 tuổi thì ngày sinh ghi sai, cũng không tin.
    const depth = descendantDepth(idx, person.id);
    if (!trusted || (depth > 0 && (recordedAge ?? 0) < minParentGap))
      age = Math.max(age, AGE_BY_DESCENDANTS[depth]);
    visiting.add(person.id);
    for (const { person: child } of childrenOf(idx, person.id)) {
      age = Math.max(age, minParentGap);
      const childAt = positions.get(child.id);
      // Bỏ cạnh ngược trên thang hoặc cạnh khép vòng trong dữ liệu lỗi.
      if (
        visiting.has(child.id) ||
        (at !== undefined && childAt !== undefined && childAt <= at)
      )
        continue;
      age = Math.max(age, visit(child) + minParentGap);
    }
    visiting.delete(person.id);
    ages.set(person.id, age);
    return age;
  }
  for (let at = chain.length - 1; at >= 0; at--) {
    const person = chain[at];
    if (person) visit(person);
  }
  return ages;
}

export function buildLadder(
  idx: RelationsIndex,
  selfId: string,
  side: LadderSide,
  nowYear = new Date().getFullYear(),
  category: ClanCategory | null = null,
  /** `only`: chỉ xem con cháu (người đang chọn đứng đầu thang). `childId`: đi theo người con này. */
  down: { only?: boolean; childId?: string | null } = {},
): LadderSlot[] {
  const self = idx.byId.get(selfId);
  const up = self && !down.only ? ancestorChain(idx, selfId, side) : []; // up[0] = cha (hoặc mẹ)
  // Lấy hết đời lên trên. Quá 9 đời thì thêm bậc phía trên (chỉ số âm), phần con cháu nhường chỗ (tổng vẫn ≤ 18 người).
  const extra = Math.max(0, up.length - LADDER_UP);
  const chain: (RelPerson | null)[] = Array(extra + LADDER_SIZE).fill(null);
  if (self) {
    chain[extra + LADDER_UP] = self;
    up.forEach((p, i) => (chain[extra + LADDER_UP - 1 - i] = p));
    const max = Math.min(LADDER_DOWN, LADDER_SIZE - 1 - up.length);
    descendantLine(idx, selfId, down.childId, max).forEach(
      (p, i) => (chain[extra + LADDER_UP + 1 + i] = p),
    );
  }
  const topAnc = up[up.length - 1];
  const moreAbove = !!topAnc && !!bloodParents(idx, topAnc.id).father;
  const births = estimateBirthYears(idx, nowYear);
  const visualAges = ladderVisualAges(
    idx,
    chain,
    extra + LADDER_UP,
    births,
    nowYear,
  );
  const slots = chain.map((person, at): LadderSlot => {
    const index = at - extra;
    if (!person)
      return {
        index,
        person: null,
        birthYear: null,
        estimated: false,
        age: null,
        sprite: EMPTY_SPRITE[index],
        scale:
          index > LADDER_UP + 3
            ? 0.34
            : index > LADDER_UP
              ? spriteScale(
                  index === LADDER_UP + 1
                    ? 15
                    : index === LADDER_UP + 2
                      ? 9
                      : 5,
                )
              : 1,
        empty: true,
      };
    const b = births.get(person.id);
    const age = ladderAge(person, b, nowYear);
    const a = visualAges.get(person.id)!;
    return {
      index,
      person,
      birthYear: b?.year ?? null,
      estimated: !!b?.estimated || !b,
      age: age,
      sprite: pickSprite(
        person.gender,
        a,
        b?.year ?? null,
        // Dòng họ lịch sử xoay theo vị trí thật trên thang để các bậc trên cùng (chỉ số âm) không trùng một hình.
        category ? at : Math.max(0, index),
        { role: person.role, occupation: person.occupation, category },
      ),
      scale: spriteScale(a),
      empty: false,
      moreAbove: moreAbove && person === topAnc ? true : undefined,
      top: !moreAbove && person === topAnc ? true : undefined,
    };
  });
  // Hai bậc liền kề không dùng cùng một hình: đổi sang hình khác cùng giới trong nhóm cụ ông / cụ bà.
  // Không có to-nam-6 / to-nu-5: đó là hình trung niên, đổi sang sẽ khiến đời trên trông trẻ hơn đời dưới.
  const ELDER = {
    M: ["to-nam-1", "to-nam-2", "to-nam-3", "to-nam-4", "to-nam-5"],
    F: ["to-nu-1", "to-nu-2", "to-nu-3", "to-nu-4"],
  } as const;
  for (let i = 1; !category && i < slots.length; i++) {
    const cur = slots[i];
    if (cur.empty || !cur.person || cur.sprite !== slots[i - 1].sprite)
      continue;
    const pool = ELDER[cur.person.gender];
    if (!(pool as readonly string[]).includes(cur.sprite)) continue;
    const near = new Set([slots[i - 1].sprite, slots[i + 1]?.sprite]);
    const k = pool.indexOf(cur.sprite as never);
    const alt = [...pool.slice(k + 1), ...pool.slice(0, k)].find(
      (x) => !near.has(x),
    );
    if (alt) cur.sprite = alt;
  }
  return slots;
}
