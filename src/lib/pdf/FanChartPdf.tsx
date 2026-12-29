/**
 * Biểu đồ quạt (fan chart) vẽ bằng <Svg> của react-pdf, dùng chung mô hình hình học với bản trên web (lib/tree/fanModel).
 * react-pdf không có <textPath>, nên chữ uốn theo cung được dựng từng ký tự: mỗi ký tự đặt trên cung, xoay theo tiếp tuyến.
 * Độ rộng ký tự chỉ là ước lượng (không đo font) — đủ để căn giữa tên trong ô.
 */
import { G, Path, Svg, Text } from "@react-pdf/renderer";

import { pickYear } from "@/lib/genealogy/analysis";
import { pdfSerifFamily } from "@/lib/pdf/registerFont";
import {
  arcPath,
  buildAncestorFan,
  buildDescendantFan,
  fanGeometry,
  fanMinScale,
  fanSide,
  polar,
  type FanDirection,
  type FanSlot,
} from "@/lib/tree/fanModel";
import type { TreeData } from "@/lib/queries/tree";

export interface FanPdfPerson {
  id: string;
  full_name: string;
  gender: "M" | "F";
  is_living: boolean;
  birth_date?: string | null;
  death_date?: string | null;
  birth_lunar_year?: number | null;
  death_lunar_year?: number | null;
  birth_order?: number | null;
  birth_family_id?: string | null;
}
export interface FanPdfFamily {
  id: string;
  husband_id: string | null;
  wife_id: string | null;
  spouse_order?: number | null;
  created_at?: string | null;
}

const INK = "#1F1A17";
const PRIMARY = "#7A2230";
const FATHER = "#FFFDFA";
const MOTHER = "#F1E6E1";

/** Độ rộng ký tự theo em (ước lượng cho chữ không chân/serif thường gặp). */
export function glyphWidth(ch: string): number {
  if (ch === " ") return 0.28;
  if ("ijlI.,:;'!|".includes(ch)) return 0.3;
  if ("frt()-".includes(ch)) return 0.38;
  if ("mwMW".includes(ch)) return 0.85;
  if (/[A-ZĐ]/.test(ch)) return 0.66;
  if (/[0-9–]/.test(ch)) return 0.58;
  return 0.55;
}
export const textWidthEm = (s: string): number =>
  [...s].reduce((a, c) => a + glyphWidth(c), 0);

/** Rút tên cho vừa chiều dài `maxEm` (đơn vị em): cả tên → hai từ cuối → từ cuối → cắt + "…". */
export function fitNameEm(name: string, maxEm: number): string {
  if (textWidthEm(name) <= maxEm) return name;
  const words = name.trim().split(/\s+/);
  const two = words.slice(-2).join(" ");
  if (textWidthEm(two) <= maxEm) return two;
  let last = words[words.length - 1];
  if (textWidthEm(last) <= maxEm) return last;
  while (last.length > 1 && textWidthEm(`${last}…`) > maxEm)
    last = last.slice(0, -1);
  return `${last}…`;
}

function lifeYears(p: FanPdfPerson): string {
  const b = pickYear(p.birth_date ?? null, p.birth_lunar_year ?? null);
  const d = pickYear(p.death_date ?? null, p.death_lunar_year ?? null);
  if (b == null && d == null) return "";
  return `${b ?? "?"}${p.is_living && d == null ? "" : `–${d ?? "?"}`}`;
}

/** Một dòng chữ uốn theo cung bán kính `r`, căn giữa tại góc `mid`; `flipped` = nửa dưới (đi ngược chiều kim đồng hồ). */
function CurvedLine({
  text,
  r,
  mid,
  fs,
  flipped,
  fill,
  weight,
}: {
  text: string;
  r: number;
  mid: number;
  fs: number;
  flipped: boolean;
  fill: string;
  weight?: number;
}) {
  const widths = [...text].map((c) => glyphWidth(c) * fs);
  const total = widths.reduce((a, b) => a + b, 0);
  const span = (total / r) * (180 / Math.PI); // độ
  let cum = 0;
  return (
    <>
      {[...text].map((c, i) => {
        const w = widths[i];
        const off = ((cum + w / 2) / r) * (180 / Math.PI);
        cum += w;
        if (c === " ") return null;
        const theta = flipped ? mid + span / 2 - off : mid - span / 2 + off;
        const [x, y] = polar(r, theta);
        return (
          <G
            key={i}
            transform={`rotate(${flipped ? theta + 180 : theta} ${x} ${y})`}
          >
            <Text
              x={x}
              y={y}
              style={{
                fontFamily: pdfSerifFamily(),
                fontSize: fs,
                fontWeight: weight ?? 400,
                fill,
                textAnchor: "middle",
              }}
            >
              {c}
            </Text>
          </G>
        );
      })}
    </>
  );
}

