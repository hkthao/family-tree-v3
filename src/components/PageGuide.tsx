import type { ReactNode } from "react";
import { GuideLink } from "@/components/GuideLink";
import { t } from "@lingui/core/macro";
import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";

import { VideoModal } from "@/components/HelpVideoButton";
import { IconChevronDown, IconHelp } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { HOME_SIDE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { track } from "@/lib/analytics";
import { videoIdForRoute } from "@/lib/helpVideoMap";
import {
  getPageGuide,
  pageGuideIntro,
  type GuideOptions,
  type GuidePage,
} from "@/lib/pageGuide";
import {
  formatDuration,
  VIDEO_BY_ID,
  type VideoTutorial,
} from "@/lib/videoTutorials";

type GuideSection = { id: string; label: string };

const SINGLE_SECTION = [{ id: "main", label: "" }];

const CLOSED_KEY = "family-tree:page-guide-side-closed";

function GuideText({ text }: { text: string }) {
  return text.split(/(“[^”]+”)/u).map((part, index) =>
    index % 2 === 0 ? part : (
      <strong key={index} className="rounded bg-muted px-0.5 font-bold text-foreground">
        {part}
      </strong>
    ),
  );
}

/** Màn rộng: cột hướng dẫn mở sẵn, trừ khi người dùng đã thu gọn. */
function readClosed() {
  try {
    return localStorage.getItem(CLOSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function PageGuide({
  page,
  tab = "main",
  tabs = SINGLE_SECTION,
  options = {},
  hidden = false,
  onConnectionHelp,
  related,
  row,
}: {
  page: GuidePage;
  tab?: string;
  tabs?: readonly GuideSection[];
  options?: GuideOptions;
  hidden?: boolean;
  onConnectionHelp?: () => void;
  related?: ReactNode;
  /** Vẽ nút mở hướng dẫn thành một hàng danh sách thay vì chữ liên kết. */
  row?: { className: string; content: ReactNode };
}) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [video, setVideo] = useState<VideoTutorial | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wide = useMediaQuery(HOME_SIDE_QUERY);
  const [closed, setClosed] = useState(readClosed);
  // Cột giữ nguyên khi mở ngăn kéo: ngăn kéo phủ lên trên, nội dung trang không bị giật qua lại.
  const column = wide;

  function toggleColumn(next: boolean) {
    setClosed(next);
    try {
      localStorage.setItem(CLOSED_KEY, next ? "1" : "0");
    } catch {
      // Trình duyệt có thể chặn lưu trữ.
    }
  }

  if (hidden || !getPageGuide(page, tab, options)) return null;

  return (
    <>
      {!(column && !closed) && (
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            trigger.current?.focus();
            if (column) toggleColumn(false);
            else setOpen(true);
            track(
              "page_guide_opened",
              { page, tab },
              { omitPageContext: true },
            );
          }}
          className={row ? `print-hide ${row.className}` : "print-hide -my-2 inline py-2 text-base font-medium text-primary hover:underline"}
        >
          {row ? row.content : t`Xem hướng dẫn`}
        </button>
      )}
      {column && closed && (
        <button
          type="button"
          onClick={() => toggleColumn(false)}
          data-home-side="closed"
          aria-label={t`Mở cột hướng dẫn`}
          title={t`Mở cột hướng dẫn`}
          className="print-hide !mt-0 !fixed inset-y-0 right-[var(--ai-dock-w,0px)] z-20 flex w-[var(--home-side-w)] flex-col items-center gap-3 border-l bg-background text-muted-foreground hover:bg-muted/50 hover:text-primary"
        >
          <span
            className="flex h-[65px] w-full shrink-0 items-center justify-center border-b"
            aria-hidden="true"
          >
            <IconHelp className="h-5 w-5" />
          </span>
          <span className="whitespace-nowrap text-base font-semibold [writing-mode:vertical-rl]">{t`Hướng dẫn`}</span>
        </button>
      )}
      {column && !closed && (
        <aside
          data-home-side="open"
          aria-label={t`Hướng dẫn`}
          className="print-hide !mt-0 !fixed inset-y-0 right-[var(--ai-dock-w,0px)] z-20 flex w-[var(--home-side-w)] flex-col border-l bg-background text-left text-base leading-normal text-foreground"
        >
          <header className="flex h-[65px] shrink-0 items-center justify-between border-b px-4">
            <h2 className="text-lg font-semibold">{t`Hướng dẫn`}</h2>
            <button
              type="button"
              onClick={() => toggleColumn(true)}
              aria-label={t`Thu gọn cột hướng dẫn`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <span aria-hidden="true">–</span>
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <GuideContents
              key={`${page}:${tab}`}
              page={page}
              tab={tab}
              tabs={tabs}
              options={options}
              routeVideo={videoIdForRoute(pathname)}
              related={related}
              onConnectionHelp={onConnectionHelp}
              pinned
              onRead={() => {}}
              onVideo={setVideo}
            />
          </div>
        </aside>
      )}
      {open && !column && (
        <SidePanel
          open
          title={t`Hướng dẫn`}
          onClose={() => setOpen(false)}
          guard={false}
          trapFocus
          mobileBottom
        >
          <GuideContents
            key={`${page}:${tab}`}
            page={page}
            tab={tab}
            tabs={tabs}
            options={options}
            routeVideo={videoIdForRoute(pathname)}
            related={related}
            onConnectionHelp={onConnectionHelp}
            onRead={() => setOpen(false)}
            onVideo={(tutorial) => {
              setOpen(false);
              setVideo(tutorial);
            }}
          />
        </SidePanel>
      )}
      {video &&
        createPortal(
          <VideoModal
            tutorial={video}
            focusOnOpen
            onClose={() => {
              setVideo(null);
              trigger.current?.focus();
            }}
          />,
          document.body,
        )}
    </>
  );
}

function GuideContents({
  page,
  tab,
  tabs,
  options,
  routeVideo,
  pinned = false,
  onConnectionHelp,
  related,
  onRead,
  onVideo,
}: {
  page: GuidePage;
  tab: string;
  tabs: readonly GuideSection[];
  options: GuideOptions;
  routeVideo: string | null;
  pinned?: boolean;
  onConnectionHelp?: () => void;
  related?: ReactNode;
  onRead: () => void;
  onVideo: (tutorial: VideoTutorial) => void;
}) {
  const id = useId();
  const single = tabs.length === 1;
  const SectionList = single ? "div" : "ul";
  const SectionItem = single ? "div" : "li";
  const TaskHeading = single ? "h3" : "h5";
  const [picked, setPicked] = useState<string | null>(tab);
  const expanded =
    picked !== null && !tabs.some((entry) => entry.id === picked)
      ? tab
      : picked;

  return (
    <div className={`pb-6 leading-relaxed ${pinned ? "space-y-4 text-base" : "space-y-5 text-lg"}`}>
      <section>
        <h3 className="mb-2 font-semibold">{t`Trang này dùng để làm gì?`}</h3>
        <p><GuideText text={pageGuideIntro(page, options)} /></p>
      </section>
      <section>
        {!single && (
          <h3 className="mb-1 font-semibold">{t`Các mục trong trang`}</h3>
        )}
        <SectionList className="space-y-1">
          {tabs.map((entry) => {
            const guide = getPageGuide(page, entry.id, options);
            if (!guide) return null;
            const isExpanded = single || expanded === entry.id;
            const buttonId = `${id}-${entry.id}-button`;
            const detailId = `${id}-${entry.id}`;
            const videoId = guide.showVideo
              ? (guide.video ?? (entry.id === tab ? routeVideo : null))
              : null;
            const tutorial = videoId ? VIDEO_BY_ID[videoId] : undefined;

            return (
              <SectionItem key={entry.id}>
                {!single && (
                  <>
                    <h4>
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={detailId}
                        onClick={() => setPicked(isExpanded ? null : entry.id)}
                        className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 text-left font-semibold text-primary hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                      >
                        {entry.label}
                        <IconChevronDown
                          aria-hidden="true"
                          className={`h-5 w-5 shrink-0 ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    </h4>
                    <p className="pb-2 text-muted-foreground"><GuideText text={guide.summary} /></p>
                  </>
                )}
                <div
                  id={detailId}
                  role={single ? undefined : "region"}
                  aria-labelledby={single ? undefined : buttonId}
                  hidden={!isExpanded}
                >
                  {isExpanded && (
                    <div className="space-y-4 pb-3 pt-1">
                      {guide.tasks.map((task) => (
                        <section key={task.title}>
                          <TaskHeading className="mb-1 font-semibold">
                            <GuideText text={task.title} />
                          </TaskHeading>
                          <ol className="list-decimal space-y-3 pl-6">
                            {task.steps.map((step, index) => (
                              <li key={index}>
                                {typeof step === "string" ? <GuideText text={step} /> : (
                                  <>
                                    <GuideText text={step.instruction} />
                                    <ul className="mt-2 list-disc space-y-1 pl-5">
                                      {step.choices.map((choice) => (
                                        <li key={choice}><GuideText text={choice} /></li>
                                      ))}
                                    </ul>
                                  </>
                                )}
                              </li>
                            ))}
                          </ol>
                        </section>
                      ))}
                      {tutorial && (
                        <button
                          type="button"
                          className="block min-h-11 text-left font-medium text-primary underline underline-offset-4"
                          onClick={() => onVideo(tutorial)}
                        >
                          {t`Xem video hướng dẫn ${formatDuration(tutorial.duration)}`}
                        </button>
                      )}
                      {guide.article && (
                        <Link
                          to={`/docs/${guide.article.slug}`}
                          onClick={onRead}
                          className="flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
                        >
                          <GuideText text={guide.article.label} />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </SectionItem>
            );
          })}
        </SectionList>
      </section>
      {related}
      {onConnectionHelp && (
        <GuideLink onClick={() => {
          onRead();
          onConnectionHelp();
        }} />
      )}
      <p>
        <GuideText text={pinned
          ? t`Bạn có thể bấm dấu trừ ở góc trên bên phải cột “Hướng dẫn” để thu gọn. Bấm “Xem hướng dẫn” để mở lại.`
          : t`Khi đọc xong, bạn bấm dấu X ở góc trên bên phải khung “Hướng dẫn” để quay lại trang. Trên máy tính, bạn cũng có thể bấm phím Esc.`} />
      </p>
    </div>
  );
}
