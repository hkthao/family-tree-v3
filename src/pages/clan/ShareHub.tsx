import { ActionRow } from "@/components/form/ActionRow";
import { PanelActionBar } from "@/components/ui/form-actions";
import { OpenLinkButton } from "@/components/OpenLinkButton";
import { ClanOgPanel } from "@/components/ClanOgPanel";
import { t } from "@lingui/core/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";

import { useConfirm } from "@/components/ConfirmDialog";
import { FilterableSelect } from "@/components/FilterableSelect";
import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { SearchInput } from "@/components/SearchInput";
import { TextField } from "@/components/form/TextField";
import { RowMenu } from "@/components/ui/row-menu";
import { FormActions } from "@/components/ui/form-actions";
import { EmptyState } from "@/components/EmptyState";
import {
  IconCheck,
  IconClock,
  IconCopy,
  IconGrave,
  IconMail,
  IconPlus,
  IconQrCode,
  IconScroll,
  IconSearch,
  IconShare2,
  IconTrash,
  IconTree,
  IconUndo,
  IconUser,
  IconX,
  IconLink,
  IconCalendar,
  IconExternalLink,
} from "@/components/icons";
import { useHubEmbedded } from "@/components/hubEmbed";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Fab } from "@/components/Fab";
import { Button } from "@/components/ui/button";
import { isClanAdmin, useClanContext } from "@/hooks/useClanContext";
import { makeQrDataUrl } from "@/lib/cards/exportCard";
import { listHeritageItems } from "@/lib/queries/heritage";
import { createContributeLink, resumeContributeLink } from "@/lib/queries/community";
import { listRestingPlaces } from "@/lib/queries/restingPlaces";
import {
  endCardNow,
  extendCardExpiry,
  extendShareLinkExpiry,
  loadShareHub,
} from "@/lib/queries/share-hub";
import {
  createShareLink,
  shareLinkInput,
  deleteShareLink,
  revokeShareLink,
} from "@/lib/queries/share-links";
import { supabase } from "@/lib/supabase";
import {
  buildHubItems,
  daysUntil,
  filterHubItems,
  hubItemUrl,
  hubStats,
  hubStatus,
  HUB_KINDS,
  type HubItem,
  type HubKind,
  type HubStatus,
  type StatusFilter,
} from "@/lib/shareHub";
import { cn } from "@/lib/utils";

const KIND_LABEL = (k: HubKind): string =>
  ({
    tree: t`Link cây`,
    person: t`QR người`,
    grave: t`QR mộ`,
    heritage: t`QR di sản`,
    contribute: t`Mời góp`,
    card: t`Thiệp giới thiệu gia phả`,
  })[k];

function KindIcon({ kind, className }: { kind: HubKind; className?: string }) {
  const I = {
    tree: IconTree,
    person: IconUser,
    grave: IconGrave,
    heritage: IconScroll,
    contribute: IconMail,
    card: IconShare2,
  }[kind];
  return <I className={className} />;
}

function StatusChip({ status, days }: { status: HubStatus; days: number }) {
  const m: Record<HubStatus, { label: string; cls: string }> = {
    active: {
      label: t`Hoạt động`,
      cls: "border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300",
    },
    expiring: {
      label: t`Sắp hết hạn (${Math.max(days, 0)} ngày)`,
      cls: "border-amber-600 text-amber-700 dark:border-amber-400 dark:text-amber-300",
    },
    expired: {
      label: t`Đã hết hạn`,
      cls: "border-red-600 text-red-700 dark:border-red-400 dark:text-red-300",
    },
    revoked: {
      label: t`Đã thu hồi`,
      cls: "border-muted-foreground text-muted-foreground",
    },
  };
  const { label, cls } = m[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        cls,
      )}
    >
      {label}
    </span>
  );
}

/**
 * Trung tâm chia sẻ — `/clans/:id/chia-se` (nằm trong "Tất cả tính năng", chỉ quản trị viên). Gom mọi link / QR / thiệp khoe của
 * dòng họ; tạo, xem chi tiết, gia hạn, thu hồi, xoá đều trong ngăn kéo bên phải.
 */