/** Dựng các ô quạt từ danh sách người + gia đình của sổ (dùng chung cho việc tính khổ trang và vẽ). */
export function fanLayout(
  persons: FanPdfPerson[],
  families: FanPdfFamily[],
  rootId: string,
  direction: FanDirection,
  gens: number,
) {
  const tree: TreeData = {
    persons: persons.map((p) => ({
      id: p.id,
      full_name: p.full_name,
      gender: p.gender,
      is_living: p.is_living,
      is_root: false,
      birth_date: p.birth_date ?? null,
      death_date: p.death_date ?? null,
      generation: null,
      birth_family_id: p.birth_family_id ?? null,
      branch_id: null,
      photo_path: null,
      birth_order: p.birth_order ?? null,
    })),
    families: families.map((f) => ({
      id: f.id,
      husband_id: f.husband_id,
      wife_id: f.wife_id,
      spouse_order: f.spouse_order ?? null,
      created_at: f.created_at ?? null,
    })),
  };
  return direction === "ancestors"
    ? buildAncestorFan(tree, rootId, gens)
    : buildDescendantFan(tree, rootId, gens);
}

/** Cạnh trang (pt) cho dòng họ lớn: nới trang cho vừa hình thay vì co hình cho vừa A4. Trần 14.400pt của PDF. */
export function fanPageSide(
  slots: FanSlot[],
  gens: number,
  a4Side: number,
  maxSide: number,
): number {
  const side = fanSide(gens);
  const want = side * fanMinScale(slots, gens);
  return Math.min(maxSide, Math.max(a4Side, Math.ceil(want)));
}

/** Number descendant cells whose full name cannot fit at a readable size. */
export function fanNumberedPeople(
  slots: FanSlot[],
  persons: FanPdfPerson[],
  gens: number,
  size: number,
): { id: string; name: string }[] {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const geo = fanGeometry(gens);
  const scale = size / ((geo.radius + 6) * 2);
  const FS = 11;
  const minRadialArc = Math.min(FS * 1.1, (6 / scale) * 1.15);
  return slots
    .filter((s) => s.gen > 0 && s.personId)
    .sort((a, b) => a.gen - b.gen || a.a0 - b.a0)
    .flatMap((s) => {
      const p = byId.get(s.personId!);
      if (!p) return [];
      const arcLen = ((s.a1 - s.a0) * Math.PI * (geo.inner(s.gen) + geo.outer(s.gen)) / 2) / 180;
      const ringLen = geo.outer(s.gen) - geo.inner(s.gen);
      const tangentFits = arcLen >= ringLen * 1.6 && textWidthEm(p.full_name) * FS <= arcLen - 12;
      const radialFits = arcLen >= Math.max(minRadialArc, 8 * 1.15) && ringLen >= textWidthEm(p.full_name) * 8 + 6;
      // Ô mỏng quá thì số cũng không đọc được: để trống, không đưa vào bảng tên.
      return tangentFits || radialFits || arcLen * scale < 7 ? [] : [{ id: p.id, name: p.full_name }];
    });
}

