import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Navigate } from "react-router-dom";

import { ArrowUp } from "lucide-react";

import { FilterDrawer } from "@/components/FilterDrawer";
import { MemoryRoomCtaButton } from "@/components/MemoryRoomCta";
import { PersonAvatar } from "@/components/PersonAvatar";
import { PersonSelect } from "@/components/PersonSelect";
import { SearchInput } from "@/components/SearchInput";
import { useToast } from "@/components/Toast";
import { IconUpDown, IconUsers } from "@/components/icons";
import { F3MiniMap } from "@/components/tree/F3MiniMap";
import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import { TreeControls } from "@/components/tree/TreeControls";
import { TreeToolbar } from "@/components/tree/TreeToolbar";
import { FocalPersonField } from "@/components/tree/FocalPersonField";
import { TREE_FRAME_CLASS, TREE_MINIMAP_POSITION, TreeLoading, TreeStatus } from "@/components/tree/TreeStage";
import { lockBodyScroll } from "@/lib/scrollLock";
import { isPersonRole } from "@/lib/personRoles";
import { drawPersonRole } from "@/lib/tree/personRoleCard";
import { fitTspan, tallNameLines } from "@/lib/tree/tallCard";
import type { Backdrop } from "@/lib/tree/viewPrefs";
import { zoomF3 } from "@/lib/tree/zoomF3";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { KhoeButton } from "@/components/KhoeButton";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { readAvatarStyle, toFamilyChart } from "@/lib/familyChartAdapter";
import { traceLineage, type LineageVia } from "@/lib/lineage";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import { queryKeys } from "@/lib/queries/keys";
import { listClanMembers, setMySelfPerson } from "@/lib/queries/members";
import { getTreeData } from "@/lib/queries/tree";
import { unaccent } from "@/lib/unaccent";

import "family-chart/styles/family-chart.css";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
/**
 * Đường trực hệ — giờ là MỘT CHẾ ĐỘ của trang Cây gia phả (gộp 2 menu
 * thành 1). `LineageContent` là phần nội dung tái dùng, Tree.tsx nhúng
 * vào khi người dùng gạt sang "Trực hệ của tôi".
 *
 * Hai trạng thái bên trong:
 *   1. Chưa gắn "tôi là ai" → ChoosePersonView để tìm + chọn (qua RPC,
 *      RLS vẫn admin-only trên clan_members).
 *   2. Đã gắn → LineageView vẽ chuỗi từ thuỷ tổ xuống bản thân; mỗi
 *      điểm rẽ (con có đủ cả cha lẫn mẹ) có nút chọn bên nội / bên ngoại.
 *
 * Route cũ /my-lineage chuyển hướng sang /tree?view=lineage để giữ
 * tương thích link/QR đã chia sẻ.
 */
