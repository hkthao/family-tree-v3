import { CheckRow } from "@/components/form/CheckRow";
import { Pagination } from "@/components/Pagination";
import { SectionCard, SectionCardFixedContext } from "@/components/SectionCard";
import { useClientPaging } from "@/hooks/useClientPaging";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { useToast } from "@/components/Toast";
import {
  IconBuildings,
  IconCheck,
  IconSparkles,
} from "@/components/icons";
import {
  getDemoClanIds,
  setDemoClanIds,
} from "@/lib/queries/platformSettings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  const paging = useClientPaging(publicClans, 10);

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

        <SectionCard
          id="admin-demo-clans"
          icon={<IconBuildings />}
          title={t`Dòng họ demo`}
          description={t`Dòng họ công khai dùng cho nút xem thử gia phả mẫu.`}
          bodyClassName="space-y-3 p-3 sm:p-4"
          footer={
            publicClans.length === 0 ? undefined : (
              <>
                <span className="mr-auto text-sm text-muted-foreground">{t`Đã chọn ${chosen.size} dòng họ`}</span>
                <Button size="sm" onClick={() => saveM.mutate([...chosen])} disabled={saveM.isPending || !dirty}>
                  <IconCheck className="h-4 w-4 mr-1.5" />
                  {saveM.isPending ? t`Đang lưu…` : t`Lưu`}
                </Button>
              </>
            )
          }
        >
          <p className="text-sm text-muted-foreground">
            <Trans>
            Tick <b>{t`một hoặc nhiều`}</b> dòng họ <b>{t`công khai`}</b> để dùng cho nút{" "}
            <b>{t`“Xem thử gia phả mẫu”`}</b> ở trang Đăng nhập — giúp khách mới xem sản phẩm trước khi đăng nhập.
            </Trans>
          </p>
          {publicClans.length === 0 ? (
            <Alert>
              <AlertDescription>
                Chưa có dòng họ công khai nào. Vào một dòng họ → Cài đặt → đặt
                quyền xem <b>{t`Công khai`}</b>, rồi quay lại đây chọn.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="divide-y overflow-hidden rounded-xl border">
                {paging.paged.map((c) => (
                  <CheckRow
                    key={c.id}
                    icon={<IconBuildings />}
                    checked={chosen.has(c.id)}
                    onChange={() => toggle(c.id)}
                    label={c.name}
                    note={
                      <>
                        {t`${c.person_count} người`} ·{" "}
                        <a href={`/xem/clans/${c.id}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                          xem →
                        </a>
                      </>
                    }
                  />
                ))}
              </div>
              {paging.totalPages > 1 && (
                <Pagination
                  page={paging.page}
                  totalPages={paging.totalPages}
                  total={paging.total}
                  pageSize={paging.pageSize}
                  unit={t`dòng họ`}
                  onPageChange={paging.setPage}
                />
              )}
            </>
          )}
        </SectionCard>
      </SectionCardFixedContext.Provider>
    </div>
  );
}
