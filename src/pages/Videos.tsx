import { IconBook } from "@/components/icons";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import { HelpIndexControls, HelpNoResults } from "@/components/HelpIndexControls";
import { RichSelect } from "@/components/ui/rich-select";
import { useEffect, useMemo, useState } from "react";

import { AppHeader } from "@/components/AppHeader";
import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { VideoPlayer } from "@/components/VideoPlayer";
import { Pagination } from "@/components/Pagination";
import { lockBodyScroll } from "@/lib/scrollLock";
import { IconX } from "@/components/icons";
import { unaccent } from "@/lib/unaccent";
import {
  formatDuration,
  getPosterUrl,
  pickViewport,
  VIDEO_GROUPS,
  VIDEO_TUTORIALS,
  type VideoGroup,
  type VideoTutorial,
} from "@/lib/videoTutorials";

import { t } from "@lingui/core/macro";
const PAGE_SIZE = 15;

/**
 * `/huong-dan-video` — trang trung tâm tất cả video hướng dẫn.
 *
 * Layout: search + filter group + grid cards. Click card → modal
 * player. Pattern khớp `/docs` (chia theo group).
 */
export default function Videos() {
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<VideoGroup | "all">("all");
  const [playing, setPlaying] = useState<VideoTutorial | null>(null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = unaccent(query.trim());
    return VIDEO_TUTORIALS.filter((v) => {
      if (activeGroup !== "all" && v.group !== activeGroup) return false;
      if (!needle) return true;
      const hay = unaccent(`${v.title} ${v.description}`);
      return hay.includes(needle);
    });
  }, [query, activeGroup]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Reset page khi filter / search đổi.
  useEffect(() => {
    setPage(1);
  }, [query, activeGroup]);

  return (
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide />
      <main className={`app-frame container max-w-4xl py-6 px-4 space-y-3 ${PAGE_GUIDE_FRAME}`}>
        <PageHeader icon={<IconBook className="h-7 w-7" />} title={t`Trợ giúp`} description={t`Bài viết và video hướng dẫn dùng app.`} helpLink={<PageGuide page="tro-giup" />} />
        <HelpIndexControls mode="videos" query={query} onQueryChange={setQuery}>
          <RichSelect
            variant="row"
            label={t`Chủ đề`}
            ariaLabel={t`Chủ đề video`}
            value={activeGroup}
            onChange={setActiveGroup}
            options={[
              { value: "all", label: t`Tất cả (${VIDEO_TUTORIALS.length})` },
              ...(Object.keys(VIDEO_GROUPS) as VideoGroup[]).map((value) => ({
                value,
                label: `${VIDEO_GROUPS[value]} (${VIDEO_TUTORIALS.filter((video) => video.group === value).length})`,
              })),
            ]}
          />
        </HelpIndexControls>

        {/* Grid — auto-rows-fr để mọi row trong grid có chiều cao
            bằng row tallest. flex-col bên trong card cho phần meta
            ở dưới cùng pinned khi description ngắn. */}
        {filtered.length === 0 ? (
          <HelpNoResults query={query} />
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 auto-rows-fr">
            {pageItems.map((v) => (
              <li key={v.id} className="h-full">
                <VideoCard tutorial={v} onPlay={() => setPlaying(v)} />
              </li>
            ))}
          </ul>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          unit="video"
          onPageChange={setPage}
        />
      </main>

      {playing && (
        <TutorialModal tutorial={playing} onClose={() => setPlaying(null)} />
      )}
    </div>
  );
}

function TutorialModal({ tutorial, onClose }: { tutorial: VideoTutorial; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const release = lockBodyScroll();
    return () => { window.removeEventListener("keydown", onKey); release(); };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={tutorial.title} onClick={onClose}>
      <section className="w-full max-w-md space-y-2 rounded-t-2xl bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-4" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate font-serif text-lg font-semibold">{tutorial.title}</h2>
          <button type="button" onClick={onClose} aria-label={t`Đóng`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-hover"><IconX className="h-5 w-5" /></button>
        </div>
        <VideoPlayer tutorial={tutorial} autoPlay className="min-h-40 max-h-[min(45dvh,420px)]" />
        <p className="text-sm leading-relaxed text-muted-foreground">{tutorial.description}</p>
        <button type="button" onClick={onClose} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border font-semibold"><IconX className="h-4 w-4" />{t`Đóng`}</button>
      </section>
    </div>
  );
}

function VideoCard({
  tutorial,
  onPlay,
}: {
  tutorial: VideoTutorial;
  onPlay: () => void;
}) {
  const viewport = pickViewport();
  const poster = getPosterUrl(tutorial.spec, viewport);

  return (
    <button
      type="button"
      onClick={onPlay}
      className="group flex flex-col h-full w-full text-left rounded-xl border bg-card shadow-sm hover:bg-hover overflow-hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-video bg-muted overflow-hidden shrink-0">
        <img
          src={poster}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="h-12 w-12 rounded-full bg-primary/90 text-primary-foreground flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </span>
        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-xs tabular-nums">
          {formatDuration(tutorial.duration)}
        </span>
      </div>
      <div className="flex-1 flex flex-col p-3 space-y-1">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">
          {VIDEO_GROUPS[tutorial.group]}
        </p>
        <h3 className="font-semibold leading-tight line-clamp-2 min-h-[2.5rem]">
          {tutorial.title}
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2">
          {tutorial.description}
        </p>
      </div>
    </button>
  );
}
