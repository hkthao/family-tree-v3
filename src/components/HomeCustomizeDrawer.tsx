import { CollapsibleCard } from "@/components/CollapsibleCard";
import { DividedList } from "@/components/DividedList";
import { ChoiceRow } from "@/components/form/ChoiceRow";
import { Button } from "@/components/ui/button";
import { t } from "@lingui/core/macro";

import { FilterDrawer } from "@/components/FilterDrawer";
import { MAX_QUICK } from "@/components/QuickActionsCard";
import { IconChevronDown, IconChevronUp } from "@/components/icons";
import { useHomePrefs } from "@/hooks/useHomePrefs";
import { track } from "@/lib/analytics";
import { HOME_CARD_KEYS, type HomeCardKey } from "@/lib/homePrefs";
import type { QuickEntry } from "@/lib/quickCatalog";

function cardLabel(k: HomeCardKey): string {
  switch (k) {
    case "today":
      return t`Lịch hôm nay`;
    case "follow":
      return t`Theo dõi sự kiện`;
    case "quiz":
      return t`Đố vui dòng họ`;
    case "community":
      return t`Đóng góp mới`;
    case "nextstep":
      return t`Gợi ý bước tiếp theo`;
    case "stats":
      return t`Số liệu dòng họ`;
    case "map":
      return t`Bản đồ dòng họ`;
    case "timeline":
      return t`Dòng thời gian`;
    case "quick":
      return t`Thao tác nhanh`;
    case "photos":
      return t`Ảnh gia đình`;
    case "completion":
      return t`Tiến độ hoàn thiện`;
    case "podcast":
      return t`Podcast hôm nay`;
    case "activity":
      return t`Hoạt động gần đây`;
  }
}

const MOVE_BUTTON = "size-9 text-primary disabled:opacity-30 lg:size-9";

/**
 * Ngăn kéo "Tuỳ chỉnh trang chủ": (1) ghim những ô mình hay dùng ra "Thao tác nhanh" và xếp thứ tự; (2) ẩn/hiện
 * từng thẻ ở Tổng quan. Mặc định app tự xếp theo mức dùng, nên người không đụng tới vẫn có trang chủ hợp lý;
 * "Quay về tự động" bỏ hết ghim. Lưu trên máy này.
 */
export function HomeCustomizeDrawer({
  open,
  onClose,
  catalog,
  shown,
  pinned,
}: {
  open: boolean;
  onClose: () => void;
  catalog: QuickEntry[];
  shown: QuickEntry[];
  /** Người dùng đã ghim (khác chế độ tự động). */
  pinned: boolean;
}) {
  const { prefs, show, setPins, toggleHidden, reset } = useHomePrefs();
  const max = MAX_QUICK - 1; // chừa ô "Tất cả tính năng"
  const keys = shown.map((e) => e.key);
  const allPins = prefs.pins ?? keys;
  const rest = catalog.filter((e) => !keys.includes(e.key));

  const toggle = (key: string) => {
    if (keys.includes(key)) setPins(allPins.filter((k) => k !== key));
    else if (keys.length < max && !allPins.includes(key)) {
      // Danh sách ghim dùng chung các họ, không quá `max`: hết chỗ thì bỏ một ô đang bị ẩn theo quyền ở họ này.
      const hidden = allPins.filter((k) => !keys.includes(k));
      const kept = new Set(hidden.slice(0, max - keys.length - 1));
      setPins([...allPins.filter((k) => keys.includes(k) || kept.has(k)), key]);
    }
  };
  const move = (key: string, dir: -1 | 1) => {
    const i = keys.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= keys.length) return;
    setPins(allPins.map((pin) => pin === keys[i] ? keys[j] : pin === keys[j] ? keys[i] : pin));
  };

  return (
    <FilterDrawer
      open={open}
      onClose={onClose}
      title={t`Tuỳ chỉnh trang chủ`} subtitle={t`Chọn thẻ muốn hiện.`}
      onReset={reset}
      presentation="drawer"
      className="overview-drawer"
    >
      <CollapsibleCard
        title={t`Hiển thị trên trang chủ`}
        description={t`Chọn thẻ muốn thấy.`}
        defaultOpen={false}
        keepMounted
        titleClassName="text-[15px]"
        contentClassName="p-0 sm:p-0"
      >
        <DividedList as="ul" inset="icon" className="rounded-none [&>*+*]:before:left-[52px]">
          {HOME_CARD_KEYS.map((key) => (
            <li key={key} className="overview-choice">
              <ChoiceRow
                label={cardLabel(key)}
                checked={show(key)}
                onChange={() => {
                  track(show(key) ? "home_card_hide" : "home_card_show", { card: key });
                  toggleHidden(key);
                }}
              />
            </li>
          ))}
        </DividedList>
      </CollapsibleCard>

      <CollapsibleCard
        title={t`Thao tác nhanh`}
        description={t`Chọn nút bấm nhanh.`}
        keepMounted
        titleClassName="text-[15px]"
        contentClassName="p-0 sm:p-0"
      >
        <p className="px-3.5 pb-2 text-[14px] leading-[1.45] text-muted-foreground">
          {pinned
            ? t`Bạn đang tự chọn ô. Tối đa ${max} ô; ô cuối luôn là “Tất cả tính năng”.`
            : t`Đang tự động: app xếp những ô bạn hay bấm lên trước. Chọn ô để tự quyết định.`}
        </p>
        <DividedList as="ul" inset="icon" className="rounded-none [&>*+*]:before:left-[52px]">
          {[...shown, ...rest].map((entry, index) => {
            const selected = index < shown.length;
            return (
              <li key={entry.key} className="overview-choice flex items-center pr-1">
                <ChoiceRow
                  className="min-w-0 flex-1"
                  label={entry.label}
                  checked={selected}
                  disabled={!selected && keys.length >= max}
                  onChange={() => toggle(entry.key)}
                />
                {pinned && selected && (
                  <>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => move(entry.key, -1)}
                      disabled={index === 0}
                      aria-label={t`Chuyển lên`}
                      className={MOVE_BUTTON}
                    >
                      <IconChevronUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => move(entry.key, 1)}
                      disabled={index === shown.length - 1}
                      aria-label={t`Chuyển xuống`}
                      className={MOVE_BUTTON}
                    >
                      <IconChevronDown className="size-4" />
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </DividedList>
        {pinned && (
          <div className="flex justify-end px-3.5 pb-2">
            <Button type="button" variant="ghost" onClick={() => setPins(null)} className="font-normal">
              {t`Quay về tự động`}
            </Button>
          </div>
        )}
      </CollapsibleCard>
    </FilterDrawer>
  );
}
