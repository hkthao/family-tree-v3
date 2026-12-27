import { useRef, useState } from "react";

import { ImageLightbox } from "@/components/ImageLightbox";
import {
  IconPencil,
  IconTrash,
  IconUpload,
  IconUser,
} from "@/components/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";

import { t } from "@lingui/core/macro";

interface Props {
  gender: "M" | "F";
  /** URL ảnh đã ký; null → hiện avatar mặc định theo giới tính. */
  imageUrl: string | null;
  hasPhoto: boolean;
  uploading: boolean;
  uploadLabel: string;
  deleting: boolean;
  /** Người dùng chọn file mới (chưa căn/nén). */
  onPick: (file: File) => void;
  /** Căn lại ảnh hiện có (kéo, phóng to). */
  onEdit?: () => void;
  /** Mở bộ ảnh đại diện mẫu. */
  onPreset?: () => void;
  onDelete: () => void;
  /** Chỉ xem: không nhận kéo thả (vẫn bấm ảnh để xem lớn). */
  readOnly?: boolean;
}

/** Ảnh xem trước + các nút Tải/Đổi, Chỉnh ảnh, Xoá của ảnh đại diện. Chỉ hiển thị, không tự gọi API. */
export function AvatarControl({
  gender,
  imageUrl,
  hasPhoto,
  uploading,
  uploadLabel,
  deleting,
  onPick,
  onEdit,
  onPreset,
  onDelete,
  readOnly = false,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [viewing, setViewing] = useState(false);
  const hasFiles = (e: React.DragEvent) =>
    e.dataTransfer.types.includes("Files");
  return (
    <div
      className={`flex flex-col items-center gap-2.5 rounded-[18px] border-2 border-dashed p-4 text-center transition-colors ${
        dragging
          ? "border-primary bg-primary/5"
          : readOnly
            ? "border-transparent"
            : "border-muted-foreground bg-card"
      }`}
      onDragOver={(e) => {
        if (readOnly || uploading || !hasFiles(e)) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (readOnly || uploading) return;
        const file = Array.from(e.dataTransfer.files).find((f) =>
          f.type.startsWith("image/"),
        );
        if (file) onPick(file);
      }}
    >
      {imageUrl ? (
        <button
          type="button"
          onClick={() => setViewing(true)}
          title={t`Xem ảnh lớn`}
          aria-label={t`Xem ảnh lớn`}
          className="shrink-0 cursor-zoom-in rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <img
            src={imageUrl}
            alt=""
            width={96}
            height={96}
            style={{ width: 96, height: 96 }}
            className="rounded-full bg-muted object-cover object-top"
          />
        </button>
      ) : (
        <PersonAvatar gender={gender} size={96} />
      )}
      {!readOnly && (
        <>
          <strong className="text-base">{t`Ảnh đại diện`}</strong>
          <p className="text-[15px] text-muted-foreground">
            {dragging ? (
              t`Thả ảnh vào đây`
            ) : (
              <>
                <span className="hidden lg:inline">
                  {t`Kéo thả ảnh vào đây hoặc bấm nút tải lên`} ·{" "}
                </span>
                JPG, PNG, WebP, HEIC
              </>
            )}
          </p>
        </>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(file);
          e.target.value = "";
        }}
      />
      <div className={readOnly ? "hidden" : "flex justify-center gap-2"}>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="size-12 rounded-full"
          title={uploadLabel}
          aria-label={uploadLabel}
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <IconUpload className="h-5 w-5" />
        </Button>
        {onPreset && (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
          className="size-12 rounded-full"
            title={t`Chọn ảnh mẫu`}
            aria-label={t`Chọn ảnh mẫu`}
            disabled={uploading}
            onClick={onPreset}
          >
            <IconUser className="h-5 w-5" />
          </Button>
        )}
        {hasPhoto && imageUrl && onEdit && (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
          className="size-12 rounded-full"
            title={t`Chỉnh ảnh`}
            aria-label={t`Chỉnh ảnh`}
            disabled={uploading}
            onClick={onEdit}
          >
            <IconPencil className="h-5 w-5" />
          </Button>
        )}
        {hasPhoto && (
          <Button
            type="button"
            variant="destructive-outline"
            size="icon-sm"
          className="size-12 rounded-full"
            title={deleting ? t`Đang xoá…` : t`Xoá ảnh`}
            aria-label={deleting ? t`Đang xoá…` : t`Xoá ảnh`}
            onClick={onDelete}
            disabled={deleting}
          >
            <IconTrash className="h-5 w-5" />
          </Button>
        )}
      </div>
      {viewing && imageUrl && (
        <ImageLightbox
          images={[{ src: imageUrl }]}
          index={0}
          onIndexChange={() => {}}
          onClose={() => setViewing(false)}
        />
      )}
    </div>
  );
}
