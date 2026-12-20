/**
 * Sinh câu hỏi "Bạn biết gì về dòng họ mình?" từ dữ liệu dòng họ. Hàm thuần: cùng dữ liệu và hạt giống thì ra cùng đề.
 * Quy tắc: chỉ hỏi khi có dữ liệu thật và đáp án duy nhất; người còn sống chỉ hỏi vai vế và quan hệ.
 */
import { t } from "@lingui/core/macro";

import cultureBank from "@/lib/quiz/cultureBank.json";
import { computeKinship, type KinshipPerson } from "@/lib/kinship";
import { kinshipPath, type PathStep } from "@/lib/kinshipPath";
import { regionalTerm, splitTerm, type KinshipRegion } from "@/lib/kinshipRegion";

export const QUIZ_DOMAINS = ["kin", "people", "names", "life", "branch", "gio", "grave", "heritage", "honor", "history", "book", "culture"] as const;
export type QuizDomain = (typeof QUIZ_DOMAINS)[number];

export interface QuizPerson extends KinshipPerson {
  generation: number | null;
  is_living: boolean;
  is_root: boolean;
  gio_month: number | null;
  gio_day: number | null;
  branch_id?: string | null;
  courtesy_name?: string | null;
  posthumous_name?: string | null;
  nickname?: string | null;
  birth_place?: string | null;
  occupation?: string | null;
  education?: string | null;
  death_year?: number | null;
}

export interface QuizData {
  persons: QuizPerson[];
  graves: { person_id: string; place: string }[];
  book: {
    origin_place: string | null;
    ancestral_hall: string | null;
    chief_name: string | null;
    compiled_year: number | null;
  };
  branches?: { id: string; name: string; head_person_id: string | null; ancestral_house: string | null }[];
  heritage?: { id: string; title: string; built_year: number | null; location: string | null }[];
  honors?: { id: string; person_id: string; category: string; year: number | null }[];
  milestones?: { id: string; title: string; year: number }[];
  events?: { id: string; title: string; lunar_day: number; lunar_month: number }[];
}

export interface QuizQuestion {
  id: string;
  domain: QuizDomain;
  prompt: string;
  options: string[];
  answer: number;
  seconds: number;
  /** Không nhắc tới người còn sống: được phép in lên ảnh mời. */
  safe: boolean;
  /** Hiện sau khi trả lời. */
  path?: PathStep[];
  personId?: string;
  /** Lời giải thích (câu văn hoá). */
  note?: string;
}

export const MIN_QUESTIONS = 5;
export const ROUND_SIZE = 10;

export function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rnd: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const norm = (s: string) => s.trim().toLocaleLowerCase("vi");

/** Trộn đáp án đúng với tối đa 3 đáp án nhiễu; dưới 2 đáp án nhiễu thì bỏ câu. */
function choices(correct: string, pool: string[], rnd: () => number) {
  const seen = new Set([norm(correct)]);
  const wrong: string[] = [];
  for (const c of shuffle(pool, rnd)) {
    if (!c || seen.has(norm(c))) continue;
    seen.add(norm(c));
    wrong.push(c);
    if (wrong.length === 3) break;
  }
  if (wrong.length < 2) return null;
  const shuffled = shuffle([correct, ...wrong], rnd);
  // Đáp án viết hoa chữ đầu ("bà nội" → "Bà nội").
  const options = shuffled.map((o) => o.charAt(0).toLocaleUpperCase("vi") + o.slice(1));
  return { options, answer: shuffled.indexOf(correct) };
}

/** Tên hiện trong câu hỏi: trùng tên thì kèm đời, vẫn trùng thì không hỏi về người đó. */
function labels(persons: QuizPerson[]): Map<string, string> {
  const count = new Map<string, number>();
  for (const p of persons) count.set(norm(p.full_name), (count.get(norm(p.full_name)) ?? 0) + 1);
  const withGen = new Map<string, number>();
  const key = (p: QuizPerson) => `${norm(p.full_name)}|${p.generation}`;
  for (const p of persons) withGen.set(key(p), (withGen.get(key(p)) ?? 0) + 1);
  const out = new Map<string, string>();
  for (const p of persons) {
    if (count.get(norm(p.full_name)) === 1) out.set(p.id, p.full_name);
    else if (p.generation != null && withGen.get(key(p)) === 1) out.set(p.id, t`${p.full_name} (đời ${p.generation})`);
  }
  return out;
}

