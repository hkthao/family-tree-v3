import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hoiAncestors } from "@/lib/genealogy/analysis";
import { createEvent, type EventRow } from "@/lib/queries/events";
import type { PersonForTree } from "@/lib/queries/tree";

import { t } from "@lingui/core/macro";

const HOI_TITLE = "Giỗ hội tổ tiên";
const CHAP_TITLE = "Tảo mộ tháng Chạp";

/**
 * Gợi ý "giỗ hội" và tảo mộ tháng Chạp (giáo trình gia phả học, tr.77): tổ tiên quá 4 đời không còn cúng riêng trong từng nhà
 * mà cúng chung ở từ đường vào một ngày: ngày giỗ thuỷ tổ hoặc một ngày trong tháng Chạp. Chỉ gợi ý + tạo nhanh sự kiện
 * âm lịch lặp hằng năm; vùng miền nào có tập quán khác thì cứ bỏ qua.
 */
export function GioHoiSuggestion({
  clanId,
  persons,
  existing,
  onCreated,
}: {
  clanId: string;
  persons: PersonForTree[];
  existing: EventRow[];
  onCreated: () => void;
}) {
  const toast = useToast();
  const [chapDay, setChapDay] = useState("20");
  const { ancestors, maxLivingGeneration } = useMemo(
    () => hoiAncestors(persons),
    [persons],
  );
  const root = persons.find((p) => p.is_root);
  const rootDay =
    root &&
    !root.is_living &&
    root.death_anniv_lunar_month &&
    root.death_anniv_lunar_day
      ? { month: root.death_anniv_lunar_month, day: root.death_anniv_lunar_day }
      : null;

  const hasHoi = existing.some(
    (e) => e.event_type === "memorial" && e.title === HOI_TITLE,
  );
  const hasChap = existing.some(
    (e) => e.event_type === "tomb_visit" && e.lunar_month === 12,
  );

  const create = useMutation({
    mutationFn: (v: {
      title: string;
      type: "memorial" | "tomb_visit";
      month: number;
      day: number;
    }) =>
      createEvent({
        clan_id: clanId,
        title: v.title,
        event_type: v.type,
        lunar_month: v.month,
        lunar_day: v.day,
        is_yearly: true,
      }),
    onSuccess: (_d, v) => {
      toast.success(t`Đã thêm sự kiện`, { description: v.title });
      onCreated();
    },
    onError: (e) =>
      toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });

  if (maxLivingGeneration === null) return null;
  const day = Math.floor(Number(chapDay));
  const dayOk = Number.isInteger(day) && day >= 1 && day <= 30;

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-sm font-medium">{t`Giỗ hội và tảo mộ tháng Chạp`}</p>
      <p className="text-xs text-muted-foreground">
        {ancestors.length > 0
          ? t`${ancestors.length} người đã mất từ đời ${ancestors[ancestors.length - 1].generation} trở lên đã quá 4 đời so với thế hệ trẻ nhất còn sống (đời ${maxLivingGeneration}). Theo tập quán nhiều nơi, các cụ này không cúng riêng từng nhà mà cúng chung một ngày ở từ đường (giỗ hội).`
          : t`Chưa có tổ tiên nào quá 4 đời so với thế hệ trẻ nhất còn sống. Khi có, đây là các cụ thường được cúng chung một ngày ở từ đường (giỗ hội).`}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className="h-auto min-h-9 max-w-full whitespace-normal py-2 text-left"
          type="button"
          size="sm"
          variant="outline"
          disabled={hasHoi || !rootDay || create.isPending}
          title={rootDay ? undefined : t`Cần nhập ngày giỗ của Thuỷ tổ`}
          onClick={() =>
            rootDay &&
            create.mutate({
              title: HOI_TITLE,
              type: "memorial",
              month: rootDay.month,
              day: rootDay.day,
            })
          }
        >
          {hasHoi ? "✓ " : "+ "}
          {rootDay
            ? t`Giỗ hội theo ngày giỗ Thuỷ tổ (${rootDay.day}/${rootDay.month} âm lịch)`
            : t`Giỗ hội (cần ngày giỗ Thuỷ tổ)`}
        </Button>
        <span className="inline-flex max-w-full flex-wrap items-center gap-1.5">
          <Input
            aria-label={t`Ngày âm lịch của lễ Chạp`}
            type="number"
            min={1}
            max={30}
            inputMode="numeric"
            className="h-9 w-20"
            value={chapDay}
            onChange={(e) => setChapDay(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={hasChap || !dayOk || create.isPending}
            onClick={() =>
              create.mutate({
                title: CHAP_TITLE,
                type: "tomb_visit",
                month: 12,
                day,
              })
            }
          >
            {hasChap ? "✓ " : "+ "}
            {t`Tảo mộ tháng Chạp`}
          </Button>
        </span>
      </div>
    </div>
  );
}
