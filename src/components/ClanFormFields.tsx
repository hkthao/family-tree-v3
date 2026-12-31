import { useId } from "react";

import { TextAreaField } from "@/components/form/TextAreaField";
import { RichSelect } from "@/components/ui/rich-select";
import { ChoiceRow } from "@/components/form/ChoiceRow";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { lazyMessages } from "@/lib/i18n/lazy";
import { AvatarFramePicker } from "@/components/AvatarFramePicker";
import { IconBuildings, IconScroll, IconTree } from "@/components/icons";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import type { CreateClanInput } from "@/lib/queries/clans";
import type { UpdateClanInput } from "@/lib/queries/clan-update";

import { t, msg } from "@lingui/core/macro";
/** Giá trị form dòng họ — dùng chung cho Tạo mới và Chỉnh sửa. */
export interface ClanFormValues {
  name: string;
  description: string;
  avatar_frame: string | null;
  visibility: "private" | "public";
  public_show_tree: boolean;
  root_is_gen_zero: boolean;
  display_death_details: boolean;
  display_living_full_dob: boolean;
  tree_default_depth: number;
  share_show_living: boolean;
  hide_photos_in_share: boolean;
}

export const DEFAULT_CLAN_FORM: ClanFormValues = {
  name: "",
  description: "",
  avatar_frame: null,
  visibility: "private",
  public_show_tree: true,
  root_is_gen_zero: false,
  display_death_details: false,
  display_living_full_dob: false,
  tree_default_depth: 8,
  share_show_living: false,
  hide_photos_in_share: false,
};

export function clanFormFromClan(clan: ClanDetail): ClanFormValues {
  return {
    name: clan.name,
    description: clan.description ?? "",
    avatar_frame: clan.avatar_frame ?? null,
    visibility: clan.visibility as "private" | "public",
    public_show_tree: clan.public_show_tree,
    root_is_gen_zero: clan.generation_offset === 1,
    display_death_details: clan.display_death_details,
    display_living_full_dob: clan.display_living_full_dob,
    tree_default_depth: clan.tree_default_depth ?? 8,
    share_show_living: clan.share_show_living ?? false,
    hide_photos_in_share: clan.hide_photos_in_share,
  };
}

/** Các cột dòng họ giống nhau giữa tạo mới và cập nhật. */
export function clanFormToColumns(
  v: ClanFormValues,
): UpdateClanInput & CreateClanInput {
  return {
    name: v.name.trim(),
    description: v.description.trim() || undefined,
    visibility: v.visibility,
    avatar_frame: v.avatar_frame,
    generation_offset: v.root_is_gen_zero ? 1 : 0,
    hide_photos_in_share: v.hide_photos_in_share,
    display_death_details: v.display_death_details,
    display_living_full_dob: v.display_living_full_dob,
    tree_default_depth: v.tree_default_depth,
    share_show_living: v.share_show_living,
    public_show_tree: v.public_show_tree,
  };
}

interface FieldsProps {
  value: ClanFormValues;
  onChange: (next: ClanFormValues) => void;
  disabled?: boolean;
  idPrefix?: string;
}

