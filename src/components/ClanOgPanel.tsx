import { t } from "@lingui/core/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { ClanOgImage } from "@/components/cards/ClanOgImage";
import { OG_H, OG_W } from "@/components/cards/KhoeOgImage";
import { IconChevronDown } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import {
  CLAN_OG_STYLES,
  clanOgStyle,
  type ClanOgStyleId,
} from "@/lib/cards/clanOgStyles";
import { nodeToJpegBlob } from "@/lib/cards/exportCard";
import { ensureCardFontsLoaded } from "@/lib/cards/fonts";
import {
  clearClanOg,
  loadClanOgData,
  loadClanOgState,
  saveClanOg,
} from "@/lib/queries/clan-og";
import { cn } from "@/lib/utils";

/**
 * Trung tâm chia sẻ → "Ảnh xem trước khi chia sẻ": admin chọn kiểu, app dựng JPEG 1200×630 lưu lại; từ đó link trang chủ dòng họ
 * (/share/<mã>, /xem/clans/<id>) dán lên Facebook / Zalo hiện đúng tên, mô tả và ảnh này. Chưa lưu → thẻ chung của ứng dụng.
 */
export function ClanOgPanel({
  clan,
}: {
  clan: {
    id: string;
    name: string;
    description: string | null;
    generation_offset: number;
  };
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const state = useQuery({
    queryKey: ["clan-og-state", clan.id],
    queryFn: () => loadClanOgState(clan.id),
  });
  const data = useQuery({
    queryKey: ["clan-og-data", clan.id, clan.name, clan.description],
    queryFn: () => loadClanOgData(clan),
  });
  const [styleId, setStyleId] = useState<ClanOgStyleId>("classic");
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    void ensureCardFontsLoaded();
  }, []);
  // Mở lại đúng kiểu đã lưu (chỉ khi người dùng chưa tự chọn).
  useEffect(() => {
    if (!touched && state.data?.style)
      setStyleId(clanOgStyle(state.data.style).id);
  }, [state.data?.style, touched]);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const fit = () => setScale(el.getBoundingClientRect().width / OG_W || 0.3);
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const save = useMutation({
    mutationFn: async () => {
      const node = exportRef.current?.firstElementChild as HTMLElement | null;
      if (!node) throw new Error(t`Chưa dựng được ảnh.`);
      await ensureCardFontsLoaded();
      const blob = await nodeToJpegBlob(node, OG_W, OG_H);
      await saveClanOg({
        clanId: clan.id,
        styleId,
        blob,
        oldPath: state.data?.path ?? null,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clan-og-state", clan.id] });
      toast.success(t`Đã lưu ảnh chia sẻ`, {
        description: t`Facebook nhớ ảnh cũ: bấm "Scrape Again" ở công cụ gỡ lỗi chia sẻ của Facebook để thấy ảnh mới.`,
      });
    },
    onError: (e) =>
      toast.error(t`Không lưu được ảnh`, { description: (e as Error).message }),
  });
  const clear = useMutation({
    mutationFn: () =>
      clearClanOg({ clanId: clan.id, oldPath: state.data?.path ?? null }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clan-og-state", clan.id] });
      toast.success(t`Đã quay về ảnh chung của ứng dụng`);
    },
    onError: (e) =>
      toast.error(t`Không gỡ được`, { description: (e as Error).message }),
  });

  const d = data.data;
  return (
    <section
      className="rounded-xl border bg-card"
      aria-labelledby="clan-og-title"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="clan-og-body"
        className="flex w-full items-center gap-3 p-3 text-left sm:px-4"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span
              id="clan-og-title"
              className="text-sm font-semibold"
            >{t`Ảnh xem trước khi chia sẻ`}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs",
                state.data?.path
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {state.data?.path ? t`Ảnh riêng` : t`Ảnh chung`}
            </span>
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {t`Hiện khi dán link trang chủ dòng họ lên Facebook, Zalo…`}
          </span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {open ? t`Thu gọn` : t`Tuỳ chỉnh`}
        </span>
        <IconChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {/* Luôn dựng (chỉ ẩn) để ảnh xem trước giữ nguyên trạng thái và đo được độ rộng khi mở. */}
      <div
        id="clan-og-body"
        hidden={!open}
        className="border-t p-3 sm:p-4"
      >
        <p className="mb-3 text-xs text-muted-foreground">
          {t`Chưa lưu thì link chỉ hiện ảnh chung của ứng dụng.`}
        </p>
        <div className="grid gap-3 sm:grid-cols-[11rem_1fr] sm:items-start">
          <div className="flex flex-col gap-2">
            <div
              className="flex flex-wrap gap-2 sm:flex-col"
              role="radiogroup"
              aria-label={t`Kiểu ảnh`}
            >
              {CLAN_OG_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={styleId === s.id}
                  onClick={() => {
                    setTouched(true);
                    setStyleId(s.id);
                  }}
                  className={cn(
                    "flex min-h-9 items-center gap-2 rounded-lg border px-2.5 text-sm",
                    styleId === s.id
                      ? "border-primary bg-primary/10 font-semibold"
                      : "hover:border-primary/60",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full border"
                    style={{ background: s.background }}
                  />
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 sm:flex-col">
              <Button
                size="sm"
                className="px-3 text-sm"
                disabled={!d || save.isPending}
                onClick={() => save.mutate()}
              >
                {save.isPending ? t`Đang lưu…` : t`Lưu ảnh chia sẻ`}
              </Button>
              {state.data?.path && (
                <Button
                  size="sm"
                  variant="outline"
                  className="px-3 text-sm"
                  disabled={clear.isPending}
                  onClick={() => clear.mutate()}
                >
                  {t`Dùng ảnh chung`}
                </Button>
              )}
            </div>
          </div>

          <div
            ref={boxRef}
            className="relative w-full max-w-md overflow-hidden rounded-lg border"
            style={{ aspectRatio: `${OG_W} / ${OG_H}` }}
          >
            {d ? (
              <div
                style={{
                  width: OG_W,
                  height: OG_H,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
              >
                <ClanOgImage styleId={styleId} data={d} />
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{t`Đang tải…`}</div>
            )}
          </div>
        </div>
      </div>

      {/* Bản đủ kích thước 1200×630 ngoài màn hình để xuất JPEG (bản xem trước ở trên bị thu nhỏ). */}
      {d && (
        <div
          style={{
            position: "fixed",
            left: -100000,
            top: 0,
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          <div ref={exportRef}>
            <ClanOgImage styleId={styleId} data={d} />
          </div>
        </div>
      )}
    </section>
  );
}
