import type { ReactNode } from "react";
import { GuideLink } from "@/components/GuideLink";
import { GuideText } from "@/components/GuideText";
import { PageGuideColumn } from "@/components/PageGuideColumn";
import { t } from "@lingui/core/macro";
import { useContext, useId, useRef, useState, useSyncExternalStore } from "react";
import { ClanSideContext } from "@/components/clanSideContext";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";

import { VideoModal } from "@/components/HelpVideoButton";
import { IconChevronDown, IconHelp } from "@/components/icons";
import { SIDE_COLUMN_CARD, SIDE_COLUMN_LINK, SideColumn, SideColumnRowContent } from "@/components/SideColumn";
import { sideGuideSlot } from "@/lib/sideTabsSlot";
import { SidePanel } from "@/components/SidePanel";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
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

/** Màn rộng: cột hướng dẫn mở sẵn, trừ khi người dùng đã thu gọn. */
function readClosed(): boolean | null {
  try {
    const saved = localStorage.getItem(CLOSED_KEY);
    return saved === null ? null : saved === "1";
  } catch {
    return null;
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
  dialogOnly = false,
}: {
  page: GuidePage;
  tab?: string;
  tabs?: readonly GuideSection[];
  options?: GuideOptions;
  hidden?: boolean;
  onConnectionHelp?: () => void;
  related?: ReactNode;
  /** Vẽ nút mở hướng dẫn thành một hàng danh sách thay vì chữ liên kết. */
  row?: { className: string; content: ReactNode; label?: string };
  dialogOnly?: boolean;
}) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [video, setVideo] = useState<VideoTutorial | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wide = useMediaQuery(DESKTOP_QUERY);
  // Cùng cách của cột "Dành cho bạn": từ 1200px mở sẵn, hẹp hơn thì thu gọn thành thanh dọc.
  const roomy = useMediaQuery("(min-width: 1200px)");
  const [choice, setClosed] = useState(readClosed);
  const closed = choice ?? !roomy;
  // Cột giữ nguyên khi mở ngăn kéo: ngăn kéo phủ lên trên, nội dung trang không bị giật qua lại.
  const inClan = useContext(ClanSideContext);
  const column = wide && !dialogOnly && !inClan;
  // Trang của dòng họ: cột phải là "Dành cho bạn", nút hướng dẫn nằm trong cột đó. Cột thu gọn / màn hẹp thì nút ở lại trang.
  const sideSlot = useSyncExternalStore(sideGuideSlot.subscribe, sideGuideSlot.get, () => null);
  const inSide = inClan && !dialogOnly ? sideSlot : null;

  function openGuide() {
    trigger.current?.focus();
    setOpen(true);
    track("page_guide_opened", { page, tab }, { omitPageContext: true });
  }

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
      {/* Màn rộng đã có cột (mở, hoặc thanh dọc khi thu gọn) nên không cần nút. */}
      {inSide && createPortal(
        <div className={SIDE_COLUMN_CARD}>
          <button ref={trigger} type="button" aria-label={row?.label} aria-haspopup="dialog" aria-expanded={open} onClick={openGuide} className={`${SIDE_COLUMN_LINK} w-full text-left font-semibold`}>
            <SideColumnRowContent icon={<IconHelp />}>{t`Xem hướng dẫn`}</SideColumnRowContent>
          </button>
        </div>,
        inSide,
      )}
      {!column && !inSide && (
        <button
          ref={trigger}
          type="button"
          aria-label={row?.label}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={openGuide}
          className={row ? `print-hide ${row.className}` : "print-hide inline-flex items-center gap-1.5 text-sm text-primary hover:underline"}
        >
          {row ? row.content : <><IconHelp className="h-4 w-4" aria-hidden="true" />{t`Xem hướng dẫn`}</>}
        </button>
      )}
      {column && (
        <SideColumn
          title={t`Hướng dẫn`}
          closed={closed}
          onToggle={() => toggleColumn(!closed)}
          openLabel={t`Mở cột hướng dẫn`}
          closeLabel={t`Thu gọn cột hướng dẫn`}
          collapsedIcon={<IconHelp className="size-[22px]" />}
        >
          <PageGuideColumn
            key={`${page}:${tab}`}
            page={page}
            tab={tab}
            tabs={tabs}
            options={options}
            routeVideo={videoIdForRoute(pathname)}
            related={related}
            onConnectionHelp={onConnectionHelp}
            onVideo={setVideo}
          />
        </SideColumn>
      )}
      {open && !column && (
        <SidePanel
          open
          title={t`Hướng dẫn`} subtitle={t`Cách dùng trang này.`}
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
    <div className="space-y-5 pb-6 text-lg leading-relaxed">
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
                        className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 text-left font-semibold text-primary hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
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
        <GuideText text={t`Khi đọc xong, bạn bấm dấu X ở góc trên bên phải khung “Hướng dẫn” để quay lại trang. Trên máy tính, bạn cũng có thể bấm phím Esc.`} />
      </p>
    </div>
  );
}
