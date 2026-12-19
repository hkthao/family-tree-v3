import { useState } from "react";

import {
  IconAward,
  IconChevronDown,
  IconLink,
  IconTag,
  IconLayers,
  IconLayoutHorizontal,
  IconLayoutVertical,
  IconPencil,
  IconSparkles,
  IconTree,
  IconUser,
  IconUsers,
} from "@/components/icons";
import { RichSelect } from "@/components/ui/rich-select";
import { Select } from "@/components/ui/select";
import {
  CARD_COLOR_PRESETS,
  CARD_ROLES,
  type CardRole,
  type LinkMode,
} from "@/lib/tree/cardColors";
import { NAME_FONTS } from "@/lib/tree/nameFonts";
import type {
  Backdrop,
  CardFrame,
  CardLayout,
  TreeViewPrefs,
} from "@/lib/tree/viewPrefs";

import {
  clampFanGens,
  fanGenChoices,
  type FanDirection,
} from "@/lib/tree/fanModel";

import { t } from "@lingui/core/macro";
export type TreeMode = "2d" | "3d" | "folder" | "fan";
export type TreeOrientation = "vertical" | "horizontal";
export type TreeView = "tree" | "lineage";

/** Các mức "số đời quanh người làm tâm" (0 = tất cả). Dùng chung hai trang. */
export const TREE_DEPTH_OPTIONS = [3, 4, 5, 8, 0] as const;

const SELECT = "w-full h-11 text-base";

/**
 * Nội dung ngăn kéo "Tuỳ chọn cây" — MỘT nơi duy nhất cho cả trang Cây và trang Chia sẻ.
 * Trang nào không hỗ trợ tuỳ chọn nào thì bỏ prop tương ứng (vd. Chia sẻ không có chế độ
 * "Thư mục" và "Trực hệ"): ô đó tự ẩn.
 */
