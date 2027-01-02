import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { SectionCard, SectionCardFixedContext } from "@/components/SectionCard";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { useToast } from "@/components/Toast";
import {
  IconBuildings,
  IconCheck,
  IconSparkles,
  IconExternalLink,
  IconX,
  IconTree,
} from "@/components/icons";
import {
  getDemoClanIds,
  setDemoClanIds,
} from "@/lib/queries/platformSettings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ActionArea, Button } from "@/components/ui/button";
import { FormSection } from "@/components/form/FormSection";
import { RichSelect } from "@/components/ui/rich-select";
import {
  listAllClans,
} from "@/lib/queries/admin";
import { queryKeys } from "@/lib/queries/keys";
import { isMascotEnabled, setMascotEnabled } from "@/lib/queries/platformSettings";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
export function ConfigTab() {
  const qc = useQueryClient();
  const toast = useToast();

  // ─── Linh vật ────────────────────────────────────────────────────
  const mascotQ = useQuery({
    queryKey: ["mascot-enabled"],
    queryFn: () => isMascotEnabled(),
    retry: false,
  });
  const mascotM = useMutation({
    mutationFn: (on: boolean) => setMascotEnabled(on),
    onSuccess: (_d, on) => {
      qc.invalidateQueries({ queryKey: ["mascot-enabled"] });
      toast.success(on ? t`Đã bật linh vật` : t`Đã tắt linh vật`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const { data: clans } = useQuery({
    queryKey: queryKeys.adminClans(),
    queryFn: () => listAllClans(),
    staleTime: 0,
  });
  const { data: current } = useQuery({
    queryKey: ["demo-clan-ids"],
    queryFn: () => getDemoClanIds(),
  });

  const publicClans = useMemo(
    () => (clans ?? []).filter((c) => c.visibility === "public"),
    [clans],
  );

  // Tập id đang chọn — khởi tạo/đồng bộ theo giá trị đã lưu.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const chosen = selected ?? new Set(current ?? []);
  const toggle = (id: string) => {
    const next = new Set(chosen);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const savedSet = new Set(current ?? []);
  const dirty =
    chosen.size !== savedSet.size ||
    [...chosen].some((id) => !savedSet.has(id));

  const saveM = useMutation({
    mutationFn: (ids: string[]) => setDemoClanIds(ids),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["demo-clan-ids"] });
      setSelected(null);
      toast.success(t`Đã lưu dòng họ demo.`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-4">
      <SectionCardFixedContext.Provider value={true}>
        <SectionCard
          id="admin-mascot"
          icon={<IconSparkles />}
          title={t`Linh vật`}
          description={t`Nhân vật nổi ở góc màn hình, hiện mẹo dùng app.`}
          footer={
            <>
              <span className="mr-auto text-sm text-muted-foreground">
                {mascotQ.data === false ? t`Đang tắt với mọi người` : t`Đang bật`}
              </span>
              <Button size="sm"
                variant={mascotQ.data === false ? "default" : "outline"}
                disabled={mascotQ.isLoading || mascotM.isPending}
                onClick={() => mascotM.mutate(mascotQ.data === false)}
              >
                {mascotQ.data === false ? t`Bật linh vật` : t`Tắt linh vật`}
              </Button>
            </>
          }
        >
          <p className="text-sm text-muted-foreground">
            <Trans>
            Nhân vật nổi ở góc màn hình, hiện mẹo dùng app. Tắt thì ẩn với <b>{t`mọi người dùng`}</b> — dùng khi cần màn
            hình gọn để chụp ảnh, khi demo, hoặc khi mẹo đang gây phiền.
            </Trans>
          </p>
        </SectionCard>

        <section aria-label={t`Dòng họ demo`} className="space-y-2">
          {publicClans.length === 0 ? (
            <Alert>
              <AlertDescription>
                <Trans>Chưa có dòng họ công khai nào. Vào một dòng họ → Cài đặt → đặt quyền xem Công khai, rồi quay lại đây chọn.</Trans>
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <FormSection title={t`Dòng họ demo`} icon={<IconTree />} subtitle={t`Dòng họ dùng cho nút xem thử.`} footer={t`Chọn một hoặc nhiều dòng họ công khai cho nút “Xem thử gia phả mẫu” ở trang Đăng nhập.`}>
              <RichSelect
                variant="row"
                label={t`Dòng họ`}
                icon={<IconBuildings />}
                ariaLabel={t`Dòng họ demo`}
                searchable="always"
                searchPlaceholder={t`Tìm dòng họ…`}
                placeholder={chosen.size ? t`Đã chọn ${chosen.size} dòng họ` : t`Chọn dòng họ…`}
                value=""
                values={[...chosen]}
                onChange={toggle}
                // Dòng đã LƯU đứng đầu để thấy ngay; không xếp theo lựa chọn đang sửa, kẻo hàng nhảy chỗ khi bấm.
                options={[...publicClans]
                  .sort((x, y) => Number(savedSet.has(y.id)) - Number(savedSet.has(x.id)))
                  .map((c) => ({ value: c.id, label: c.name, description: t`${c.person_count} người` }))}
              />
              </FormSection>
              {chosen.size > 0 && (
                <DividedList as="ul" inset="icon">
                  {publicClans.filter((c) => chosen.has(c.id)).map((c) => (
                    <ListItemRow
                      key={c.id}
                      tapClassName="flex items-center gap-3 px-3 py-2.5"
                      label={t`Thao tác với ${c.name}`}
                      actions={[
                        { label: t`Xem trang`, icon: <IconExternalLink />, onSelect: () => window.open(`/xem/clans/${c.id}`, "_blank", "noreferrer") },
                        { label: t`Bỏ chọn`, icon: <IconX />, onSelect: () => toggle(c.id) },
                      ]}
                    >
                      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary [&>svg]:size-5">
                        <IconBuildings />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.name}</span>
                        <span className="block truncate text-sm text-muted-foreground">{t`${c.person_count} người`}</span>
                      </span>
                    </ListItemRow>
                  ))}
                </DividedList>
              )}
              <ActionArea>
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => saveM.mutate([...chosen])} disabled={saveM.isPending || !dirty}>
                    <IconCheck className="h-4 w-4 mr-1.5" />
                    {saveM.isPending ? t`Đang lưu…` : t`Lưu`}
                  </Button>
                </div>
              </ActionArea>
            </>
          )}
        </section>
      </SectionCardFixedContext.Provider>
    </div>
  );
}