const MALE_TERMS = ["cha", "ông nội", "ông ngoại", "cụ ông", "bác", "chú", "cậu", "dượng", "anh", "em trai", "con trai", "cháu trai", "chắt trai", "anh rể", "em rể"];
const FEMALE_TERMS = ["mẹ", "bà nội", "bà ngoại", "cụ bà", "bác", "cô", "dì", "thím", "mợ", "chị", "em gái", "con gái", "cháu gái", "chắt gái", "chị dâu", "em dâu"];

type Maker = () => QuizQuestion | null;

interface CultureItem {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explanation?: string;
}

/** Một dữ kiện: hỏi `prompt`, đáp án là `value`. */
interface Fact {
  id: string;
  prompt: string;
  value: string;
  safe?: boolean;
  personId?: string;
}

export function buildQuiz(data: QuizData, seed: string, region: KinshipRegion, size = ROUND_SIZE, only?: QuizDomain): QuizQuestion[] {
  const rnd = seededRandom(seed);
  const persons = [...data.persons].sort((a, b) => (a.id < b.id ? -1 : 1));
  const byId = new Map(persons.map((p) => [p.id, p]));
  const name = labels(persons);
  const named = persons.filter((p) => name.has(p.id));
  const dead = named.filter((p) => !p.is_living);
  const makers = Object.fromEntries(QUIZ_DOMAINS.map((d) => [d, [] as Maker[]])) as Record<QuizDomain, Maker[]>;

  // Xưng hô: lấy người thứ hai trong vài bước quan hệ quanh người thứ nhất để câu không quá xa.
  const near = new Map<string, Set<string>>();
  const touch = (a: string, b: string) => {
    if (!byId.has(a) || !byId.has(b)) return;
    near.set(a, (near.get(a) ?? new Set()).add(b));
    near.set(b, (near.get(b) ?? new Set()).add(a));
  };
  for (const p of persons) {
    if (p.father_id) touch(p.id, p.father_id);
    if (p.mother_id) touch(p.id, p.mother_id);
    for (const s of p.spouse_ids ?? []) touch(p.id, s);
  }
  for (const a of shuffle(named, rnd).slice(0, 60)) {
    makers.kin.push(() => {
      let frontier = [a.id];
      const seen = new Set(frontier);
      for (let hop = 0; hop < 4; hop++) {
        frontier = frontier.flatMap((id) => [...(near.get(id) ?? [])].filter((n) => !seen.has(n) && !!seen.add(n)));
      }
      seen.delete(a.id);
      for (const bId of shuffle([...seen].filter((id) => name.has(id)), rnd)) {
        const r = computeKinship(a.id, bId, byId);
        if (r.kind === "unrelated" || r.kind === "same" || r.kind === "spouse" || r.kind === "distant") continue;
        const term = regionalTerm(splitTerm(r.aCallsB).base, region);
        if (!term || term.includes("/")) continue;
        const b = byId.get(bId)!;
        const pool = (b.gender === "M" ? MALE_TERMS : FEMALE_TERMS).map((x) => regionalTerm(x, region));
        const c = choices(term, pool, rnd);
        const path = kinshipPath(a.id, bId, byId);
        if (!c || !path) continue;
        return {
          id: `kin:${a.id}:${bId}`, domain: "kin" as const, seconds: 30, ...c,
          prompt: t`${name.get(a.id)!} gọi ${name.get(bId)!} là gì?`,
          safe: !a.is_living && !b.is_living, path, personId: bId,
        };
      }
      return null;
    });
  }

  const roots = persons.filter((p) => p.is_root);
  if (roots.length === 1 && name.has(roots[0].id)) {
    makers.people.push(() => {
      const c = choices(name.get(roots[0].id)!, dead.filter((p) => p.gender === roots[0].gender && p.id !== roots[0].id).map((p) => name.get(p.id)!), rnd);
      return c && { id: "people:root", domain: "people", seconds: 20, safe: !roots[0].is_living, personId: roots[0].id, prompt: t`Thuỷ tổ của dòng họ là ai?`, ...c };
    });
  }
  const maxGen = Math.max(0, ...persons.map((p) => p.generation ?? 0));
  for (const p of shuffle(named, rnd).slice(0, 40)) {
    const father = p.father_id ? byId.get(p.father_id) : undefined;
    if (father && name.has(father.id) && rnd() < 0.5) {
      makers.people.push(() => {
        const pool = named.filter((x) => x.gender === "M" && x.id !== father.id && x.id !== p.id).map((x) => name.get(x.id)!);
        const c = choices(name.get(father.id)!, pool, rnd);
        return c && { id: `people:father:${p.id}`, domain: "people", seconds: 20, safe: !p.is_living && !father.is_living, personId: father.id, prompt: t`Cha của ${name.get(p.id)!} là ai?`, ...c };
      });
    } else if (p.generation != null && maxGen >= 3 && name.get(p.id) === p.full_name) {
      makers.people.push(() => {
        const pool = Array.from({ length: maxGen }, (_, i) => i + 1).filter((g) => g !== p.generation).map((g) => t`Đời thứ ${g}`);
        const c = choices(t`Đời thứ ${p.generation!}`, pool, rnd);
        return c && { id: `people:gen:${p.id}`, domain: "people", seconds: 20, safe: !p.is_living, personId: p.id, prompt: t`${p.full_name} thuộc đời thứ mấy?`, ...c };
      });
    }
  }

  const day = (d: number, m: number) => t`Ngày ${d} tháng ${m} âm lịch`;
  for (const p of shuffle(dead.filter((x) => x.gio_day && x.gio_month), rnd)) {
    makers.gio.push(() => {
      const near2 = Array.from({ length: 6 }, () => day(1 + Math.floor(rnd() * 29), 1 + Math.floor(rnd() * 12)));
      const real = shuffle(dead.filter((x) => x.gio_day && x.gio_month && x.id !== p.id), rnd).slice(0, 2).map((x) => day(x.gio_day!, x.gio_month!));
      const c = choices(day(p.gio_day!, p.gio_month!), [...real, ...near2], rnd);
      return c && { id: `gio:${p.id}`, domain: "gio", seconds: 20, safe: true, personId: p.id, prompt: t`Giỗ của ${name.get(p.id)!} vào ngày nào?`, ...c };
    });
  }

  const places = data.graves.map((g) => g.place);
  for (const g of shuffle(data.graves, rnd)) {
    const p = byId.get(g.person_id);
    // Một người có hai nơi an táng khác nhau thì câu hỏi có hai đáp án.
    if (!p || p.is_living || !name.has(p.id)) continue;
    if (data.graves.some((x) => x.person_id === p.id && norm(x.place) !== norm(g.place))) continue;
    makers.grave.push(() => {
      const c = choices(g.place, places, rnd);
      return c && { id: `grave:${p.id}`, domain: "grave", seconds: 20, safe: true, personId: p.id, prompt: t`Phần mộ của ${name.get(p.id)!} ở đâu?`, ...c };
    });
  }

  const { compiled_year: year, chief_name: chief } = data.book;
  if (year) {
    makers.book.push(() => {
      const c = choices(String(year), [-12, -7, -3, 4, 9].map((d) => year + d).filter((y) => y <= new Date().getFullYear()).map(String), rnd);
      return c && { id: "book:year", domain: "book", seconds: 20, safe: true, prompt: t`Gia phả của dòng họ được soạn năm nào?`, ...c };
    });
  }
  if (chief) {
    makers.book.push(() => {
      const c = choices(chief, named.filter((p) => p.gender === "M").map((p) => p.full_name), rnd);
      return c && { id: "book:chief", domain: "book", seconds: 20, safe: false, prompt: t`Trưởng tộc của dòng họ là ai?`, ...c };
    });
  }
  const otherPlaces = [data.book.origin_place, data.book.ancestral_hall, ...places].filter((x): x is string => !!x);
  for (const [id, value, prompt] of [
    ["origin", data.book.origin_place, t`Quê gốc của dòng họ ở đâu?`],
    ["hall", data.book.ancestral_hall, t`Từ đường của dòng họ ở đâu?`],
  ] as const) {
    if (!value) continue;
    makers.book.push(() => {
      const c = choices(value, otherPlaces, rnd);
      return c && { id: `book:${id}`, domain: "book", seconds: 20, safe: true, prompt, ...c };
    });
  }

  /**
   * Cả nhóm dữ kiện cùng loại: đáp án nhiễu lấy từ giá trị của dữ kiện khác. Cùng một câu hỏi mà có hai giá trị thì bỏ
   * (đáp án không duy nhất). `years` cho phép bù bằng năm lân cận khi nhóm quá ít.
   */
  const facts = (domain: QuizDomain, list: Fact[], years = false) => {
    const answers = new Map<string, Set<string>>();
    for (const f of list) answers.set(f.prompt, (answers.get(f.prompt) ?? new Set()).add(norm(f.value)));
    const pool = list.map((f) => f.value);
    for (const f of list) {
      if (!f.value || answers.get(f.prompt)!.size !== 1) continue;
      makers[domain].push(() => {
        const near = years ? [-11, -6, -3, 4, 8].map((d) => Number(f.value) + d).filter((y) => y <= new Date().getFullYear()).map(String) : [];
        const c = choices(f.value, pool.length >= 4 ? pool : [...pool, ...near], rnd);
        return c && { id: `${domain}:${f.id}`, domain, seconds: 20, prompt: f.prompt, safe: f.safe ?? true, personId: f.personId, ...c };
      });
    }
  };
  const about = (p: QuizPerson, key: string, value: string | null | undefined, prompt: string): Fact[] =>
    value?.trim() ? [{ id: `${key}:${p.id}`, value: value.trim(), prompt, personId: p.id }] : [];

  // Tên gọi và tiểu sử: chỉ người đã mất.
  for (const [key, pick, ask] of [
    ["courtesy", (p: QuizPerson) => p.courtesy_name, (n: string) => t`Tên tự của ${n} là gì?`],
    ["posthumous", (p: QuizPerson) => p.posthumous_name, (n: string) => t`Tên thuỵ (tên cúng cơm) của ${n} là gì?`],
    ["nick", (p: QuizPerson) => p.nickname, (n: string) => t`Tên thường gọi của ${n} là gì?`],
  ] as const) {
    facts("names", dead.flatMap((p) => about(p, key, pick(p), ask(name.get(p.id)!))));
  }
  facts("life", dead.flatMap((p) => about(p, "born", p.birth_year ? String(p.birth_year) : null, t`${name.get(p.id)!} sinh năm nào?`)), true);
  facts("life", dead.flatMap((p) => about(p, "died", p.death_year ? String(p.death_year) : null, t`${name.get(p.id)!} mất năm nào?`)), true);
  facts("life", dead.flatMap((p) => about(p, "place", p.birth_place, t`${name.get(p.id)!} sinh ở đâu?`)));
  facts("life", dead.flatMap((p) => about(p, "job", p.occupation, t`${name.get(p.id)!} làm nghề gì?`)));
  facts("life", dead.flatMap((p) => about(p, "edu", p.education, t`Học vấn của ${name.get(p.id)!} là gì?`)));

  // Gia đình: vợ / chồng và số con là quan hệ, hỏi được cả người còn sống.
  const children = new Map<string, number>();
  for (const p of persons) for (const id of [p.father_id, p.mother_id]) if (id) children.set(id, (children.get(id) ?? 0) + 1);
  for (const p of shuffle(named, rnd).slice(0, 40)) {
    const spouses = (p.spouse_ids ?? []).map((id) => byId.get(id)).filter((x): x is QuizPerson => !!x && name.has(x.id));
    // Đếm trên mọi người bạn đời, kể cả người không có nhãn: có hai thì câu hỏi không có đáp án duy nhất.
    if (spouses.length === 1 && p.spouse_ids?.length === 1) {
      const sp = spouses[0];
      makers.people.push(() => {
        const c = choices(name.get(sp.id)!, named.filter((x) => x.gender === sp.gender && x.id !== sp.id && x.id !== p.id).map((x) => name.get(x.id)!), rnd);
        const prompt = p.gender === "M" ? t`Vợ của ${name.get(p.id)!} là ai?` : t`Chồng của ${name.get(p.id)!} là ai?`;
        return c && { id: `people:spouse:${p.id}`, domain: "people", seconds: 20, safe: !p.is_living && !sp.is_living, personId: sp.id, prompt, ...c };
      });
    }
    const n = children.get(p.id) ?? 0;
    if (n >= 2) {
      makers.people.push(() => {
        const c = choices(String(n), [n - 1, n + 1, n + 2, n + 3].filter((x) => x > 0).map(String), rnd);
        return c && { id: `people:kids:${p.id}`, domain: "people", seconds: 20, safe: !p.is_living, personId: p.id, prompt: t`Trong gia phả, ${name.get(p.id)!} có mấy người con?`, ...c };
      });
    }
  }

  const branches = data.branches ?? [];
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  facts("branch", shuffle(named, rnd).slice(0, 30).flatMap((p) => {
    const b = p.branch_id ? branchName.get(p.branch_id) : null;
    return b ? [{ id: `of:${p.id}`, value: b, prompt: t`${name.get(p.id)!} thuộc chi nào?`, safe: !p.is_living, personId: p.id }] : [];
  }));
  facts("branch", branches.flatMap((b) => {
    const head = b.head_person_id ? byId.get(b.head_person_id) : undefined;
    return head && name.has(head.id) ? [{ id: `head:${b.id}`, value: name.get(head.id)!, prompt: t`Ai đứng đầu ${b.name}?`, safe: !head.is_living, personId: head.id }] : [];
  }));
  facts("branch", branches.flatMap((b) => (b.ancestral_house ? [{ id: `house:${b.id}`, value: b.ancestral_house, prompt: t`Nhà thờ của ${b.name} ở đâu?` }] : [])));

  const heritage = data.heritage ?? [];
  facts("heritage", heritage.flatMap((h) => (h.built_year ? [{ id: `year:${h.id}`, value: String(h.built_year), prompt: t`"${h.title}" được dựng năm nào?` }] : [])), true);
  facts("heritage", heritage.flatMap((h) => (h.location ? [{ id: `at:${h.id}`, value: h.location, prompt: t`"${h.title}" nằm ở đâu?` }] : [])));

  // Vinh danh: chỉ người đã mất.
  facts("honor", (data.honors ?? []).flatMap((h) => {
    const p = byId.get(h.person_id);
    if (!p || p.is_living || !name.has(p.id) || !h.year) return [];
    return [{ id: h.id, value: name.get(p.id)!, prompt: t`Ai được ghi trên bảng vàng mục "${h.category}" năm ${h.year}?`, personId: p.id }];
  }));

  facts("history", (data.milestones ?? []).map((m) => ({ id: `ms:${m.id}`, value: String(m.year), prompt: t`Mốc "${m.title}" diễn ra năm nào?` })), true);
  facts("history", (data.events ?? []).map((e) => ({ id: `ev:${e.id}`, value: t`Ngày ${e.lunar_day} tháng ${e.lunar_month} âm lịch`, prompt: t`"${e.title}" của họ vào ngày nào?` })));

  for (const item of cultureBank as CultureItem[]) {
    makers.culture.push(() => {
      const c = choices(item.options[item.answer], item.options.filter((_, i) => i !== item.answer), rnd);
      return c && { id: `culture:${item.id}`, domain: "culture", seconds: 20, safe: true, prompt: item.question, note: item.explanation, ...c };
    });
  }

  // Chia đều các mảng: lần lượt mỗi mảng một câu cho tới đủ.
  const queues = shuffle(QUIZ_DOMAINS.filter((d) => !only || d === only), rnd).map((d) => shuffle(makers[d], rnd));
  const out: QuizQuestion[] = [];
  const seenId = new Set<string>();
  while (out.length < size && queues.some((q) => q.length)) {
    for (const q of queues) {
      while (q.length && out.length < size) {
        const item = q.pop()!();
        if (!item || seenId.has(item.id)) continue;
        seenId.add(item.id);
        out.push(item);
        break;
      }
    }
  }
  return shuffle(out, rnd);
}