export function TreeOptionsPanel({
  prefs,
  mode,
  onModeChange,
  modes = ["2d", "3d", "folder", "fan"],
  depth,
  onDepthChange,
  view,
  onViewChange,
  orientation,
  onOrientationChange,
  paternalOption = false,
  fan,
  hideMode = false,
}: {
  prefs: TreeViewPrefs;
  mode: TreeMode;
  onModeChange: (m: TreeMode) => void;
  /** Các chế độ cây trang này hỗ trợ. */
  modes?: TreeMode[];
  depth: number;
  onDepthChange: (d: number) => void;
  /** Cả cây / Trực hệ — chỉ truyền khi trang hỗ trợ (cần đăng nhập). */
  view?: TreeView;
  onViewChange?: (v: TreeView) => void;
  orientation: TreeOrientation;
  onOrientationChange: (o: TreeOrientation) => void;
  /** Hiện ô "Phả đồ nội tộc" — chỉ trang Cây (cần dữ liệu thuỷ tổ + quan hệ để lọc). */
  paternalOption?: boolean;
  /** Kiểu quạt (hướng + số đời) — chỉ truyền khi trang có chế độ "Quạt"; hiện thay ô "Số đời" khi chọn Quạt. */
  fan?: {
    dir: FanDirection;
    gens: number;
    onChange: (next: { dir: FanDirection; gens: number }) => void;
  };
  /** Ẩn ô "Kiểu hiển thị cây" (trang chỉ có một kiểu, vd Đại gia phả chỉ có cây 2D). */
  hideMode?: boolean;
}) {
  const treeView = (view ?? "tree") === "tree";
  return (
    <div className="flex flex-col gap-3">
      {!hideMode && (
        <Select
          aria-label={t`Kiểu hiển thị cây`}
          icon={<IconTree />}
          value={mode}
          onChange={(e) => onModeChange(e.target.value as TreeMode)}
          className={SELECT}
        >
          {modes.includes("2d") && <option value="2d">{t`Cây 2D`}</option>}
          {modes.includes("3d") && <option value="3d">{t`Cây 3D`}</option>}
          {modes.includes("folder") && (
            <option value="folder">{t`Thư mục`}</option>
          )}
          {modes.includes("fan") && <option value="fan">{t`Quạt`}</option>}
        </Select>
      )}
      {mode === "fan" && fan && (
        <>
          <Select
            aria-label={t`Hướng biểu đồ quạt`}
            icon={<IconTree />}
            value={fan.dir}
            onChange={(e) => {
              const dir = e.target.value as FanDirection;
              fan.onChange({ dir, gens: clampFanGens(dir, fan.gens) });
            }}
            className={SELECT}
          >
            <option value="ancestors">{t`Quạt tổ tiên`}</option>
            <option value="descendants">{t`Quạt con cháu`}</option>
          </Select>
          <Select
            aria-label={t`Số đời trong biểu đồ quạt`}
            icon={<IconLayers />}
            value={fan.gens}
            onChange={(e) =>
              fan.onChange({ dir: fan.dir, gens: Number(e.target.value) })
            }
            className={SELECT}
          >
            {fanGenChoices(fan.dir).map((g) => (
              <option key={g} value={g}>
                {t`Số đời: ${g}`}
              </option>
            ))}
          </Select>
        </>
      )}
      {mode !== "folder" && mode !== "fan" && (
        <Select
          aria-label={t`Số đời hiển thị quanh người làm tâm`}
          icon={<IconLayers />}
          value={depth}
          onChange={(e) => onDepthChange(Number(e.target.value))}
          className={SELECT}
        >
          {TREE_DEPTH_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {d === 0 ? t`Tất cả các đời` : t`Số đời: ${d}`}
            </option>
          ))}
        </Select>
      )}
      {mode === "2d" && onViewChange && (
        <Select
          aria-label={t`Chế độ xem`}
          icon={<IconUsers />}
          value={view ?? "tree"}
          onChange={(e) => onViewChange(e.target.value as TreeView)}
          className={SELECT}
        >
          <option value="tree">{t`Cả cây`}</option>
          <option value="lineage">{t`Trực hệ`}</option>
        </Select>
      )}
      {mode === "2d" && treeView && (
        <>
          <Select
            aria-label={t`Hướng cây`}
            icon={
              orientation === "vertical" ? (
                <IconLayoutVertical />
              ) : (
                <IconLayoutHorizontal />
              )
            }
            value={orientation}
            onChange={(e) =>
              onOrientationChange(e.target.value as TreeOrientation)
            }
            className={SELECT}
          >
            <option value="vertical">{t`Hướng dọc`}</option>
            <option value="horizontal">{t`Hướng ngang`}</option>
          </Select>
          <Select
            aria-label={t`Hình nền cây`}
            icon={<IconSparkles />}
            value={prefs.backdrop}
            onChange={(e) => prefs.setBackdrop(e.target.value as Backdrop)}
            className={SELECT}
          >
            <option value="phoenix">{t`Nền: Phượng`}</option>
            <option value="dragon">{t`Nền: Rồng`}</option>
            <option value="none">{t`Tắt nền`}</option>
          </Select>
          <Select
            aria-label={t`Khung viền thẻ`}
            icon={<IconAward />}
            value={prefs.cardFrame}
            onChange={(e) => prefs.setCardFrame(e.target.value as CardFrame)}
            className={SELECT}
          >
            <option value="royal">{t`Khung: Hoàng gia`}</option>
            <option value="simple">{t`Khung: Đơn giản`}</option>
          </Select>
          <Select
            aria-label={t`Kiểu thẻ`}
            icon={<IconLayoutVertical />}
            value={prefs.cardLayout}
            onChange={(e) => prefs.setCardLayout(e.target.value as CardLayout)}
            className={SELECT}
          >
            <option value="wide">{t`Thẻ: Ngang`}</option>
            <option value="tall">{t`Thẻ: Dọc (xem được nhiều người hơn)`}</option>
          </Select>
          <LinkModeFields prefs={prefs} />
          <CardColorFields prefs={prefs} />
        </>
      )}
      {mode === "2d" && treeView && (
        <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-background px-3 py-2.5">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            checked={prefs.showUnlinked}
            onChange={(e) => prefs.setShowUnlinked(e.target.checked)}
          />
          <span className="min-w-0">
            <span className="block font-medium">{t`Hiện nhánh chưa nối`}</span>
            <span className="block text-sm text-muted-foreground">
              {t`Gom những người chưa nối tới Thuỷ tổ vào thẻ "Chưa rõ", bấm +N để mở.`}
            </span>
          </span>
        </label>
      )}
      {paternalOption && treeView && (
        // Cùng kiểu ô chọn của form (checkbox h-5, tiêu đề đậm, mô tả text-sm), đặt trong khung cùng chiều cao hàng với các ô chọn.
        <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-background px-3 py-2.5">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            checked={prefs.paternalOnly}
            onChange={(e) => prefs.setPaternalOnly(e.target.checked)}
          />
          <span className="min-w-0">
            <span className="block font-medium">{t`Phả đồ nội tộc`}</span>
            <span className="block text-sm text-muted-foreground">
              {t`Chỉ vẽ thuỷ tổ và con cháu theo dòng cha; ẩn con của các con gái. Vợ, chồng vẫn hiện. Cần đặt một người làm Thuỷ tổ.`}
            </span>
          </span>
        </label>
      )}
      {/* Font tên + avatar mặc định áp dụng cho 2D, 3D và Thư mục; biểu đồ quạt không dùng hai ô này nên ẩn. */}
      {mode !== "fan" && (
        <>
          <Select
            aria-label={t`Font tên`}
            icon={<IconPencil />}
            value={prefs.nameFont}
            onChange={(e) => prefs.setNameFont(e.target.value)}
            className={SELECT}
          >
            {NAME_FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                Font: {f.label}
              </option>
            ))}
          </Select>
          {!(mode === "2d" && prefs.cardLayout === "tall") && (
            <Select
              aria-label={t`Avatar mặc định`}
              icon={<IconUser />}
              value={prefs.avatarStyle}
              onChange={(e) =>
                prefs.setAvatarStyle(e.target.value as "royal" | "classic")
              }
              className={SELECT}
            >
              <option value="royal">{t`Avatar: Hoàng gia`}</option>
              <option value="classic">{t`Avatar: Cổ điển`}</option>
            </Select>
          )}
        </>
      )}
    </div>
  );
}