export default function ShareHub({
  presetKind,
}: {
  /** Tab "Thiệp khoe" của mục Chia sẻ & Mã QR: khoá loại liên kết (không hiện ô chọn loại, không nút tạo link). */
  presetKind?: HubKind;
} = {}) {
  const { clan } = useClanContext();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const embedded = useHubEmbedded();
  const admin = isClanAdmin(clan);
  const [kind, setKind] = useState<HubKind | "all">(presetKind ?? "all");
  const [status, setStatus] = useState<StatusFilter>("active");
  const [search, setSearch] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const q = useQuery({
    queryKey: ["share-hub", clan.id],
    queryFn: () => loadShareHub(clan.id),
    enabled: admin,
  });
  const items = useMemo(
    () =>
      q.data
        ? buildHubItems(q.data.links, q.data.cards, q.data.names, {
            tree: t`Cây gia phả`,
            treeSub: t`Cả dòng họ · trang chủ`,
            person: t`Một người`,
            personSub: t`QR cá nhân`,
            place: t`Mộ phần`,
            placeSub: t`QR tại mộ`,
            item: t`Di sản`,
            heritageSub: t`QR di sản`,
            contribute: t`Mời góp`,
            contributeSub: t`Link mời góp`,
            cardSub: t`Thiệp giới thiệu gia phả`,
          })
        : [],
    [q.data],
  );
  const shown = useMemo(
    () => filterHubItems(items, { kind, status, search }),
    [items, kind, status, search],
  );
  const stats = useMemo(() => hubStats(items), [items]);
  const selected = items.find((i) => i.key === openKey) ?? null;
  const refresh = () =>
    qc.invalidateQueries({ queryKey: ["share-hub", clan.id] });
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  if (!admin) return <Navigate to={`/clans/${clan.id}`} replace />;

  async function copy(i: HubItem) {
    try {
      await navigator.clipboard.writeText(hubItemUrl(origin, i));
      toast.success(t`Đã sao chép liên kết.`);
    } catch {
      toast.error(t`Không sao chép được liên kết.`);
    }
  }
  async function remove(i: HubItem) {
    const ok = await confirm({
      title: t`Bạn có chắc muốn xoá link này vĩnh viễn?`,
      description: t`Link và mã QR đã in sẽ không mở được nữa, không khôi phục lại được.`,
      confirmLabel: t`Xoá`,
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteShareLink(i.id);
      setOpenKey(null);
      void refresh();
      toast.success(t`Đã xoá link`);
    } catch (e) {
      toast.error(t`Không xoá được`, { description: (e as Error).message });
    }
  }

  return (
    <div className="space-y-4">
      {!presetKind && (
        <div className="flex justify-end">
          <Fab onClick={() => setCreating(true)} label={t`Tạo liên kết mới`} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat
          label={t`Link đang hoạt động`}
          value={stats.active}
          sub={t`trên ${stats.total} link đã tạo`}
        />
        <Stat
          label={t`Lượt xem thiệp giới thiệu gia phả`}
          value={stats.cardViews}
          sub={t`tổng từ trước đến nay`}
        />
        <Stat
          label={t`Sắp hết hạn`}
          value={stats.expiring}
          sub={t`trong 7 ngày`}
        />
      </div>

      <ClanOgPanel clan={clan} />

      <div className={cn(!embedded && "border-b pb-1.5")}>
        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
          {!embedded && !presetKind && (
            <div
              role="tablist"
              aria-label={t`Loại liên kết`}
              className="flex max-w-full shrink-0 gap-4 overflow-x-auto"
            >
              {(["all", ...HUB_KINDS] as const).map((k) => (
                <button
                  key={k}
                  role="tab"
                  type="button"
                  aria-selected={kind === k}
                  onClick={() => setKind(k)}
                  className={cn(
                    "min-h-11 whitespace-nowrap border-b-2 px-1 text-sm",
                    kind === k
                      ? "border-primary font-semibold"
                      : "border-transparent text-muted-foreground",
                  )}
                >
                  {k === "all" ? t`Tất cả` : KIND_LABEL(k)}
                </button>
              ))}
            </div>
          )}
          <div className="min-w-[13rem] flex-1">
            <CollapsibleFilters
              title={t`Lọc liên kết`}
              activeCount={(kind !== "all" ? 1 : 0) + (status !== "active" ? 1 : 0)}
              search={(toggle) => (
                <SearchInput
                  label={t`Tìm theo tên`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t`Tìm theo tên…`}
                  rightSlot={toggle}
                />
              )}
            >
              <FormSection>
                {!presetKind && (
                  <SelectRow id="share-hub-kind" label={t`Loại liên kết`} value={kind} onChange={(e) => setKind(e.target.value as HubKind | "all")}>
                    <option value="all">{t`Tất cả`}</option>
                    {HUB_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL(k)}</option>)}
                  </SelectRow>
                )}
                <SelectRow id="share-hub-status" label={t`Trạng thái`} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
                  <option value="active">{t`Đang hoạt động`}</option>
                  <option value="ended">{t`Hết hạn / thu hồi`}</option>
                  <option value="all">{t`Tất cả trạng thái`}</option>
                </SelectRow>
              </FormSection>
            </CollapsibleFilters>
          </div>
        </div>
      </div>

      {q.isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}
      {q.isError && (
        <p className="text-destructive">{t`Không tải được danh sách chia sẻ.`}</p>
      )}
      {q.data && shown.length === 0 && (
        <EmptyState
          icon={<IconShare2 className="h-10 w-10" />}
          title={
            items.length === 0
              ? t`Chưa có liên kết nào`
              : t`Không có liên kết phù hợp`
          }
          description={
            items.length === 0
              ? t`Tạo link cây, mã QR cho một người, mộ phần, di sản hoặc link mời người thân cùng góp.`
              : t`Thử đổi loại hoặc trạng thái đang lọc.`
          }
          primary={
            items.length === 0 && !presetKind
              ? {
                  label: t`Tạo liên kết mới`,
                  onClick: () => setCreating(true),
                  icon: <IconPlus className="h-4 w-4" />,
                }
              : null
          }
        />
      )}
      {shown.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {shown.map((i) => {
            const st = hubStatus(i.expiresAt, i.revoked);
            return (
              <li
                key={i.key}
                className={cn(
                  "relative flex flex-wrap items-center gap-x-4 gap-y-2 py-3 pl-4 pr-16",
                  openKey === i.key && "bg-muted/50",
                )}
              >
                <div className="flex min-w-0 flex-[1_1_16rem] items-start gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenKey(i.key)}
                    className="flex min-h-11 min-w-0 flex-1 items-start gap-3 text-left"
                    aria-label={t`Mở chi tiết ${i.title}`}
                  >
                    <KindIcon
                      kind={i.kind}
                      className="h-5 w-5 shrink-0 text-accent"
                    />
                    <span className="min-w-0">
                      <span
                        className="block truncate font-semibold"
                        title={i.title}
                      >
                        {i.title}
                      </span>
                      {/* Dòng phụ chỉ là dấu gạch thì bỏ, nhưng cảnh báo tạm dừng luôn phải hiện. */}
                      {(() => {
                        const paused = i.paused && !i.revoked;
                        const sub = ["", "–", "—", "-"].includes(i.subtitle.trim()) ? "" : i.subtitle;
                        if (!paused && !sub) return null;
                        return (
                          <span className={cn("block text-sm text-muted-foreground", !paused && "truncate")}>
                            {paused && <span className="text-amber-700 dark:text-amber-400">{t`Tạm dừng — nhận quá nhiều`}</span>}
                            {paused && sub && " · "}
                            {sub}
                          </span>
                        );
                      })()}
                    </span>
                  </button>
                </div>
                <span className="w-20 text-sm text-muted-foreground">
                  {KIND_LABEL(i.kind)}
                </span>
                <span className="w-32">
                  <StatusChip status={st} days={daysUntil(i.expiresAt)} />
                </span>
                {i.views != null && <span className="w-16 text-sm text-muted-foreground" title={t`Lượt xem`}>{i.views}</span>}
                {/* Luôn sát mép phải, kể cả khi điện thoại xuống dòng. */}
                <div className="absolute inset-y-0 right-2 flex items-center">
                  <RowMenu
                    label={t`Thao tác với ${i.title}`}
                    actions={[
                      { label: t`Sao chép liên kết`, icon: <IconCopy />, onSelect: () => void copy(i) },
                      { label: t`Mở trong tab mới`, icon: <IconExternalLink />, href: hubItemUrl(origin, i) },
                      { label: t`Chi tiết và mã QR`, icon: <IconQrCode />, onSelect: () => setOpenKey(i.key) },
                    ]}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="on-bg text-sm text-muted-foreground">{t`Muốn đổi phần nào của dòng họ được hiện ra ngoài? Vào Cài đặt dòng họ › Trang dòng họ hiển thị gì.`}</p>

      <SidePanel
        open={!!selected}
        onClose={() => setOpenKey(null)}
        title={selected?.title ?? ""}
        subtitle={
          (selected
            ? `${KIND_LABEL(selected.kind)} · ${selected.subtitle}`
            : undefined) ?? t`Gửi cho người thân.`
        }
        guard={false}
      >
        {selected && (
          <Detail
            item={selected}
            origin={origin}
            onCopy={() => void copy(selected)}
            onChanged={() => void refresh()}
            onRemove={() => void remove(selected)}
          />
        )}
      </SidePanel>
      <SidePanel
        open={creating}
        onClose={() => setCreating(false)}
        title={t`Tạo liên kết mới`}
        subtitle={t`Chọn loại, đích và thời hạn`}
      >
        {creating && (
          <CreateForm
            clanId={clan.id}
            onCancel={() => setCreating(false)}
            onDone={(key) => {
              setCreating(false);
              void refresh().then(() => key && setOpenKey(key));
            }}
          />
        )}
      </SidePanel>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: number;
  sub: string;
}) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="clan-name text-2xl font-bold">{value}</div>
      <div className="text-sm text-muted-foreground">{sub}</div>
    </div>
  );
}

const EXTEND = [
  { d: 30, label: () => t`+1 tháng` },
  { d: 90, label: () => t`+3 tháng` },
  { d: 365, label: () => t`+1 năm` },
];

function Detail({
  item,
  origin,
  onCopy,
  onChanged,
  onRemove,
}: {
  item: HubItem;
  origin: string;
  onCopy: () => void;
  onChanged: () => void;
  onRemove: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const st = hubStatus(item.expiresAt, item.revoked);
  const url = hubItemUrl(origin, item);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void makeQrDataUrl(url).then((d) => live && setQr(d));
    return () => {
      live = false;
    };
  }, [url]);
  const canExtend =
    !item.revoked && (item.source === "link" || st !== "expired");

  const extend = useMutation({
    mutationFn: (days: number) =>
      item.source === "card"
        ? extendCardExpiry(item.id, item.expiresAt, days)
        : extendShareLinkExpiry(item.id, item.expiresAt, days),
    onSuccess: () => {
      onChanged();
      toast.success(t`Đã gia hạn`);
    },
    onError: (e) =>
      toast.error(t`Không gia hạn được`, { description: (e as Error).message }),
  });
  const end = useMutation({
    mutationFn: () =>
      item.source === "card" ? endCardNow(item.id) : revokeShareLink(item.id),
    onSuccess: () => {
      onChanged();
      toast.success(
        item.source === "card" ? t`Đã gỡ thiệp` : t`Đã thu hồi link`,
      );
    },
    onError: (e) =>
      toast.error(t`Không thực hiện được`, {
        description: (e as Error).message,
      }),
  });

  const resume = useMutation({
    mutationFn: () => resumeContributeLink(item.id),
    onSuccess: () => {
      onChanged();
      toast.success(t`Đã mở lại link`);
    },
    onError: (e) =>
      toast.error(t`Không mở lại được`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-4">
      {item.paused && !item.revoked && st !== "expired" && (
        <div className="space-y-2 rounded-lg border border-amber-600 px-3 py-2.5 text-sm">
          <p>{t`Link tự tạm dừng vì nhận quá nhiều trong 24 giờ. Xem đóng góp chờ duyệt trước khi mở lại.`}</p>
          <Button size="sm" variant="outline" className="px-3 text-sm" disabled={resume.isPending} onClick={() => resume.mutate()}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {t`Mở lại nhận đóng góp`}
          </Button>
        </div>
      )}
      <div className="flex items-center gap-4">
        <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-xl bg-white p-2">
          {qr ? (
            <img src={qr} alt={t`Mã QR`} className="h-full w-full" />
          ) : (
            <IconQrCode className="h-12 w-12 text-neutral-400" />
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <StatusChip status={st} days={daysUntil(item.expiresAt)} />
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <IconClock className="h-4 w-4 shrink-0" />
            {item.revoked
              ? t`Đã thu hồi`
              : `${t`Hết hạn`} ${new Date(item.expiresAt).toLocaleDateString()}`}
          </p>
          {item.views !== null && (
            <p className="text-sm text-muted-foreground">{t`${item.views} lượt xem`}</p>
          )}
          {qr && (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="px-3 text-sm"
            >
              <a href={qr} download={`qr-${item.token.slice(0, 8)}.png`}>
                <IconQrCode className="mr-1.5 h-4 w-4" />
                {t`Tải mã QR`}
              </a>
            </Button>
          )}
        </div>
      </div>

      <FormSection title={t`Đường dẫn`} icon={<IconLink />} subtitle={t`Link đang được chia sẻ.`} footer={scopeNote(item.kind)}>
        <div className="flex min-h-[52px] items-center gap-2 px-4 py-2">
          <code className="min-w-0 flex-1 truncate text-sm" title={url}>
            {url}
          </code>
          <Button size="icon-sm" variant="ghost" aria-label={t`Sao chép liên kết`} onClick={onCopy}>
            <IconCopy className="h-4 w-4" />
          </Button>
          <OpenLinkButton url={url} />
        </div>
      </FormSection>

      {canExtend && (
        <FormSection title={t`Gia hạn`} icon={<IconClock />} subtitle={t`Cho link dùng thêm thời gian.`} footer={item.source === "card" ? t`Thiệp giới thiệu gia phả tối đa 90 ngày kể từ lúc gia hạn.` : undefined}>
          {EXTEND.map((e) => (
            <ActionRow key={e.d} icon={<IconPlus />} label={e.label()} disabled={extend.isPending} onClick={() => extend.mutate(e.d)} />
          ))}
        </FormSection>
      )}

      <PanelActionBar>
        {item.source === "link" && (
          <Button variant="destructive-outline" onClick={onRemove}>
            <IconTrash className="mr-1.5 h-4 w-4" />
            {t`Xoá hẳn`}
          </Button>
        )}
        {!item.revoked && st !== "expired" && (
          <Button
            variant="outline"
            disabled={end.isPending}
            onClick={async () => {
              const ok = await confirm({
                title:
                  item.source === "card"
                    ? t`Gỡ thiệp này ngay?`
                    : t`Thu hồi link này?`,
                description: t`Người đang giữ link sẽ không mở được nữa.`,
                confirmLabel: item.source === "card" ? t`Gỡ` : t`Thu hồi`,
                destructive: true,
              });
              if (ok) end.mutate();
            }}
          >
            <IconUndo className="mr-1.5 h-4 w-4" />
            {item.source === "card" ? t`Gỡ thiệp` : t`Thu hồi`}
          </Button>
        )}
      </PanelActionBar>
    </div>
  );
}

function scopeNote(k: HubKind): string {
  switch (k) {
    case "tree":
      return t`Người mở link thấy cây gia phả và các mục dòng họ đã bật hiển thị; người còn sống luôn được ẩn.`;
    case "person":
      return t`Người mở link chỉ thấy hồ sơ của người này và người thân gần, không thấy phần còn lại của dòng họ.`;
    case "grave":
      return t`Người mở link chỉ thấy thông tin nơi an nghỉ này.`;
    case "heritage":
      return t`Người mở link chỉ thấy mục di sản này.`;
    case "contribute":
      return t`Người mở link có thể gửi ký ức, câu trả lời; mọi đóng góp chờ bạn duyệt.`;
    case "card":
      return t`Người mở link chỉ thấy tấm thiệp. Thiệp hết hạn sẽ tự được dọn.`;
  }
}

const TTLS = [
  { d: 30, label: () => t`1 tháng` },
  { d: 90, label: () => t`3 tháng` },
  { d: 365, label: () => t`1 năm` },
];
const CREATE_KINDS: Exclude<HubKind, "card">[] = [
  "tree",
  "person",
  "grave",
  "heritage",
  "contribute",
];

function CreateForm({
  clanId,
  onDone,
  onCancel,
}: {
  clanId: string;
  onDone: (key: string | null) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const [kind, setKind] = useState<Exclude<HubKind, "card">>("tree");
  const [ttl, setTtl] = useState(kind === "contribute" ? 30 : 365);
  const [target, setTarget] = useState<{ id: string; label: string } | null>(
    null,
  );
  const [label, setLabel] = useState("");
  const [search, setSearch] = useState("");

  const pick = (k: typeof kind) => {
    setKind(k);
    setTarget(null);
    setSearch("");
    setTtl(k === "contribute" ? 30 : k === "tree" ? 90 : 365);
  };
  const needTarget =
    kind === "person" || kind === "grave" || kind === "heritage";

  const options = useQuery({
    queryKey: ["share-hub-options", clanId, kind, search],
    enabled: needTarget,
    queryFn: async (): Promise<{ id: string; label: string }[]> => {
      const s = search.trim().toLowerCase();
      if (kind === "person") {
        let qy = supabase
          .from("persons")
          .select("id, full_name")
          .eq("clan_id", clanId)
          .is("deleted_at", null)
          .order("full_name")
          .limit(30);
        if (s) qy = qy.ilike("full_name", `%${s}%`);
        const { data, error } = await qy;
        if (error) throw new Error(error.message);
        return (data ?? []).map((p) => ({
          id: p.id as string,
          label: p.full_name as string,
        }));
      }
      if (kind === "grave")
        return (await listRestingPlaces(clanId, { search: s }))
          .filter((p) => !s || (p.name ?? "").toLowerCase().includes(s))
          .slice(0, 30)
          .map((p) => ({ id: p.id, label: p.name ?? "" }));
      return (await listHeritageItems(clanId, { search: s }))
        .filter((h) => !s || h.title.toLowerCase().includes(s))
        .slice(0, 30)
        .map((h) => ({ id: h.id, label: h.title }));
    },
  });

  const create = useMutation({
    mutationFn: async (): Promise<string> => {
      if (kind === "contribute")
        return `link:${(await createContributeLink({ clan_id: clanId, recipient_label: label, ttlDays: ttl })).id}`;
      const link = await createShareLink(
        shareLinkInput(
          clanId,
          kind === "tree" ? { kind: "tree" } : { kind, id: target!.id },
          ttl,
        ),
      );
      return `link:${link.id}`;
    },
    onSuccess: (key) => {
      toast.success(t`Đã tạo liên kết`);
      onDone(key);
    },
    onError: (e) =>
      toast.error(t`Không tạo được`, { description: (e as Error).message }),
  });

  const ttlOptions =
    kind === "contribute" ? TTLS.filter((x) => x.d <= 90) : TTLS;
  const targetLabel = kind === "person" ? t`Người` : kind === "grave" ? t`Mộ phần` : t`Di sản`;
  return (
    <div className="space-y-3">
      <FormSection>
        <FilterableSelect id="share-kind" variant="row" withinDialog required icon={<IconLink />}
          label={t`Loại liên kết`} filterLabel={t`Loại liên kết`} emptyLabel={t`Chọn loại`}
          value={kind} onChange={(v) => { if (v) pick(v as typeof kind); }}
          options={CREATE_KINDS.map((k) => ({ value: k, label: KIND_LABEL(k) }))} />
        <p className="field-row-hint">{scopeNote(kind)}</p>
        {needTarget && (
          <FilterableSelect id="share-target" variant="row" withinDialog required icon={<IconSearch />}
            label={targetLabel} filterLabel={targetLabel} emptyLabel={t`Chọn`} filterPlaceholder={t`Gõ để tìm…`}
            value={target?.id ?? ""} onQueryChange={setSearch}
            // Giữ mục đã chọn trong danh sách, không thì ô hiện trống khi từ khoá đổi.
            options={[...(target && !options.data?.some((o) => o.id === target.id) ? [target] : []), ...(options.data ?? [])].map((o) => ({ value: o.id, label: o.label }))}
            onChange={(id) => setTarget(options.data?.find((o) => o.id === id) ?? null)} />
        )}
        {kind === "contribute" && (
          <TextField id="share-recipient" label={t`Gửi cho ai (ghi chú riêng của bạn)`} icon={<IconUser />}
            value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t`Ví dụ: Cô Ba`} maxLength={60} />
        )}
        <SelectRow id="share-ttl" label={t`Thời hạn`} icon={<IconCalendar />} value={String(ttl)} onChange={(e) => setTtl(Number(e.target.value))}>
          {ttlOptions.map((x) => <option key={x.d} value={x.d}>{x.label()}</option>)}
        </SelectRow>
        <p className="field-row-hint">{t`QR in ra nên để dài; link gửi tạm thì chọn ngắn.`}</p>
      </FormSection>

      <FormActions>
        <Button type="button" variant="outline" onClick={onCancel}><IconX />{t`Huỷ`}</Button>
        <Button
          disabled={create.isPending || (needTarget && !target)}
          onClick={() => create.mutate()}
        >
          <IconCheck className="mr-1.5 h-4 w-4" />
          {create.isPending ? t`Đang tạo…` : t`Tạo liên kết`}
        </Button>
      </FormActions>
    </div>
  );
}
