import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";

import { FilterDrawer } from "@/components/FilterDrawer";
import { Button } from "@/components/ui/button";
import { AVATAR_PRESET_GROUPS, presetUrl } from "@/lib/avatarPresets";
import { shrinkExternalImage } from "@/lib/imageUrl";

/** Ngăn kéo chọn ảnh đại diện mẫu, xếp theo giới tính của người đang sửa. */
export function AvatarPresetDrawer({
  open,
  gender,
  current,
  onClose,
  onSelect,
}: {
  open: boolean;
  gender: "M" | "F";
  current: string | null;
  onClose: () => void;
  onSelect: (url: string) => void;
}) {
  const { _ } = useLingui();
  return (
    <FilterDrawer
      open={open}
      onClose={onClose}
      title={t`Chọn ảnh mẫu`} subtitle={t`Dùng khi chưa có ảnh thật.`}
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          {t`Đóng`}
        </Button>
      }
    >
      {AVATAR_PRESET_GROUPS.map((g) => (
        <section key={g.label.id} className="space-y-2 text-left">
          <h3 className="text-sm font-semibold">{_(g.label)}</h3>
          <div className="grid grid-cols-4 gap-2">
            {(gender === "M" ? g.male : g.female).map((name, i) => {
              const url = presetUrl(name);
              const label = `${_(g.label)} ${i + 1}`;
              return (
                <button
                  key={name}
                  type="button"
                  aria-label={label}
                  aria-pressed={current === url}
                  onClick={() => onSelect(url)}
                  className={`aspect-square overflow-hidden rounded-full border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    current === url ? "border-primary" : "border-transparent"
                  }`}
                >
                  <img
                    src={shrinkExternalImage(url) ?? url}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </FilterDrawer>
  );
}
