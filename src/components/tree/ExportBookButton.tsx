import { useState } from "react";

import { CheckRow } from "@/components/form/CheckRow";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { FilterableSelect } from "@/components/FilterableSelect";
import { IconCalendar, IconDownload, IconFile, IconFrame, IconImage, IconList, IconPencil, IconScroll, IconUsers, IconX } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { PanelActionBar } from "@/components/ui/form-actions";
import { RichSelect } from "@/components/ui/rich-select";
import { track } from "@/lib/analytics";
import { lazyMessages } from "@/lib/i18n/lazy";
import { exportStageLabel } from "@/lib/pdf/exportStageLabel";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import {
  BOOK_WATERMARKS,
  type BookWatermarkId,
} from "@/lib/pdf/bookWatermarks";
import {
  BOOK_BANNERS,
  bannerSrc,
  type BookBannerId,
} from "@/lib/pdf/bookBanners";

import { t, msg } from "@lingui/core/macro";

const EXPORT_DENSITY: { v: number; label: string }[] = lazyMessages([
  { v: 12, label: msg`Gọn — thẻ to, dễ đọc` },
  { v: 24, label: msg`Vừa (mặc định)` },
  { v: 45, label: msg`Nhiều người mỗi trang` },
  { v: 80, label: msg`Tối đa — thẻ nhỏ, ít trang` },
]) as unknown as { v: number; label: string }[];

/** Lựa chọn của lần xuất sổ gần nhất, nhớ riêng từng dòng họ trên trình duyệt này. */
const exportPrefsKey = (clanId: string) => `book-export:${clanId}`;

function loadExportPrefs(clanId: string) {
  const fallback = {
    perPage: 24,
    folderTree: true,
    treeUnlinked: false,
    directoryOrder: "generation" as "generation" | "branch" | "combined",
    inLaws: true,
    timeline: false,
    stats: false,
    mapPage: false,
    singlePage: false,
    watermark: "phoenix" as BookWatermarkId | "",
    border: "vine" as "vine" | "fret",
    banner: "" as BookBannerId | "",
    bannerText: "",
  };
  try {
    const saved = JSON.parse(
      localStorage.getItem(exportPrefsKey(clanId)) ?? "{}",
    );
    const prefs = { ...fallback, ...saved };
    // Mẫu hình có thể đã bị gỡ ở bản sau: quay về mặc định.
    if (prefs.watermark && !(prefs.watermark in BOOK_WATERMARKS))
      prefs.watermark = fallback.watermark;
    if (prefs.banner && !(prefs.banner in BOOK_BANNERS))
      prefs.banner = fallback.banner;
    return prefs as typeof fallback;
  } catch {
    return fallback;
  }
}

