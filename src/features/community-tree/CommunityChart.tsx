import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { drawPersonRole } from "@/lib/tree/personRoleCard";
import type { CommunityRoles } from "./types";
import { useEffect, useRef, useState } from "react";

import { IconMaximize, IconMinimize } from "@/components/icons";

import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import { eraColor, type EraLegendItem } from "./toF3";
import { TreeGuide } from "@/components/tree/TreeGuide";
import type { TreeViewPrefs } from "@/lib/tree/viewPrefs";
import type { F3Datum } from "@/lib/familyChartAdapter";
import { applyCardColor, cardRole, linkColor } from "@/lib/tree/cardColors";
import { nameFontFamily } from "@/lib/tree/nameFonts";
import {
  layoutTallText,
  tallMetrics,
  titleCaseName,
} from "@/lib/tree/tallCard";

import "family-chart/styles/family-chart.css";

/**
 * Cây cộng đồng vẽ bằng ĐÚNG thư viện family-chart như cây 2D của dòng họ (cùng kiểu thẻ, màu thẻ, đường nối).
 * Phần khởi tạo được sao chép có chủ ý và rút gọn từ pages/clan/Tree.tsx (không import ngược, không sửa file đó),
 * để hai bên đổi độc lập. Cây chỉ vẽ MỘT CỬA SỔ quanh người làm tâm (xem community_window); bấm một thẻ → đổi tâm.
 */
interface F3Like {
  setCardYSpacing: (n: number) => F3Like;
  setCardXSpacing: (n: number) => F3Like;
  setOrientationVertical?: () => F3Like;
  setOrientationHorizontal?: () => F3Like;
  setTransitionTime: (n: number) => F3Like;
  setSingleParentEmptyCard: (b: boolean) => F3Like;
  setCardSvg?: () => F3CardLike;
  updateTree: (o: { initial?: boolean; tree_position?: string }) => void;
  updateMainId?: (id: string) => void;
  updateData: (data: unknown) => void;
}
interface ZoomHost extends SVGSVGElement {
  __zoomObj?: unknown;
}
interface F3CardLike {
  setCardDisplay: (l: unknown[]) => F3CardLike;
  setCardDim: (d: Record<string, number>) => F3CardLike;
  setOnCardClick: (
    fn: (e: unknown, d: { data?: { id?: string } }) => void,
  ) => F3CardLike;
  setOnCardUpdate: (
    fn: (this: SVGGElement, d: { data?: F3Datum }) => void,
  ) => F3CardLike;
}

let f3Module: typeof import("family-chart") | null = null;
async function loadF3() {
  if (!f3Module) f3Module = await import("family-chart");
  return f3Module;
}

const PAREN = /^(.*?)\s*\(([^)]*)\)\s*$/;
const norm = (x: string) => x.trim().toLocaleLowerCase("vi");

/** Tên hiện trên thẻ: bỏ phần ngoặc lặp lại tên ("Lang Liêu (Lang Liêu)"); nút thời đại bỏ luôn khoảng năm (đã nằm ở dòng phụ). */
function shownName(f: Record<string, unknown>): string {
  const raw = String(f["full name"] ?? "");
  const m = PAREN.exec(raw);
  if (!m) return raw;
  if (f["is_era"] === true || norm(m[1]) === norm(m[2])) return m[1];
  return raw;
}

/** Dòng phụ của nút thời đại: khoảng năm trong ngoặc của tên, không có thì "Từ năm …". */
/** Nhãn chip của nút thời đại theo loại dòng họ: chỉ dòng họ hoàng tộc (và Hồng Bàng) mới là "Triều đại". */
function eraChipLabel(f: Record<string, unknown>): string {
  if (f["era_key"] === "hb") return t`Triều đại`;
  switch (f["era_category"]) {
    case "royal":
      return t`Triều đại`;
    case "official":
      return t`Khoa bảng`;
    case "military":
      return t`Võ tướng`;
    case "noble":
      return t`Quý tộc`;
    default:
      return f["era_key"] === "members" ? t`Thành viên` : t`Dòng họ`;
  }
}

