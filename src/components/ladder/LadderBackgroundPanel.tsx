import { CheckControl } from "@/components/ui/check-control";
import { t } from "@lingui/core/macro";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Chip } from "@/components/Chip";
import { useConfirm } from "@/components/ConfirmDialog";
import { FileDropzone } from "@/components/FileDropzone";
import {
  IconCheck,
  IconLayers,
  IconList,
  IconLock,
  IconMaximize,
  IconTag,
} from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Callout } from "@/components/ui/callout";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import { ViewEditActions } from "@/components/ui/view-edit-actions";
import {
  LADDER_BACKGROUND_SIZE,
  MAX_LADDER_POINTS,
  readLadderDraftPoints,
  type LadderKind,
  type StepPoints,
} from "@/lib/ladder/themeLayout";
import {
  deleteLadderBackground,
  LADDER_BACKGROUNDS_KEY,
  ladderImageUrl,
  ladderPointsToJson,
  prepareLadderImage,
  saveLadderBackground,
  uploadLadderImage,
  type LadderBackground,
} from "@/lib/queries/ladderBackgrounds";

import { StepPointActions, StepPointEditor } from "./StepPointEditor";

const kinds = ["doc", "ngang"] as const;
const extensions = [".jpg", ".jpeg", ".png", ".webp"] as const;
type ImageDraft = {
  file: File;
  webp: File;
  preview: string;
  uploaded?: string;
};

