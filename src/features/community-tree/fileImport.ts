/**
 * Đọc file Excel / CSV / GEDCOM thành danh sách người + quan hệ để gửi community_import_file. Dùng lại đúng bộ đọc file
 * của dòng họ (nạp lười), nên file nào nhập được vào dòng họ thì nhập được vào Đại gia phả.
 */
export interface FilePerson {
  key: string;
  name: string;
  gender: "M" | "F";
  birth_year: number | null;
  death_year: number | null;
  birth_place: string | null;
  /** File coi là còn sống (không ghi năm mất). */
  living: boolean;
}

export interface FileTree {
  persons: FilePerson[];
  parents: { child: string; parent: string; role: "father" | "mother" }[];
  spouses: { a: string; b: string }[];
}

export type FileResult =
  | { ok: true; tree: FileTree }
  | { ok: false; errors: string[] };

export const MAX_FILE_PEOPLE = 500;

const year = (iso: string | null | undefined) => {
  const y = iso ? Number(iso.slice(0, 4)) : NaN;
  return y >= 1 && y <= 2100 ? y : null;
};

type Fam = { husband: string | null; wife: string | null; children: string[] };

function toTree(persons: FilePerson[], families: Fam[]): FileResult {
  const known = new Set(persons.map((p) => p.key));
  const tree: FileTree = { persons, parents: [], spouses: [] };
  for (const f of families) {
    if (f.husband && f.wife && known.has(f.husband) && known.has(f.wife))
      tree.spouses.push({ a: f.husband, b: f.wife });
    for (const child of f.children) {
      if (!known.has(child)) continue;
      if (f.husband && known.has(f.husband))
        tree.parents.push({ child, parent: f.husband, role: "father" });
      if (f.wife && known.has(f.wife))
        tree.parents.push({ child, parent: f.wife, role: "mother" });
    }
  }
  return { ok: true, tree };
}

export async function readTreeFile(file: File): Promise<FileResult> {
  if (/\.(ged|gedcom)$/i.test(file.name)) {
    const { parseGedcom } = await import("@/lib/gedcom/parse");
    const g = parseGedcom(await file.text());
    return toTree(
      g.indis.map((p) => ({
        key: p.ptr,
        name: p.fullName.trim(),
        gender: p.gender,
        birth_year: year(p.birthDate),
        death_year: year(p.deathDate),
        birth_place: p.birthPlace,
        living: p.isLiving,
      })),
      g.fams.map((f) => ({
        husband: f.husbandPtr,
        wife: f.wifePtr,
        children: f.childPtrs,
      })),
    );
  }

  const { parseSpreadsheet } = await import("@/lib/excel");
  const { planImport } = await import("@/lib/importPersons");
  const plan = planImport(await parseSpreadsheet(file));
  if (!plan.payload)
    return {
      ok: false,
      errors: plan.issues
        .filter((i) => i.severity === "error")
        .map((i) => (i.rowIndex ? `${i.rowIndex}: ${i.message}` : i.message)),
    };
  const { persons, families } = plan.payload;
  return toTree(
    persons.map((p) => ({
      key: p.id,
      name: p.full_name.trim(),
      gender: p.gender,
      birth_year: year(p.birth_date),
      death_year: year(p.death_date),
      birth_place: null,
      living: p.is_living,
    })),
    families.map((f) => ({
      husband: f.husband_id,
      wife: f.wife_id,
      children: persons
        .filter((p) => p.birth_family_id === f.id)
        .map((p) => p.id),
    })),
  );
}

/**
 * Loại người còn sống. Không ghi năm mất nhưng sinh đã hơn 110 năm thì chắc chắn đã mất. `allDeceased`: người thêm xác
 * nhận mọi người trong file đều đã mất (gia phả cũ hay bỏ trống năm).
 */
export function withoutLiving(
  tree: FileTree,
  allDeceased: boolean,
  now = new Date().getFullYear(),
): { tree: FileTree; skipped: number } {
  const persons = tree.persons.filter(
    (p) =>
      !!p.name &&
      (allDeceased ||
        !p.living ||
        (p.birth_year != null && p.birth_year <= now - 110)),
  );
  const keep = new Set(persons.map((p) => p.key));
  return {
    skipped: tree.persons.length - persons.length,
    tree: {
      persons,
      parents: tree.parents.filter((l) => keep.has(l.child) && keep.has(l.parent)),
      spouses: tree.spouses.filter((s) => keep.has(s.a) && keep.has(s.b)),
    },
  };
}