const ROLE_LABEL: Record<CardRole, () => { label: string; desc: string }> = {
  son: () => ({ label: t`Con trai`, desc: t`Nam cùng huyết thống` }),
  daughter: () => ({ label: t`Con gái`, desc: t`Nữ cùng huyết thống` }),
  daughterInLaw: () => ({ label: t`Con dâu`, desc: t`Nữ về làm dâu` }),
  sonInLaw: () => ({ label: t`Con rể`, desc: t`Nam về làm rể` }),
};

/** Chọn màu thẻ theo vai (con trai / con gái / con dâu / con rể). Bỏ chọn = màu mặc định của giao diện. */
function CardColorFields({ prefs }: { prefs: TreeViewPrefs }) {
  const set = (role: CardRole, hex: string | null) => {
    const next = { ...prefs.cardColors };
    if (hex) next[role] = hex;
    else delete next[role];
    prefs.setCardColors(next);
  };
  const any = Object.keys(prefs.cardColors).length > 0;
  // Mặc định thu gọn để ngăn Tuỳ chọn gọn; bấm tiêu đề để mở rộng.
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border">
      <button
        type="button"
        className="flex h-11 w-full items-center justify-between gap-2 px-3 text-left text-base"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex items-center gap-3">
          <IconTag className="h-4 w-4 text-muted-foreground" />
          {t`Màu thẻ theo vai`}
          {any && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {t`đã chỉnh`}
            </span>
          )}
        </span>
        <IconChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <fieldset className="space-y-3 border-t p-3">
          {CARD_ROLES.map((role) => {
            const { label, desc } = ROLE_LABEL[role]();
            const cur = prefs.cardColors[role];
            return (
              <div key={role} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="color"
                      aria-label={t`Màu thẻ ${label}`}
                      value={cur ?? "#f1e8d3"}
                      onChange={(e) => set(role, e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border bg-transparent p-0.5"
                    />
                    {cur ? (
                      <button
                        type="button"
                        className="underline"
                        onClick={() => set(role, null)}
                      >
                        {t`Mặc định`}
                      </button>
                    ) : (
                      <span>{t`Mặc định`}</span>
                    )}
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CARD_COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={c}
                      onClick={() => set(role, c)}
                      className={`h-6 w-6 rounded-full border ${cur === c ? "ring-2 ring-primary ring-offset-1" : ""}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          {any && (
            <button
              type="button"
              className="text-sm text-primary underline"
              onClick={() => prefs.setCardColors({})}
            >
              {t`Đặt lại tất cả về mặc định`}
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}

/** Cách tô màu các đường nối cha/mẹ → con: ô chọn có lọc, mỗi mục có dải màu minh hoạ + mô tả. */
function LinkModeFields({ prefs }: { prefs: TreeViewPrefs }) {
  // Dải chấm màu nhỏ nằm ngang: gọn trong ô đã chọn, vẫn đủ nhận ra kiểu màu trong danh sách.
  const swatch = (colors: string[]) => () => (
    <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
      {colors.map((c) => (
        <span
          key={c}
          className="h-3 w-3 rounded-full border border-black/10"
          style={{ background: c }}
        />
      ))}
    </span>
  );
  return (
    <RichSelect<LinkMode>
      icon={<IconLink />}
      className="h-11"
      ariaLabel={t`Màu đường nối trên cây`}
      searchable
      searchPlaceholder={t`Tìm kiểu màu…`}
      value={prefs.linkMode}
      onChange={prefs.setLinkMode}
      options={[
        {
          value: "branch",
          label: t`Mỗi nhà một màu`,
          description: t`Anh chị em cùng cha mẹ có đường nối cùng một màu; nhà khác thì màu khác. Nhờ vậy dễ biết ai là con của ai khi các đường nối chồng lên nhau.`,
          leading: swatch(["#B8862A", "#2F6F8F", "#4F7F3A", "#7A4FA3"]),
        },
        {
          value: "gender",
          label: t`Màu theo con trai / con gái`,
          description: t`Đường nối xuống con trai màu vàng kim, xuống con gái màu vàng hồng. Mọi nhà dùng chung hai màu này.`,
          leading: swatch(["#B8862A", "#C27B6A"]),
        },
      ]}
    />
  );
}
