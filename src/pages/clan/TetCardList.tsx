import { FilterGroup } from "@/components/form/FilterGroup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FabGroup } from "@/components/FabGroup";
import {
  IconClock,
  IconCopy,
  IconPencil,
  IconList,
  IconSparkles,
  IconTrash,
  IconMoreHorizontal,
  IconExternalLink,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { useToast } from "@/components/Toast";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { useUrlPatch } from "@/hooks/useUrlState";
import { khoeNewPath } from "@/lib/cards/khoeSeed";
import { foldVi } from "@/lib/eventDetail";
import { endCardNow } from "@/lib/queries/share-hub";
import { supabase } from "@/lib/supabase";
import { daysLeft } from "@/pages/KhoeCard";

import { t } from "@lingui/core/macro";

interface SentRow {
  kind: "greeting" | "khoe";
  title: string | null;
  subtitle: string | null;
  id: string;
  token: string;
  image_path: string | null;
  to_name: string | null;
  from_name: string | null;
  message: string | null;
  view_count: number;
  expires_at: string;
  created_at: string;
}

type Status = "" | "active" | "expired";
type KindFilter = "" | "greeting" | "khoe";
type Sort = "new" | "old" | "views";
const PAGE_SIZE = 12;

/**
 * Trang Thiệp (hub Thiệp, một trang như Danh bạ): thiệp chúc và thiệp khoe mình đã tạo (quản trị viên thấy cả thiệp khoe của dòng họ) trong một danh sách —
 * ô tìm kiếm, bộ lọc (loại thiệp, còn hạn / hết hạn, sắp xếp),
 * phân trang, dạng DÒNG (không phải thẻ, không ảnh nhỏ bên trái), nút nổi "Tạo thiệp" mở trang thiết kế riêng; mỗi thiệp có Sao chép link, Sửa, Xoá. Tìm / lọc / trang nằm ở URL.
 */
export default function TetCardList() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const isMember = effectiveRole(clan) !== null;

  const [sp] = useSearchParams();
  const patch = useUrlPatch();
  const urlQ = sp.get("q") ?? "";
  const status: Status =
    sp.get("st") === "active"
      ? "active"
      : sp.get("st") === "expired"
        ? "expired"
        : "";
  const isAdmin = clan.isPlatformAdmin || clan.myRole === "admin";
  const kindRaw = sp.get("kind");
  const kind: KindFilter =
    kindRaw === "khoe" ? "khoe" : kindRaw === "greeting" ? "greeting" : "";
  const sortRaw = sp.get("sort");
  const sort: Sort = sortRaw === "old" || sortRaw === "views" ? sortRaw : "new";
  const page = Math.max(1, Number(sp.get("page")) || 1);

  // Ô gõ giữ giá trị sống; chỉ giá trị đã chờ (debounce) mới ghi lên URL.
  const [search, setSearch] = useState(urlQ);
  useEffect(() => {
    const id = setTimeout(() => {
      if (search !== urlQ) patch({ q: search || null, page: null });
    }, 250);
    return () => clearTimeout(id);
  }, [search, urlQ, patch]);

  const listKey = ["tet-sent-cards", clan.id, user?.id, isAdmin];
  const q = useQuery({
    queryKey: listKey,
    enabled: !!user?.id && isMember,
    queryFn: async (): Promise<SentRow[]> => {
      const cols =
        "id, token, kind, title, subtitle, image_path, to_name, from_name, message, view_count, expires_at, created_at";
      const mine = await supabase
        .from("card_shares")
        .select(cols)
        .eq("clan_id", clan.id)
        .eq("created_by", user!.id)
        .eq("kind", "greeting")
        .order("created_at", { ascending: false })
        .limit(500);
      if (mine.error) throw new Error(mine.error.message);
      // Thiệp khoe: quản trị viên thấy của cả dòng họ, thành viên thường chỉ thấy thiệp mình đã tạo.
      let kq = supabase
        .from("card_shares")
        .select(cols)
        .eq("clan_id", clan.id)
        .eq("kind", "khoe");
      if (!isAdmin) kq = kq.eq("created_by", user!.id);
      const k = await kq.order("created_at", { ascending: false }).limit(500);
      if (k.error) throw new Error(k.error.message);
      const khoe = (k.data ?? []) as SentRow[];
      return [...((mine.data ?? []) as SentRow[]), ...khoe].sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
    },
  });

  const del = useMutation({
    mutationFn: async (row: SentRow) => {
      // Thiệp khoe: gỡ bằng cách cho hết hạn ngay (job dọn thiệp hết hạn xoá ảnh + dòng); thiệp chúc: xoá hẳn.
      if (row.kind === "khoe") return endCardNow(row.id);
      const { error } = await supabase
        .from("card_shares")
        .delete()
        .eq("id", row.id);
      if (error) throw new Error(error.message);
      // Ảnh là phần phụ: xoá không được (thiếu quyền…) thì cứ để job dọn thiệp hết hạn lo.
      if (row.image_path)
        await supabase.storage
          .from("card-shares")
          .remove([
            row.image_path,
            row.image_path.replace(/\.png$/, "-og.jpg"),
          ]);
    },
    onSuccess: () => {
      toast.success(t`Đã xoá thiệp.`);
      void qc.invalidateQueries({ queryKey: listKey });
    },
    onError: (e: Error) =>
      toast.error(t`Không xoá được thiệp`, { description: e.message }),
  });

  const rows = useMemo(() => {
    const needle = foldVi(urlQ.trim());
    let list = (q.data ?? []).filter((r) => {
      const expired = daysLeft(r.expires_at) <= 0;
      if (kind && r.kind !== kind) return false;
      if (status === "active" && expired) return false;
      if (status === "expired" && !expired) return false;
      if (!needle) return true;
      return foldVi(
        `${r.to_name ?? ""} ${r.from_name ?? ""} ${r.message ?? ""} ${r.title ?? ""} ${r.subtitle ?? ""}`,
      ).includes(needle);
    });
    if (sort === "old") list = [...list].reverse();
    if (sort === "views")
      list = [...list].sort((a, b) => b.view_count - a.view_count);
    return list;
  }, [q.data, urlQ, kind, status, sort]);

  if (!isMember)
    return (
      <p className="text-sm text-muted-foreground">{t`Bạn cần là thành viên dòng họ để xem thiệp.`}</p>
    );

  const newHref = `/clans/${clan.id}/thiep/new`;
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const cur = Math.min(page, totalPages);
  const pageRows = rows.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const activeCount =
    (kind ? 1 : 0) + (status ? 1 : 0) + (sort !== "new" ? 1 : 0);

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/khoe/${token}`,
      );
      toast.success(t`Đã sao chép link thiệp.`);
    } catch {
      toast.error(t`Không sao chép được`);
    }
  }
  async function remove(row: SentRow) {
    const khoe = row.kind === "khoe";
    const ok = await confirm({
      title: khoe ? t`Gỡ thiệp giới thiệu gia phả này?` : t`Xoá thiệp này?`,
      description: t`Link đã gửi sẽ không mở được nữa.`,
      confirmLabel: khoe ? t`Gỡ thiệp` : t`Xoá thiệp`,
      destructive: true,
    });
    if (ok) del.mutate(row);
  }

  // Menu ⋯ đóng khi chạm ra ngoài, bấm Esc hoặc chọn một mục.
  useEffect(() => {
    const close = (e: Event) => {
      for (const menu of document.querySelectorAll<HTMLDetailsElement>("details[data-row-menu][open]")) {
        const target = e.target as Element;
        const pickedItem = e.type === "click" && menu.contains(target) && !target.closest("summary");
        const outside = e.type === "pointerdown" && !menu.contains(target);
        const escape = e.type === "keydown" && (e as KeyboardEvent).key === "Escape";
        if (pickedItem || outside || escape) menu.open = false;
      }
    };
    const events = ["pointerdown", "click", "keydown"];
    for (const name of events) document.addEventListener(name, close);
    return () => {
      for (const name of events) document.removeEventListener(name, close);
    };
  }, []);

  return (
    <div className="space-y-4">
      <CollapsibleFilters
        onReset={() => patch({ kind: null, st: null, sort: null, page: null })}
        activeCount={activeCount}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm thiệp`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t`Tìm theo người nhận, người gửi, lời chúc…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <Select
            icon={<IconSparkles />}
            value={kind}
            onChange={(e) =>
              patch({ kind: e.target.value || null, page: null })
            }
            aria-label={t`Lọc theo loại thiệp`}
            className="w-full"
          >
            <option value="">{t`Tất cả loại thiệp`}</option>
            <option value="greeting">{t`Thiệp chúc`}</option>
            <option value="khoe">{t`Thiệp giới thiệu gia phả`}</option>
          </Select>
          <Select
            icon={<IconClock />}
            value={status}
            onChange={(e) => patch({ st: e.target.value || null, page: null })}
            aria-label={t`Lọc theo hạn link`}
            className="w-full"
          >
            <option value="">{t`Tất cả thiệp`}</option>
            <option value="active">{t`Còn hạn`}</option>
            <option value="expired">{t`Đã hết hạn`}</option>
          </Select>
          <Select
            icon={<IconList />}
            value={sort}
            onChange={(e) =>
              patch({
                sort: e.target.value === "new" ? null : e.target.value,
                page: null,
              })
            }
            aria-label={t`Sắp xếp`}
            className="w-full"
          >
            <option value="new">{t`Sắp: Mới nhất`}</option>
            <option value="old">{t`Sắp: Cũ nhất`}</option>
            <option value="views">{t`Sắp: Nhiều lượt mở`}</option>
          </Select>
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {q.isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}
      {q.isError && (
        <p className="text-sm text-destructive">{(q.error as Error).message}</p>
      )}

      {q.data && total === 0 && (
        <EmptyState
          icon={<IconSparkles className="h-12 w-12" />}
          title={
            q.data.length === 0
              ? t`Bạn chưa tạo thiệp nào`
              : t`Không có thiệp nào khớp`
          }
          description={
            q.data.length === 0
              ? t`Bấm “Tạo thiệp” để chọn người nhận, chỉnh lời chúc và mẫu, rồi sao chép link gửi qua Zalo, Facebook.`
              : t`Thử đổi từ khoá hoặc bỏ bớt bộ lọc.`
          }
          primary={
            q.data.length === 0
              ? { label: t`Tạo thiệp chúc`, to: newHref }
              : null
          }
        />
      )}

      {pageRows.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {pageRows.map((r) => {
            const left = daysLeft(r.expires_at);
            const expired = left <= 0;
            const khoe = r.kind === "khoe";
            const menuName = (khoe ? r.title : r.to_name) || t`thiệp`;
            const editHref = `/clans/${clan.id}/thiep/${r.id}/edit`;
            const head = (
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {khoe
                    ? (r.title ?? t`Thiệp giới thiệu gia phả`)
                    : r.to_name
                      ? t`Gửi ${r.to_name}`
                      : t`Thiệp chúc`}
                </p>
                {(khoe ? r.subtitle : r.message) && (
                  <p className="line-clamp-1 text-sm text-muted-foreground">
                    {khoe ? r.subtitle : r.message}
                  </p>
                )}
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                  {khoe && (
                    <span className="font-medium text-accent">{t`Thiệp giới thiệu gia phả`}</span>
                  )}
                  {!khoe && r.from_name && <span>{t`Từ ${r.from_name}`}</span>}
                  <span>
                    {new Date(r.created_at).toLocaleDateString("vi-VN")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <IconClock className="h-3.5 w-3.5" />
                    {expired ? t`Đã hết hạn` : t`Còn ${left} ngày`}
                  </span>
                  <span>{t`${r.view_count} lượt mở`}</span>
                </p>
              </div>
            );
            return (
              <li
                key={r.id}
                className="transition-colors hover:bg-soft sm:flex sm:items-center"
              >
                {khoe ? (
                  <div className="flex min-w-0 flex-1 items-start gap-3 p-3">
                    {head}
                  </div>
                ) : (
                  <Link
                    to={editHref}
                    className="flex min-w-0 flex-1 items-start gap-3 p-3"
                  >
                    {head}
                  </Link>
                )}
                <div className="relative flex shrink-0 items-center px-2">
                  <details className="group relative" data-row-menu>
                    <summary role="button" className="grid size-11 cursor-pointer list-none place-items-center rounded-full text-foreground hover:bg-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={t`Thao tác với ${menuName}`} title={t`Thao tác`}>
                      <IconMoreHorizontal className="size-5" />
                    </summary>
                    <div className="absolute right-0 top-full z-30 mt-1 min-w-48 overflow-hidden rounded-xl border bg-card p-1 shadow-xl">
                      <button type="button" disabled={expired} onClick={() => void copy(r.token)} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-soft disabled:opacity-50"><IconCopy className="size-4" />{t`Sao chép link`}</button>
                      <a href={`/khoe/${r.token}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-soft"><IconExternalLink className="size-4" />{t`Mở link`}</a>
                      {!khoe && <Link to={editHref} className="flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-soft"><IconPencil className="size-4" />{t`Sửa thiệp`}</Link>}
                      <button type="button" disabled={del.isPending} onClick={() => void remove(r)} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-primary hover:bg-del"><IconTrash className="size-4" />{khoe ? t`Gỡ thiệp` : t`Xoá thiệp`}</button>
                    </div>
                  </details>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {total > PAGE_SIZE && (
        <Pagination
          page={cur}
          totalPages={totalPages}
          total={total}
          pageSize={PAGE_SIZE}
          unit={t`thiệp`}
          onPageChange={(n) => patch({ page: n <= 1 ? null : String(n) })}
        />
      )}

      {/* Thêm = nút nổi (design-language), không nút "Thêm" ở thanh tìm kiếm. */}
      <FabGroup
        label={t`Tạo thiệp`}
        actions={[
          {
            label: t`Thiệp chúc`,
            icon: <IconSparkles />,
            to: newHref,
            testId: "new-greeting-card",
          },
          {
            label: t`Thiệp giới thiệu gia phả`,
            icon: <IconSparkles />,
            to: khoeNewPath(clan.id),
            testId: "new-khoe-card",
          },
        ]}
      />
    </div>
  );
}
