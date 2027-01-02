import { DividedList } from "@/components/DividedList";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";

import { useToast } from "@/components/Toast";
import {
  IconCheck,
  IconInfo,
  IconScroll,
  IconCalendar,
  IconMap,
  IconBook,
  IconGrave,
  IconAward,
  IconGrid,
  IconUser,
  IconClock,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CheckRow } from "@/components/form/CheckRow";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";

export const SHARE_SECTIONS = [
  "info",
  "board",
  "events",
  "map",
  "heritage",
  "graves",
  "honor",
  "mosaic",
  "profiles",
  "timeline",
] as const;
export type ShareSection = (typeof SHARE_SECTIONS)[number];

const SECTION_ICONS: Record<ShareSection, ReactNode> = {
  info: <IconInfo />,
  board: <IconScroll />,
  events: <IconCalendar />,
  map: <IconMap />,
  heritage: <IconBook />,
  graves: <IconGrave />,
  honor: <IconAward />,
  mosaic: <IconGrid />,
  profiles: <IconUser />,
  timeline: <IconClock />,
};

export function sectionLabel(k: ShareSection): { title: string; hint: string } {
  switch (k) {
    case "info":
      return {
        title: t`Thông tin dòng họ`,
        hint: t`Mô tả, thuỷ tổ, số đời / người, quê gốc, từ đường, giỗ tổ, trưởng họ.`,
      };
    case "board":
      return {
        title: t`Bảng tin`,
        hint: t`Các bài đã đăng mới nhất (tin vui, thông báo).`,
      };
    case "events":
      return {
        title: t`Sự kiện & giỗ`,
        hint: t`Lịch giỗ và các dịp chung của dòng họ (họp họ, lễ tiết).`,
      };
    case "timeline":
      return {
        title: t`Dòng thời gian`,
        hint: t`Poster các mốc của dòng họ qua các thế hệ (chỉ xem).`,
      };
    case "profiles":
      return {
        title: t`Hồ sơ người đã mất`,
        hint: t`Tiểu sử, tên hiệu, ngày âm, nơi sinh / an táng và dấu mốc cuộc đời của người đã mất (người còn sống luôn được ẩn).`,
      };
    case "map":
      return {
        title: t`Bản đồ`,
        hint: t`Chỉ số người theo tỉnh — không lộ địa chỉ hay tên.`,
      };
    case "heritage":
      return {
        title: t`Di sản`,
        hint: t`Từ đường, tục lệ, giai thoại, kỷ vật (kèm ảnh bìa).`,
      };
    case "graves":
      return {
        title: t`Mộ phần & tro cốt`,
        hint: t`Tên, khu vực, người an nghỉ đã mất — không có toạ độ.`,
      };
    case "honor":
      return {
        title: t`Bảng vàng công đức`,
        hint: t`Người được vinh danh, loại, số tiền (nếu có). Người còn sống chỉ hiện khi bật “Cho người ngoài xem thêm thông tin người còn sống”.`,
      };
    case "mosaic":
      return {
        title: t`Ảnh ghép đại gia đình`,
        hint: t`Bức ảnh ghép mới nhất. Chỉ hiện khi bật “Cho người ngoài xem thêm thông tin người còn sống” và không ẩn ảnh.`,
      };
  }
}

