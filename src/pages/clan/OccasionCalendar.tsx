import { OpenLinkButton } from "@/components/OpenLinkButton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { friendlyError } from "@/components/ErrorState";
import {
  IconCalendar,
  IconCheck,
  IconCopy,
  IconPencil,
  IconPlus,
} from "@/components/icons";
import { FabGroup } from "@/components/FabGroup";
import { SidePanel } from "@/components/SidePanel";
import { OccasionCreate } from "@/components/occasions/OccasionCreate";
import { OccasionItemForm } from "@/components/occasions/OccasionItemForm";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { FormActions } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import {
  canEditClan,
  effectiveRole,
  isClanAdmin,
  useClanContext,
} from "@/hooks/useClanContext";
import {
  CATEGORY_LABEL,
  dayChip,
  dayHeading,
  KIND_LABEL,
  REGION_LABEL,
  type ItemCategory,
} from "@/lib/occasions/templates";
import { updateClan } from "@/lib/queries/clan-update";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";
import {
  addOccasionItem,
  createOccasionPlan,
  deleteOccasionItem,
  deleteOccasionPlan,
  listOccasionItems,
  listOccasionPlans,
  occasionKeys,
  updateOccasionItem,
  updateOccasionPlan,
  type ItemInput,
  type OccasionItem,
  type OccasionPlan,
} from "@/lib/queries/occasions";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