export function FanChartSvg({
  persons,
  slots: slotsIn,
  gens,
  size,
  direction,
  numberById,
}: {
  persons: FanPdfPerson[];
  slots: FanSlot[];
  gens: number;
  /** Cạnh hình vuông trên trang (pt). */
  size: number;
  direction: FanDirection;
  numberById?: ReadonlyMap<string, number>;
}) {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const slots = slotsIn;
  const geo = fanGeometry(gens);
  const half = geo.radius + 6;
  const FS = 11;
  // Ô hẹp: chữ nhỏ dần theo bề ngang ô (xoay dọc theo bán kính); dưới ~6pt thì bỏ chữ cho khỏi thành nét gạch.
  const scale = size / (half * 2);
  const minRadialArc = Math.min(FS * 1.1, (6 / scale) * 1.15);

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`}
    >
      {slots.map((s) => {
        const r0 = geo.inner(s.gen);
        const r1 = geo.outer(s.gen);
        const p = s.personId ? byId.get(s.personId) : undefined;
        const key = `${s.gen}-${s.a0.toFixed(2)}`;
        if (!p) {
          return (
            <Path
              key={key}
              d={arcPath(r0, r1, s.a0, s.a1)}
              fill="none"
              stroke="#C9BEAE"
              strokeWidth={0.6}
              strokeDasharray="3 3"
            />
          );
        }
        const isRoot = s.gen === 0;
        const fill = isRoot
          ? PRIMARY
          : direction === "ancestors"
            ? s.side === 1 ? MOTHER : FATHER
            : (slots.filter((x) => x.gen === s.gen && x.personId).findIndex((x) => x.personId === s.personId) % 2
                ? MOTHER
                : FATHER);
        const ink = isRoot ? "#FBF7F0" : INK;
        const span = s.a1 - s.a0;
        const mid = (s.a0 + s.a1) / 2;
        const rm = (r0 + r1) / 2;
        const arcLen = (span * Math.PI * rm) / 180;
        const ringLen = r1 - r0;
        const yr = lifeYears(p);
        const baseKind = isRoot
          ? "center"
          : arcLen >= ringLen * 1.6
            ? "tangent"
            : arcLen >= minRadialArc
              ? "radial"
              : "none";
        const kind = baseKind === "none" && numberById?.has(p.id) ? "radial" : baseKind;
        const radialFs = Math.min(FS, arcLen / 1.15);
        const flipped = mid > 90 && mid < 270;
        const two =
          !!yr &&
          ((kind === "tangent" && ringLen >= FS * 2.6) ||
            (kind === "radial" && arcLen >= FS * 2.6));
        const gap = 0.65 * FS;
        // Đường cơ sở lệch 0,35 cỡ chữ so với tâm dòng (về phía tâm ở nửa trên, ra ngoài ở nửa dưới).
        const base = (rc: number, fs: number) =>
          flipped ? rc + 0.35 * fs : rc - 0.35 * fs;
        const nameRc = two ? (flipped ? rm - gap : rm + gap) : rm;
        const yearRc = flipped ? rm + gap : rm - gap;
        const [tx, ty] = polar(rm, mid);
        const rot = mid > 180 ? mid + 90 : mid - 90;
        return (
          <G key={key}>
            <Path
              d={arcPath(r0, r1, s.a0, s.a1)}
              fill={fill}
              stroke={PRIMARY}
              // Ô rất hẹp mà viền dày thì cả vòng thành một mảng đỏ.
              strokeWidth={arcLen < 12 ? 0.2 : 0.7}
            />
            {kind === "tangent" && (
              <>
                <CurvedLine
                  text={numberById?.has(p.id) ? String(numberById.get(p.id)) : fitNameEm(p.full_name, (arcLen - 12) / FS)}
                  r={base(nameRc, FS)}
                  mid={mid}
                  fs={FS}
                  flipped={flipped}
                  fill={ink}
                />
                {two && (
                  <CurvedLine
                    text={yr}
                    r={base(yearRc, FS - 2)}
                    mid={mid}
                    fs={FS - 2}
                    flipped={flipped}
                    fill={ink}
                  />
                )}
              </>
            )}
            {kind === "radial" && (
              <G transform={`rotate(${rot} ${tx} ${ty})`}>
                <Text
                  x={tx}
                  y={ty + (two ? -0.2 * FS : 0.35 * radialFs)}
                  style={{
                    fontFamily: pdfSerifFamily(),
                    fontSize: radialFs,
                    fill: ink,
                    textAnchor: "middle",
                  }}
                >
                  {numberById?.has(p.id) ? numberById.get(p.id) : fitNameEm(p.full_name, (ringLen - 6) / radialFs)}
                </Text>
                {two && (
                  <Text
                    x={tx}
                    y={ty + 1.05 * FS}
                    style={{
                      fontFamily: pdfSerifFamily(),
                      fontSize: FS - 2,
                      fill: ink,
                      textAnchor: "middle",
                    }}
                  >
                    {yr}
                  </Text>
                )}
              </G>
            )}
            {kind === "center" &&
              (() => {
                const words = p.full_name.trim().split(/\s+/);
                const lines: string[] = [];
                let cur = "";
                for (const w of words) {
                  const next = cur ? `${cur} ${w}` : w;
                  if (textWidthEm(next) * 13 <= 92 || !cur) cur = next;
                  else {
                    lines.push(cur);
                    cur = w;
                  }
                }
                if (cur) lines.push(cur);
                const shown = lines
                  .slice(0, 3)
                  .map((l) => fitNameEm(l, 92 / 13));
                const all = [...shown, ...(yr ? [yr] : [])];
                return all.map((line, i) => (
                  <Text
                    key={i}
                    x={0}
                    y={(i - (all.length - 1) / 2) * 15.6 + 4.5}
                    style={{
                      fontFamily: pdfSerifFamily(),
                      fontSize: yr && i === all.length - 1 ? 11 : 13,
                      fontWeight: yr && i === all.length - 1 ? 400 : 600,
                      fill: ink,
                      textAnchor: "middle",
                    }}
                  >
                    {line}
                  </Text>
                ));
              })()}
          </G>
        );
      })}
    </Svg>
  );
}