export function ExportBookButton({ clan, showLabel = false }: { clan: ClanDetail; showLabel?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [stage, setStage] =
    useState<Parameters<typeof exportStageLabel>[0]>(null);
  const [open, setOpen] = useState(false);
  const [saved] = useState(() => loadExportPrefs(clan.id));
  const [perPage, setPerPage] = useState(saved.perPage);
  const [folderTree, setFolderTree] = useState(saved.folderTree);
  const [treeUnlinked, setTreeUnlinked] = useState(saved.treeUnlinked);
  const [directoryOrder, setDirectoryOrder] = useState(saved.directoryOrder);
  const [inLaws, setInLaws] = useState(saved.inLaws);
  const [timeline, setTimeline] = useState(saved.timeline);
  const [stats, setStats] = useState(saved.stats);
  const [mapPage, setMapPage] = useState(saved.mapPage);
  const [singlePage, setSinglePage] = useState(saved.singlePage);
  const [watermark, setWatermark] = useState(saved.watermark);
  const [border, setBorder] = useState(saved.border);
  const [banner, setBanner] = useState(saved.banner);
  const [bannerText, setBannerText] = useState(saved.bannerText);

  async function doExport() {
    if (busy) return;
    setOpen(false);
    setBusy(true);
    try {
      localStorage.setItem(
        exportPrefsKey(clan.id),
        JSON.stringify({
          perPage,
          folderTree,
          treeUnlinked,
          directoryOrder,
          inLaws,
          timeline,
          stats,
          mapPage,
          singlePage,
          watermark,
          border,
          banner,
          bannerText,
        }),
      );
    } catch {
      // Trình duyệt chặn bộ nhớ: vẫn xuất bình thường, chỉ không nhớ.
    }
    try {
      const { downloadClanBookPdf } = await import("@/lib/pdf/exportClanBook");
      await downloadClanBookPdf(clan, {
        tree: true,
        detail: true,
        treePerPage: perPage,
        treeSinglePage: singlePage,
        folderTree,
        treeUnlinked,
        directoryOrder,
        inLaws,
        timeline,
        stats,
        map: mapPage,
        watermark: watermark || null,
        border,
        banner: banner || null,
        bannerText,
        onProgress: setStage,
      });
      track("export", { kind: "clan_book_pdf", from: "tree" });
      toast.success(t`Đã tải sổ PDF`);
    } catch (e) {
      toast.error(t`Không xuất được`, { description: (e as Error).message });
    } finally {
      setBusy(false);
      setStage(null);
    }
  }

  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="px-2.5 sm:px-3"
        onClick={() => setOpen(true)}
        disabled={busy}
        aria-label={t`Xuất sổ PDF`}
        title={t`Xuất toàn bộ thông tin dòng họ thành sổ PDF`}
      >
        <IconDownload className="h-4 w-4 sm:mr-1.5" />
        <span className={showLabel ? undefined : "hidden sm:inline"}>
          {busy ? exportStageLabel(stage) : t`Xuất sổ`}
        </span>
      </Button>
      <SidePanel
        open={open}
        title={t`Xuất sổ PDF`}
        subtitle={t`Toàn bộ thông tin dòng họ thành một cuốn sổ PDF.`}
        onClose={() => setOpen(false)}
        guard={false}
      >
        <div className="flex flex-1 flex-col space-y-3">
          <FormSection>
            <p className="field-row-hint">{t`Bìa và trang trí · Hoành phi, khung viền và hình nền của sổ.`}</p>
            <FilterableSelect
              id="book-banner"
              variant="row"
              label={t`Hoành phi`}
              aria-label={t`Hoành phi trang bìa`}
              icon={<IconScroll />}
              value={banner}
              onChange={(value) => setBanner(value as BookBannerId | "")}
              options={[
                { value: "", label: t`Không có` },
                ...Object.entries(BOOK_BANNERS).map(([id, b]) => ({ value: id as BookBannerId, label: b.label })),
              ]}
              emptyLabel={t`Không có`}
              filterLabel={t`Tìm hoành phi`}
              withinDialog
            />
            {banner && (
              // Ảnh xem trước thuộc về hàng Hoành phi: bọc trong .field-row-note để không bị kẻ đường ngăn (ảnh hẹp → đường cụt).
              <div className="field-row-note flex justify-center px-3.5 pb-3">
                <img src={bannerSrc(banner)} alt={BOOK_BANNERS[banner].label} className="max-h-28 w-auto max-w-full" />
              </div>
            )}
            {banner && (
              <TextField
                id="book-banner-text"
                label={t`Chữ hoành phi`}
                icon={<IconPencil />}
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                maxLength={60}
                placeholder={t`Ví dụ: ${clan.name}`}
              />
            )}
            <RichSelect
              id="book-border"
              label={t`Khung viền trang`}
              icon={<IconFrame />}
              value={border}
              ariaLabel={t`Khung viền trang`}
              variant="row"
              onChange={setBorder}
              options={[{ value: "vine", label: t`Hoa dây (mặc định)` }, { value: "fret", label: t`Hồi văn` }]}
            />
            <FilterableSelect
              id="book-watermark"
              label={t`Hình nền`}
              aria-label={t`Hình nền mờ của sổ`}
              icon={<IconImage />}
              value={watermark}
              variant="row"
              withinDialog
              onChange={(value) => setWatermark(value as BookWatermarkId | "")}
              options={[{ value: "", label: t`Không có` }, ...Object.entries(BOOK_WATERMARKS).map(([value, item]) => ({ value: value as BookWatermarkId, label: item.label }))]}
              emptyLabel={t`Không có`}
              filterLabel={t`Tìm hình nền`}
            />
            <p className="field-row-hint">{t`Sơ đồ cây`}</p>
            <RichSelect
              id="book-tree-page"
              label={t`Trang sơ đồ cây`}
              ariaLabel={t`Cách trình bày sơ đồ cây`}
              icon={<IconFile />}
              value={singlePage ? "single" : "paged"}
              variant="row"
              onChange={(value) => setSinglePage(value === "single")}
              options={[{ value: "paged", label: t`Khổ A4 (mặc định)` }, { value: "single", label: t`Một trang lớn chứa cả cây` }]}
            />
            {!singlePage && (
              <RichSelect
                id="book-per-page"
                label={t`Số người mỗi trang sơ đồ`}
                icon={<IconUsers />}
                value={String(perPage)}
                ariaLabel={t`Số người mỗi trang sơ đồ`}
                variant="row"
                onChange={(value) => setPerPage(Number(value))}
                options={EXPORT_DENSITY.map((item) => ({ value: String(item.v), label: item.label }))}
              />
            )}
            <CheckRow icon={<IconFile />} label={t`Kèm sơ đồ cây gia phả`} note={t`Dạng thư mục.`} checked={folderTree} onChange={(e) => setFolderTree(e.target.checked)} />
            <CheckRow icon={<IconUsers />} label={t`Kèm người chưa gắn vào cây`} checked={treeUnlinked} onChange={(e) => setTreeUnlinked(e.target.checked)} />
            <p className="field-row-hint">{t`Nội dung trong sổ`}</p>
            <RichSelect
              id="book-order"
              label={t`Thứ tự trong danh bạ`}
              icon={<IconList />}
              value={directoryOrder}
              ariaLabel={t`Thứ tự trong danh bạ`}
              variant="row"
              onChange={setDirectoryOrder}
              options={[{ value: "generation", label: t`Theo đời (hợp dựng)` }, { value: "branch", label: t`Theo chi (đơn dựng)` }, { value: "combined", label: t`Theo chi, trong chi theo đời` }]}
            />
            <CheckRow icon={<IconUsers />} label={t`Kèm mục “Dâu / rể kết hôn vào họ”`} checked={inLaws} onChange={(e) => setInLaws(e.target.checked)} />
            <CheckRow icon={<IconCalendar />} label={t`Kèm trang “Dòng thời gian”`} checked={timeline} onChange={(e) => setTimeline(e.target.checked)} />
            <CheckRow icon={<IconList />} label={t`Kèm trang “Số liệu dòng họ”`} checked={stats} onChange={(e) => setStats(e.target.checked)} />
            <CheckRow icon={<IconImage />} label={t`Kèm trang “Bản đồ dòng họ”`} checked={mapPage} onChange={(e) => setMapPage(e.target.checked)} />
          </FormSection>
          <PanelActionBar>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              <IconX className="h-4 w-4 mr-1.5" />
              {t`Đóng`}
            </Button>
            <Button type="button" onClick={doExport} disabled={busy}>
              <IconDownload className="h-4 w-4 mr-1.5" />
              {t`Tải PDF`}
            </Button>
          </PanelActionBar>
        </div>
      </SidePanel>
    </div>
  );
}