function useShareSections(clanId: string) {
  const qc = useQueryClient();
  const toast = useToast();
  const key = ["share-sections", clanId] as const;
  const { data } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clans")
        .select("share_sections")
        .eq("id", clanId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return SHARE_SECTIONS.filter((key) => data?.share_sections?.includes(key));
    },
  });
  const save = useMutation({
    mutationFn: async (next: Set<ShareSection>) => {
      const { error } = await supabase
        .from("clans")
        .update({ share_sections: SHARE_SECTIONS.filter((k) => next.has(k)) })
        .eq("id", clanId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });
  return { data, save };
}

function useSharePicker(clanId: string, autoSave: boolean) {
  const toast = useToast();
  const { data, save } = useShareSections(clanId);
  const [picked, setPicked] = useState<Set<ShareSection>>(new Set());
  useEffect(() => {
    if (data) setPicked(new Set(data));
  }, [data]);

  const toggle = (k: ShareSection) => {
    const n = new Set(picked);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    setPicked(n);
    // Lưu hỏng thì trả công tắc về như cũ, kẻo tưởng đã ẩn mà người ngoài vẫn xem được.
    if (autoSave) save.mutate(n, { onSuccess: () => toast.success(t`Đã lưu`), onError: () => setPicked(picked) });
  };
  const saveNow = () =>
    save.mutate(picked, {
      onSuccess: () =>
        toast.success(t`Đã lưu — link chia sẻ sẽ hiện các phần đã chọn`),
    });
  return { data, save, picked, toggle, saveNow };
}

function ShareSaveButton({
  picker,
}: {
  picker: ReturnType<typeof useSharePicker>;
}) {
  return (
    <Button
      disabled={picker.save.isPending || !picker.data}
      onClick={picker.saveNow}
    >
      <IconCheck className="mr-1.5 h-4 w-4" />
      {picker.save.isPending ? t`Đang lưu…` : t`Lưu thay đổi`}
    </Button>
  );
}

function ShareSectionsList({
  picker,
  compact,
}: {
  picker: ReturnType<typeof useSharePicker>;
  compact: boolean;
}) {
  const { data, save, picked, toggle } = picker;
  return (
    <DividedList className={compact ? "[&>*+*]:before:left-[46px] [&>*+*]:before:right-[14px]" : "grid min-w-0 !rounded-[14px] [&>*+*]:before:hidden"}>
      {SHARE_SECTIONS.map((k) => {
        const l = sectionLabel(k);
        return (
          <CheckRow
            toggle
            key={k}
            icon={SECTION_ICONS[k]}
            title={l.hint}
            checked={picked.has(k)}
            disabled={!data || save.isPending}
            onChange={() => toggle(k)}
            label={l.title}
            note={compact ? undefined : l.hint}
          />
        );
      })}
    </DividedList>
  );
}

/**
 * Danh sách ô tick "chia sẻ phần nào" — dùng ở ngăn kéo Chia sẻ cây gia phả (tick là lưu ngay). Cài đặt của CẢ
 * dòng họ (áp cho mọi link chia sẻ), chỉ admin đổi được (RLS). Không autoSave thì có nút Lưu thay đổi ngay dưới
 * danh sách; trong card Cài đặt thì nút nằm ở hàng hành động cuối card (xem ShareSectionsCard).
 */
export function ShareSectionsPicker({
  clanId,
  autoSave = false,
  compact = false,
}: {
  clanId: string;
  autoSave?: boolean;
  compact?: boolean;
}) {
  const picker = useSharePicker(clanId, autoSave);
  return (
    <div className="space-y-3">
      <ShareSectionsList picker={picker} compact={compact} />
      {!autoSave && (
        <div className="flex justify-end">
          <ShareSaveButton picker={picker} />
        </div>
      )}
    </div>
  );
}

/** Card "Link chia sẻ hiển thị gì" ở trang Cài đặt dòng họ. */
export function ShareSectionsCard({ clanId }: { clanId: string }) {
  const picker = useSharePicker(clanId, true);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Trang dòng họ hiển thị gì`}</CardTitle>
        <CardDescription>
          {t`Ngoài cây gia phả, chọn các phần cho người ngoài họ xem. Áp cho link chia sẻ (/share/…) và, với dòng họ ở chế độ Công khai, cả người xem công khai: Di sản, Mộ phần, Sự kiện tắt đi là ẩn với mọi người ngoài họ. Mặc định không chia sẻ thêm gì.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ShareSectionsList picker={picker} compact={false} />
      </CardContent>
    </Card>
  );
}
