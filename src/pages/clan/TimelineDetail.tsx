import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";

import { Select } from "@/components/ui/select";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useUrlState } from "@/hooks/useUrlState";

import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { CheckRow } from "@/components/form/CheckRow";
import { FilterFormContext } from "@/components/form/FilterFormContext";
import { FormSection } from "@/components/form/FormSection";
import { Skeleton } from "@/components/LoadingState";
import { usePanel } from "@/components/panel/usePanel";
import { useTimelineActions } from "@/hooks/useTimelineActions";
import { getPerson } from "@/lib/queries/persons";
import { bioTimelineRows, yearOf } from "@/lib/personTimeline";
import { createMilestones } from "@/lib/queries/timeline";
import { splitTitleBody, suggestIcon } from "@/lib/timeline/titleBody";
import { queryKeys } from "@/lib/queries/keys";
import { FilterableSelect } from "@/components/FilterableSelect";
import { IconList, IconCalendar, IconDownload, IconSliders, IconSparkles } from "@/components/icons";
import { FilterDrawer } from "@/components/FilterDrawer";
import { useToast } from "@/components/Toast";
import { TimelinePoster } from "@/components/timeline/TimelinePoster";
import { ActionArea, Button } from "@/components/ui/button";
import { useClanShareUrl } from "@/hooks/useClanShareUrl";
import { useClanTimeline } from "@/hooks/useClanTimeline";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import { useAppPosterThemeId } from "@/lib/timeline/appPosterTheme";
import { getPosterThemes } from "@/lib/timeline/themes";

import { t } from "@lingui/core/macro";

/**
 * Trang chi tiết MỘT dòng thời gian = poster của cả dòng họ (`/timeline/clan`) hoặc của một thành viên
 * (`/timeline/p/:personId`). Cùng một trang, cùng poster; chỉ khác dữ liệu (mốc `on_clan` hay mốc `person_id`).
 * Người sửa được: bấm vào mốc để sửa, nút nổi để thêm mốc (ngăn kéo bên phải như các màn khác).
 */