export function LadderBackgroundPanel({
  row,
  readOnly,
  close,
  onEdit,
  onCancel,
}: {
  row?: LadderBackground;
  readOnly: boolean;
  close: () => void;
  onEdit: () => void;
  onCancel: () => void;
}) {
  // Giữ phiên bản lúc mở form để kiểm tra xung đột khi danh sách tải lại.
  const [original] = useState(row);
  const [name, setName] = useState(row?.name_vi ?? "");
  const [english, setEnglish] = useState(row?.name_en ?? "");
  const [sort, setSort] = useState(String(row?.sort ?? 0));
  const [visible, setVisible] = useState(row?.visible ?? false);
  const [kind, setKind] = useState<LadderKind>("doc");
  const [points, setPoints] = useState<Record<LadderKind, StepPoints | null>>({
    doc: readLadderDraftPoints(row?.points_doc ?? null),
    ngang: readLadderDraftPoints(row?.points_ngang ?? null),
  });
  const [images, setImages] = useState<Partial<Record<LadderKind, ImageDraft>>>(
    {},
  );
  const previews = useRef<Partial<Record<LadderKind, string>>>({});
  const mounted = useRef(true);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [imageErrors, setImageErrors] = useState<
    Partial<Record<LadderKind, string>>
  >({});
  const generatedId = useRef<string | null>(null);
  const confirm = useConfirm();
  const toast = useToast();
  const qc = useQueryClient();

  useEffect(() => {
    mounted.current = true;
    const urls = previews.current;
    return () => {
      mounted.current = false;
      for (const url of Object.values(urls)) URL.revokeObjectURL(url);
    };
  }, []);

  const imageFor = (k: LadderKind) => {
    const path = original?.[`image_${k}`];
    return images[k]?.preview ?? (path ? ladderImageUrl(path) : undefined);
  };
  const bothImages = kinds.every((k) => !!imageFor(k));

  async function selectImage(k: LadderKind, file: File) {
    if (busy.current) return;
    busy.current = true;
    setPreparing(true);
    setImageErrors((prev) => ({ ...prev, [k]: undefined }));
    try {
      const webp = await prepareLadderImage(file, k);
      if (!mounted.current) return;
      const previous = previews.current[k];
      if (previous) URL.revokeObjectURL(previous);
      const preview = URL.createObjectURL(webp);
      previews.current[k] = preview;
      setImages((prev) => ({ ...prev, [k]: { file, webp, preview } }));
      setDirty(true);
    } catch (err) {
      if (mounted.current)
        setImageErrors((prev) => ({
          ...prev,
          [k]: err instanceof Error ? err.message : t`Không đọc được ảnh.`,
        }));
    } finally {
      busy.current = false;
      if (mounted.current) setPreparing(false);
    }
  }

  async function leave(next: () => void) {
    if (busy.current) return;
    if (
      dirty &&
      !(await confirm({
        title: t`Bạn có chắc muốn bỏ thay đổi chưa lưu?`,
        description: t`Những gì bạn vừa nhập sẽ mất.`,
        confirmLabel: t`Bỏ thay đổi`,
        cancelLabel: t`Tiếp tục nhập`,
        destructive: true,
      }))
    )
      return;
    next();
  }

  async function write(action: () => Promise<void>, success: string) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      await action();
      toast.success(success);
      if (mounted.current) close();
      void qc.invalidateQueries({ queryKey: LADDER_BACKGROUNDS_KEY });
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String(err.message)
          : t`Vui lòng thử lại.`;
      if (mounted.current) setError(message);
      void qc.invalidateQueries({ queryKey: LADDER_BACKGROUNDS_KEY });
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || !name.trim() || (visible && !bothImages)) return;
    await write(
      async () => {
        const id =
          original?.id ?? (generatedId.current ??= crypto.randomUUID());
        const paths = {
          doc: original?.image_doc ?? null,
          ngang: original?.image_ngang ?? null,
        };
        for (const k of kinds) {
          const pending = images[k];
          if (pending) {
            pending.uploaded ??= await uploadLadderImage(id, k, pending.webp);
            paths[k] = pending.uploaded;
          }
        }
        await saveLadderBackground(
          {
            id,
            name_vi: name.trim(),
            name_en: english.trim() || null,
            sort: Number(sort),
            visible,
            image_doc: paths.doc,
            image_ngang: paths.ngang,
            points_doc: ladderPointsToJson(points.doc),
            points_ngang: ladderPointsToJson(points.ngang),
          },
          original,
        );
      },
      t`Đã lưu hình nền.`,
    );
  }

  async function remove() {
    if (!original || original.builtin || busy.current) return;
    if (
      !(await confirm({
        title: t`Bạn có chắc muốn xoá hình nền “${original.name_vi}”?`,
        description: t`Người đang chọn hình này sẽ thấy hình Mặc định.`,
        confirmLabel: t`Xoá`,
        destructive: true,
      }))
    )
      return;
    await write(() => deleteLadderBackground(original), t`Đã xoá hình nền.`);
  }

  if (readOnly && original)
    return (
      <SidePanel
        open
        size="sm"
        guard={false}
        onClose={close}
        title={t`Xem hình nền`}
      >
        <div>
          <LadderBackgroundSummary row={original} />
          <ViewEditActions
            readOnly
            onEdit={onEdit}
            onCancel={onCancel}
            saving={false}
            canSave={false}
          />
        </div>
      </SidePanel>
    );

  const changePoints = (value: StepPoints) => {
    setDirty(true);
    setPoints((prev) => ({ ...prev, [kind]: value }));
  };

  return (
    <SidePanel
      open
      size="xl"
      guard={false}
      onClose={() => void leave(close)}
      title={original ? t`Sửa hình nền` : t`Thêm hình nền`}
    >
      <form
        onSubmit={save}
        onChange={(e) => {
          if (
            !readOnly &&
            e.target instanceof HTMLInputElement &&
            e.target.type !== "file"
          )
            setDirty(true);
        }}
        className="text-base"
      >
        <div className="pb-4">
          <StepPointEditor
            kind={kind}
            image={imageFor(kind)}
            value={points[kind]}
            readOnly={readOnly || saving}
            onChange={changePoints}
            side={
              <>
                <ReadOnlyFieldset readOnly={readOnly}>
                  <div className="space-y-2">
                    <Label
                      htmlFor="ladder-name-vi"
                      required
                    >{t`Tên hình tiếng Việt`}</Label>
                    <Input
                      id="ladder-name-vi"
                      icon={<IconTag />}
                      placeholder={t`Ví dụ: Đồng quê mùa gặt`}
                      value={name}
                      required
                      disabled={saving}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ladder-name-en">{t`Tên hình tiếng Anh (tuỳ chọn)`}</Label>
                    <Input
                      id="ladder-name-en"
                      placeholder={t`Ví dụ: Harvest season`}
                      icon={<IconTag />}
                      value={english}
                      disabled={saving}
                      onChange={(e) => setEnglish(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ladder-sort">{t`Thứ tự`}</Label>
                    <Input
                      id="ladder-sort"
                      icon={<IconList />}
                      type="number"
                      placeholder={t`Số nhỏ đứng trước`}
                      value={sort}
                      required
                      min={-2147483648}
                      max={2147483647}
                      step={1}
                      disabled={saving}
                      onChange={(e) => setSort(e.target.value)}
                    />
                  </div>
                  {readOnly ? (
                    <p>{visible ? t`Đang hiện` : t`Đang ẩn`}</p>
                  ) : (
                    <label className="flex min-h-11 items-center gap-3 font-medium">
                      <CheckControl
                        type="checkbox"
                        role="switch"
                        checked={visible}
                        disabled={saving}
                        onChange={(e) => setVisible(e.target.checked)}
                      />
                      {t`Hiện cho mọi người`}
                    </label>
                  )}
                  {original?.builtin && (
                    <p>{t`Hình có sẵn. Bạn có thể ẩn hình này.`}</p>
                  )}
                </ReadOnlyFieldset>
                {visible && !bothImages && (
                  <Callout tone="danger">{t`Cần cả ảnh dọc và ảnh ngang để hiện cho mọi người.`}</Callout>
                )}
                <label className="block space-y-2 font-medium">
                  <span>{t`Khổ ảnh`}</span>
                  <Select
                    icon={<IconMaximize />}
                    value={kind}
                    disabled={saving}
                    onChange={(e) => setKind(e.target.value as LadderKind)}
                  >
                    <option value="doc">{t`Bản dọc`}</option>
                    <option value="ngang">{t`Bản ngang`}</option>
                  </Select>
                </label>
              </>
            }
            below={
              <>
                {!readOnly && (
                  <div className="space-y-4">
                    {kinds.map((k) => {
                      const [w, h] = LADDER_BACKGROUND_SIZE[k];
                      return (
                        <div key={k} className="min-w-0 space-y-2">
                          <FileDropzone
                            extensions={extensions}
                            file={images[k]?.file ?? null}
                            disabled={saving || preparing}
                            onFileSelect={(file) => void selectImage(k, file)}
                            label={
                              k === "doc"
                                ? t`Ảnh dọc (${w} × ${h})`
                                : t`Ảnh ngang (${w} × ${h})`
                            }
                          />
                          {!images[k] && imageFor(k) && (
                            <p>{t`Đang dùng ảnh đã lưu.`}</p>
                          )}
                          {imageErrors[k] && (
                            <Callout tone="danger">{imageErrors[k]}</Callout>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {preparing && <p role="status">{t`Đang xử lý ảnh…`}</p>}
                {error && (
                  <Callout tone="danger">
                    {t`Không thể lưu thay đổi.`} {error}
                  </Callout>
                )}
              </>
            }
          />
        </div>
        <ViewEditActions
          readOnly={readOnly}
          onEdit={onEdit}
          onCancel={() => void leave(onCancel)}
          onDelete={
            original && !original.builtin ? () => void remove() : undefined
          }
          deleteDisabled={saving || preparing}
          saving={saving}
          canSave={!preparing && !!name.trim() && (!visible || bothImages)}
          saveLabel={original ? t`Lưu` : t`Thêm`}
          extra={
            imageFor(kind) && (
              <StepPointActions
                kind={kind}
                value={points[kind]}
                onChange={changePoints}
                disabled={saving}
              />
            )
          }
        />
      </form>
    </SidePanel>
  );
}

/** Màn chỉ xem: tên, trạng thái và hai ảnh cạnh nhau, không cần cuộn. */
function LadderBackgroundSummary({ row }: { row: LadderBackground }) {
  return (
    <div className="space-y-3 pb-4 text-base !flex-none">
      <div className="space-y-1">
        <p className="break-words text-lg font-semibold">{row.name_vi}</p>
        {row.name_en && (
          <p className="break-words text-muted-foreground">{row.name_en}</p>
        )}
        <div className="flex flex-wrap gap-1.5">
          <Chip
            tone={row.visible ? "success" : "warning"}
            icon={row.visible ? <IconCheck /> : <IconLock />}
          >
            {row.visible ? t`Đang hiện` : t`Đang ẩn`}
          </Chip>
          <Chip icon={<IconList />}>{t`Thứ tự ${row.sort}`}</Chip>
          {row.builtin && <Chip icon={<IconLayers />}>{t`Có sẵn`}</Chip>}
        </div>
      </div>
      {/* Bề rộng chia theo tỉ lệ ảnh nên hai ảnh cao bằng nhau. */}
      <div className="flex items-start gap-2">
        {kinds.map((k) => {
          const path = row[`image_${k}`];
          const data = readLadderDraftPoints(row[`points_${k}`]);
          const size = data?.size ?? LADDER_BACKGROUND_SIZE[k];
          const [w, h] = LADDER_BACKGROUND_SIZE[k];
          const count = data?.points.length ?? 0;
          return (
            <figure
              key={k}
              className="min-w-0 space-y-1"
              style={{ flex: `${w / h} 1 0%` }}
            >
              <div
                className="relative overflow-hidden rounded-lg border bg-muted"
                style={{ aspectRatio: `${w} / ${h}` }}
              >
                {path && (
                  <img
                    src={ladderImageUrl(path)}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
                {path &&
                  data?.points.map((p, i) => (
                    <span
                      key={i}
                      aria-hidden="true"
                      className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-red-600"
                      style={{
                        left: `${(p[0] / size[0]) * 100}%`,
                        top: `${(p[1] / size[1]) * 100}%`,
                      }}
                    />
                  ))}
              </div>
              <figcaption className="text-sm text-muted-foreground">
                {k === "doc" ? t`Bản dọc` : t`Bản ngang`} ·{" "}
                {path ? t`${count}/${MAX_LADDER_POINTS} chấm` : t`chưa có ảnh`}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
