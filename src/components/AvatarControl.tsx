import { useRef, useState } from "react";

import { IconPencil, IconTrash, IconUpload } from "@/components/icons";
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
  onEdit: () => void;
  onDelete: () => void;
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
  onDelete,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hasFiles = (e: React.DragEvent) =>
    e.dataTransfer.types.includes("Files");
  return (
    <div
      className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-3 transition-colors ${
        dragging ? "border-primary bg-primary/5" : "border-transparent"
      }`}
      onDragOver={(e) => {
        if (uploading || !hasFiles(e)) return;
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
        if (uploading) return;
        const file = Array.from(e.dataTransfer.files).find((f) =>
          f.type.startsWith("image/"),
        );
        if (file) onPick(file);
      }}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          width={96}
          height={96}
          style={{ width: 96, height: 96 }}
          className="shrink-0 rounded-full object-cover object-top bg-muted"
        />
      ) : (
        <PersonAvatar gender={gender} size={96} />
      )}
      <p className="text-xs text-muted-foreground">
        {dragging
          ? t`Thả ảnh vào đây`
          : t`Kéo thả ảnh vào đây hoặc bấm nút tải lên`}
      </p>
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
      <div className="flex justify-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          title={uploadLabel}
          aria-label={uploadLabel}
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <IconUpload className="h-5 w-5" />
        </Button>
        {hasPhoto && imageUrl && (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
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
            title={deleting ? t`Đang xoá…` : t`Xoá ảnh`}
            aria-label={deleting ? t`Đang xoá…` : t`Xoá ảnh`}
            onClick={onDelete}
            disabled={deleting}
          >
            <IconTrash className="h-5 w-5" />
          </Button>
        )}
      </div>
    </div>
  );
}