/** Tên, mô tả, viền avatar (`showFrame=false`: bỏ viền — trang Sổ gia phả; viền sửa ở Cài đặt dòng họ). */
export function ClanBasicFields({
  value,
  onChange,
  disabled,
  idPrefix = "clan",
  showFrame = true,
  grouped = false,
}: FieldsProps & { showFrame?: boolean; grouped?: boolean }) {
  const set = (patch: Partial<ClanFormValues>) =>
    onChange({ ...value, ...patch });
  if (grouped) {
    return (
      <FormSection>
        <TextField
          id={`${idPrefix}-name`}
          label={t`Tên dòng họ`}
          markRequiredWithStar
          icon={<IconBuildings />}
          data-testid="clan-name-input"
          required
          maxLength={100}
          disabled={disabled}
          value={value.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder={t`Vd: Họ Nguyễn Hữu`}
        />
        <TextAreaField
          id={`${idPrefix}-description`}
          label={t`Mô tả (tuỳ chọn)`}
          icon={<IconScroll />}
          disabled={disabled}
        >
          <div className="clan-description w-full min-w-0">
            <textarea
              id={`${idPrefix}-description`}
              data-testid="clan-description-input"
              className="block w-full resize-none border-0 bg-transparent p-0 text-base outline-none placeholder:text-muted-foreground"
              maxLength={500}
              rows={3}
              disabled={disabled}
              value={value.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder={t`Vài dòng giới thiệu về dòng họ`}
              aria-describedby={`${idPrefix}-description-count`}
            />
            <p id={`${idPrefix}-description-count`} className="clan-field-note pt-2 text-right">
              {value.description.length}/500
            </p>
          </div>
        </TextAreaField>
      </FormSection>
    );
  }
  return (
    <div className="space-y-5">
      <FormSection>
        <TextField
          id={`${idPrefix}-name`}
          label={t`Tên dòng họ`}
          icon={<IconBuildings />}
          data-testid="clan-name-input"
          required
          maxLength={100}
          disabled={disabled}
          value={value.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder={t`Vd: Họ Nguyễn Hữu`}
        />
        <TextAreaField id={`${idPrefix}-description`} label={t`Mô tả (tuỳ chọn)`} icon={<IconScroll />} disabled={disabled}>
          <textarea
          id={`${idPrefix}-description`}
          data-testid="clan-description-input"
          maxLength={500}
          rows={3}
          disabled={disabled}
          value={value.description}
          onChange={(e) => set({ description: e.target.value })}
          className="w-full min-h-24 resize-y border-0 bg-transparent p-0 text-base leading-relaxed outline-none placeholder:text-muted-foreground"
          placeholder={t`Vài dòng giới thiệu về dòng họ`}
          />
        </TextAreaField>
        <p className="text-right text-xs text-muted-foreground">
          {value.description.length}/500
        </p>
      </FormSection>
      {disabled || !showFrame ? null : (
        <AvatarFramePicker
          value={value.avatar_frame}
          onChange={(f) => set({ avatar_frame: f })}
          gender="M"
          label={t`Viền avatar cả dòng họ`}
          hint={t`Áp cho avatar của mọi thành viên trong họ.`}
        />
      )}
    </div>
  );
}

const PUBLIC_OPTIONS = lazyMessages([
  {
    key: "public_show_tree" as const,
    label: msg`Cây gia phả & Danh bạ`,
    desc: msg`Xem cây gia phả và danh sách thành viên (thông tin nhạy cảm của người sống vẫn được ẩn).`,
  },
]);

const DISPLAY_OPTIONS = lazyMessages([
  {
    key: "root_is_gen_zero" as const,
    label: msg`Thuỷ tổ là Đời 0`,
    desc: msg`Mặc định Thuỷ tổ là Đời 1, con cháu là Đời 2, 3, 4… Bật nếu dòng họ quen tính Thuỷ tổ là Đời 0. Chỉ đổi cách hiển thị, không động vào dữ liệu gốc.`,
  },
  {
    key: "display_death_details" as const,
    label: msg`Người đã mất: hiện ngày giỗ và tuổi thọ`,
    desc: msg`Thẻ người đã mất trên cây và trong sách PDF hiện thêm ngày giỗ (âm lịch) và tuổi thọ.`,
  },
  {
    key: "display_living_full_dob" as const,
    label: msg`Người sống: hiện đầy đủ ngày-tháng-năm sinh`,
    desc: msg`Mặc định chỉ hiện năm sinh. Bật để hiện đủ ngày/tháng/năm trong hồ sơ ở sách PDF; ô trên cây luôn chỉ ghi năm.`,
  },
  {
    key: "share_show_living" as const,
    label: msg`Link chia sẻ: cho xem thông tin người còn sống`,
    desc: msg`Mặc định người còn sống chỉ hiện tên và đời. Bật để người xem qua link chia sẻ thấy thêm ngày sinh và ảnh (ảnh vẫn theo ô “Ẩn ảnh thật” bên dưới). Người dưới 16 tuổi hoặc chưa rõ năm sinh không hiện ảnh và ngày sinh. Chỉ bật khi cả họ đã đồng ý.`,
  },
  {
    key: "hide_photos_in_share" as const,
    label: msg`Ẩn ảnh thật khi xem qua link công khai`,
    desc: msg`Người vào bằng link chỉ thấy ảnh đại diện mặc định (nam/nữ). Thành viên đăng nhập vẫn thấy ảnh thật.`,
  },
]);

const GROUPED_DISPLAY_COPY = lazyMessages({
  root_is_gen_zero: {
    label: msg`Thuỷ tổ là Đời 0`,
    desc: msg`Mặc định Thuỷ tổ là Đời 1. Bật nếu dòng họ quen tính Thuỷ tổ là Đời 0. Chỉ đổi cách hiển thị.`,
  },
  display_death_details: {
    label: msg`Hiện ngày giỗ và tuổi thọ`,
    desc: msg`Thẻ trên cây và sách PDF hiện thêm ngày giỗ (âm lịch) và tuổi thọ.`,
  },
  display_living_full_dob: {
    label: msg`Hiện đủ ngày sinh người sống`,
    desc: msg`Mặc định chỉ hiện năm sinh.`,
  },
  share_show_living: {
    label: msg`Link xem được người còn sống`,
    desc: msg`Bật để người xem qua link thấy thêm ngày sinh và ảnh (ảnh vẫn theo ô “Ẩn ảnh thật” bên dưới). Người dưới 16 tuổi hoặc chưa rõ năm sinh không hiện ảnh và ngày sinh. Chỉ bật khi cả họ đã đồng ý.`,
  },
  hide_photos_in_share: {
    label: msg`Ẩn ảnh thật ở link công khai`,
    desc: msg`Người vào bằng link chỉ thấy ảnh mặc định. Thành viên đăng nhập vẫn thấy ảnh thật.`,
  },
});

/** Chế độ hiển thị, phần người ngoài được xem, đánh số đời, tuỳ chọn hiển thị. */
export function ClanDisplayFields({
  value,
  onChange,
  disabled,
  part = "all",
  grouped = false,
}: FieldsProps & {
  grouped?: boolean;
  /** `visibility`: chỉ Riêng tư/Công khai (form tạo đặt lên nhóm chính); `rest`: phần còn lại. */
  part?: "all" | "visibility" | "rest" | "internal";
}) {
  const set = (patch: Partial<ClanFormValues>) =>
    onChange({ ...value, ...patch });
  const id = useId();
  const depthId = `${id}-tree-default-depth`;
  const isPrivate = value.visibility === "private";
  // Trang Cài đặt: chỉ trả các hàng, nhóm form do nơi gọi dựng (chung một nhóm với "Viền avatar").
  if (part === "internal" && !grouped)
    return (
      <>
        {DISPLAY_OPTIONS.filter((o) => o.key !== "share_show_living" && o.key !== "hide_photos_in_share").map((o) => (
          <ChoiceRow key={o.key} disabled={disabled} checked={value[o.key]} onChange={(e) => set({ [o.key]: e.target.checked })} label={o.label} note={o.desc} />
        ))}
        <RichSelect
          variant="row"
          id={depthId}
          label={t`Số đời hiển thị mặc định trên Cây gia phả`}
          ariaLabel={t`Số đời hiển thị mặc định trên Cây gia phả`}
          icon={<IconTree />}
          value={String(value.tree_default_depth)}
          onChange={(next) => set({ tree_default_depth: Number(next) })}
          options={[3, 4, 5, 8, 0].map((d) => ({ value: String(d), label: d === 0 ? t`Tất cả các đời` : t`${d} đời quanh người làm tâm` }))}
        />
        <p id={`${depthId}-note`} className="field-row-hint">{t`Áp dụng khi mọi người mở trang Cây gia phả. Ai cũng có thể đổi tạm bằng ô "Số đời" trên cây.`}</p>
      </>
    );
  return (
    <div className={grouped ? "clan-display-fields" : "space-y-5"}>
      {part !== "rest" && part !== "internal" && (
        <fieldset className="space-y-3" disabled={disabled}>
          <legend className="text-base font-medium mb-2">{t`Chế độ hiển thị`}</legend>
          <div>
            {(
              [
                {
                  v: "private",
                  label: t`Riêng tư`,
                  desc: t`Chỉ thành viên được mời xem được.`,
                },
                {
                  v: "public",
                  label: t`Công khai`,
                  desc: t`Mọi tài khoản đăng nhập xem được; người còn sống bị ẩn thông tin nhạy cảm.`,
                },
              ] as const
            ).map((o) => (
              <ChoiceRow
                key={o.v}
                type="radio"
                name={`${id}-visibility`}
                value={o.v}
                checked={value.visibility === o.v}
                onChange={() => set({ visibility: o.v })}
                label={o.label}
                note={o.desc}
              />
            ))}
          </div>
        </fieldset>
      )}

      {part !== "visibility" && (
        <>
          {part !== "internal" && (
            <fieldset className="space-y-3" disabled={disabled}>
              <legend className="text-base font-medium mb-1">{t`Người xem công khai được xem`}</legend>
              <p className="text-sm text-muted-foreground">
                {t`Chọn phần nào người ngoài (đã đăng nhập, không phải thành viên) xem được.`}
                {isPrivate ? t` Cần chọn chế độ Công khai ở trên trước.` : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                {t`Di sản, Mộ phần, Sự kiện, Bảng tin… chọn ở thẻ "Trang dòng họ hiển thị gì" trong Cài đặt dòng họ (áp cho cả người xem công khai lẫn link chia sẻ).`}
              </p>
              <div>
                {PUBLIC_OPTIONS.map((o) => (
                  <ChoiceRow
                    key={o.key}
                    checked={value[o.key]}
                    disabled={isPrivate}
                    onChange={(e) => set({ [o.key]: e.target.checked })}
                    label={o.label}
                    note={o.desc}
                  />
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className="space-y-3" disabled={disabled}>
            <legend className="text-base font-medium mb-1">{t`Cách hiển thị`}</legend>
            <div>
              {DISPLAY_OPTIONS.filter(
                (o) =>
                  part !== "internal" ||
                  (o.key !== "share_show_living" &&
                    o.key !== "hide_photos_in_share"),
              ).map((o) => (
                <ChoiceRow
                  key={o.key}
                  checked={value[o.key]}
                  onChange={(e) => set({ [o.key]: e.target.checked })}
                  label={grouped ? GROUPED_DISPLAY_COPY[o.key].label : o.label}
                  note={grouped ? GROUPED_DISPLAY_COPY[o.key].desc : o.desc}
                />
              ))}
            </div>
            <div className={grouped ? "clan-depth" : "space-y-1.5 pt-1"}>
              <FormSection>
                <RichSelect
                  variant="row"
                  id={depthId}
                  label={t`Số đời hiển thị mặc định trên Cây gia phả`}
                  ariaLabel={t`Số đời hiển thị mặc định trên Cây gia phả`}
                  icon={<IconTree />}
                  value={String(value.tree_default_depth)}
                  onChange={(next) => set({ tree_default_depth: Number(next) })}
                  options={[3, 4, 5, 8, 0].map((d) => ({
                    value: String(d),
                    label: d === 0 ? t`Tất cả các đời` : t`${d} đời quanh người làm tâm`,
                  }))}
                />
              </FormSection>
              <p id={`${depthId}-note`} className="text-sm text-muted-foreground">
                {grouped ? t`Áp dụng khi mọi người mở trang Cây gia phả. Ai cũng có thể đổi tạm trên cây.` : t`Áp dụng khi mọi người mở trang Cây gia phả. Ai cũng có thể đổi tạm bằng ô "Số đời" trên cây.`}
              </p>
            </div>
          </fieldset>
        </>
      )}
    </div>
  );
}
