import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { AvatarControl } from "@/components/AvatarControl";
import { AvatarCropDialog } from "@/components/AvatarCropDialog";
import { AvatarPresetDrawer } from "@/components/AvatarPresetDrawer";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/hooks/useAuth";
import { queryKeys } from "@/lib/queries/keys";
import { updatePerson } from "@/lib/queries/persons";
import { isPresetAvatar } from "@/lib/avatarPresets";
import {
  deletePersonPhoto,
  getSignedPhotoUrl,
  isExternalPhoto,
  uploadPersonPhoto,
  type UploadProgress,
} from "@/lib/photoUpload";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
// File-size cushion above which we warn the user that compression
// will take a while. iPhone 13+ photos are routinely 5–8MB; anything
// past this is usually a screenshot at full resolution or a downloaded
// raw, and the user benefits from knowing it won't be instant.
const LARGE_FILE_THRESHOLD = 8 * 1024 * 1024;

interface Props {
  clanId: string;
  personId: string;
  gender: "M" | "F";
  photoPath: string | null;
  /**
   * Called after photo_path changes (either upload-success or delete).
   * The parent should refresh the person query to pick up the new
   * path; we also invalidate the relevant query keys here.
   */
  onChange?: (newPath: string | null) => void;
  /** Chỉ xem: không kéo thả ảnh vào (nút đã được ẩn bởi nơi dùng). */
  readOnly?: boolean;
}

/**
 * Upload + delete control for a person's avatar. Client-side compresses
 * the image to ≤ 512px / ≤ 80 KB so a 1 GB project bucket fits
 * thousands of avatars.
 */
