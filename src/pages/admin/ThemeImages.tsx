import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { FormSection } from "@/components/form/FormSection";
import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { IconLink, IconTag, IconTrash, IconImage } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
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
        <DividedList as="ul" inset="text" className="border">
          {list.data.map((a) => (
            <ListItemRow key={a.id} tapClassName="gap-3 p-3" label={t`Thao tác với hình ${kindLabel(a.kind)}`} actions={!readOnly ? [
              { label: t`Xoá hình`, icon: <IconTrash />, disabled: del.isPending, onSelect: () => del.mutate(a) },
            ] : undefined}>
              <div
                className="h-16 w-24 shrink-0 rounded-lg bg-muted bg-cover bg-center"
                style={{ backgroundImage: `url(${themeAssetUrl(a.path)})` }}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium">{kindLabel(a.kind)}</span>
                <span className="line-clamp-2 text-xs text-muted-foreground">{a.credit} · {a.license}</span>
              </span>
            </ListItemRow>
          ))}
        </DividedList>
      ) : (
        <p className="text-sm text-muted-foreground">{t`Chưa có hình nào.`}</p>
      )}

      <FormSection title={t`Thêm hình`} icon={<IconImage />} subtitle={t`Tải hình mới cho chủ đề.`} footer={t`Hình được nén WebP dưới 500 KB. Cần ghi nguồn và giấy phép nếu có.`}>
        <FieldRow id="ti-kind" label={t`Dùng làm`}>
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
        </FieldRow>
          <TextField
            id="ti-url"
            label={t`Dán liên kết ảnh`}
            icon={<IconLink />}
            inputMode="url"
            placeholder="https://…"
            value={url}
            disabled={!!file}
            onChange={(e) => setUrl(e.target.value)}
          />
        <FieldRow id="ti-file" label={t`Hoặc tải ảnh từ máy`}>
          <input
            ref={fileRef}
            id="ti-file"
            type="file"
            accept="image/*"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </FieldRow>
          <TextField
            id="ti-credit"
            label={t`Nguồn / tác giả (tuỳ chọn)`}
            maxLength={300}
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder={t`vd. Wikimedia Commons, ảnh gia đình, tên tác giả…`}
          />
          <TextField
            id="ti-license"
            label={t`Giấy phép (tuỳ chọn)`}
            maxLength={200}
            placeholder="CC0, CC BY 4.0, được phép…"
            value={license}
            onChange={(e) => setLicense(e.target.value)}
          />
          <TextField
            id="ti-alt"
            label={t`Mô tả ảnh (tuỳ chọn)`}
            maxLength={200}
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            placeholder={t`vd. Hoa đào nở trước sân nhà`}
          />
        <div className="flex justify-end">
          <Button type="button" data-edit-only disabled={!canAdd} onClick={() => add.mutate()}>
            {add.isPending ? t`Đang tải lên…` : t`Thêm hình`}
          </Button>
        </div>
      </FormSection>
    </div>
  );
}