const CAT_STYLE: Record<ItemCategory, string> = {
  cung: "bg-red-500/15 text-red-700 dark:text-red-300",
  nau: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  mua: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  don_dep: "bg-teal-500/15 text-teal-800 dark:text-teal-300",
  tham: "bg-violet-500/15 text-violet-800 dark:text-violet-300",
  kieng: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  khac: "bg-muted text-muted-foreground",
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Tab "Lịch" của mục Dịp lễ (artboard "Lịch Tết trong app"): danh sách lịch của họ; mỗi lịch gồm các việc theo ngày.
 * Admin / editor tạo từ mẫu, thêm / sửa / giao / xoá việc, bật chia sẻ công khai. Người được giao việc (hồ sơ gắn với tài khoản)
 * đánh dấu xong việc của mình; thành viên khác chỉ xem. Phân quyền kiểm tra ở máy chủ (RLS + trigger).
 */
export default function OccasionCalendar() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const isMember = effectiveRole(clan) !== null;
  const canEdit = canEditClan(clan);
  const isAdmin = isClanAdmin(clan);
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const [planId, setPlanId] = useState<string>("");
  // Ngăn kéo đang mở: tạo lịch từ mẫu · sửa thông tin lịch · thêm / sửa một việc (id; "new" = việc mới).
  type Panel =
    { k: "create" } | { k: "info" } | { k: "item"; id: string | "new" } | null;
  const [panel, setPanel] = useState<Panel>(null);
  const [offset, setOffset] = useState<number | null>(null);

  const plansQ = useQuery({
    queryKey: occasionKeys.plans(clan.id),
    queryFn: () => listOccasionPlans(clan.id),
    enabled: isMember,
  });
  const plans = plansQ.data ?? [];
  // Mặc định: lịch sắp tới gần nhất, không có thì lịch mới nhất.
  const defaultPlan = useMemo(() => {
    const today = todayIso();
    const upcoming = plans
      .filter((p) => p.anchor_date >= today)
      .sort((a, b) => a.anchor_date.localeCompare(b.anchor_date))[0];
    return upcoming ?? plans[0];
  }, [plans]);
  const plan: OccasionPlan | undefined =
    plans.find((p) => p.id === planId) ?? defaultPlan;

  const itemsQ = useQuery({
    queryKey: occasionKeys.items(plan?.id ?? ""),
    queryFn: () => listOccasionItems(plan!.id),
    enabled: !!plan,
  });
  const items = useMemo(() => itemsQ.data ?? [], [itemsQ.data]);

  const peopleQ = useQuery({
    queryKey: queryKeys.kinshipIndex(clan.id, userId),
    queryFn: () => getKinshipIndex(clan.id),
    enabled: !!userId && isMember,
    staleTime: 5 * 60_000,
  });
  const persons = peopleQ.data?.ordered ?? [];
  const nameOf = (id: string | null) =>
    id ? (peopleQ.data?.byId.get(id)?.full_name ?? "") : "";

  const selfQ = useQuery({
    queryKey: ["clan-self-person", clan.id, userId],
    enabled: !!userId && isMember,
    queryFn: async () => {
      const { data } = await supabase
        .from("clan_members")
        .select("self_person_id")
        .eq("clan_id", clan.id)
        .eq("user_id", userId)
        .maybeSingle();
      return (data?.self_person_id as string | null) ?? null;
    },
  });
  const selfPerson = selfQ.data ?? null;

  // Đổi lịch → chọn lại ngày mặc định.
  useEffect(() => {
    setOffset(null);
    setPanel(null);
  }, [plan?.id]);

  const offsets = useMemo(
    () => [...new Set(items.map((i) => i.offset_days))].sort((a, b) => a - b),
    [items],
  );
  const activeOffset = useMemo(() => {
    if (offset !== null && offsets.includes(offset)) return offset;
    if (!plan || offsets.length === 0) return offsets[0] ?? 0;
    const today = todayIso();
    const next = offsets.find((o) => addDaysIso(plan.anchor_date, o) >= today);
    return next ?? offsets[offsets.length - 1];
  }, [offset, offsets, plan]);
  const dayItems = items.filter((i) => i.offset_days === activeOffset);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: occasionKeys.plans(clan.id) });
    if (plan)
      void qc.invalidateQueries({ queryKey: occasionKeys.items(plan.id) });
  };
  const onErr = (e: unknown) =>
    toast.error(t`Không lưu được`, { description: friendlyError(e) });

  const createM = useMutation({
    mutationFn: (v: Parameters<typeof createOccasionPlan>[0]) =>
      createOccasionPlan(v),
    onSuccess: (id) => {
      setPanel(null);
      setPlanId(id);
      void qc.invalidateQueries({ queryKey: occasionKeys.plans(clan.id) });
      toast.success(t`Đã tạo lịch.`);
    },
    onError: onErr,
  });
  const toggleM = useMutation({
    mutationFn: (v: { id: string; done: boolean }) =>
      updateOccasionItem(v.id, { done: v.done }),
    onMutate: async (v) => {
      // Cập nhật ngay (optimistic) để tick mượt; lỗi thì hoàn tác.
      const key = occasionKeys.items(plan!.id);
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<OccasionItem[]>(key);
      qc.setQueryData<OccasionItem[]>(key, (old) =>
        old?.map((i) => (i.id === v.id ? { ...i, done: v.done } : i)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(occasionKeys.items(plan!.id), ctx.prev);
      onErr(e);
    },
    onSettled: refresh,
  });
  const saveItemM = useMutation({
    mutationFn: (v: { id: string | "new"; input: ItemInput }) =>
      v.id === "new"
        ? addOccasionItem(plan!, v.input)
        : updateOccasionItem(v.id, v.input),
    onSuccess: () => {
      setPanel(null);
      refresh();
    },
    onError: onErr,
  });
  const delItemM = useMutation({
    mutationFn: (id: string) => deleteOccasionItem(id),
    onSuccess: refresh,
    onError: onErr,
  });
  const planM = useMutation({
    mutationFn: (patch: Parameters<typeof updateOccasionPlan>[1]) =>
      updateOccasionPlan(plan!.id, patch),
    onSuccess: () => {
      setPanel(null);
      refresh();
    },
    onError: onErr,
  });
  const shareM = useMutation({
    mutationFn: async (on: boolean) => {
      await updateOccasionPlan(plan!.id, { public: on });
      // Bật chia sẻ lịch thì mục "Lịch dịp lễ" của trang chia sẻ cũng phải bật (cờ cấp dòng họ).
      if (on && !clan.share_sections.includes("occasions"))
        await updateClan(clan.id, {
          share_sections: [...clan.share_sections, "occasions"],
        });
    },
    onSuccess: () => {
      refresh();
      void qc.invalidateQueries({ queryKey: queryKeys.clan(clan.id, userId) });
    },
    onError: onErr,
  });

  if (!isMember)
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn cần là thành viên dòng họ để xem lịch dịp lễ.`}
      </p>
    );
  if (plansQ.isLoading)
    return <p className="text-muted-foreground">{t`Đang tải…`}</p>;
  if (plansQ.isError)
    return (
      <p className="text-sm text-destructive">
        {(plansQ.error as Error).message}
      </p>
    );

  const closePanel = () => setPanel(null);
  const itemPanel = panel?.k === "item" ? panel : null;
  const editingItem =
    itemPanel && itemPanel.id !== "new"
      ? items.find((i) => i.id === itemPanel.id)
      : undefined;
  const panelsEl = (
    <>
      <SidePanel
        open={panel?.k === "create"}
        title={t`Tạo lịch từ mẫu`}
        subtitle={t`Chọn dịp, chọn miền, bỏ tick việc không cần.`}
        onClose={closePanel}
        size="lg"
      >
        <OccasionCreate
          busy={createM.isPending}
          onCancel={closePanel}
          onCreate={(v) =>
            createM.mutate({
              clanId: clan.id,
              userId,
              kind: v.kind,
              region: v.region,
              anchorDate: v.anchorDate,
              title: v.title,
              includeIdx: v.includeIdx,
            })
          }
        />
      </SidePanel>
      {plan && (
        <>
          <SidePanel
            open={panel?.k === "info"}
            title={t`Sửa thông tin lịch`}
            subtitle={plan.title}
            onClose={closePanel}
          >
            <PlanInfoForm
              plan={plan}
              busy={planM.isPending}
              onSave={(patch) => planM.mutate(patch)}
              onDelete={async () => {
                const ok = await confirm({
                  title: t`Xoá lịch “${plan.title}”?`,
                  description: t`Toàn bộ việc trong lịch này sẽ bị xoá và không khôi phục được.`,
                  destructive: true,
                  confirmLabel: t`Xoá lịch`,
                });
                if (!ok) return;
                await deleteOccasionPlan(plan.id).catch(onErr);
                setPanel(null);
                setPlanId("");
                refresh();
              }}
              onCancel={closePanel}
            />
          </SidePanel>
          <SidePanel
            open={!!itemPanel}
            title={editingItem ? t`Sửa việc` : t`Thêm việc`}
            subtitle={plan.title}
            onClose={closePanel}
          >
            {itemPanel && (
              <OccasionItemForm
                key={itemPanel.id}
                anchor={plan.anchor_date}
                initial={editingItem}
                defaultOffset={editingItem?.offset_days ?? activeOffset}
                persons={persons}
                saving={saveItemM.isPending}
                onCancel={closePanel}
                onSave={(input) =>
                  saveItemM.mutate({ id: itemPanel.id, input })
                }
              />
            )}
          </SidePanel>
        </>
      )}
    </>
  );
  // Nút nổi (góc dưới phải): từ 2 hành động trở lên dùng nhóm nút nổi; hành động đầu là hành động chính.
  const fabEl = canEdit ? (
    <FabGroup
      label={t`Thêm`}
      actions={[
        ...(plan
          ? [
              {
                label: t`Thêm việc`,
                icon: <IconPlus />,
                onClick: () => setPanel({ k: "item", id: "new" }),
              },
            ]
          : []),
        {
          label: plan ? t`Tạo lịch mới` : t`Tạo lịch từ mẫu`,
          icon: <IconCalendar />,
          onClick: () => setPanel({ k: "create" }),
        },
        ...(plan
          ? [
              {
                label: t`Sửa thông tin lịch`,
                icon: <IconPencil />,
                onClick: () => setPanel({ k: "info" }),
              },
            ]
          : []),
      ]}
    />
  ) : null;

  if (!plan)
    return (
      <>
        <div className="space-y-3 rounded-lg border bg-card p-6 text-center">
          <p className="font-medium">{t`Chưa có lịch dịp lễ nào.`}</p>
          <p className="text-sm text-muted-foreground">
            {canEdit
              ? t`Tạo lịch từ mẫu có sẵn (Tết, giỗ, Vu Lan, Trung thu, Noel…): chọn dịp, chọn miền, bỏ tick việc không cần, rồi giao người lo.`
              : t`Khi quản trị dòng họ tạo lịch, các việc của cả họ sẽ hiện ở đây.`}
          </p>
        </div>
        {panelsEl}
        {fabEl}
      </>
    );

  const done = items.filter((i) => i.done).length;
  const mine = selfPerson
    ? items.filter((i) => i.assignee_person_id === selfPerson)
    : [];
  const mineDone = mine.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const publicUrl = `${window.location.origin}/xem/clans/${clan.id}/lich-dip-le`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {KIND_LABEL[plan.kind]}
            {plan.region ? ` · ${REGION_LABEL[plan.region]}` : ""}
          </div>
          <h2 className="clan-name mt-1 break-words text-2xl font-bold">
            {plan.title}
          </h2>
        </div>
      </div>

      {plans.length > 1 && (
        <div className="w-full max-w-xs">
          <Select
            value={plan.id}
            aria-label={t`Chọn lịch`}
            onChange={(e) => setPlanId(e.target.value)}
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
        </div>
      )}

      {offsets.length > 0 && (
        <div
          className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
          role="tablist"
        >
          {offsets.map((o) => (
            <button
              key={o}
              type="button"
              role="tab"
              aria-selected={o === activeOffset}
              onClick={() => setOffset(o)}
              className={cn(
                "min-h-10 shrink-0 snap-start rounded-full border px-4 text-sm font-medium",
                o === activeOffset
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:border-primary",
              )}
            >
              {dayChip(plan.kind, plan.anchor_date, o)}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-2">
          {itemsQ.isLoading && (
            <p className="text-muted-foreground">{t`Đang tải việc…`}</p>
          )}
          {!itemsQ.isLoading && offsets.length > 0 && (
            <div className="flex items-center gap-3 pt-1">
              <h3 className="clan-name text-lg font-semibold">
                {dayHeading(plan.kind, plan.anchor_date, activeOffset)}
              </h3>
              <div className="h-px flex-1 bg-gradient-to-r from-[hsl(var(--gold))] to-transparent" />
              <span className="text-xs text-muted-foreground">
                {t`${dayItems.length} việc`}
              </span>
            </div>
          )}
          {!itemsQ.isLoading && items.length === 0 && (
            <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
              {t`Lịch này chưa có việc nào.`}
            </p>
          )}
          {dayItems.map((it) => (
            <ItemCard
              key={it.id}
              item={it}
              assignee={nameOf(it.assignee_person_id)}
              canToggle={
                canEdit ||
                (!!selfPerson && it.assignee_person_id === selfPerson)
              }
              canEdit={canEdit}
              onToggle={() => toggleM.mutate({ id: it.id, done: !it.done })}
              onEdit={() => setPanel({ k: "item", id: it.id })}
              onDelete={async () => {
                const ok = await confirm({
                  title: t`Xoá việc “${it.title}”?`,
                  destructive: true,
                  confirmLabel: t`Xoá`,
                });
                if (ok) delItemM.mutate(it.id);
              }}
            />
          ))}
        </div>

        <aside className="space-y-3">
          <div className="rounded-xl border bg-card p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t`Tiến độ cả họ`}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="clan-name text-3xl font-bold">
                {done}/{items.length}
              </span>
              <span className="text-sm text-muted-foreground">
                {t`việc đã xong`}
              </span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-gradient-to-r from-[hsl(var(--gold))] to-primary"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t`Việc của tôi`}
            </div>
            {selfPerson ? (
              <p className="mt-2 text-sm">
                {mine.length === 0
                  ? t`Chưa có việc nào giao cho bạn.`
                  : t`${mine.length - mineDone} việc chưa xong · ${mineDone} đã xong`}
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {t`Liên kết tài khoản của bạn với hồ sơ trong gia phả (mục Thông tin của tôi) để nhận việc và đánh dấu xong.`}
              </p>
            )}
          </div>

          {isAdmin && (
            <div className="rounded-xl border bg-card p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t`Chia sẻ trang công khai`}
              </div>
              <div className="mt-2 flex items-start justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {t`Hiện lịch này trên trang chia sẻ của họ. Người xem chỉ xem, không sửa được; số điện thoại và ghi chú riêng không hiện.`}
                </p>
                <button
                  type="button"
                  role="switch"
                  aria-checked={plan.public}
                  aria-label={t`Chia sẻ trang công khai`}
                  disabled={shareM.isPending}
                  onClick={() => shareM.mutate(!plan.public)}
                  className={cn(
                    "relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors disabled:opacity-60",
                    plan.public ? "bg-primary" : "bg-muted",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-all",
                      plan.public ? "left-[23px]" : "left-[3px]",
                    )}
                  />
                </button>
              </div>
              {plan.public && (
                <>
                  {clan.visibility !== "public" && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t`Dòng họ đang ở chế độ riêng tư: chỉ người có link chia sẻ của họ mới thấy lịch.`}
                    </p>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3 w-full px-3 text-sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(publicUrl);
                        toast.success(t`Đã sao chép link.`);
                      } catch {
                        toast.error(t`Không sao chép được`);
                      }
                    }}
                  >
                    <IconCopy className="mr-1.5 h-4 w-4" />
                    {t`Sao chép link chia sẻ`}
                  </Button>
                  <OpenLinkButton url={publicUrl} className="mt-2 w-full px-3 text-sm">
                    {t`Mở link chia sẻ`}
                  </OpenLinkButton>
                </>
              )}
            </div>
          )}
        </aside>
      </div>
      {panelsEl}
      {fabEl}
    </div>
  );
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function ItemCard({
  item,
  assignee,
  canToggle,
  canEdit,
  onToggle,
  onEdit,
  onDelete,
}: {
  item: OccasionItem;
  assignee: string;
  canToggle: boolean;
  canEdit: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={cn(
        "flex gap-3 rounded-xl border bg-card p-3 sm:p-3.5",
        item.done && "opacity-70",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-label={t`Đánh dấu xong: ${item.title}`}
        disabled={!canToggle}
        onClick={onToggle}
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-[1.5px]",
          item.done
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/60",
          !canToggle && "cursor-not-allowed opacity-50",
        )}
      >
        {item.done && <IconCheck className="h-4 w-4" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <div className="text-xs font-semibold text-primary">
            {item.time_of_day ?? t`Cả ngày`}
          </div>
          <div
            className={cn(
              "text-xs",
              assignee || item.whole_clan
                ? "text-muted-foreground"
                : "font-semibold text-accent",
            )}
          >
            {item.whole_clan ? t`Cả họ` : assignee || t`Chưa giao`}
          </div>
        </div>
        <div
          className={cn(
            "break-words font-semibold",
            item.done && "line-through",
          )}
        >
          {item.title}
        </div>
        {item.note && (
          <p className="mt-0.5 break-words text-sm text-muted-foreground">
            {item.note}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
              CAT_STYLE[item.category],
            )}
          >
            {CATEGORY_LABEL[item.category]}
          </span>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={onEdit}
                className="rounded-md border px-2.5 py-1 text-xs font-semibold hover:border-primary"
              >
                {t`Sửa`}
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="rounded-md border border-destructive/40 px-2.5 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
              >
                {t`Xoá`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PlanInfoForm({
  plan,
  busy,
  onSave,
  onDelete,
  onCancel,
}: {
  plan: OccasionPlan;
  busy: boolean;
  onSave: (p: { title: string; anchor_date: string }) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(plan.title);
  const [anchor, setAnchor] = useState(plan.anchor_date);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="pi-title">{t`Tên lịch`}</Label>
        <Input
          id="pi-title"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pi-anchor">{t`Ngày chính`}</Label>
        <DatePicker
          id="pi-anchor"
          value={anchor}
          onChange={(iso) => iso && setAnchor(iso)}
        />
        <p className="text-xs text-muted-foreground">
          {t`Đổi ngày chính thì mọi việc dời theo (các việc tính lệch so với ngày này).`}
        </p>
      </div>
      <FormActions>
        <Button type="button" variant="destructive" onClick={onDelete}>
          {t`Xoá lịch`}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t`Huỷ`}
        </Button>
        <Button
          type="button"
          disabled={busy || !title.trim()}
          onClick={() => onSave({ title: title.trim(), anchor_date: anchor })}
        >
          {busy ? t`Đang lưu…` : t`Lưu`}
        </Button>
      </FormActions>
    </div>
  );
}