export default function TimelineDetail() {
  const { personId } = useParams<{ personId?: string }>();
  const { clan, userId, persons, milestones, suggestions, isLoading, canEdit } = useClanTimeline({ personId });
  const { open: openPanel } = usePanel();
  const { addHighlights } = useTimelineActions(clan.id, userId, suggestions);
  const { data: owner } = useQuery({
    queryKey: queryKeys.person(personId ?? "", userId),
    queryFn: () => getPerson(personId!),
    enabled: !!personId,
  });
  const subject = personId ? (owner?.full_name ?? "") : clan.name;

  // Dòng họ lịch sử: tiểu sử có sẵn các ý "Năm …" → cho lưu thành mốc thật (sửa / xoá được như mốc khác).
  const qc = useQueryClient();
  const bioRows = useMemo(
    () =>
      personId && owner
        ? bioTimelineRows(owner.bio, yearOf(owner.birth_date), yearOf(owner.death_date))
        : [],
    [personId, owner],
  );
  const importBio = useMutation({
    mutationFn: () =>
      createMilestones(
        clan.id,
        bioRows.map((r, i) => ({
          person_id: personId,
          on_clan: false,
          era: r.era,
          year: r.year,
          sort_order: Math.min(999, i),
          ...splitTitleBody(r.body),
          icon_key: suggestIcon(r.body),
          // Bối cảnh thời đại mặc định theo năm (null = tự lấy) để poster của người hiển thị đủ layout như poster dòng họ.
          context_title: null,
          context_body: null,
          source_key: `bio:${personId}:${i}`,
        })),
      ),
    onSuccess: () => {
      toast.success(t`Đã thêm các mốc từ tiểu sử`);
      qc.invalidateQueries({ queryKey: queryKeys.timelineRows(clan.id, userId) });
    },
    onError: (e) => toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });
  // Kiểu xem: ngang (cuộn ngang, như poster) hoặc dọc (cuộn dọc). Mặc định dọc trên điện thoại, ngang trên máy tính.
  const isPhone = !useMediaQuery("(min-width: 640px)");
  const [huong, setHuong] = useUrlState("huong", isPhone ? "doc" : "ngang");
  const layout = huong === "doc" ? "vertical" : "horizontal";
  // Mẫu nền poster (nằm trên URL để gửi link / tải lại vẫn đúng mẫu).
  // Mẫu nền: người xem chọn thì theo lựa chọn (?nen=); chưa chọn thì mặc định theo giao diện app — chủ đề Tết thì Đỏ vàng, chế độ tối thì Xanh đêm.
  const [nenChosen, setNen] = useUrlState("nen", "");
  const appThemeId = useAppPosterThemeId();
  const nen = nenChosen || appThemeId;
  const themeOptions = useMemo(
    () =>
      getPosterThemes().map((x) => ({
        value: x.id,
        label: x.label,
        description: x.hint,
        leading: () => (
          <span
            aria-hidden="true"
            className="inline-block size-9 shrink-0 rounded-[10px] border border-[color:var(--line,hsl(var(--border)))]"
            style={{ background: x.bg }}
          />
        ),
      })),
    [],
  );
  const [showOpts, setShowOpts] = useState(false);
  // Mã QR ở chân poster (mặc định bật); nằm trên URL như các tuỳ chọn khác.
  const [qr, setQr] = useUrlState("qr", "1");
  const showQr = qr !== "0";
  const posterRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState<"pdf" | "png" | null>(null);

  const chosen = milestones;
  // QR trên poster dẫn về TRANG CHIA SẺ của dòng họ; không tạo được link (không phải admin) thì dùng đường dẫn trong app.
  const shareUrl = useClanShareUrl(clan);
  const qrUrl = showQr
    ? (shareUrl ?? `${window.location.origin}/clans/${clan.id}/timeline/${personId ? `p/${personId}` : "clan"}`)
    : null;
  const toast = useToast();

  async function doExport(kind: "pdf" | "png") {
    const el = posterRef.current?.firstElementChild as HTMLElement | null;
    if (!el || exporting) return;
    setExporting(kind);
    try {
      const { exportPosterPdf, exportPosterPng, posterFilename } = await import(
        "@/lib/timeline/exportPoster"
      );
      const name = posterFilename(subject || clan.name, kind);
      if (kind === "pdf") await exportPosterPdf(el, name);
      else await exportPosterPng(el, name);
      toast.success(t`Đã tải ${name}`);
    } catch (e) {
      toast.error(t`Không xuất được file`, { description: (e as Error).message });
    } finally {
      setExporting(null);
    }
  }

  // Ảnh người đại diện của các mốc đang hiện (người còn sống bị ẩn ảnh ở bản công khai).
  const byId = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);
  const photoPaths = useMemo(
    () =>
      [
        ...new Set(
          chosen
            .map((c) =>
              c.photoPersonId ? byId.get(c.photoPersonId)?.photo_path : null,
            )
            .filter((x): x is string => !!x),
        ),
      ].sort(),
    [chosen, byId],
  );
  const { data: photoUrls } = useQuery({
    queryKey: ["signed-photos-batch", clan.id, "timeline", photoPaths],
    queryFn: () => getSignedPhotoUrlMap(photoPaths),
    enabled: photoPaths.length > 0,
    staleTime: PHOTO_URL_STALE_MS,
  });
  const posterItems = chosen.map((c) => {
    const path = c.photoPersonId ? byId.get(c.photoPersonId)?.photo_path : null;
    return { c, photoUrl: path ? (photoUrls?.get(path) ?? null) : null };
  });


  return (
    <div className="space-y-3">
      {/* Mẫu nền + nút Tuỳ chọn (bản vẽ PsDongHo / PsDongHoMay). */}
      <div className="print-hide flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <FilterableSelect
            id="timeline-theme"
            icon={<IconSparkles />}
            value={nen}
            onChange={(v) => v && setNen(v)}
            options={themeOptions}
            emptyLabel={t`Chọn mẫu nền`}
            filterPlaceholder={t`Gõ tên mẫu để tìm`}
            filterLabel={t`Tìm mẫu nền poster`}
            displayDescription={false}
            required
            className="h-12 rounded-full text-base"
          />
        </div>
        <button
          type="button"
          className={`inline-flex size-12 shrink-0 items-center justify-center rounded-full border bg-card transition-colors hover:bg-soft ${showOpts ? "border-primary text-primary" : "text-foreground"}`}
          onClick={() => setShowOpts((v) => !v)}
          aria-haspopup="dialog"
          aria-expanded={showOpts}
          aria-label={t`Tuỳ chọn`}
          title={t`Tuỳ chọn`}
        >
          <IconSliders className="h-5 w-5" />
        </button>
      </div>

      <FilterDrawer
        open={showOpts}
        onClose={() => setShowOpts(false)}
        title={t`Tuỳ chọn dòng thời gian`}
        presentation="popover"
      >
        <FilterFormContext.Provider value>
          <div className="space-y-4">
            <FormSection>
              <Select
                aria-label={t`Kiểu xem`}
                rowLabel={t`Kiểu xem`}
                icon={<IconList />}
                value={layout === "vertical" ? "doc" : "ngang"}
                onChange={(e) => setHuong(e.target.value as "ngang" | "doc")}
                className="w-full"
              >
                <option value="ngang">{t`Cuộn ngang`}</option>
                <option value="doc">{t`Cuộn dọc`}</option>
              </Select>
            </FormSection>

            <FormSection>
              <CheckRow
                label={t`In mã QR xem dòng thời gian ở chân poster`}
                note={t`Quét mã để mở dòng thời gian của dòng họ trên điện thoại. Mã cũng có trong file PDF / ảnh xuất ra.`}
                checked={showQr}
                onChange={(e) => setQr(e.target.checked ? "1" : "0")}
              />
            </FormSection>

            <section className="space-y-2">
              <h3 className="px-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t`Xuất file`}
              </h3>
              <ActionArea>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    className="min-h-12 w-full rounded-full whitespace-nowrap"
                    disabled={!!exporting || chosen.length === 0}
                    onClick={() => doExport("pdf")}
                  >
                    <IconDownload className="mr-1.5 h-4 w-4 shrink-0" />
                    {exporting === "pdf" ? t`Đang tạo PDF…` : t`Tải file PDF`}
                  </Button>
                  <Button
                    className="min-h-12 w-full rounded-full whitespace-nowrap"
                    variant="outline"
                    disabled={!!exporting || chosen.length === 0}
                    onClick={() => doExport("png")}
                  >
                    <IconDownload className="mr-1.5 h-4 w-4 shrink-0" />
                    {exporting === "png" ? t`Đang tạo ảnh…` : t`Tải ảnh PNG`}
                  </Button>
                </div>
              </ActionArea>
              <p className="px-3 text-[14px] text-muted-foreground">
                {t`Xuất đúng poster đang xem (cùng mẫu nền và kiểu xem), đủ cả phần cuộn ngang.`}
              </p>
            </section>
          </div>
        </FilterFormContext.Provider>
      </FilterDrawer>

      {isLoading ? (
        <div
          role="status"
          aria-label={t`Đang tải…`}
          className="space-y-3 rounded-[18px] border bg-card p-4 shadow-sm"
        >
          <Skeleton className="mx-auto h-8 w-56" />
          <Skeleton className="mx-auto h-5 w-40" />
          <Skeleton className="h-[320px] w-full rounded-xl" />
        </div>
      ) : milestones.length === 0 ? (
        <EmptyState
          icon={<IconCalendar className="h-10 w-10" />}
          title={t`Dòng thời gian chưa có mốc nào`}
          description={
            canEdit
              ? t`Bấm nút + để thêm mốc đầu tiên, hoặc chọn từ dữ liệu dòng họ trong form thêm mốc.`
              : t`Chưa có mốc nào được thêm.`
          }
          primary={
            canEdit && personId && bioRows.length > 0
              ? {
                  label: importBio.isPending
                    ? t`Đang thêm…`
                    : t`Thêm ${bioRows.length} mốc từ tiểu sử`,
                  onClick: () => importBio.mutate(),
                  icon: <IconSparkles className="h-4 w-4" />,
                }
              : canEdit && !personId && suggestions.some((c) => c.recommended)
                ? {
                    label: t`Thêm các mốc nổi bật từ gia phả`,
                    onClick: () => addHighlights.mutate(),
                    icon: <IconSparkles className="h-4 w-4" />,
                  }
                : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[18px] border shadow-sm">
          <div ref={posterRef}>
            <TimelinePoster
              qrUrl={qrUrl}
              clanName={clan.name}
              title={personId ? subject : undefined}
              subtitle={personId ? t`Dòng thời gian cuộc đời` : undefined}
              quote={personId ? t`Một đời người, những dấu mốc còn lại.` : undefined}
              iconFrames={!personId}
              onSelect={
                canEdit
                  ? (c) => openPanel("timeline-edit", { pid: c.key.replace(/^row:/, ""), pfrom: personId })
                  : undefined
              }
              items={posterItems}
              layout={layout}
              themeId={nen}
            />
          </div>
        </div>
      )}
      {canEdit && (
        <Fab label={t`Thêm mốc`} onClick={() => openPanel("timeline-new", { pfrom: personId })} />
      )}
    </div>
  );
}
