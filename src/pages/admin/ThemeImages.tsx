import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { IconLink, IconTag, IconX } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { refreshThemes } from "@/lib/themes/runtime";
import {
  THEME_ASSET_KINDS,
  addThemeAsset,
  fetchImageFile,
  listThemeAssets,
  removeThemeAsset,
  themeAssetUrl,
  type ThemeAssetKind,
} from "@/lib/themes/assets";

import { t } from "@lingui/core/macro";

const kindLabel = (k: ThemeAssetKind) =>
  ({
    background: t`Hình nền`,
    hero: t`Ảnh bìa`,
    corner: t`Chân trang — ảnh góc trên phải`,
    footer: t`Chân trang — ảnh góc dưới trái`,
    divider: t`Vạch phân cách`,
  })[k];

/**
 * Hình của một chủ đề: xem, xoá, và thêm bằng cách dán liên kết hoặc tải tệp lên (có sẵn ảnh thì dùng).
 * Ảnh được nén WebP ≤ 500 KB; bắt buộc ghi nguồn và giấy phép. Lưu ngay, không chờ nút Lưu của form.
 */
export function ThemeImages({
  themeId,
  readOnly,
}: {
  themeId: string;
  readOnly: boolean;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<ThemeAssetKind>("background");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [credit, setCredit] = useState("");
  const [license, setLicense] = useState("");
  const [alt, setAlt] = useState("");

  const key = ["admin-theme-assets", themeId];
  const list = useQuery({
    queryKey: key,
    queryFn: () => listThemeAssets(themeId),
  });

  const add = useMutation({
    mutationFn: async () => {
      const f = file ?? (await fetchImageFile(url));
      await addThemeAsset({ themeId, kind, file: f, credit, license, alt });
    },
    onSuccess: () => {
      toast.success(t`Đã thêm hình`);
      setUrl("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["admin-themes"] });
      void refreshThemes();
    },
    onError: (e) =>
      toast.error(t`Không thêm được hình`, {
        description: (e as Error).message,
      }),
  });
  const del = useMutation({
    mutationFn: (a: NonNullable<typeof list.data>[number]) =>
      removeThemeAsset(themeId, a),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["admin-themes"] });
      void refreshThemes();
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  const hasSource = !!file || url.trim() !== "";
  const canAdd = hasSource && !add.isPending;

  return (
    <div className="space-y-4">
      {list.data?.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.data.map((a) => (
            <li key={a.id} className="space-y-1">
              <div
                className="relative aspect-video rounded-lg bg-muted bg-cover bg-center"
                style={{ backgroundImage: `url(${themeAssetUrl(a.path)})` }}
              >
                {!readOnly && (
                  <button
                    type="button"
                    data-edit-only
                    aria-label={t`Xoá hình`}
                    title={t`Xoá hình`}
                    disabled={del.isPending}
                    onClick={() => del.mutate(a)}
                    className="absolute right-1 top-1 inline-flex h-7 w-7 items-center justify-center rounded-md bg-background/90 text-destructive hover:bg-destructive/10"
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="text-xs font-medium">{kindLabel(a.kind)}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">
                {a.credit} · {a.license}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t`Chưa có hình nào.`}</p>
      )}

      <div data-edit-only className="space-y-3">
        <p className="font-medium">{t`Thêm hình`}</p>
        <div className="space-y-2">
          <Label htmlFor="ti-kind">{t`Dùng làm`}</Label>
          <Select
            id="ti-kind"
            icon={<IconTag />}
            value={kind}
            onChange={(e) => setKind(e.target.value as ThemeAssetKind)}
          >
            {THEME_ASSET_KINDS.map((k) => (
              <option key={k} value={k}>
                {kindLabel(k)}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ti-url">{t`Dán liên kết ảnh`}</Label>
          <Input
            id="ti-url"
            icon={<IconLink />}
            inputMode="url"
            placeholder="https://…"
            value={url}
            disabled={!!file}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ti-file">{t`Hoặc tải ảnh từ máy`}</Label>
          <input
            ref={fileRef}
            id="ti-file"
            type="file"
            accept="image/*"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ti-credit">{t`Nguồn / tác giả (tuỳ chọn)`}</Label>
          <Input
            id="ti-credit"
            maxLength={300}
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder={t`vd. Wikimedia Commons, ảnh gia đình, tên tác giả…`}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ti-license">{t`Giấy phép (tuỳ chọn)`}</Label>
          <Input
            id="ti-license"
            maxLength={200}
            placeholder="CC0, CC BY 4.0, được phép…"
            value={license}
            onChange={(e) => setLicense(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ti-alt">{t`Mô tả ảnh (tuỳ chọn)`}</Label>
          <Input
            id="ti-alt"
            maxLength={200}
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            placeholder={t`vd. Hoa đào nở trước sân nhà`}
          />
        </div>
        <div className="flex justify-end">
          <Button type="button" disabled={!canAdd} onClick={() => add.mutate()}>
            {add.isPending ? t`Đang tải lên…` : t`Thêm hình`}
          </Button>
        </div>
      </div>
    </div>
  );
}
