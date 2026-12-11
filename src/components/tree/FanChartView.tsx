import { useEffect, useId, useMemo, useRef, useState } from "react";

import { IconHelp, IconLayers, IconSearch, IconTree } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  cardRole,
  readableTextOn,
  type CardColors,
} from "@/lib/tree/cardColors";
import { yearOfDate } from "@/lib/genealogy/analysis";
import type { TreeData } from "@/lib/queries/tree";
import {
  arcPath,
  buildAncestorFan,
  buildDescendantFan,
  clampFanGens,
  fanGenChoices,
  FAN_PREF_KEY,
  readFanPrefs,
  fanGeometry,
  fanMinScale,
  fanSide,
  polar,
  type FanDirection,
} from "@/lib/tree/fanModel";

import { t } from "@lingui/core/macro";

const PREF_KEY = FAN_PREF_KEY;
const readPrefs = readFanPrefs;

/** Các mức phóng to; dòng họ đông tự chọn mức nhỏ nhất đủ đọc chữ (người xem đổi tay được). */
const ZOOMS = [1, 1.5, 2, 3, 4, 6, 8];
const BASE_PX = 860;

const GUIDE_KEY = "tree-fan-guide-open";
/** Lần đầu mở thì hiện hướng dẫn; người xem ẩn đi thì nhớ trên máy. */
function readGuideOpen(): boolean {
  try {
    return localStorage.getItem(GUIDE_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Rút tên cho vừa ô: đủ chỗ thì cả tên, không thì hai từ cuối, rồi từ cuối (tên gọi). */
function fitName(name: string, maxChars: number): string {
  if (name.length <= maxChars) return name;
  const words = name.trim().split(/\s+/);
  const two = words.slice(-2).join(" ");
  if (two.length <= maxChars) return two;
  const last = words[words.length - 1];
  return last.length <= maxChars ? last : `${last.slice(0, maxChars - 1)}…`;
}

/** Ngắt tên thành tối đa `maxLines` dòng, mỗi dòng ≤ maxChars; không vừa thì rút gọn dòng cuối. */
function wrapName(name: string, maxChars: number, maxLines: number): string[] {
  const words = name.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const head = lines.slice(0, maxLines - 1);
    return [...head, fitName(lines.slice(maxLines - 1).join(" "), maxChars)];
  }
  return lines.map((l) => fitName(l, maxChars));
}

// Màu lấy từ theme của app (thẻ cây: nam / nữ / tông giấy ấm; người gốc: màu chủ đạo) nên tự đổi theo sáng / tối.
const FILL = {
  root: "hsl(var(--primary))",
  male: "var(--tree-card-male)",
  female: "var(--tree-card-female)",
  other: "var(--tree-card-genderless)",
} as const;
const INK = "var(--tree-card-text)";
const ROOT_INK = "hsl(var(--primary-foreground))";

/**
 * Biểu đồ quạt: nhìn tổng quan vài đời quanh một người gốc. Bấm một ô để đặt người đó làm gốc.
 * Người gốc chính là "người làm tâm" của trang Cây (`focal`).
 */
export function FanChartView({
  data,
  focal,
  onPick,
  cardColors,
}: {
  data: TreeData;
  focal: string | null;
  onPick: (id: string) => void;
  /** Màu thẻ người xem đã chọn ở Tuỳ chọn cây (con trai / con gái…); thiếu thì dùng màu theme. */
  cardColors?: CardColors;
}) {
  const [{ dir, gens }, setPrefs] = useState(readPrefs);
  const [hover, setHover] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(readGuideOpen);
  const toggleGuide = () => {
    const next = !guideOpen;
    setGuideOpen(next);
    try {
      localStorage.setItem(GUIDE_KEY, next ? "1" : "0");
    } catch {
      /* không lưu được thì thôi */
    }
  };
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const update = (next: { dir: FanDirection; gens: number }) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(next));
    } catch {
      /* không lưu được thì thôi */
    }
  };

  const personById = useMemo(
    () => new Map(data.persons.map((p) => [p.id, p])),
    [data],
  );
  const slots = useMemo(() => {
    if (!focal) return [];
    return dir === "ancestors"
      ? buildAncestorFan(data, focal, gens)
      : buildDescendantFan(data, focal, gens);
  }, [data, focal, dir, gens]);
  // Chế độ con cháu chỉ vẽ tới đời có người (nhánh ít đời không bị bao quanh khoảng trống).
  const drawGens =
    dir === "ancestors"
      ? gens
      : Math.min(
          gens,
          Math.max(
            2,
            1 +
              Math.max(0, ...slots.filter((s) => s.personId).map((s) => s.gen)),
          ),
        );
  const geo = useMemo(() => fanGeometry(drawGens), [drawGens]);
  const pad = 8;
  const half = geo.radius + pad;

  // Phóng to: ô hẹp của dòng họ đông cần hình lớn mới đọc được chữ → tự chọn mức, cho cuộn trong khung.
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(BASE_PX);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() =>
      setBoxW(Math.max(280, Math.min(BASE_PX, el.clientWidth))),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [focal]);
  const [zoomSel, setZoomSel] = useState<number | null>(null);
  const autoZoom = useMemo(() => {
    const need = (fanMinScale(slots, drawGens, 7) * fanSide(drawGens)) / boxW;
    return ZOOMS.find((z) => z >= need) ?? ZOOMS[ZOOMS.length - 1];
  }, [slots, drawGens, boxW]);
  const zoom = zoomSel ?? autoZoom;
  const svgPx = boxW * zoom;
  // Đơn vị hình → px màn hình, để biết ô nào còn đủ chỗ cho chữ.
  const scale = svgPx / (half * 2);

  const years = (id: string): string => {
    const p = personById.get(id);
    if (!p) return "";
    const b = yearOfDate(p.birth_date);
    const d = yearOfDate(p.death_date);
    if (b == null && d == null) return "";
    return `${b ?? "?"}${p.is_living && d == null ? "" : ` – ${d ?? "?"}`}`;
  };
  const shown = hover ?? focal;
  const shownPerson = shown ? personById.get(shown) : null;

  const filled = slots.filter((s) => s.personId).length;
  const total = 2 ** gens - 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 print-hide">
        <Select
          aria-label={t`Hướng biểu đồ quạt`}
          icon={<IconTree />}
          value={dir}
          onChange={(e) => {
            const nextDir = e.target.value as FanDirection;
            update({ dir: nextDir, gens: clampFanGens(nextDir, gens) });
          }}
          className="h-10 w-auto"
        >
          <option value="ancestors">{t`Tổ tiên`}</option>
          <option value="descendants">{t`Con cháu`}</option>
        </Select>
        <Select
          aria-label={t`Số đời trong biểu đồ quạt`}
          icon={<IconLayers />}
          value={gens}
          onChange={(e) => update({ dir, gens: Number(e.target.value) })}
          className="h-10 w-auto"
        >
          {fanGenChoices(dir).map((g) => (
            <option key={g} value={g}>
              {t`${g} đời`}
            </option>
          ))}
        </Select>
        <span className="text-sm text-muted-foreground">
          {dir === "ancestors"
            ? t`Có dữ liệu ${filled}/${total} ô tổ tiên. Ô nét đứt là chưa có người.`
            : t`${filled} người trong ${gens} đời. Chỉ gồm con cháu ruột, không có vợ/chồng.`}
        </span>
        <Select
          aria-label={t`Phóng to biểu đồ quạt`}
          icon={<IconSearch />}
          value={zoom}
          onChange={(e) => setZoomSel(Number(e.target.value))}
          className="h-10 w-auto"
        >
          {ZOOMS.map((z) => (
            <option key={z} value={z}>
              {`${Math.round(z * 100)}%`}
            </option>
          ))}
        </Select>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={toggleGuide}
          aria-expanded={guideOpen}
        >
          <IconHelp className="h-4 w-4" />
          {t`Cách xem`}
        </Button>
      </div>

      {guideOpen && (
        <div className="space-y-2 rounded-lg border bg-card px-3 py-2.5 text-sm text-muted-foreground print-hide">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">{t`Cách xem biểu đồ quạt`}</span>
            <button
              type="button"
              onClick={toggleGuide}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t`Ẩn hướng dẫn`}
              title={t`Ẩn hướng dẫn`}
            >
              ✕
            </button>
          </div>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <b className="text-foreground">{t`Ô tròn giữa`}</b>{" "}
              {t`là người gốc. Mỗi vòng bao quanh là một đời, càng ra ngoài càng xa.`}
            </li>
            {dir === "ancestors" ? (
              <>
                <li>
                  <b className="text-foreground">{t`Tổ tiên`}</b>{" "}
                  {t`— từ đỉnh đọc theo chiều kim đồng hồ: nửa bên phải là bên cha (nội), nửa bên trái là bên mẹ (ngoại). Mỗi vòng chia đôi tiếp, cha đứng trước mẹ.`}
                </li>
                <li>{t`Ô nét đứt là chưa có người trong gia phả.`}</li>
              </>
            ) : (
              <>
                <li>
                  <b className="text-foreground">{t`Con cháu`}</b>{" "}
                  {t`— con xếp theo từng bà vợ (vợ cả trước), trong mỗi bà theo thứ tự con. Nhánh đông con cháu chiếm góc rộng hơn.`}
                </li>
                <li>
                  {t`Chỉ có con cháu ruột của người gốc, kể cả con của con gái; vợ/chồng của họ không có trong hình.`}
                </li>
              </>
            )}
            <li>
              <b className="text-foreground">{t`Bấm một ô`}</b>{" "}
              {t`để đặt người đó làm gốc mới; rê chuột (hoặc chạm) để xem tên và năm sinh – mất ở khung bên dưới.`}
            </li>
            <li>{t`Mỗi ô ghi tên và năm sinh – năm mất. Ô hẹp thì chữ nhỏ dần và xoay dọc theo vòng; ô quá hẹp không ghi chữ (xem tên ở khung bên dưới khi rê chuột hoặc chạm).`}</li>
          </ul>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2 text-foreground">
            {[
              { label: t`Người gốc`, bg: "hsl(var(--primary))" },
              {
                label: t`Nam`,
                bg: cardColors?.son ?? "var(--tree-card-male)",
              },
              {
                label: t`Nữ`,
                bg: cardColors?.daughter ?? "var(--tree-card-female)",
              },
            ].map((c) => (
              <span key={c.label} className="inline-flex items-center gap-1">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-border"
                  style={{ background: c.bg }}
                />
                {c.label}
              </span>
            ))}
            <span className="text-xs text-muted-foreground">
              {t`Màu nam / nữ đổi được ở Tuỳ chọn cây.`}
            </span>
          </div>
        </div>
      )}

      {zoomSel === null && autoZoom > 1 && (
        <p className="text-sm text-muted-foreground print-hide">
          {t`Nhánh này đông người nên biểu đồ tự phóng to ${Math.round(autoZoom * 100)}% để đọc được tên — kéo để cuộn, hoặc đổi mức phóng to ở ô bên trên.`}
        </p>
      )}

      <div className="min-h-[2.75rem] rounded-lg border bg-card px-3 py-2 text-sm">
        {shownPerson ? (
          <>
            <span className="font-medium">{shownPerson.full_name}</span>
            {years(shownPerson.id) && (
              <span className="ml-2 text-muted-foreground">
                {years(shownPerson.id)}
              </span>
            )}
            {shownPerson.id !== focal && (
              <span className="ml-2 text-muted-foreground">
                {t`· bấm để đặt làm người gốc`}
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">
            {t`Chọn một người làm tâm để vẽ biểu đồ quạt.`}
          </span>
        )}
      </div>

      {focal && (
        <div ref={boxRef} className="overflow-auto">
          <svg
            viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`}
            role="img"
            aria-label={t`Biểu đồ quạt ${gens} đời`}
            className="mx-auto block h-auto select-none"
            style={{ width: svgPx, maxWidth: zoom === 1 ? "100%" : "none" }}
          >
            {slots.map((s) => {
              const r0 = geo.inner(s.gen);
              const r1 = geo.outer(s.gen);
              const p = s.personId ? personById.get(s.personId) : null;
              if (!p) {
                return (
                  <path
                    key={`${s.gen}-${s.a0}`}
                    d={arcPath(r0, r1, s.a0, s.a1)}
                    fill="none"
                    stroke="hsl(var(--border))"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                );
              }
              // Quạt chỉ vẽ người cùng huyết thống nên vai chỉ là con trai / con gái; màu lấy từ cấu hình của trang Cây,
              // chữ đổi đen / trắng theo độ sáng nền để luôn đọc được.
              const custom =
                s.gen === 0
                  ? undefined
                  : cardColors?.[cardRole(p.gender, false)];
              const fill =
                s.gen === 0
                  ? FILL.root
                  : (custom ??
                    (p.gender === "F"
                      ? FILL.female
                      : p.gender === "M"
                        ? FILL.male
                        : FILL.other));
              const ink =
                s.gen === 0 ? ROOT_INK : custom ? readableTextOn(custom) : INK;
              const span = s.a1 - s.a0;
              const mid = (s.a0 + s.a1) / 2;
              const rm = (r0 + r1) / 2;
              const fontSize = s.gen === 0 ? 13 : 11;
              const minRadialArc = Math.min(fontSize * 1.1, (6 / scale) * 1.15);
              const arcLen = (span * Math.PI * rm) / 180;
              const ringLen = r1 - r0;
              // Người gốc: chữ ngang ở giữa. Ô rộng (cung dài hơn bề dày vòng): chữ chạy theo cung.
              // Ô hẹp: chữ xoay dọc theo bán kính. Quá hẹp thì không ghi chữ (còn tên ở thanh trên và khi rê chuột).
              const kind: "center" | "tangent" | "radial" | "none" =
                s.gen === 0
                  ? "center"
                  : arcLen >= ringLen * 1.6
                    ? "tangent"
                    : arcLen >= minRadialArc
                      ? "radial"
                      : "none";
              const [tx, ty] = polar(rm, mid);
              // Chữ radial: giữ chữ luôn đứng (nửa trái lật 180°).
              const rot = mid > 180 ? mid + 90 : mid - 90;
              // Ô hẹp: chữ nhỏ dần theo bề ngang ô.
              const textFs =
                kind === "radial"
                  ? Math.min(fontSize, arcLen / 1.15)
                  : fontSize;
              const charW = textFs * 0.55;
              const yr = years(p.id).replace(/ /g, "");
              // Dòng năm sinh – năm mất (nhỏ hơn tên) chỉ hiện khi ô đủ chỗ cho hai dòng.
              const showYears =
                !!yr &&
                (kind === "center" ||
                  (kind === "tangent" && ringLen >= fontSize * 2.6) ||
                  (kind === "radial" && arcLen >= fontSize * 2.6));
              const maxChars =
                kind === "tangent"
                  ? Math.max(6, Math.floor((arcLen - 12) / charW))
                  : Math.max(3, Math.floor((ringLen - 6) / charW));
              const isFocal = s.gen === 0;
              // Chữ uốn theo cung: nửa dưới đi ngược chiều kim đồng hồ để chữ không bị lộn đầu.
              const flipped = mid > 90 && mid < 270;
              const curvedLine = (r: number, key: string) => {
                const [x0, y0] = polar(r, flipped ? s.a1 : s.a0);
                const [x1, y1] = polar(r, flipped ? s.a0 : s.a1);
                const large = span > 180 ? 1 : 0;
                return {
                  id: `${uid}${s.gen}x${Math.round(s.a0 * 10)}${key}`,
                  d: `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${large} ${flipped ? 0 : 1} ${x1.toFixed(2)} ${y1.toFixed(2)}`,
                };
              };
              // Tâm dòng chữ ở bán kính rc: đường cơ sở lệch 0,35 cỡ chữ về phía tâm (nửa trên) hoặc ra ngoài (nửa dưới).
              const baseR = (rc: number, fs: number) =>
                flipped ? rc + 0.35 * fs : rc - 0.35 * fs;
              const gap = 0.65 * fontSize;
              const nameRc = showYears ? (flipped ? rm - gap : rm + gap) : rm;
              const yearRc = flipped ? rm + gap : rm - gap;
              const nameLine =
                kind === "tangent"
                  ? curvedLine(baseR(nameRc, fontSize), "n")
                  : null;
              const yearLine =
                kind === "tangent" && showYears
                  ? curvedLine(baseR(yearRc, fontSize - 2), "y")
                  : null;
              const centerLines =
                kind === "center" ? wrapName(p.full_name, 11, 3) : [];
              return (
                <g
                  key={`${s.gen}-${s.a0}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHover(p.id)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => !isFocal && onPick(p.id)}
                >
                  <title>{`${p.full_name}${years(p.id) ? ` (${years(p.id)})` : ""}`}</title>
                  <path
                    d={arcPath(r0, r1, s.a0, s.a1)}
                    fill={fill}
                    stroke="hsl(var(--background))"
                    strokeWidth={1.5}
                  />
                  {kind === "tangent" && nameLine && (
                    <>
                      <defs>
                        <path id={nameLine.id} d={nameLine.d} />
                        {yearLine && <path id={yearLine.id} d={yearLine.d} />}
                      </defs>
                      <text
                        fontSize={fontSize}
                        fill={ink}
                        textAnchor="middle"
                        pointerEvents="none"
                      >
                        <textPath href={`#${nameLine.id}`} startOffset="50%">
                          {fitName(p.full_name, maxChars)}
                        </textPath>
                      </text>
                      {yearLine && (
                        <text
                          fontSize={fontSize - 2}
                          fill={ink}
                          fillOpacity={0.85}
                          textAnchor="middle"
                          pointerEvents="none"
                        >
                          <textPath href={`#${yearLine.id}`} startOffset="50%">
                            {yr}
                          </textPath>
                        </text>
                      )}
                    </>
                  )}
                  {kind === "center" && (
                    // Ô tròn giữa: các dòng căn giữa cả ngang lẫn dọc quanh tâm.
                    <text
                      textAnchor="middle"
                      fontSize={fontSize}
                      fill={ink}
                      fontWeight={600}
                      pointerEvents="none"
                    >
                      {[...centerLines, ...(yr ? [yr] : [])].map(
                        (line, i, all) => (
                          <tspan
                            key={i}
                            x={0}
                            y={
                              (i - (all.length - 1) / 2) * fontSize * 1.2 +
                              fontSize * 0.35
                            }
                            {...(yr && i === all.length - 1
                              ? { fontSize: fontSize - 2, fontWeight: 400 }
                              : {})}
                          >
                            {line}
                          </tspan>
                        ),
                      )}
                    </text>
                  )}
                  {kind === "radial" && (
                    <text
                      x={tx}
                      y={ty}
                      transform={`rotate(${rot} ${tx} ${ty})`}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={textFs}
                      fill={ink}
                      pointerEvents="none"
                    >
                      <tspan x={tx} dy={showYears ? "-0.55em" : 0}>
                        {fitName(p.full_name, maxChars)}
                      </tspan>
                      {showYears && (
                        <tspan
                          x={tx}
                          dy="1.2em"
                          fontSize={fontSize - 2}
                          fillOpacity={0.85}
                        >
                          {yr}
                        </tspan>
                      )}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
