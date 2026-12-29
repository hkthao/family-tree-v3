import { TabSlot } from "@/components/ui/TabSlot";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { FilterableSelect } from "@/components/FilterableSelect";
import { IconTrash, IconUser } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { RowMenu } from "@/components/ui/row-menu";
import { useClanTimeline } from "@/hooks/useClanTimeline";
import { useUrlState } from "@/hooks/useUrlState";
import { queryKeys } from "@/lib/queries/keys";
import { deletePersonTimeline } from "@/lib/queries/timeline";
import TimelineDetail from "@/pages/clan/TimelineDetail";

import { t } from "@lingui/core/macro";

/**
 * Trang "Dòng thời gian": hiện luôn poster như ở Tổng quan; bấm một mốc để sửa / xoá, nút nổi để thêm mốc.
 * Mặc định là của cả dòng họ, chọn một thành viên ở ô trên để xem và sửa dòng thời gian riêng của người đó.
 */
export default function TimelineList() {
  const { clan, userId, persons, milestones, canEdit } = useClanTimeline({ all: true });
  const confirm = useConfirm();
  const toast = useToast();
  const qc = useQueryClient();
  const [personId, setPersonId] = useUrlState("nguoi", "");

  const counts = useMemo(() => {
    const out = new Map<string, number>();
    for (const m of milestones) if (m.personId) out.set(m.personId, (out.get(m.personId) ?? 0) + 1);
    return out;
  }, [milestones]);
  // Người đã có mốc đứng trước; người đã xoá mà còn mốc nằm cuối, để còn mở ra xem hoặc xoá.
  const options = useMemo(() => {
    const note = (id: string) => (counts.has(id) ? t`${counts.get(id)!} mốc` : t`Chưa có mốc`);
    const known = new Set(persons.map((p) => p.id));
    // Danh sách người chưa tải xong thì chưa kết luận ai đã xoá.
    const removed = persons.length ? [...counts.keys()].filter((id) => !known.has(id)) : [];
    return [
      ...[...persons]
        .sort((a, b) => Number(counts.has(b.id)) - Number(counts.has(a.id)))
        .map((p) => ({ value: p.id, label: p.full_name, description: note(p.id) })),
      ...removed.map((id) => ({ value: id, label: t`(người đã xoá)`, description: note(id) })),
    ];
  }, [persons, counts]);
  const own = milestones.filter((m) => m.personId === personId);
  const onClan = own.filter((m) => m.onClan).length;

  const remove = useMutation({
    mutationFn: (id: string) => deletePersonTimeline(clan.id, id),
    onSuccess: () => {
      toast.success(t`Đã xoá dòng thời gian`);
      qc.invalidateQueries({ queryKey: queryKeys.timelineRows(clan.id, userId) });
    },
    onError: (e) => toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  async function onDelete() {
    const name = options.find((o) => o.value === personId)?.label ?? "";
    const ok = await confirm({
      title: t`Bạn có chắc muốn xoá dòng thời gian của ${name}?`,
      description:
        onClan > 0
          ? t`${own.length - onClan} mốc chỉ có ở trang người này sẽ bị xoá. ${onClan} mốc đang hiện trên poster dòng họ được giữ lại cho dòng họ.`
          : t`Toàn bộ ${own.length} mốc của người này sẽ bị xoá.`,
      confirmLabel: t`Xoá`,
      destructive: true,
    });
    if (ok) remove.mutate(personId);
  }

  return (
    <div className="space-y-3">
      <TimelineDetail
        key={personId}
        forPerson={personId || undefined}
        leading={(options_) => (
          <div className="print-hide flex items-center gap-2 lg:flex-wrap">
            <TabSlot />
            <div className="min-w-0 flex-1 lg:min-w-[15rem]">
              <FilterableSelect
                id="timeline-person"
                icon={<IconUser />}
                value={personId}
                onChange={setPersonId}
                options={options}
                emptyLabel={t`Cả dòng họ ${clan.name}`}
                filterPlaceholder={t`Gõ tên để tìm (không cần dấu)`}
                filterLabel={t`Tìm thành viên`}
                aria-label={t`Dòng thời gian của`}
                displayDescription={false}
                // Cùng dáng ô chọn người ở các trang khác (PersonSelect) và thanh tìm kiếm.
                className="h-11 rounded-full border-0 bg-card pr-12 text-base dark:bg-card"
                rightSlot={options_}
              />
            </div>
            {canEdit && personId && own.length > 0 && (
              <RowMenu
                label={t`Thêm thao tác`}
                actions={[{ label: t`Xoá dòng thời gian`, icon: <IconTrash className="size-4" />, onSelect: onDelete, disabled: remove.isPending }]}
              />
            )}
          </div>
        )}
      />
    </div>
  );
}
