import { t } from "@lingui/core/macro";
import { useState, type ReactNode } from "react";

import { VideoModal } from "@/components/HelpVideoButton";
import {
  formatDuration,
  getPosterUrl,
  pickViewport,
  VIDEO_BY_ID,
} from "@/lib/videoTutorials";

import { Trans } from "@lingui/react/macro";
/**
 * Empty-state card kèm video hướng dẫn — onboarding cho người mới.
 *
 * Hiển:
 *  - Title + description ngắn
 *  - Thumbnail (poster frame) với play overlay → click mở modal
 *  - Hàng thao tác nếu có
 *
 * Khác với <EmptyState> cũ: nhấn mạnh video tutorial thay vì chỉ
 * text + button.
 */
export function VideoEmptyState({
  videoId,
  title,
  description,
  actions,
}: {
  videoId: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  const tutorial = VIDEO_BY_ID[videoId];
  const [open, setOpen] = useState(false);
  const viewport = pickViewport();
  const poster = tutorial ? getPosterUrl(tutorial.spec, viewport) : "";

  return (
    <div className="rounded-[18px] bg-card p-3.5 space-y-3">
      <div className="space-y-2">
        <h3 className="text-[19px] font-bold">{title}</h3>
        <p className="text-[15px] leading-[1.45] text-muted-foreground">{description}</p>
      </div>

      {tutorial && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t`Xem video: ${tutorial.title}`}
          className="group relative block h-[132px] w-full overflow-hidden rounded-[14px] bg-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={poster}
            alt=""
            className="h-full w-full object-cover opacity-0 group-hover:opacity-20 transition-opacity"
            onError={(e) => {
              // Poster có thể chưa upload — fallback chỉ hiện overlay.
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center pb-6">
            <span className="size-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
          <span className="absolute inset-x-0 bottom-3 text-xs tabular-nums text-muted-foreground">
            <Trans>
            {formatDuration(tutorial.duration)} · video hướng dẫn
            </Trans>
          </span>
        </button>
      )}

      {actions}

      {tutorial && open && (
        <VideoModal tutorial={tutorial} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