function eraRange(f: Record<string, unknown>): string {
  const m = PAREN.exec(String(f["full name"] ?? ""));
  return m ? m[2] : String(f["birthday"] ?? "");
}

const NONE_EXPANDED: string[] = [];

/** Cỡ thẻ ngang; thẻ dọc lấy từ tallMetrics (cùng bố cục với cây 2D). */
const WIDE_W = 248;
const WIDE_H = 64;

export function CommunityChart({
  data,
  roles,
  focal,
  onPick,
  expanded = NONE_EXPANDED,
  onExpand,
  orientation = "vertical",
  prefs,
  legend,
  heightClass = "h-[70vh] max-h-[820px] min-h-[420px]",
}: {
  /** Các người đã mở rộng nhánh tại chỗ (thẻ của họ hiện nút "Thu gọn"). */
  expanded?: string[];
  /** Có thì thẻ còn nhánh chưa tải hiện nút "+N" bấm được để mở / thu nhánh ngay trên cây. */
  onExpand?: (id: string) => void;
  /** Chiều cao khung cây khi không toàn màn hình. */
  heightClass?: string;
  /** Chú giải thời đại (chỉ cây mặc định có trục thời đại): bấm để nhảy tới nhánh đầu của thời đó. */
  legend?: EraLegendItem[];
  data: F3Datum[];
  roles?: CommunityRoles;
  focal: string;
  onPick: (id: string) => void;
  orientation?: "vertical" | "horizontal";
  /** Tuỳ chọn hiển thị (nền, khung, kiểu thẻ, ảnh, font, avatar, màu thẻ, đường nối) — trang giữ MỘT bản dùng chung với ngăn kéo Tuỳ chọn. */
  prefs: TreeViewPrefs;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const {
    backdrop,
    cardLayout,
    cardAvatar,
    cardFrame,
    nameFont,
    avatarStyle,
    cardColors,
    linkMode,
  } = prefs;
  const chartRef = useRef<F3Like | null>(null);
  // Toàn màn hình bằng lớp phủ CSS (không dùng Fullscreen API vì iOS Safari không hỗ trợ) — như cây 2D.
  const [full, setFull] = useState(false);

  useEffect(() => {
    const refit = requestAnimationFrame(() =>
      chartRef.current?.updateTree({ initial: false }),
    );
    if (!full) return () => cancelAnimationFrame(refit);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(refit);
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

  // Zoom qua đối tượng d3.zoom mà family-chart giữ trên svg chính (cùng cách với cây 2D).
  async function zoomBy(factor: number) {
    const svg = ref.current?.querySelector<ZoomHost>("svg.main_svg");
    const zoomObj = (svg?.__zoomObj ??
      (svg?.parentElement as ZoomHost | null)?.__zoomObj) as
      { scaleBy: unknown } | undefined;
    if (!svg || !zoomObj) return;
    const { select } = await import("d3-selection");
    await import("d3-transition");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (select(svg as Element) as any)
      .transition()
      .duration(200)
      .call(zoomObj.scaleBy, factor);
  }
  /** Dời khung nhìn theo toạ độ cây (dùng để thẻ vừa mở rộng đứng yên tại chỗ). */
  async function panBy(dx: number, dy: number) {
    const svg = ref.current?.querySelector<ZoomHost>("svg.main_svg");
    const zoomObj = (svg?.__zoomObj ??
      (svg?.parentElement as ZoomHost | null)?.__zoomObj) as
      { translateBy: unknown } | undefined;
    if (!svg || !zoomObj || (!dx && !dy)) return;
    const { select } = await import("d3-selection");
    await import("d3-transition");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (select(svg as Element) as any)
      .transition()
      .duration(200)
      .call(zoomObj.translateBy, dx, dy);
  }
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const expandRef = useRef(onExpand);
  expandRef.current = onExpand;
  const dataRef = useRef(data);
  dataRef.current = data;
  const rolesRef = useRef(roles);
  rolesRef.current = roles;
  const expandedRef = useRef(expanded);
  const prevExpandedRef = useRef(expanded);
  expandedRef.current = expanded;
  /** Thẻ vừa mở / thu: giữ nguyên chỗ trên màn hình khi cây xếp lại. */
  const anchorRef = useRef<string | null>(null);
  const redrawRef = useRef<(() => void) | null>(null);
  const hasData = data.length > 0;

  // Dựng cây MỘT lần cho mỗi người làm tâm / kiểu hiển thị. Dữ liệu đổi (mở rộng nhánh, tải thêm) thì chỉ cập nhật bằng
  // redrawRef ở hiệu ứng bên dưới, không dựng lại cả cây.
  useEffect(() => {
    const node = ref.current;
    if (!node || !hasData) return;
    let disposed = false;
    let linkObserver: MutationObserver | null = null;
    let linkRaf = 0;

    const tall = cardLayout === "tall";
    let tm = tallMetrics([], { showAvatar: cardAvatar, extraLine: true });
    let CARD_W = WIDE_W;
    let CARD_H = WIDE_H;
    // Thẻ dọc luôn chừa một hàng ở đáy cho nút "+N" / "Thu gọn": nút nằm trong thẻ, không đè lên năm sinh – mất.
    const prepare = (rows: F3Datum[]): F3Datum[] => {
      tm = tallMetrics(
        rows.map((d) => String(d.data["full name"] ?? "")),
        { showAvatar: cardAvatar, extraLine: true },
      );
      CARD_W = tall ? tm.w : WIDE_W;
      CARD_H = tall ? tm.h : WIDE_H;
      // Avatar theo kiểu đã chọn (Hoàng gia / Cổ điển); nút gốc ảo giữ ảnh riêng. Trả bản sao vì thư viện sửa thẳng dữ liệu.
      return rows.map((d) => {
        const g = d.data.gender as string;
        if (g !== "M" && g !== "F") return structuredClone(d);
        const avatar =
          avatarStyle === "classic"
            ? g === "M"
              ? "/avatars/male.png"
              : "/avatars/female.png"
            : g === "M"
              ? "/avatars/male-royal.svg"
              : "/avatars/female-royal.svg";
        return structuredClone({
          ...d,
          data: { ...d.data, avatar } as F3Datum["data"],
        });
      });
    };
    const cardDim = () =>
      tall
        ? {
            w: tm.w,
            h: tm.h,
            text_x: tm.textX,
            text_y: tm.nameTop,
            img_w: 50,
            img_h: 50,
            img_x: tm.imgX,
            img_y: tm.imgY,
          }
        : {
            w: CARD_W,
            h: CARD_H,
            text_x: 64,
            text_y: 18,
            img_w: 50,
            img_h: 50,
            img_x: 8,
            img_y: 7,
          };

    (async () => {
      const f3 = await loadF3();
      if (disposed) return;
      node.innerHTML = "";
      try {
        let drawn = dataRef.current;
        const shown = prepare(drawn);
        const chart = (
          f3 as unknown as {
            createChart: (el: HTMLElement, d: unknown) => F3Like;
          }
        ).createChart(node, shown);
        chartRef.current = chart;
        chart.setSingleParentEmptyCard(false);
        const card = chart.setCardSvg?.();
        const colors = cardColors;

        card
          ?.setCardDisplay([
            // Hàm hiển thị nhận DATUM ngoài {id, data, rels}; các trường nằm ở d.data.
            (d: { data?: Record<string, unknown> }) =>
              titleCaseName(shownName(d.data ?? {})),
            (d: { data?: Record<string, unknown> }) => {
              const f = d.data ?? {};
              if (f["is_virtual_root"]) return t`Mọi nhánh bắt đầu từ đây`;
              // Nút thời đại: chỉ hiện "Từ năm …", không có cặp năm sinh – mất.
              if (f["is_era"]) return eraRange(f);
              const b = (f["birthday"] as string) || "";
              const dd = (f["death_year"] as string) || "";
              // Chưa rõ cả hai năm thì để trống (không "? - ?").
              if (!b && !dd) return "";
              return `${b || "?"} - ${dd || "?"}`;
            },
          ])
          .setCardDim(cardDim())
          .setOnCardClick((_e, d) => {
            if (d.data?.id) pickRef.current(d.data.id);
          })
          .setOnCardUpdate(function (d) {
            const fields = (d.data?.data ?? {}) as Record<string, unknown>;
            applyCardColor(
              this,
              colors,
              cardRole(fields["gender"] as string | undefined, false),
            );
            // Người bị ẩn: thẻ mờ đi (nội dung đã được che từ server).
            this.style.opacity = fields["hidden"] === true ? "0.5" : "";
            const tspans = Array.from(
              this.querySelectorAll<SVGTSpanElement>(".card-text text tspan"),
            );
            const role =
              fields["hidden"] === true || !d.data?.id
                ? undefined
                : rolesRef.current?.[d.data.id];
            drawPersonRole(this, role, tall ? tm.w : CARD_W, tall, cardAvatar);
            const text = this.querySelector<SVGGElement>(".card-text");
            if (text) text.style.translate = !tall && role ? "0 10px" : "";
            const isEra = fields["is_era"] === true;
            const eraChip = this.querySelector(".era-chip");
            eraChip?.remove();
            if (isEra) {
              // Nút thời đại giữ kiểu thẻ thường, chỉ thêm chip loại dòng họ ở đầu thẻ cho khỏi nhầm với người.
              this.querySelector(".card_image")?.remove();
              const body = this.querySelector(".card-body");
              if (body) {
                const NS = "http://www.w3.org/2000/svg";
                const g = document.createElementNS(NS, "g");
                g.setAttribute("class", "era-chip");
                g.setAttribute("pointer-events", "none");
                const label = eraChipLabel(fields);
                const w = Math.max(58, label.length * 6.6 + 14);
                const rr = document.createElementNS(NS, "rect");
                rr.setAttribute("x", String((CARD_W - w) / 2));
                rr.setAttribute("y", "8");
                rr.setAttribute("width", String(w));
                rr.setAttribute("height", "17");
                rr.setAttribute("rx", "8.5");
                rr.setAttribute("fill", "#B8862A");
                const tt = document.createElementNS(NS, "text");
                tt.setAttribute("x", String(CARD_W / 2));
                tt.setAttribute("y", "20");
                tt.setAttribute("text-anchor", "middle");
                tt.style.fontSize = "10.5px";
                tt.style.fontWeight = "700";
                tt.style.fill = "#1d1608";
                tt.textContent = label;
                g.append(rr, tt);
                body.appendChild(g);
              }
            }
            if (tall) {
              // Thẻ dọc: mỗi tiếng tên một dòng, năm ở đáy (dùng chung bố cục với cây 2D).
              if (!cardAvatar) this.querySelector(".card_image")?.remove();
              layoutTallText(tspans, shownName(fields), tm);
            } else {
              // Tên dài tự thu nhỏ để không tràn thẻ.
              const name = tspans[0];
              if (name) {
                const len = (name.textContent ?? "").length;
                name.style.fontSize =
                  len > 24 ? "11px" : len > 19 ? "12px" : "";
              }
            }
            // Khung thẻ: "Hoàng gia" = viền vàng + chỉ trong + góc chạm (như cây 2D); "Đơn giản" = giữ nguyên.
            const rect = this.querySelector(".card-body rect");
            this.querySelector(".card-body .card-inner-line")?.remove();
            this.querySelector(".card-body .card-corners")?.remove();
            if (rect && cardFrame !== "simple") {
              const NS = "http://www.w3.org/2000/svg";
              rect.setAttribute("rx", "4");
              rect.setAttribute("ry", "4");
              rect.setAttribute("stroke", "#B8862A");
              rect.setAttribute("stroke-width", "1.2");
              const line = document.createElementNS(NS, "rect");
              line.setAttribute("class", "card-inner-line");
              line.setAttribute("x", "3");
              line.setAttribute("y", "3");
              line.setAttribute("width", String(CARD_W - 6));
              line.setAttribute("height", String(CARD_H - 6));
              line.setAttribute("rx", "2");
              line.setAttribute("fill", "none");
              line.setAttribute("stroke", "#D4A94A");
              line.setAttribute("stroke-width", "0.6");
              line.setAttribute("opacity", "0.4");
              line.setAttribute("pointer-events", "none");
              rect.parentNode?.insertBefore(line, rect.nextSibling);
              const L = 7;
              const o = 3;
              const corners = document.createElementNS(NS, "path");
              corners.setAttribute("class", "card-corners");
              corners.setAttribute(
                "d",
                [
                  `M${o} ${o + L}V${o}H${o + L}`,
                  `M${o} ${CARD_H - o - L}V${CARD_H - o}H${o + L}`,
                  `M${CARD_W - o - L} ${o}H${CARD_W - o}V${o + L}`,
                  `M${CARD_W - o - L} ${CARD_H - o}H${CARD_W - o}V${CARD_H - o - L}`,
                ].join(""),
              );
              corners.setAttribute("fill", "none");
              corners.setAttribute("stroke", "#D4A94A");
              corners.setAttribute("stroke-width", "1.4");
              corners.setAttribute("stroke-linecap", "round");
              corners.setAttribute("pointer-events", "none");
              line.parentNode?.insertBefore(corners, line.nextSibling);
            }
            // Góc chéo màu ở góc thẻ theo thời đại (cây có trục thời đại).
            this.querySelector(".era-stripe")?.remove();
            const ei = fields["era_idx"];
            const cardG = this.querySelector(".card-body");
            if (typeof ei === "number" && cardG) {
              const bar = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "path",
              );
              bar.setAttribute("class", "era-stripe");
              // Góc chéo nhỏ ở góc trên bên trái, tô màu thời đại.
              bar.setAttribute("d", "M0 0H20L0 20Z");
              bar.setAttribute("fill", eraColor(ei));
              bar.setAttribute("pointer-events", "none");
              cardG.appendChild(bar);
            }
            // Nút "+N": còn con / cha mẹ chưa tải — bấm để mở ngay trên cây; đã mở thì bấm để thu gọn.
            this.querySelector(".community-more")?.remove();
            const more =
              Number(fields["hidden_children"] ?? 0) +
              Number(fields["hidden_parents"] ?? 0);
            const cardEl = this.querySelector(".card");
            const id = d.data?.id;
            // Nút ảo (thời đại, gốc chung) không tải thêm được: chỉ báo số, không bấm.
            const person = !!id && !isEra && fields["is_virtual_root"] !== true;
            const canToggle = person && !!expandRef.current;
            const open = canToggle && expandedRef.current.includes(id);
            if ((more > 0 || open) && cardEl) {
              const NS = "http://www.w3.org/2000/svg";
              const g = document.createElementNS(NS, "g");
              g.setAttribute("class", "community-more");
              const label = open
                ? `${t`Thu gọn`} ▴`
                : canToggle
                  ? `+${more} ▾`
                  : `+${more}`;
              const pw = 18 + label.length * 5.8;
              const pr = document.createElementNS(NS, "rect");
              pr.setAttribute("x", String(CARD_W - pw - 5));
              pr.setAttribute("y", String(CARD_H - 25));
              pr.setAttribute("width", String(pw));
              pr.setAttribute("height", "20");
              pr.setAttribute("rx", "10");
              pr.setAttribute("fill", "rgba(184,134,42,0.95)");
              const pt = document.createElementNS(NS, "text");
              pt.setAttribute("x", String(CARD_W - pw / 2 - 5));
              pt.setAttribute("y", String(CARD_H - 11.5));
              pt.setAttribute("text-anchor", "middle");
              pt.style.fontSize = "10.5px";
              pt.style.fontWeight = "700";
              pt.style.fill = "#1d1608";
              pt.textContent = label;
              g.append(pr, pt);
              if (canToggle) {
                g.style.cursor = "pointer";
                g.setAttribute("role", "button");
                g.setAttribute(
                  "aria-label",
                  open ? t`Thu gọn nhánh này` : t`Mở rộng nhánh này`,
                );
                // Không để cú bấm lan xuống thẻ (mở hộp thoại) hay bị hiểu là phóng to.
                g.addEventListener("click", (e) => {
                  e.stopPropagation();
                  expandRef.current?.(id);
                });
                g.addEventListener("dblclick", (e) => e.stopPropagation());
              } else g.setAttribute("pointer-events", "none");
              cardEl.appendChild(g);
            }
          });

        chart.setTransitionTime(200);
        if (orientation === "horizontal") {
          chart.setOrientationHorizontal?.();
          chart
            .setCardXSpacing(tall ? CARD_W + 40 : 300)
            .setCardYSpacing(tall ? CARD_H + 20 : 92);
        } else {
          chart.setOrientationVertical?.();
          chart
            .setCardXSpacing(tall ? CARD_W + 46 : 292)
            .setCardYSpacing(tall ? CARD_H + 58 : 152);
        }
        // Nhánh độc lập treo dưới cặp gốc (chưa nối được bằng quan hệ thật): đường nối nét đứt.
        // family-chart không có hook cho đường nối, nên chỉnh SVG sau khi vẽ (cùng cách với cây 2D): mỗi path.link có
        // __data__ = {spouse?, source, target}, người con là đầu KHÔNG phải mảng cha-mẹ.
        const styleLinks = () => {
          const dark = document.documentElement.classList.contains("dark");
          const MARRIAGE = dark ? "#D24545" : "#9B3535";
          node
            .querySelectorAll<SVGPathElement>(".links_view .link")
            .forEach((p) => {
              const d = (
                p as unknown as {
                  __data__?: {
                    spouse?: boolean;
                    source?: unknown;
                    target?: unknown;
                  };
                }
              ).__data__;
              if (!d) return;
              if (d.spouse) {
                p.style.stroke = MARRIAGE;
                return;
              }
              const parents = Array.isArray(d.source)
                ? d.source
                : Array.isArray(d.target)
                  ? d.target
                  : [];
              const child = Array.isArray(d.source) ? d.target : d.source;
              const cd = (
                child as
                  | {
                      data?: {
                        data?: {
                          unlinked?: boolean;
                          gender?: string;
                          is_era?: boolean;
                        };
                      };
                    }
                  | undefined
              )?.data?.data;
              // Nối giữa các nút thời đại / từ gốc xuống thời đại đầu: chỉ là thứ tự thời gian, không vẽ.
              if (cd?.is_era) {
                p.style.stroke = "none";
                return;
              }
              p.style.stroke = linkColor({
                mode: linkMode,
                dark,
                childGender: cd?.gender,
                familyKey: (parents as { data?: { id?: string } }[])
                  .map((x) => x?.data?.id ?? "")
                  .sort()
                  .join("+"),
              });
              p.style.strokeDasharray = cd?.unlinked ? "7 6" : "";
            });
        };
        const linksView = node.querySelector(".links_view");
        if (linksView) {
          linkObserver = new MutationObserver(() => {
            if (linkRaf) cancelAnimationFrame(linkRaf);
            linkRaf = requestAnimationFrame(styleLinks);
          });
          linkObserver.observe(linksView, { childList: true });
        }
        if (chart.updateMainId) chart.updateMainId(focal);
        chart.updateTree({ initial: true });

        const ids = (rows: F3Datum[]) =>
          rows
            .map((d) => d.id)
            .sort()
            .join();
        const positionOf = (id: string) => {
          for (const el of node.querySelectorAll("g.card_cont")) {
            const d = (
              el as unknown as {
                __data__?: { data?: { id?: string }; x: number; y: number };
              }
            ).__data__;
            if (d?.data?.id === id) return { x: d.x, y: d.y };
          }
          return null;
        };
        const redraw = () => {
          const next = dataRef.current;
          if (next.length === 0) return;
          const changed = next !== drawn && ids(next) !== ids(drawn);
          drawn = next;
          const anchor = anchorRef.current;
          const before = anchor ? positionOf(anchor) : null;
          chart.updateData(prepare(next));
          card?.setCardDim(cardDim());
          // Người dùng mở / thu nhánh (hoặc chỉ đổi vai vế): giữ khung nhìn. Dữ liệu đổi vì lý do khác (vd trục thời đại
          // vừa tải xong): căn lại cho vừa khung.
          chart.updateTree({
            initial: false,
            tree_position: before || !changed ? "inherit" : "fit",
          });
          if (anchor && changed) {
            anchorRef.current = null;
            const after = positionOf(anchor);
            if (before && after)
              void panBy(before.x - after.x, before.y - after.y);
          }
          requestAnimationFrame(styleLinks);
        };
        redrawRef.current = redraw;
        // Dữ liệu đã đổi trong lúc đang tải thư viện.
        if (dataRef.current !== drawn) redraw();
      } catch (err) {
        console.error("community chart init failed:", err);
      }
    })();

    return () => {
      redrawRef.current = null;
      disposed = true;
      linkObserver?.disconnect();
      if (linkRaf) cancelAnimationFrame(linkRaf);
      node.innerHTML = "";
    };
  }, [
    hasData,
    focal,
    orientation,
    cardLayout,
    cardAvatar,
    cardFrame,
    avatarStyle,
    cardColors,
    linkMode,
  ]);

  useEffect(() => {
    const prev = prevExpandedRef.current;
    const toggled =
      expanded.find((x) => !prev.includes(x)) ??
      prev.find((x) => !expanded.includes(x));
    prevExpandedRef.current = expanded;
    if (toggled) anchorRef.current = toggled;
    redrawRef.current?.();
  }, [data, roles, expanded]);

  const btn =
    "inline-flex h-9 w-9 items-center justify-center rounded-md border bg-card/90 text-lg font-medium text-foreground shadow-sm backdrop-blur-sm hover:border-primary hover:bg-card";
  return (
    // Cùng nền với cây 2D của dòng họ (phượng / rồng, hoa văn mây) theo Tuỳ chọn hiển thị.
    <div
      className={full ? "fixed inset-0 z-[60] bg-background p-2" : "relative"}
    >
      <div className={full ? "relative h-full" : "relative"}>
        <TreeBackdrop backdrop={backdrop} />
        <div
          ref={ref}
          // Lớp `f3` bắt buộc: stylesheet của family-chart gắn kích thước svg theo lớp này.
          className={`f3 relative overflow-hidden rounded-lg border bg-transparent text-foreground ${
            full ? "h-full max-h-none min-h-0" : heightClass
          }`}
          style={
            {
              "--male-color": "var(--tree-card-male)",
              "--female-color": "var(--tree-card-female)",
              "--genderless-color": "var(--tree-card-genderless)",
              "--tree-name-font": nameFontFamily(nameFont),
            } as React.CSSProperties
          }
        />
        {/* Cách xem: cùng bảng hướng dẫn + chú thích màu với cây 2D. */}
        <TreeGuide
          cardColors={cardColors}
          linkMode={linkMode}
          clickAction="menu"
          extra={
            legend && legend.length > 0 ? (
              <>
                <div className="flex items-center gap-1">
                  <span
                    className="h-3 w-3"
                    style={{
                      background: eraColor(0),
                      clipPath: "polygon(0 0, 100% 0, 0 100%)",
                    }}
                  />
                  <Trans>Góc chéo màu trên thẻ = thời đại của người đó</Trans>
                </div>
                <div>
                  <Trans>
                    Thẻ có chip (Triều đại, Khoa bảng, Võ tướng…) chỉ là mốc
                    thời gian, không phải quan hệ cha–con. Mở Tuỳ chọn › Thời
                    đại để nhảy tới.
                  </Trans>
                </div>
              </>
            ) : undefined
          }
        />
        <div className="absolute right-2 top-2 z-10 flex flex-col items-end gap-1">
          <button
            type="button"
            className={btn}
            onClick={() => setFull((v) => !v)}
            aria-label={full ? t`Thoát toàn màn hình` : t`Xem toàn màn hình`}
            title={full ? t`Thoát toàn màn hình` : t`Xem toàn màn hình`}
          >
            {full ? (
              <IconMinimize className="h-4 w-4" />
            ) : (
              <IconMaximize className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => zoomBy(1.3)}
            aria-label={t`Phóng to`}
            title={t`Phóng to`}
          >
            +
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => zoomBy(1 / 1.3)}
            aria-label={t`Thu nhỏ`}
            title={t`Thu nhỏ`}
          >
            −
          </button>
        </div>
      </div>
    </div>
  );
}