export function PhotoUploadField({
  clanId,
  personId,
  gender,
  photoPath,
  onChange,
  readOnly,
}: Props) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const [stats, setStats] = useState<{ bytes: number } | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [cropping, setCropping] = useState<File | null>(null);
  const [choosing, setChoosing] = useState(false);

  const { data: signedUrl } = useQuery({
    queryKey: ["signed-photo", personId, photoPath],
    queryFn: () => getSignedPhotoUrl(photoPath),
    enabled: !!photoPath,
    staleTime: 5 * 60 * 1000,
  });

  const uploadM = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > LARGE_FILE_THRESHOLD) {
        toast.info(t`File khá lớn — đang nén, có thể mất vài giây`, {
          description: `${Math.round(file.size / 1024 / 1024)} MB`,
        });
      }
      setProgress({ phase: "compress", percent: 0 });
      const res = await uploadPersonPhoto(clanId, personId, file, setProgress);
      await updatePerson(personId, { photo_path: res.path });
      return res;
    },
    onSuccess: async (res) => {
      setProgress(null);
      setStats({ bytes: res.bytes });
      await qc.invalidateQueries({
        queryKey: queryKeys.person(personId, userId),
      });
      await qc.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) && q.queryKey[0] === "signed-photo",
      });
      onChange?.(res.path);
      toast.success(t`Đã tải ảnh lên`, {
        description: t`${Math.round(res.bytes / 1024)} KB sau khi nén.`,
      });
    },
    onError: (e) => {
      setProgress(null);
      toast.error(t`Tải ảnh thất bại`, { description: (e as Error).message });
    },
  });

  const presetM = useMutation({
    mutationFn: async (url: string) => {
      await updatePerson(personId, { photo_path: url });
      // Đổi sang ảnh mẫu thì xoá file đã tải lên trước đó (link ngoài được bỏ qua).
      if (photoPath && !isExternalPhoto(photoPath))
        await deletePersonPhoto(photoPath);
      return url;
    },
    onSuccess: async (url) => {
      setStats(null);
      await qc.invalidateQueries({
        queryKey: queryKeys.person(personId, userId),
      });
      onChange?.(url);
      toast.success(t`Đã đổi ảnh đại diện`);
    },
    onError: (e) =>
      toast.error(t`Đổi ảnh thất bại`, { description: (e as Error).message }),
  });

  const deleteM = useMutation({
    mutationFn: async () => {
      if (photoPath) await deletePersonPhoto(photoPath);
      await updatePerson(personId, { photo_path: null });
    },
    onSuccess: async () => {
      setStats(null);
      await qc.invalidateQueries({
        queryKey: queryKeys.person(personId, userId),
      });
      onChange?.(null);
      toast.success(t`Đã xoá ảnh`);
    },
    onError: (e) =>
      toast.error(t`Xoá ảnh thất bại`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-3 text-center">
      {cropping && (
        <AvatarCropDialog
          file={cropping}
          onCancel={() => setCropping(null)}
          onConfirm={(f) => {
            setCropping(null);
            uploadM.mutate(f);
          }}
          onUnreadable={(f) => {
            setCropping(null);
            toast.info(
              t`Không xem trước được ảnh này nên chưa căn được, đã dùng ảnh gốc`,
              {
                description: t`Ảnh HEIC hoặc định dạng lạ: hãy đổi sang JPG/PNG rồi tải lại nếu muốn căn.`,
              },
            );
            uploadM.mutate(f);
          }}
        />
      )}
      <AvatarPresetDrawer
        open={choosing}
        gender={gender}
        current={photoPath}
        onClose={() => setChoosing(false)}
        onSelect={async (url) => {
          setChoosing(false);
          if (url === photoPath) return;
          if (photoPath && !isExternalPhoto(photoPath)) {
            const ok = await confirm({
              title: t`Bạn có chắc muốn thay ảnh đã tải lên bằng ảnh mẫu?`,
              description: t`Ảnh đã tải lên sẽ bị xoá.`,
              confirmLabel: t`Thay ảnh`,
              destructive: true,
            });
            if (!ok) return;
          }
          presetM.mutate(url);
        }}
      />
      <AvatarControl
        readOnly={readOnly}
        gender={gender}
        imageUrl={photoPath ? (signedUrl ?? null) : null}
        hasPhoto={!!photoPath}
        uploading={uploadM.isPending || presetM.isPending}
        onPreset={() => setChoosing(true)}
        uploadLabel={
          uploadM.isPending
            ? progress?.phase === "upload"
              ? t`Đang tải lên…`
              : t`Đang nén ảnh…`
            : photoPath
              ? t`Đổi ảnh`
              : t`Tải ảnh lên`
        }
        deleting={deleteM.isPending}
        onPick={setCropping}
        onEdit={
          isPresetAvatar(photoPath)
            ? undefined
            : async () => {
                if (!signedUrl) return;
                try {
                  const blob = await (await fetch(signedUrl)).blob();
                  setCropping(
                    new File([blob], "avatar.jpg", {
                      type: blob.type || "image/jpeg",
                    }),
                  );
                } catch {
                  toast.error(t`Không mở được ảnh để chỉnh`);
                }
              }
        }
        onDelete={async () => {
          const ok = await confirm({
            title: t`Bạn có chắc muốn xoá ảnh của người này?`,
            confirmLabel: t`Xoá`,
            destructive: true,
          });
          if (ok) deleteM.mutate();
        }}
      />
      {progress && (
        <div className="space-y-1">
          <div className="mx-auto h-1.5 w-full max-w-xs rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary transition-[width] duration-150"
              style={{ width: `${Math.round(progress.percent)}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {progress.phase === "compress"
              ? t`Đang nén ảnh… ${Math.round(progress.percent)}%`
              : t`Đang tải lên server…`}
          </p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {t`Cắt vuông 512×512 · JPG, PNG, WebP, HEIC`}
      </p>
      {stats && (
        <p className="text-xs text-muted-foreground">
          <Trans>Đã tải lên — {Math.round(stats.bytes / 1024)} KB.</Trans>
        </p>
      )}
      {uploadM.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {(uploadM.error as Error).message}
          </AlertDescription>
        </Alert>
      )}
      {deleteM.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {(deleteM.error as Error).message}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
