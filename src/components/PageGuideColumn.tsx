import { t } from "@lingui/core/macro";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { GuideLink } from "@/components/GuideLink";
import { GuideText } from "@/components/GuideText";
import { IconBook, IconChevronDown, IconChevronRight, IconPlay } from "@/components/icons";
import {
  getPageGuide,
  pageGuideIntro,
  type GuideOptions,
  type GuidePage,
} from "@/lib/pageGuide";
import { formatDuration, VIDEO_BY_ID, type VideoTutorial } from "@/lib/videoTutorials";

const CARD = "overflow-hidden rounded-2xl bg-card";
/** Đường kẻ giữa các dòng, bắt đầu từ cột chữ. */
const LINE =
  "[&>*+*]:relative [&>*+*]:before:pointer-events-none [&>*+*]:before:absolute [&>*+*]:before:right-0 [&>*+*]:before:top-0 [&>*+*]:before:border-t-[0.5px] [&>*+*]:before:border-[color:var(--ke)] [&>*+*]:before:content-['']";
const GROUP_TITLE = "px-3.5 font-sans text-[13px] font-semibold text-muted-foreground";
const ROW = "flex min-h-[52px] w-full items-center gap-3 px-3.5 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

/** Nội dung cột hướng dẫn trên máy tính (bản vẽ DsHuongDanMay): các mục và các bước nằm trong thẻ. */
export function PageGuideColumn({
  page,
  tab,
  tabs,
  options,
  routeVideo,
  onConnectionHelp,
  related,
  onVideo,
}: {
  page: GuidePage;
  tab: string;
  tabs: readonly { id: string; label: string }[];
  options: GuideOptions;
  routeVideo: string | null;
  onConnectionHelp?: () => void;
  related?: ReactNode;
  onVideo: (tutorial: VideoTutorial) => void;
}) {
  const id = useId();
  const single = tabs.length === 1;
  const [picked, setPicked] = useState<string | null>(tab);
  const expanded = picked !== null && !tabs.some((entry) => entry.id === picked) ? tab : picked;
  const shownId = single ? tabs[0].id : expanded;
  const guide = shownId ? getPageGuide(page, shownId, options) : null;
  const videoId = guide?.showVideo ? (guide.video ?? (shownId === tab ? routeVideo : null)) : null;
  const tutorial = videoId ? VIDEO_BY_ID[videoId] : undefined;
  const detailId = `${id}-detail`;
  // Các bước nằm sau cả thẻ danh sách mục: người dùng tự mở mục nào thì đưa con trỏ tới đó.
  const detail = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) detail.current?.focus({ preventScroll: true });
    if (opened.current) detail.current?.scrollIntoView?.({ block: "nearest" });
    opened.current = false;
  }, [shownId]);

  return (
    <div className="grid content-start gap-4 text-[15px] leading-normal">
      <section>
        <h3 className="sr-only">{t`Trang này dùng để làm gì?`}</h3>
        <p className="px-1.5"><GuideText text={pageGuideIntro(page, options)} plain /></p>
      </section>

      {!single && (
        <section className="grid gap-1.5">
          <h3 className={GROUP_TITLE}>{t`Các mục trong trang`}</h3>
          <ul className={`${CARD} ${LINE} [&>*+*]:before:left-3.5`}>
            {tabs.map((entry) => {
              const item = getPageGuide(page, entry.id, options);
              if (!item) return null;
              const open = shownId === entry.id;
              return (
                <li key={entry.id}>
                  <button
                    id={`${id}-${entry.id}-button`}
                    type="button"
                    aria-expanded={open}
                    aria-controls={open ? detailId : undefined}
                    aria-label={entry.label}
                    aria-describedby={`${id}-${entry.id}-summary`}
                    onClick={() => {
                      opened.current = !open;
                      setPicked(open ? null : entry.id);
                    }}
                    className={ROW}
                  >
                    <span className="grid min-w-0 flex-1">
                      <span className={`font-semibold ${open ? "text-primary" : ""}`}>{entry.label}</span>
                      <span id={`${id}-${entry.id}-summary`} className="text-[13px] text-muted-foreground">
                        <GuideText text={item.summary} plain />
                      </span>
                    </span>
                    <IconChevronDown aria-hidden="true" className={`size-[18px] shrink-0 text-muted-foreground ${open ? "rotate-180" : ""}`} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {guide && (
        <div
          id={detailId}
          ref={detail}
          tabIndex={-1}
          role={single ? undefined : "region"}
          aria-labelledby={single ? undefined : `${id}-${shownId}-button`}
          className="grid gap-4 outline-none"
        >
          <h3 className="sr-only">{tabs.find((entry) => entry.id === shownId)?.label}</h3>
          {guide.tasks.map((task) => (
            <section key={task.title} className="grid gap-1.5">
              <h4 className={GROUP_TITLE}><GuideText text={task.title} plain /></h4>
              <ol className={`${CARD} ${LINE} [counter-reset:buoc] [&>*+*]:before:left-[50px]`}>
                {task.steps.map((step, index) => (
                  <li key={index} className="flex gap-3 px-3.5 py-[11px]">
                    <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-soft text-[13px] font-bold text-primary">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      {typeof step === "string" ? <GuideText text={step} plain /> : (
                        <>
                          <GuideText text={step.instruction} plain />
                          <ul className="mt-2 list-disc space-y-1 pl-5">
                            {step.choices.map((choice) => (
                              <li key={choice}><GuideText text={choice} plain /></li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          {(tutorial || guide.article) && (
            <div className={`${CARD} ${LINE} [&>*+*]:before:left-[46px]`}>
              {tutorial && (
                <button type="button" className={ROW} onClick={() => onVideo(tutorial)}>
                  <IconPlay className="size-5 shrink-0 text-primary" />
                  <span className="flex-1">{t`Xem video hướng dẫn ${formatDuration(tutorial.duration)}`}</span>
                  <IconChevronRight className="size-[18px] shrink-0 text-muted-foreground" />
                </button>
              )}
              {guide.article && (
                <Link to={`/docs/${guide.article.slug}`} className={ROW}>
                  <IconBook className="size-5 shrink-0 text-primary" />
                  <span className="flex-1"><GuideText text={guide.article.label} plain /></span>
                  <IconChevronRight className="size-[18px] shrink-0 text-muted-foreground" />
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {related}
      {onConnectionHelp && <GuideLink onClick={onConnectionHelp} />}
    </div>
  );
}