export function LineageContent({
  clanId,
  userId,
  backdrop,
  actions,
  panel,
  shareActions,
  isPhone,
  mobileGuide,
}: {
  clanId: string;
  userId: string;
  backdrop: Backdrop;
  actions?: ReactNode;
  /** Nút Tuỳ chọn trong ô chọn người khi chưa gắn người đại diện. */
  panel: ComponentProps<typeof FocalPersonField>["panel"];
  /** Xuất sổ, Chia sẻ: cạnh ô chọn người (máy tính) hoặc trong ngăn Tuỳ chọn (điện thoại). */
  shareActions?: ReactNode;
  isPhone?: boolean;
  mobileGuide?: ReactNode;
}) {
  const { clan } = useClanContext();
  const isMember = effectiveRole(clan) !== null;

  const { data: members } = useQuery({
    queryKey: queryKeys.clanMembers(clanId, userId),
    queryFn: () => listClanMembers(clanId),
    enabled: !!userId && isMember,
  });
  const myMember = members?.find((m) => m.user_id === userId);

  const { data: tree, isLoading: treeLoading } = useQuery({
    queryKey: queryKeys.treeData(clanId, userId),
    queryFn: () => getTreeData(clanId),
    enabled: !!userId && isMember,
  });

  if (!isMember) {
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn cần là thành viên dòng họ để xem đường trực hệ.`}
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      {(!myMember?.self_person_id || !tree) && (
        <TreeToolbar actions={actions}>
          {tree && <SelfPersonField cachedVersion={clan.data_version} panel={panel} clanId={clanId} userId={userId} persons={tree.persons} value="" />}
        </TreeToolbar>
      )}
      {!myMember?.self_person_id && !!tree?.persons.length && (
        <TreeStatus>
          <span>{t`Chọn người đại diện cho bạn để xem đường trực hệ.`}</span>
        </TreeStatus>
      )}
      {!myMember?.self_person_id && tree && (
        <div className="relative">
        <ChoosePersonView
          clanId={clanId}
          userId={userId}
          persons={tree.persons}
        />
        {mobileGuide}
        </div>
      )}
      {myMember?.self_person_id && tree && (
        <LineageView
          clanId={clanId}
          userId={userId}
          selfPersonId={myMember.self_person_id}
          tree={tree}
          verified={myMember.self_person_verified}
          backdrop={backdrop}
          shareActions={shareActions}
          isPhone={isPhone}
          mobileGuide={mobileGuide}
        />
      )}
      {treeLoading && (
        <div className="tree-pending-height relative flex items-end"><TreeLoading />{mobileGuide}</div>
      )}
    </div>
  );
}

/** Route cũ /my-lineage → chuyển sang chế độ trực hệ của trang Cây. */
export default function MyLineage() {
  const { clan } = useClanContext();
  return <Navigate to={`/clans/${clan.id}/tree?view=lineage`} replace />;
}

// ─── Ô chọn người đại diện ──────────────────────────────────────

/** Chọn / đổi / bỏ "tôi là ai" ngay trên thanh công cụ. */
function SelfPersonField({
  clanId,
  userId,
  persons,
  value,
  cachedVersion,
  panel,
}: {
  clanId: string;
  userId: string;
  persons: Array<{ id: string; full_name: string }>;
  value: string;
  cachedVersion: number | null;
  panel?: ComponentProps<typeof FocalPersonField>["panel"];
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const setSelfM = useMutation({
    mutationFn: (personId: string | null) => setMySelfPerson(clanId, personId),
    onSuccess: (_, personId) => {
      qc.invalidateQueries({ queryKey: queryKeys.clanMembers(clanId, userId) });
      toast.success(personId ? t`Đã chọn — chờ admin xác nhận` : t`Đã bỏ chọn người đại diện`);
    },
    onError: (e) => toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });
  const options = useMemo(() => persons.map((p) => ({ value: p.id, label: p.full_name })), [persons]);
  return (
    panel ? (
    <FocalPersonField
      id="lineage-self"
      value={value}
      options={options}
      onChange={(v) => {
        if (v !== value) setSelfM.mutate(v || null);
      }}
      placeholder={t`Chọn người đại diện cho bạn`}
      emptyLabel={t`Bỏ chọn người đại diện`}
      filterLabel={t`Tìm theo tên`}
      refresh={{ clanId, cachedVersion }}
      panel={panel}
    />
    ) : (
    <PersonSelect
      id="lineage-self"
      value={value}
      options={options}
      onChange={(v) => {
        if (v !== value) setSelfM.mutate(v || null);
      }}
      placeholder={t`Chọn người đại diện cho bạn`}
      emptyLabel={t`Bỏ chọn người đại diện`}
      filterLabel={t`Tìm theo tên`}
    />
    )
  );
}

// ─── Choose-person view ─────────────────────────────────────────

function ChoosePersonView({
  clanId,
  userId,
  persons,
}: {
  clanId: string;
  userId: string;
  persons: Array<{
    id: string;
    full_name: string;
    gender: "M" | "F";
    is_living: boolean;
    birth_date: string | null;
    death_date: string | null;
    generation: number | null;
  }>;
}) {
  const { clan } = useClanContext();
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");

  const setSelfM = useMutation({
    mutationFn: (personId: string) => setMySelfPerson(clanId, personId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.clanMembers(clanId, userId) });
      toast.success(t`Đã chọn — chờ admin xác nhận`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const matches = useMemo(() => {
    const term = search.trim();
    if (!term) return [];
    const needle = unaccent(term);
    return persons
      .filter((p) => unaccent(p.full_name).includes(needle))
      .slice(0, 10);
  }, [persons, search]);

  return (
    <div className="rounded-xl border bg-card shadow-sm py-8 sm:py-10 px-6">
      <div
        aria-hidden="true"
        className="mx-auto h-20 w-20 rounded-full bg-muted/40 flex items-center justify-center text-muted-foreground"
      >
        <IconUsers className="h-12 w-12" />
      </div>
      <h3 className="clan-name text-xl font-semibold text-primary text-center mt-4">
        {t`Bạn là ai trong gia phả này?`}
      </h3>
      <p className="text-sm text-muted-foreground text-center max-w-md mx-auto mt-1.5">
        <Trans>
          <Trans>
            <Trans>
              Tìm và chọn người đại diện cho mình. Admin sẽ xác nhận trước khi
              hiển thị công khai.
            </Trans>
          </Trans>
        </Trans>
      </p>
      <div className="mt-5 mx-auto max-w-md w-full space-y-3">
        <SearchInput
          label={t`Tìm theo tên`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t`Gõ tên của bạn trong gia phả…`}
        />
        {matches.length > 0 && (
          <ul className="rounded-md border bg-background divide-y overflow-hidden text-left">
            {matches.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelfM.mutate(p.id)}
                  disabled={setSelfM.isPending}
                  className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-soft disabled:opacity-50"
                >
                  <PersonAvatar gender={p.gender} photoUrl={null} size={40} />
                  <div className="min-w-0 flex-1 text-left">
                    <p className="font-medium truncate">{p.full_name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {p.gender === "M" ? t`Nam` : t`Nữ`}
                      {p.generation !== null &&
                        t` · Đời ${p.generation - clan.generation_offset}`}
                      {p.is_living && p.birth_date
                        ? t` · sinh ${p.birth_date.slice(0, 4)}`
                        : !p.is_living && p.death_date
                          ? t` · đã mất ${p.death_date.slice(0, 4)}`
                          : ""}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {search.trim() && matches.length === 0 && (
          <p className="text-sm text-muted-foreground text-center">
            {t`Không có ai khớp tên này.`}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Lineage view ────────────────────────────────────────────────

interface TreeShape {
  persons: Array<{
    id: string;
    full_name: string;
    gender: "M" | "F";
    is_living: boolean;
    is_root: boolean;
    role?: string | null;
    generation: number | null;
    birth_family_id: string | null;
    birth_date: string | null;
    death_date: string | null;
    photo_path: string | null;
  }>;
  families: Array<{
    id: string;
    husband_id: string | null;
    wife_id: string | null;
  }>;
}

// ─── family-chart bootstrap types ────────────────────────────────
// Mirrors the minimal subset of family-chart we use here. Same shape
// as Tree.tsx — the lineage view is just a filtered slice through
// the same renderer.

interface F3Chart {
  setCardYSpacing: (n: number) => F3Chart;
  setCardXSpacing: (n: number) => F3Chart;
  setOrientationVertical?: () => F3Chart;
  setTransitionTime: (n: number) => F3Chart;
  setSingleParentEmptyCard: (b: boolean) => F3Chart;
  updateTree: (opts: { initial?: boolean; tree_position?: "fit" }) => void;
  updateMainId?: (id: string) => void;
  setCardSvg?: () => F3Card;
}
interface F3Card {
  setCardDisplay: (lines: (CardDisplayFn | string | string[])[]) => F3Card;
  setCardDim: (dim: {
    w?: number;
    h?: number;
    img_w?: number;
    img_h?: number;
    img_x?: number;
    img_y?: number;
    text_x?: number;
    text_y?: number;
  }) => F3Card;
  setOnCardUpdate: (fn: OnCardUpdateFn) => F3Card;
}
type OnCardUpdateFn = (this: SVGGElement, d: { data?: DatumNode }) => void;
interface DatumNode {
  id?: string;
  data?: Record<string, unknown>;
}
type CardDisplayFn = (d: DatumNode) => string;

let f3Module: typeof import("family-chart") | null = null;
async function loadF3(): Promise<typeof import("family-chart")> {
  if (!f3Module) f3Module = await import("family-chart");
  return f3Module;
}

function LineageView({
  clanId,
  userId,
  selfPersonId,
  tree,
  verified,
  backdrop,
  shareActions,
  isPhone,
  mobileGuide,
}: {
  clanId: string;
  userId: string;
  selfPersonId: string;
  tree: TreeShape;
  verified: boolean;
  backdrop: Backdrop;
  shareActions?: ReactNode;
  isPhone?: boolean;
  mobileGuide?: ReactNode;
}) {
  const { clan } = useClanContext();
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<F3Chart | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsButtonRef = useRef<HTMLButtonElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const fullscreenButtonRef = useRef<HTMLButtonElement>(null);
  const previousFullscreen = useRef(fullscreen);
  useLayoutEffect(() => {
    if (previousFullscreen.current !== fullscreen) {
      previousFullscreen.current = fullscreen;
      fullscreenButtonRef.current?.focus({ preventScroll: true });
    }
  }, [fullscreen]);
  useEffect(() => {
    if (!fullscreen) return;
    const release = lockBodyScroll();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setFullscreen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      release();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreen]);

  // Per-child override keyed by the child's id. The toggle for "Đời N"
  // controls how the walk UP from displaySteps[i+1] (the child closer
  // to self) proceeds — so the key stored here is that child's id.
  const [choices, setChoices] = useState<Record<string, LineageVia>>({});

  const lineage = useMemo(
    () => traceLineage(tree.persons, tree.families, selfPersonId, choices),
    [tree, selfPersonId, choices],
  );


  // Batch-resolve signed URLs for every uploaded photo on the lineage
  // chain. Keyed by sorted paths so re-renders share the cache.
  const lineagePhotoPaths = useMemo(
    () =>
      [
        ...new Set(
          lineage.steps
            .map((s) => s.person.photo_path)
            .filter((p): p is string => !!p),
        ),
      ].sort(),
    [lineage],
  );
  const { data: photoUrls } = useQuery({
    queryKey: ["signed-photos-batch", clanId, "lineage", lineagePhotoPaths],
    queryFn: () => getSignedPhotoUrlMap(lineagePhotoPaths),
    enabled: lineagePhotoPaths.length > 0,
    staleTime: PHOTO_URL_STALE_MS,
  });

  // Build a filtered slice of (persons, families) representing only
  // the direct line: each step's person, and one synthetic family per
  // gap connecting child to chosen parent. Other rels (spouses,
  // siblings) are scrubbed so family-chart renders a clean chain.
  const f3Data = useMemo(() => {
    if (lineage.steps.length === 0) return null;
    const roles = new Map(tree.persons.map((person) => [person.id, person.role]));
    const persons = lineage.steps.map((s) => ({
      id: s.person.id,
      full_name: s.person.full_name,
      gender: s.person.gender,
      is_living: s.person.is_living,
      is_root: s.person.is_root,
      role: roles.get(s.person.id),
      generation: s.person.generation,
      birth_family_id: s.person.birth_family_id,
      birth_date: s.person.birth_date,
      death_date: s.person.death_date,
      branch_id: null as string | null,
      photo_path: s.person.photo_path,
    }));
    const families: Array<{
      id: string;
      husband_id: string | null;
      wife_id: string | null;
      spouse_order: number | null;
      created_at: string | null;
    }> = [];
    for (let i = 0; i < lineage.steps.length - 1; i++) {
      const child = lineage.steps[i].person;
      const parent = lineage.steps[i + 1];
      if (!child.birth_family_id) continue;
      families.push({
        id: child.birth_family_id,
        husband_id: parent.arrivedVia === "father" ? parent.person.id : null,
        wife_id: parent.arrivedVia === "mother" ? parent.person.id : null,
        // Single-chain lineage — no co-spouses to rank.
        spouse_order: null,
        created_at: null,
      });
    }
    return toFamilyChart(persons, families, photoUrls, readAvatarStyle());
  }, [lineage, photoUrls, tree.persons]);

  // Build / rebuild the chart whenever the filtered slice changes
  // (initial mount or choices toggled).
  useEffect(() => {
    if (!containerRef.current || !f3Data) return;
    let disposed = false;
    const node = containerRef.current;
    let resizeObserver: ResizeObserver | null = null;

    (async () => {
      const f3 = await loadF3();
      if (disposed) return;
      node.innerHTML = "";
      try {
        const built = (
          f3 as unknown as {
            createChart: (el: HTMLElement, data: unknown) => F3Chart;
          }
        ).createChart(node, f3Data);

        const card = (
          built as F3Chart & {
            setCardSvg?: () => F3Card;
          }
        ).setCardSvg?.();

        const lifespan = (d: DatumNode): string => {
          const f = d.data ?? {};
          const b = (f["birthday"] as string) || "?";
          const isLiving = f["is_living"] !== false;
          const death = (f["death_year"] as string) || (isLiving ? "" : "?");
          return death ? `${b} - ${death}` : b;
        };

        const people = new Map(lineage.steps.map(({ person }) => [person.id, person]));
        const hasPhotos = lineage.steps.some(({ person }) => !!person.photo_path && photoUrls?.has(person.photo_path));
        const photoSpace = hasPhotos ? 54 : 0;
        const selfPerson = people.get(selfPersonId);
        const selfRole = f3Data.find((person) => person.id === selfPersonId)?.data.role;
        const selfBadgeSpace = selfPerson && !selfPerson.is_root && isPersonRole(selfRole) ? 24 : 0;
        const cardHeight = selfBadgeSpace + photoSpace + Math.max(
          166,
          ...lineage.steps.map(({ person }) => 100 + tallNameLines(person.full_name).length * 22),
        );
        card
          ?.setCardDisplay([
            (d) => String((d as DatumNode).data?.["full name"] ?? ""),
            (d) => lifespan(d as DatumNode),
          ])
          .setCardDim({
            w: 108,
            h: cardHeight,
            text_x: 54,
            text_y: 43 + photoSpace,
            img_w: 50,
            img_h: 50,
            img_x: 29,
            img_y: 29,
          })
          .setOnCardUpdate(function (d) {
            const datum = d.data as DatumNode | undefined;
            const fields = datum?.data ?? {};
            const personId = datum?.id;
            const person = personId ? people.get(personId) : undefined;
            const surface = this.querySelector(".card-body > rect");
            surface?.classList.add("tree-card-surface");
            surface?.setAttribute("rx", "20");
            surface?.setAttribute("stroke", personId === selfPersonId ? "#7A2E2E" : "var(--tree-card-outline)");
            surface?.setAttribute("stroke-width", personId === selfPersonId ? "3" : "1");
            const hasPhoto = !!person?.photo_path && photoUrls?.has(person.photo_path);
            if (!hasPhoto) this.querySelector(".card_image")?.remove();
            const outline = this.querySelector<SVGRectElement>(".card-outline");
            outline?.setAttribute("rx", "20");
            outline?.setAttribute("ry", "20");
            if (outline && personId === selfPersonId) outline.style.stroke = "#7A2E2E";
            const [name, meta] = this.querySelectorAll<SVGTSpanElement>(".card-text text tspan");
            if (name && person) {
              const lines = tallNameLines(person.full_name);
              name.textContent = "";
              // dy có sẵn của thư viện sẽ đẩy riêng dòng đầu xuống, đè lên dòng hai.
              name.removeAttribute("dy");
              name.setAttribute("text-anchor", "middle");
              name.setAttribute("font-weight", "700");
              lines.forEach((word, index) => {
                const line = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
                line.textContent = word;
                line.setAttribute("x", "0");
                line.setAttribute("y", String(4 + index * 22 - (hasPhoto ? 0 : photoSpace / 2)));
                // CSS coi tspan thứ 2 trong .card-text là dòng năm (nhỏ, mờ): trả lại kiểu tên.
                line.style.opacity = "1";
                line.style.fontWeight = "700";
                line.style.fill = "var(--tree-card-text)";
                name.appendChild(line);
                fitTspan(line, 94, 19);
              });
            }
            if (meta) {
              meta.removeAttribute("dy");
              meta.setAttribute("text-anchor", "middle");
              meta.setAttribute("x", "0");
              meta.setAttribute("y", String(cardHeight - 56 - photoSpace - selfBadgeSpace));
              fitTspan(meta, 94, 13.5);
            }
            // Chip vai trò chỉ dùng phần bên trái, chừa góc phải cho số đời.
            drawPersonRole(this, fields["role"], 80, true, false, person?.is_root === true);
            this.querySelector(".me-mark")?.remove();
            if (personId === selfPersonId && !person?.is_root) {
              const badge = document.createElementNS("http://www.w3.org/2000/svg", "g");
              badge.setAttribute("class", "me-mark");
              if (selfBadgeSpace) {
                badge.setAttribute("transform", `translate(32 ${cardHeight - 30})`);
              }
              badge.innerHTML = `
                <rect x="6" y="6" width="32" height="20" rx="10" fill="#C8962E" />
                <text x="22" y="20" text-anchor="middle"
                      style="fill:white;font-size:11px;font-weight:700">${t`Tôi`}</text>`;
              this.querySelector(".card-body")?.appendChild(badge);
            }
            const gen = fields["generation"];
            if (typeof gen === "number" && gen > 0) {
              this.querySelector(".gen-badge")?.remove();
              const badge = document.createElementNS("http://www.w3.org/2000/svg", "g");
              badge.setAttribute("class", "gen-badge");
              badge.setAttribute("aria-label", t`Đời ${gen - clan.generation_offset}`);
              badge.innerHTML = `
                <rect x="78" y="6" width="24" height="20" rx="10" fill="#7A2E2E" />
                <text x="90" y="20" text-anchor="middle"
                      fill="#FFFFFF" font-size="12" font-weight="700">
                  ${gen - clan.generation_offset}
                </text>`;
              this.querySelector(".card-body")?.appendChild(badge);
            }
            // Make each card clickable → person detail. No edit/add
            // affordances here; lineage is a read-only navigator.
            if (personId) {
              this.style.cursor = "pointer";
              this.onclick = () => {
                window.location.href = `/clans/${clanId}/people/${personId}`;
              };
            }
          });

        built.setTransitionTime(200);
        built.setOrientationVertical?.();
        built.setCardXSpacing(130).setCardYSpacing(cardHeight + 24);
        // Suppress the "ghost" empty card slot family-chart draws when
        // only one parent is on a family — our synthetic families have
        // exactly one parent each by design.
        built.setSingleParentEmptyCard(false);
        // Anchor on the self person so the camera sits at the bottom
        // and ancestors stack above.
        if (built.updateMainId) built.updateMainId(selfPersonId);

        await new Promise<void>((r) => requestAnimationFrame(() => r()));
        if (disposed) return;
        built.updateTree({ initial: true, tree_position: "fit" });
        chartRef.current = built;

        if (typeof ResizeObserver !== "undefined") {
          let last = node.getBoundingClientRect().width;
          resizeObserver = new ResizeObserver(() => {
            const next = node.getBoundingClientRect().width;
            if (Math.abs(next - last) < 1) return;
            last = next;
            chartRef.current?.updateTree({ initial: false });
          });
          resizeObserver.observe(node);
        }
      } catch (e) {
        console.error("lineage chart init failed", e);
      }
    })();

    return () => {
      disposed = true;
      chartRef.current = null;
      resizeObserver?.disconnect();
      node.innerHTML = "";
    };
  }, [f3Data, selfPersonId, clanId, clan.generation_offset, lineage, fullscreen, photoUrls]);

  // For the drawer fork selectors. lineage.steps order is [self, ...,
  // root]. A fork exists at step i (0 ≤ i < len-1) iff the child at
  // step i had both parents recorded. The toggle controls which
  // parent we walked up to → that's the arrivedVia of step i+1.
  const forks = lineage.steps
    .map((s, i) => ({ child: s.person, parentStep: lineage.steps[i + 1] }))
    .filter((f) => f.parentStep?.bothParentsAvailable === true);

  const self = tree.persons.find((p) => p.id === selfPersonId);
  const frame = (
    <div className={fullscreen ? "fixed inset-0 z-[60] overflow-hidden rounded-[24px] border bg-card" : TREE_FRAME_CLASS}>
      <TreeBackdrop backdrop={backdrop} framed />
      <div
        ref={containerRef}
        className="f3 relative h-full text-foreground"
        style={{
          "--male-color": "var(--tree-card-male)",
          "--female-color": "var(--tree-card-female)",
        } as React.CSSProperties}
        aria-label={t`Đường trực hệ (chỉ xem)`}
      />
      <F3MiniMap rootRef={containerRef} className={TREE_MINIMAP_POSITION} />
      <TreeControls
        fullscreen={fullscreen}
        fullscreenButtonRef={fullscreenButtonRef}
        onToggleFullscreen={() => setFullscreen((value) => !value)}
        miniMap
        onOverview={() => chartRef.current?.updateTree({ tree_position: "fit" })}
        onZoomIn={() => void zoomF3(containerRef.current, 1.3)}
        onZoomOut={() => void zoomF3(containerRef.current, 1 / 1.3)}
      />
      {!fullscreen && mobileGuide}
    </div>
  );

  return (
    <div className="space-y-2.5">
      <TreeToolbar actions={!isPhone && shareActions}>
        <SelfPersonField
          cachedVersion={clan.data_version}
          clanId={clanId}
          userId={userId}
          persons={tree.persons}
          value={selfPersonId}
          panel={{ open: optionsOpen, onClick: () => setOptionsOpen(true), ref: optionsButtonRef }}
        />
      </TreeToolbar>
      <FilterDrawer
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        anchorRef={optionsButtonRef}
        title={t`Tuỳ chọn trực hệ`}
        footer={self && (
          <KhoeButton
            clanId={clanId}
            clanName={clan.name}
            genOffset={clan.generation_offset}
            canCreateQr={effectiveRole(clan) !== null}
            person={self}
            size="default"
            className="min-h-11 rounded-full"
            shareIcon
          />
        )}
      >
        {forks.map(({ child, parentStep }) => {
          const current = choices[child.id] ?? (parentStep.arrivedVia === "mother" ? "maternal" : "paternal");
          return (
            <label key={child.id} className="relative flex min-h-[68px] items-center gap-3 rounded-2xl bg-card px-4 py-2 focus-within:ring-2 focus-within:ring-ring">
              <ArrowUp aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block text-muted-foreground">
                  {t`Đi lên theo`}
                  {(forks.length > 1 || child.id !== selfPersonId) && <> · {child.full_name}</>}
                </span>
                <span aria-hidden="true" className="block">
                  {current === "maternal"
                    ? t`Bên ngoại (theo mẹ)`
                    : t`Bên nội (theo cha)`}
                </span>
              </span>
              <IconUpDown aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
              <select
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                value={current}
                onChange={(event) => {
                  const via = event.target.value as LineageVia;
                  setChoices((prev) => ({ ...prev, [child.id]: via }));
                }}
              >
                <option value="paternal">{t`Bên nội (theo cha)`}</option>
                <option value="maternal">{t`Bên ngoại (theo mẹ)`}</option>
              </select>
            </label>
          );
        })}
        <MemoryRoomCtaButton clanId={clanId} />
        {isPhone && shareActions && <div className="flex justify-end gap-1.5">{shareActions}</div>}
      </FilterDrawer>
      <TreeStatus>
        <span>
          {lineage.steps.length === 1
            ? t`Chưa có thông tin tổ tiên trong gia phả.`
            : lineage.reachedRoot
              ? t`${lineage.steps.length} đời đến thuỷ tổ`
              : t`${lineage.steps.length} đời — chưa đến thuỷ tổ`}
          {" · "}
          {verified ? t`Admin đã xác nhận` : t`Chờ admin xác nhận`}
        </span>
      </TreeStatus>

      {lineage.steps.length === 1 && (
        <Alert>
          <AlertDescription>
            <Trans>
              <Trans>
                <Trans>
                  Người bạn chọn chưa có cha/mẹ trong gia phả. Khi admin bổ sung
                  thêm thế hệ trên, đường trực hệ sẽ tự kéo dài.
                </Trans>
              </Trans>
            </Trans>
          </AlertDescription>
        </Alert>
      )}

      <div>
        {fullscreen ? createPortal(frame, document.body) : frame}
      </div>
    </div>
  );
}
