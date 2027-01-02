import { FormActions } from "@/components/ui/form-actions";
import { PageHeader } from "@/components/PageHeader";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { TextField } from "@/components/form/TextField";
import { FormSection } from "@/components/form/FormSection";
import { CheckRow } from "@/components/form/CheckRow";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { ViewModeSelect } from "@/components/ViewModeSelect";
import { Breadcrumb } from "@/components/Breadcrumb";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FilterDrawer } from "@/components/FilterDrawer";
import {
  IconPuzzle,
  IconCheck,
  IconGrid,
  IconLink,
  IconPencil,
  IconScroll,
  IconSliders,
  IconTrash,
  IconUnlock,
  IconUsers,
  IconPlus,
  IconX,
  IconEye,
  IconImage,
} from "@/components/icons";
import { MosaicBoard } from "@/components/mosaic/MosaicBoard";
import { MosaicFrame } from "@/components/mosaic/MosaicFrame";
import {
  MAX_SLOTS,
  normalizeSlots,
  type MosaicVariant,
} from "@/components/mosaic/jigsaw";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import { uploadMosaicPhoto } from "@/lib/photoUpload";
import {
  addMosaicTile,
  deleteMosaic,
  deleteMosaicTile,
  getMosaic,
  getMyAvatar,
  listMosaicTiles,
  moveMosaicTile,
  setMosaicDashboard,
  updateMosaic,
  updateMosaicTile,
  type Mosaic,
  type MosaicTile,
} from "@/lib/queries/mosaics";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
export default function MosaicDetail() {
  const { mosaicId = "" } = useParams();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();

  const [arrange, setArrange] = useState(false);
  // Kiểu hiển thị nhớ theo thiết bị: lưới gọn (mặc định) hoặc puzzle răng cưa.
  const [variant, setVariant] = useState<MosaicVariant>(() => {
    try {
      return localStorage.getItem("family-tree:mosaic-variant") === "puzzle"
        ? "puzzle"
        : "grid";
    } catch {
      return "grid";
    }
  });
  const pickVariant = (v: MosaicVariant) => {
    setVariant(v);
    try {
      localStorage.setItem("family-tree:mosaic-variant", v);
    } catch {
      /* bỏ qua */
    }
  };
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [showOpts, setShowOpts] = useState(false);
  const [selected, setSelected] = useState<MosaicTile | null>(null);

  useEffect(() => {
    if (searchParams.get("sua") !== "1") return;
    if (canEdit) setEditing(true);
    const next = new URLSearchParams(searchParams);
    next.delete("sua");
    setSearchParams(next, { replace: true });
  }, [canEdit, searchParams, setSearchParams]);

  const mosaicKey = ["mosaic", mosaicId];
  const tilesKey = ["mosaic-tiles", mosaicId, userId];
  const { data: mosaic, isLoading } = useQuery({
    queryKey: mosaicKey,
    queryFn: () => getMosaic(mosaicId),
    enabled: !!mosaicId,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const { data: tiles = [] } = useQuery({
    queryKey: tilesKey,
    queryFn: () => listMosaicTiles(mosaicId),
    enabled: !!mosaicId && !!userId,
    // Nội dung nhiều người cùng sửa: luôn tải mới khi mở (cache toàn cục giữ rất lâu).
    staleTime: 0,
    refetchOnMount: "always",
  });

  const mine = tiles.filter((t) => t.user_id === userId).length;
  const quota = mosaic ? mosaic.max_per_member : 1;
  const canAddMore =
    !!mosaic && (canEdit || (mosaic.status === "open" && mine < quota));
  const canMove = (t: MosaicTile) => canEdit || t.user_id === userId;
  const canMoveAny = canEdit || mine > 0;

  const refresh = () =>
    qc.invalidateQueries({ queryKey: ["mosaic-tiles", mosaicId] });

  // Kéo-thả: cập nhật lạc quan, lỗi thì hoàn lại.
  const moveM = useMutation({
    mutationFn: (v: { id: string; slot: number }) =>
      moveMosaicTile(v.id, v.slot),
    onMutate: async ({ id, slot }) => {
      await qc.cancelQueries({ queryKey: tilesKey });
      const prev = qc.getQueryData<MosaicTile[]>(tilesKey);
      if (prev) {
        const me = prev.find((t) => t.id === id);
        qc.setQueryData<MosaicTile[]>(
          tilesKey,
          prev.map((t) =>
            t.id === id
              ? { ...t, position: slot }
              : me && t.position === slot
                ? { ...t, position: me.position }
                : t,
          ),
        );
      }
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(tilesKey, ctx.prev);
      toast.error(t`Không di chuyển được mảnh`, {
        description: (e as Error).message,
      });
    },
    onSettled: refresh,
  });

  const toggleStatusM = useMutation({
    mutationFn: () =>
      updateMosaic(mosaicId, {
        status: mosaic!.status === "open" ? "closed" : "open",
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: mosaicKey }),
  });

  const deleteTileM = useMutation({
    mutationFn: (t: MosaicTile) => deleteMosaicTile(t),
    onSuccess: () => {
      setSelected(null);
      refresh();
      toast.success(t`Đã xoá mảnh`);
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  const hideTileM = useMutation({
    mutationFn: (t: MosaicTile) =>
      updateMosaicTile(t.id, {
        status: t.status === "hidden" ? "approved" : "hidden",
      }),
    onSuccess: () => {
      setSelected(null);
      refresh();
    },
  });

  if (isLoading) return <p className="text-muted-foreground">{t`Đang tải…`}</p>;
  if (!mosaic) {
    return (
      <EmptyState
        icon={<IconPuzzle className="h-10 w-10" />}
        title={t`Không tìm thấy bức ảnh`}
      />
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Ảnh ghép`, to: `/clans/${clan.id}/mosaics` },
          { label: mosaic.title },
        ]}
      />
      <PageHeader
        icon={<IconPuzzle />}
        title={mosaic.title}
        description={
          <>
            {t`${tiles.length}/${mosaic.slots} mảnh · mỗi người góp tối đa ${mosaic.max_per_member}` +
              (mosaic.status === "closed" ? t` · đã đóng` : "")}
            {mosaic.description && <span className="block text-foreground">{mosaic.description}</span>}
          </>
        }
      />

      {/* Một hàng gọn: Sắp xếp + icon Tuỳ chọn. Kiểu hiển thị và Sửa / Hoàn tất / Xoá nằm trong ngăn kéo Tuỳ chọn. */}
      <div className="grid grid-flow-col auto-cols-fr gap-2">
        {canMoveAny && tiles.length > 0 && (
          <Button
            className="min-h-12 text-base"
            variant={arrange ? "default" : "outline"}
            onClick={() => setArrange((v) => !v)}
          >
            {arrange ? (
              <IconCheck className="mr-1.5 h-4 w-4" />
            ) : (
              <IconGrid className="mr-1.5 h-4 w-4" />
            )}
            {arrange ? t`Xong` : t`Sắp xếp`}
          </Button>
        )}
        <Button
          variant="outline"
          className="min-h-12 gap-1.5 text-base"
          onClick={() => setShowOpts(true)}
          aria-haspopup="dialog"
          aria-expanded={showOpts}
          aria-label={t`Tuỳ chọn`}
          title={t`Tuỳ chọn`}
        >
          <IconSliders className="h-4 w-4" />
          {t`Tuỳ chọn`}
        </Button>
      </div>
      {!canEdit && mosaic.status === "open" && !canAddMore && (
        <p className="text-sm text-muted-foreground">
          <Trans>Bạn đã góp đủ {quota} mảnh.</Trans>
        </p>
      )}
      <FilterDrawer
        open={showOpts}
        onClose={() => setShowOpts(false)}
        title={t`Tuỳ chọn bức ảnh`} subtitle={t`Sửa, chia sẻ, tải về.`}
        presentation="popover"
        // Quản lý bức ảnh: thanh nút đáy chia đều như ngăn kéo Danh bạ (Xoá → Hoàn tất → Sửa), không còn nút Xong.
        footer={
          canEdit ? (
            <>
              <Button
                variant="destructive-outline"
                onClick={async () => {
                  setShowOpts(false);
                  const ok = await confirm({
                    title: t`Bạn có chắc muốn xoá bức "${mosaic.title}"?`,
                    description: t`Toàn bộ mảnh trong bức sẽ bị xoá.`,
                    confirmLabel: t`Xoá`,
                    destructive: true,
                  });
                  if (!ok) return;
                  await deleteMosaic(mosaicId);
                  qc.invalidateQueries({ queryKey: ["mosaics", clan.id] });
                  navigate(`/clans/${clan.id}/mosaics`);
                }}
              >
                <IconTrash className="mr-1.5 h-4 w-4" />
                {t`Xoá`}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowOpts(false);
                  toggleStatusM.mutate();
                }}
              >
                {mosaic.status === "open" ? (
                  <IconCheck className="mr-1.5 h-4 w-4" />
                ) : (
                  <IconUnlock className="mr-1.5 h-4 w-4" />
                )}
                {mosaic.status === "open" ? t`Hoàn tất` : t`Mở lại`}
              </Button>
              <Button
                onClick={() => {
                  setShowOpts(false);
                  setEditing(true);
                }}
              >
                <IconPencil className="mr-1.5 h-4 w-4" />
                {t`Sửa`}
              </Button>
            </>
          ) : undefined
        }
      >
        <ViewModeSelect
          label={t`Kiểu hiển thị`}
          value={variant}
          onChange={pickVariant}
          options={[
            { value: "grid", label: t`Lưới` },
            { value: "puzzle", label: t`Puzzle` },
          ]}
        />
      </FilterDrawer>

      {arrange && (
        <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
          <Trans>
            Kéo một mảnh thả vào ô khác để di chuyển{canEdit
              ? " (thả lên mảnh khác sẽ đổi chỗ)"
              : " (chỉ kéo được mảnh của bạn vào ô trống)"}.
          </Trans>
        </p>
      )}

      <MosaicFrame plain>
        <MosaicBoard
          seed={mosaic.id}
          variant={variant}
          cols={mosaic.cols}
          slots={mosaic.slots}
          tiles={tiles}
          arrange={arrange}
          canMove={canMove}
          canAdd={canAddMore}
          onSelect={setSelected}
          onAdd={() => setAdding(true)}
          onMove={(id, slot) => moveM.mutate({ id, slot })}
        />
      </MosaicFrame>

      <FilterDrawer
        open={editing}
        title={t`Sửa bức ảnh`}
        subtitle={mosaic.title}
        onClose={() => setEditing(false)}
        guard
        noFooter={!selected || !(canMove(selected) || canEdit)}
        footer={selected && <>
              {canMove(selected) && (
                <Button
                  variant="destructive-outline"
                 
                  onClick={async () => {
                    const ok = await confirm({
                      title: t`Bạn có chắc muốn xoá mảnh này?`,
                      description: t`Mảnh này sẽ bị gỡ khỏi bức ảnh.`,
                      confirmLabel: t`Xoá`,
                      destructive: true,
                    });
                    if (ok) deleteTileM.mutate(selected);
                  }}
                >
                  <IconTrash className="mr-1.5 h-4 w-4" />
                  {t`Xoá`}
                </Button>
              )}
              {canEdit && (
                <Button variant="outline" onClick={() => hideTileM.mutate(selected)}>
                  <IconEye className="mr-1.5 h-4 w-4" />
                  {selected.status === "hidden" ? t`Hiện mảnh` : t`Ẩn mảnh`}
                </Button>
              )}
        </>}
      >
        {editing && (
          <EditMosaicForm
            mosaic={mosaic}
            minSlots={tiles.reduce((m, t) => Math.max(m, t.position + 1), 4)}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              qc.invalidateQueries({ queryKey: mosaicKey });
              qc.invalidateQueries({ queryKey: ["mosaics", clan.id] });
              toast.success(t`Đã lưu bức ảnh`);
            }}
          />
        )}
      </FilterDrawer>

      <FilterDrawer
        open={adding}
        title={t`Thêm mảnh của tôi`}
        subtitle={mosaic.title}
        onClose={() => setAdding(false)}
        guard
        noFooter
      >
        {adding && (
          <AddTileForm
            clanId={clan.id}
            mosaicId={mosaicId}
            userId={userId}
            onCancel={() => setAdding(false)}
            onDone={() => {
              setAdding(false);
              refresh();
            }}
          />
        )}
      </FilterDrawer>

      <FilterDrawer
        open={!!selected}
        title={selected?.caption || t`Mảnh ghép`}
        subtitle={mosaic.title}
        onClose={() => setSelected(null)}
        noFooter
      >
        {selected && (
          <div className="space-y-3">
            {selected.url && (
              <img
                src={selected.url}
                alt={selected.caption ?? ""}
                className="w-full rounded-lg border"
              />
            )}
            {selected.status === "hidden" && (
              <p className="text-sm text-muted-foreground">
                {t`Mảnh này đang bị ẩn với người khác.`}
              </p>
            )}
          </div>
        )}
      </FilterDrawer>
    </div>
  );
}

function AddTileForm({
  clanId,
  mosaicId,
  userId,
  onCancel,
  onDone,
}: {
  clanId: string;
  mosaicId: string;
  userId: string;
  onCancel: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const { data: avatar } = useQuery({
    queryKey: ["mosaic-my-avatar", clanId, userId],
    queryFn: () => getMyAvatar(clanId, userId),
    enabled: !!userId,
    staleTime: 0,
  });
  // Mặc định lấy avatar của tôi (nếu có); người dùng vẫn đổi sang tải ảnh / dán link được.
  const [picked, setPicked] = useState<"avatar" | "file" | "url" | null>(null);
  const mode = picked ?? (avatar ? "avatar" : "file");
  const setMode = setPicked;
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [err, setErr] = useState("");

  const preview =
    mode === "avatar"
      ? (avatar?.url ?? "")
      : mode === "url"
        ? url.trim()
        : file
          ? URL.createObjectURL(file)
          : "";

  const saveM = useMutation({
    mutationFn: async () => {
      let path: string;
      let personId: string | null = null;
      if (mode === "avatar") {
        if (!avatar) throw new Error(t`Bạn chưa có ảnh avatar`);
        path = avatar.path;
        personId = avatar.personId;
      } else if (mode === "url") {
        const u = url.trim();
        if (!/^https:\/\/\S+$/i.test(u))
          throw new Error(t`Link ảnh phải bắt đầu bằng https://`);
        path = u;
      } else {
        if (!file) throw new Error(t`Chọn một ảnh`);
        path = (await uploadMosaicPhoto(clanId, userId, file)).path;
      }
      await addMosaicTile(mosaicId, {
        photo_path: path,
        caption:
          caption.trim() || (mode === "avatar" ? (avatar?.name ?? null) : null),
        person_id: personId,
      });
    },
    onSuccess: () => {
      toast.success(t`Đã thêm mảnh vào bức ảnh`);
      onDone();
    },
    onError: (e) => setErr((e as Error).message),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setErr("");
        saveM.mutate();
      }}
    >
      <FormSection>
        <div className="segment-row">
          <span aria-hidden="true" className="segment-row-icon"><IconImage /></span>
          <SegmentedRadio
            name="tile-source"
            label={t`Nguồn ảnh`}
            value={mode}
            onChange={setMode}
            options={[
              ...(avatar ? [["avatar", t`Avatar`] as const] : []),
              ["file", t`Tải ảnh lên`] as const,
              ["url", t`Dán link`] as const,
            ]}
          />
        </div>

      {preview && (
        <img src={preview} alt="" className="mx-auto aspect-square w-40 rounded-2xl border object-cover" />
      )}

      {mode === "avatar" && (
        <p className="field-row-hint">
          <Trans>Dùng ảnh đại diện của <strong>{avatar?.name}</strong> trên cây. Khi bạn đổi avatar, mảnh này tự đổi theo.</Trans>
        </p>
      )}
      {mode === "file" && (
        <>
          {!avatar && (
            <p className="field-row-hint">
              <Trans>Chọn vị trí của bạn trên cây và có ảnh avatar để dùng nó làm mảnh mặc định.</Trans>
            </p>
          )}
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border bg-card px-4 font-semibold focus-within:ring-2 focus-within:ring-ring">
            <IconImage className="size-5" />
            <span className="truncate">{file ? file.name : t`Chọn ảnh`}</span>
            <input id="tile-file" type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </>
      )}

        {mode === "url" && (
          <TextField
            id="tile-url"
            label={t`Link ảnh (https://…)`}
            icon={<IconLink />}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…/anh.jpg"
          />
        )}
        <TextField
          id="tile-caption"
          label={t`Chú thích (tuỳ chọn)`}
          icon={<IconPencil />}
          placeholder={mode === "avatar" && avatar ? t`Bỏ trống sẽ dùng tên: ${avatar.name}` : t`VD: Cả nhà ngày Tết 2026`}
          value={caption}
          maxLength={200}
          onChange={(e) => setCaption(e.target.value)}
        />
      {mode === "url" && (
        <p className="field-row-hint">{t`Ảnh giữ ở nơi khác; nếu chủ link xoá ảnh thì mảnh sẽ trống.`}</p>
      )}

      {err && <p className="field-row-hint text-destructive">{err}</p>}
      </FormSection>
      <FormActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          <IconX className="size-[18px]" />{t`Huỷ`}
        </Button>
        <Button type="submit" disabled={saveM.isPending}>
          <IconPlus className="size-[18px]" />{saveM.isPending ? t`Đang xử lý…` : t`Thêm`}
        </Button>
      </FormActions>
    </form>
  );
}

function EditMosaicForm({
  mosaic,
  minSlots,
  onCancel,
  onSaved,
}: {
  mosaic: Mosaic;
  /** Không cho thu nhỏ dưới ô của mảnh xa nhất đang có. */
  minSlots: number;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(mosaic.title);
  const [description, setDescription] = useState(mosaic.description ?? "");
  const [slots, setSlots] = useState(mosaic.slots);
  const [cols, setCols] = useState(mosaic.cols);
  const [perMember, setPerMember] = useState(mosaic.max_per_member);
  const [onDash, setOnDash] = useState(mosaic.show_on_dashboard);

  const clamp = (v: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, v));
  const saveM = useMutation({
    mutationFn: async () => {
      await updateMosaic(mosaic.id, {
        title: title.trim() || t`Ảnh đại gia đình`,
        description: description.trim() || null,
        // Số ô luôn tròn hàng theo số cột (không để hàng cuối thiếu mảnh).
        slots: normalizeSlots(
          clamp(slots, minSlots, MAX_SLOTS),
          clamp(cols, 3, 12),
        ),
        cols: clamp(cols, 3, 12),
        max_per_member: clamp(perMember, 1, 50),
      });
      if (onDash !== mosaic.show_on_dashboard) {
        await setMosaicDashboard(mosaic.clan_id, mosaic.id, onDash);
      }
    },
    onSuccess: onSaved,
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        saveM.mutate();
      }}
    >
      <FormSection>
        <TextField id="edit-title" label={t`Tên bức ảnh`} icon={<IconPuzzle />} placeholder={t`VD: Đại gia đình Tết 2027`} value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextAreaField id="edit-desc" label={t`Mô tả (tuỳ chọn)`} icon={<IconScroll />}>
          <textarea id="edit-desc" rows={2} placeholder={t`Vài dòng giới thiệu bức ảnh…`} value={description} onChange={(e) => setDescription(e.target.value)} />
        </TextAreaField>
        <TextField placeholder={t`Vd: 100`} id="edit-slots" label={t`Số mảnh`} icon={<IconGrid />} note={t`Tối thiểu ${minSlots} (đang có mảnh ở ô xa nhất).`} type="number" inputMode="numeric" min={minSlots} max={MAX_SLOTS} value={slots} onChange={(e) => setSlots(Number(e.target.value) || minSlots)} />
        <TextField placeholder={t`Vd: 10`} id="edit-cols" label={t`Số cột`} icon={<IconGrid />} type="number" inputMode="numeric" min={3} max={12} value={cols} onChange={(e) => setCols(Number(e.target.value) || 3)} />
        <TextField placeholder={t`Vd: 1`} id="edit-per" label={t`Mỗi người góp`} icon={<IconUsers />} type="number" inputMode="numeric" min={1} max={50} value={perMember} onChange={(e) => setPerMember(Number(e.target.value) || 1)} />
        <CheckRow icon={<IconGrid />} label={t`Hiển thị ở Tổng quan`} checked={onDash} onChange={(e) => setOnDash(e.target.checked)} />
      </FormSection>
      <FormActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          <IconX className="size-[18px]" />{t`Huỷ`}
        </Button>
        <Button type="submit" disabled={saveM.isPending}>
          <IconCheck className="size-[18px]" />{saveM.isPending ? t`Đang lưu…` : t`Lưu`}
        </Button>
      </FormActions>
    </form>
  );
}
