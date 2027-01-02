import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { AppLogo } from "@/components/AppLogo";
import { TimelineIcon } from "@/components/timeline/TimelineIcon";
import { pickScene, TimelineScene } from "@/components/timeline/TimelineScene";
import { parseImageRef } from "@/lib/timeline/images";
import { creditText, findLibraryPhotoByUrl } from "@/lib/timeline/photoLibrary";
import type { MilestoneContext } from "@/lib/timeline/context";
import type { Milestone } from "@/lib/timeline/mergeTimeline";
import { useAppPosterThemeId } from "@/lib/timeline/appPosterTheme";
import { getPosterTheme, type PosterTheme } from "@/lib/timeline/themes";
import { dedupeContexts } from "@/lib/timeline/context";

import { t } from "@lingui/core/macro";

/**
 * Poster dòng thời gian — nền giấy kem cố định (không đổi theo giao diện sáng/tối) để khi xuất ảnh/in
 * cho ra đúng một diện mạo. Một component cho cả trang xem lẫn xuất poster; hai kiểu xếp:
 *  - "horizontal": trục nằm ngang, cuộn ngang (giống poster mẫu, hợp màn rộng / in);
 *  - "vertical": trục dọc, cuộn dọc (hợp điện thoại).
 * Hai kiểu dùng chung các mảnh (nhãn, khung ảnh, chữ, thẻ bối cảnh) nên đổi kiểu vẽ chỉ sửa một chỗ.
 */
const ThemeCtx = createContext<PosterTheme>(getPosterTheme(null));
const useTheme = () => useContext(ThemeCtx);

/** Phần của mốc mà poster cần vẽ (Milestone thoả mãn). */
export type PosterEntry = Pick<
  Milestone,
  "key" | "bucket" | "year" | "era" | "title" | "body" | "iconKey" | "context" | "imageUrl"
>;

export interface PosterMilestone {
  c: PosterEntry;
  /** URL ảnh người đại diện (đã ký); thiếu thì dùng hình minh hoạ theo `iconKey`. */
  photoUrl?: string | null;
}

export type PosterLayout = "horizontal" | "vertical";

export function TimelinePoster({
  clanName,
  items,
  tagline,
  onSelect,
  layout = "horizontal",
  themeId,
  bare = false,
  qrUrl,
  title,
  subtitle,
  quote,
  iconFrames = !bare,
  compact = false,
  plain = false,
}: {
  /** Tên hiện trong tiêu đề (dòng họ); bỏ qua khi `bare`. */
  clanName: string;
  items: PosterMilestone[];
  tagline?: string;
  /** Có = bấm vào một mốc để sửa (người có quyền sửa). */
  onSelect?: (c: PosterEntry) => void;
  layout?: PosterLayout;
  /** Mẫu nền (xem lib/timeline/themes.ts); mặc định "Giấy kem". */
  themeId?: string | null;
  /**
   * Chế độ nhúng (dòng thời gian của một người trong Danh bạ): KHÔNG tiêu đề / câu chốt, khung ảnh chỉ hiện khi
   * mốc có hình thật (không chèn biểu tượng cho từng dòng), và nếu không mốc nào có thẻ bối cảnh thì xếp một bên.
   */
  bare?: boolean;
  /** Có = in mã QR (quét để xem dòng thời gian) ở chân poster; xuất PDF/PNG cũng mang theo mã này. */
  qrUrl?: string | null;
  /** Tiêu đề thay cho "Dòng họ {tên}" (vd. tên một người cho dòng thời gian cá nhân). */
  title?: string;
  /** Dòng nghiêng dưới tiêu đề (mặc định "Câu chuyện qua các thế hệ"). */
  subtitle?: string;
  /** Câu chốt ở chân poster (mặc định "Mỗi thế hệ một hành trình — chung một cội nguồn."). */
  quote?: string;
  /**
   * Mốc không có hình thật vẫn vẽ khung ảnh kèm biểu tượng (mặc định: có, trừ chế độ nhúng `bare`). Dòng thời gian
   * một người thường có nhiều mốc nên tắt để khỏi chèn hàng chục khung biểu tượng.
   */
  iconFrames?: boolean;
  /** Bản gọn cho thẻ nhúng trên máy tính: bỏ đầu đề và chân poster, cột hẹp — cả poster vừa một màn hình. */
  compact?: boolean;
  /** Trong thẻ: mốc là chính, xếp một phía; bối cảnh thời đại chỉ còn một dòng chữ mờ, bấm mới mở. */
  plain?: boolean;
}) {
  const appThemeId = useAppPosterThemeId();
  const th = getPosterTheme(themeId || appThemeId);
  // Chỉ dòng thời gian CẢ HỌ bỏ thẻ lặp; của một người (`bare` hoặc có `title` riêng) giữ thẻ ở mọi mốc.
  const shown = bare || title
    ? items
    : dedupeContexts(items, (it) => it.c.context, (it) => ({ ...it, c: { ...it.c, context: null } }));
  // Tên dòng họ thường đã có chữ "Họ" ("Họ Hồ") → bỏ đi để tiêu đề không thành "Dòng họ Họ Hồ".
  const shortName = clanName.replace(/^\s*họ\s+/i, "").trim() || clanName;
  return (
    <ThemeCtx.Provider value={th}>
    <div
      // Trong thẻ (plain): không nền, không viền riêng — khỏi thành hộp lồng trong thẻ.
      className={`overflow-hidden text-[1rem]/[1.6] ${plain ? "" : "rounded-[calc(var(--radius)-2px)] border shadow-sm"}`}
      style={{ background: plain ? undefined : th.bg, color: th.text, borderColor: th.border, "--tl-panel": th.panel ?? "rgba(255,255,255,.35)" } as React.CSSProperties}
    >
      <SealFilter />
      {!bare && !compact && (
      <header className="px-4 pt-7 text-center">
        <div className="mx-auto mb-2 flex justify-center">
          <AppLogo size={44} />
        </div>
        <h2
          className="font-serif text-3xl font-bold uppercase tracking-wide"
          style={{ color: th.ink }}
        >
          {title ?? t`Dòng họ ${shortName}`}
        </h2>
        <p className="mt-1 font-serif text-[1.125rem]/[1.75rem] italic" style={{ color: th.green }}>
          {subtitle ?? t`Câu chuyện qua các thế hệ`}
        </p>
        {tagline && (
          <p className="mt-1 text-[0.875rem]/[1.25rem]" style={{ color: th.muted }}>
            {tagline}
          </p>
        )}
      </header>
      )}

      {plain ? (
        <Plain items={shown} onSelect={onSelect} horizontal={layout === "horizontal"} />
      ) : layout === "vertical" ? (
        <Vertical items={shown} onSelect={onSelect} iconFrames={iconFrames} />
      ) : (
        <Horizontal items={shown} onSelect={onSelect} iconFrames={iconFrames} compact={compact} />
      )}

      {!bare && !compact && (
        <footer className="flex items-center gap-3 px-8 pb-5 pt-1">
          {qrUrl && <PosterQr url={qrUrl} />}
          <div className="min-w-0 space-y-1 text-left">
            <p className="font-serif text-[0.75rem]/[1rem] italic" style={{ color: th.ink }}>
              {quote ?? t`Mỗi thế hệ một hành trình — chung một cội nguồn.`}
            </p>
            {qrUrl && (
              <p className="text-[11px] leading-snug" style={{ color: th.muted }}>
                {t`Quét mã để xem dòng thời gian của dòng họ trên điện thoại`}
              </p>
            )}
          </div>
        </footer>
      )}
    </div>
    </ThemeCtx.Provider>
  );
}

/** Mã QR dẫn tới trang xem dòng thời gian — nền trắng, chữ đen để quét được trên mọi mẫu nền. */
function PosterQr({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const QR = (await import("qrcode")).default;
        const data = await QR.toDataURL(url, {
          width: 240,
          margin: 1,
          errorCorrectionLevel: "M",
          color: { dark: "#1F1A17", light: "#FFFFFF" },
        });
        if (!cancelled) setSrc(data);
      } catch {
        if (!cancelled) setSrc(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url]);
  if (!src) return null;
  return (
    <img
      src={src}
      alt={t`Mã QR xem dòng thời gian`}
      width={64}
      height={64}
      className="shrink-0 rounded bg-white p-0.5 shadow-sm"
    />
  );
}

// ─── Các mảnh dùng chung ───────────────────────────────────────────

/** Vùng bấm được (khi có quyền sửa): cả nhãn + ảnh + chữ của một mốc. */
function Clickable({
  c,
  onSelect,
  className,
  style,
  children,
}: {
  c: PosterEntry;
  onSelect?: (c: PosterEntry) => void;
  className: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  if (!onSelect)
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t`Sửa mốc ${c.title}`}
      style={style}
      onClick={() => onSelect(c)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(c);
        }
      }}
      className={`${className} cursor-pointer transition-colors hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2`}
    >
      {children}
    </div>
  );
}

/** "inherit": không tự căn — chữ theo lớp căn của khối cha (dùng cho kiểu dọc so le, căn khác nhau theo bên). */
type Align = "center" | "left" | "right" | "inherit";
const ALIGN_CLASS: Record<Align, string> = {
  center: "text-center",
  left: "text-left",
  right: "text-right",
  inherit: "",
};

/** Khung ảnh trắng kiểu polaroid, hơi nghiêng; không có ảnh thì dùng hình minh hoạ. */
function Photo({
  c,
  photoUrl,
  tilt,
}: {
  c: PosterEntry;
  photoUrl?: string | null;
  tilt: number;
}) {
  const th = useTheme();
  return (
    <div
      className="w-full bg-white p-1.5 shadow-md"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <div
        className="relative flex aspect-[4/3] items-center justify-center overflow-hidden"
        style={{
          background: photoUrl ? "#e9e0cc" : "linear-gradient(160deg,#EFE3C6,#E2D2AC)",
          color: th.noteInk,
        }}
      >
        <PhotoContent c={c} photoUrl={photoUrl} />
      </div>
    </div>
  );
}

/** Nội dung khung ảnh: hình riêng của mốc (thư viện / link) thắng ảnh người; không có gì thì dùng biểu tượng. */
export function PhotoContent({
  c,
  photoUrl,
}: {
  c: Pick<PosterEntry, "imageUrl" | "iconKey"> & { key?: string };
  photoUrl?: string | null;
}) {
  const ref = parseImageRef(c.imageUrl);
  const [broken, setBroken] = useState(false);
  // Mốc chưa có hình: tự chọn một cảnh minh hoạ trong thư viện (ổn định theo khoá mốc) thay vì chỉ một biểu tượng trơ.
  const icon = c.key ? (
    <TimelineScene id={pickScene(c.key, c.iconKey)} className="absolute inset-0 h-full w-full" />
  ) : (
    <TimelineIcon name={c.iconKey} className="h-14 w-14 opacity-80" />
  );
  if (ref?.kind === "lib") {
    return <TimelineScene id={ref.id} className="absolute inset-0 h-full w-full" />;
  }
  const src = ref?.kind === "url" && !broken ? ref.url : (photoUrl ?? null);
  if (!src) return icon;
  const isExternal = ref?.kind === "url" && !broken;
  // Ảnh tư liệu từ thư viện (CC BY / CC BY-SA bắt buộc ghi công): hiện dòng ghi nguồn nhỏ dưới ảnh.
  const credit = isExternal ? findLibraryPhotoByUrl(ref.url) : null;
  return (
    <>
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={isExternal ? () => setBroken(true) : undefined}
      className={`h-full w-full object-cover ${isExternal ? "" : "[filter:sepia(0.35)_contrast(1.02)]"}`}
    />
    {credit && (
      <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1.5 py-0.5 text-left text-[10px] leading-tight text-white">
        {creditText(credit)}
      </span>
    )}
    </>
  );
}

// ─── Chữ cắt gọn + "Xem thêm" ───────────────────────────────────────
// Mô tả mốc / ý bối cảnh dài ngắn rất khác nhau làm bố cục lệch. Tiêu đề và mô tả hiện 2 dòng, ý bối cảnh 4 dòng (style nội tuyến để xuất
// PNG/PDF cũng cắt đúng); nếu bị cắt thì có nút "Xem thêm" mở khung đọc đủ (nút không đưa vào file xuất) và rê chuột xem đầy đủ.

const CLAMP_LINES = 4;
/** Tiêu đề và mô tả của mốc: 2 dòng, căn đều hai bên. */
const TEXT_LINES = 2;

function useIsClamped<T extends HTMLElement>(dep: unknown) {
  const ref = useRef<T>(null);
  const [clamped, setClamped] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) setClamped(el.scrollHeight - el.clientHeight > 1);
  }, [dep]);
  return { ref, clamped };
}

function FullTextDialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div
      data-poster-ui
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border bg-card p-5 text-card-foreground shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-serif text-lg font-bold leading-snug">{title}</h3>
          <button type="button" onClick={onClose} aria-label={t`Đóng`} className="shrink-0 rounded-md px-2 py-1 text-muted-foreground hover:bg-hover">
            ✕
          </button>
        </div>
        <div className="mt-3 text-base leading-relaxed">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Khối chữ cắt gọn (mặc định 4 dòng); bị cắt thì có nút "Xem thêm" mở khung đọc đủ. `tag` p / ul tuỳ nội dung. */
function ClampedBlock({
  title,
  full,
  tooltip,
  className,
  children,
  as: Tag = "div",
  lines = CLAMP_LINES,
}: {
  lines?: number;
  title: string;
  /** Nội dung đầy đủ trong khung đọc. */
  full: ReactNode;
  /** Chuỗi thuần cho tooltip khi rê chuột. */
  tooltip: string;
  className?: string;
  children: ReactNode;
  as?: "div" | "ul";
}) {
  const { ref, clamped } = useIsClamped<HTMLElement>(tooltip);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tag
        ref={ref as never}
        title={clamped ? tooltip : undefined}
        className={className}
        style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden" }}
      >
        {children}
      </Tag>
      {clamped && (
        <span
          data-poster-ui
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              setOpen(true);
            }
          }}
          className="mt-0.5 inline-block cursor-pointer text-[11px] font-semibold underline underline-offset-2 opacity-80 hover:opacity-100 max-sm:py-2 max-sm:text-[15px]"
        >
          {t`Xem thêm`}
        </span>
      )}
      {open && (
        <FullTextDialog title={title} onClose={() => setOpen(false)}>
          {full}
        </FullTextDialog>
      )}
    </>
  );
}

function Text({ c, align, tight }: { c: PosterEntry; align: Align; tight?: boolean }) {
  const th = useTheme();
  return (
    <div className={ALIGN_CLASS[align]}>
      <p
        className={`${tight ? "" : "mt-3 "}break-words text-justify text-[0.875rem]/[1.25rem] font-semibold leading-snug max-sm:text-[18px]/[1.4]`}
        style={{ color: th.ink, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: TEXT_LINES, overflow: "hidden" }}
        title={c.title}
      >
        {c.title}
      </p>
      {c.body ? (
        <ClampedBlock title={c.title} tooltip={c.body} full={<p className="whitespace-pre-line break-words">{c.body}</p>} lines={TEXT_LINES} className="mt-1 break-words text-justify text-[0.75rem]/[1rem] leading-relaxed max-sm:text-[16px]/[1.55]">
          {c.body}
        </ClampedBlock>
      ) : null}
    </div>
  );
}

/** Bối cảnh thu thành một dòng, bấm mới mở (điện thoại và trong thẻ; xuất file thì mở sẵn, xem exportPoster). */
function ContextLine({ era, quiet, className = "" }: { era: MilestoneContext; quiet?: boolean; className?: string }) {
  const th = useTheme();
  return (
    <details className={`group min-w-0 ${quiet ? "text-[14px]" : "text-[15px]"} ${className}`} style={{ color: quiet ? th.muted : th.text }}>
      {/* Trong thẻ: đúng một dòng sát tiêu đề (mở ra mới xuống dòng); vùng bấm nới bằng lớp giả, không chiếm chỗ. */}
      <summary className={`flex cursor-pointer gap-2 ${quiet ? "relative list-none items-start before:absolute before:inset-x-0 before:-inset-y-2.5" : "min-h-11 items-center"}`}>
        {!quiet && <TimelineIcon name={era.iconKey} className="h-5 w-5 shrink-0" />}
        <span className={`min-w-0 underline decoration-dotted underline-offset-4 ${quiet ? "truncate group-open:whitespace-normal" : ""}`}>
          {!era.title || era.title === t`Bối cảnh` ? t`Bối cảnh` : t`Bối cảnh: ${era.title}`}
        </span>
      </summary>
      <ul className="list-disc space-y-1 pl-5 text-[16px]/[1.55]">
        {era.bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    </details>
  );
}

/** Thẻ "giấy ghi chú" bối cảnh thời đại. */
function EraNote({ era, i }: { era?: MilestoneContext | null; i: number }) {
  const th = useTheme();
  if (!era) return null;
  return (
    <div
      className="h-full rounded-[calc(var(--radius)-2px)] p-2.5 text-[0.75rem]/[1rem] shadow-sm"
      style={{ background: th.notes[i % th.notes.length], color: th.noteText }}
    >
      <div className="mb-1 flex items-center gap-1.5">
        <TimelineIcon name={era.iconKey} className="h-5 w-5 shrink-0" />
        <p className="font-serif text-[13px] font-bold leading-tight" style={{ color: th.noteInk }}>
          {era.title}
        </p>
      </div>
      <ClampedBlock
        as="ul"
        title={era.title}
        tooltip={era.bullets.join("\n")}
        full={
          <ul className="list-disc space-y-1 pl-5">
            {era.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        }
        className="list-disc space-y-0.5 pl-4 text-justify"
      >
        {era.bullets.slice(0, 3).map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ClampedBlock>
    </div>
  );
}

/**
 * Con triện trên trục, NĂM nằm trong dấu — theo mẫu triện thật: khung chữ nhật ngang bo góc, viền đậm màu đỏ son, chữ
 * đỏ trên nền giấy, nét hơi lem như khắc tay (bộ lọc `seal-rough` trong poster) và nghiêng nhẹ xen kẽ như đóng tay.
 * Nền trùng màu giấy để che đường trục phía sau; màu mực theo mẫu nền (đỏ son trên nền sáng, vàng trên nền đỏ / tối).
 */
function Seal({ year, era, tilt = 0 }: { year: number; era?: string | null; tilt?: number }) {
  const th = useTheme();
  return (
    <span
      className={`relative flex w-[4.75rem] flex-col items-center justify-center rounded-[5px] border-[3px] font-serif font-bold leading-none ${era ? "h-[3.5rem] py-1" : "h-9"}`}
      style={{
        color: th.seal,
        borderColor: th.seal,
        background: th.solid,
        boxShadow: `0 0 0 4px ${th.solid}`,
        transform: `rotate(${tilt}deg)`,
        filter: "url(#seal-rough)",
      }}
    >
      <span className="text-[1.125rem]/[1.75rem] tracking-wide">{year}</span>
      {era && <span className="mt-0.5 whitespace-nowrap text-[11px] font-bold leading-[1.4]">{era}</span>}
    </span>
  );
}

/** Bộ lọc làm nét viền / chữ con triện hơi lem như khắc tay — đặt TRONG poster để xuất PNG/PDF mang theo. */
function SealFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id="seal-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.8" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}

// ─── Kiểu trong thẻ: thẳng hàng, một mép trái ──────────────────────
// Mỗi mốc: năm → chấm trên trục → tiêu đề, mô tả → bối cảnh. Xếp ngang thì các hàng bằng nhau giữa các mốc (subgrid).

function Plain({
  items,
  onSelect,
  horizontal,
}: {
  items: PosterMilestone[];
  onSelect?: (c: PosterEntry) => void;
  horizontal: boolean;
}) {
  const th = useTheme();
  const dot = (
    <span aria-hidden="true" className="relative z-10 block size-3.5 rounded-full border-[3px]" style={{ borderColor: th.seal, background: th.solid }} />
  );
  // Cột chia vừa khít khung (2, 3 hoặc 4 mốc) để không mốc nào bị cắt ngang.
  return (
    <div className={horizontal ? "snap-x snap-mandatory overflow-x-auto [container-type:inline-size]" : ""}>
      <ol className={horizontal ? "grid grid-flow-col grid-rows-[repeat(5,auto)] justify-start gap-x-4 [grid-auto-columns:calc((100cqw-1rem)/2)] [@container(min-width:720px)]:[grid-auto-columns:calc((100cqw-2rem)/3)] [@container(min-width:960px)]:[grid-auto-columns:calc((100cqw-3rem)/4)]" : "space-y-4"}>
        {items.map(({ c, photoUrl }, i) => (
          <li key={c.key} data-tl-stop className={horizontal ? "row-span-5 grid min-w-0 snap-start grid-rows-subgrid content-start gap-y-1" : "relative pl-7"}>
            <p className="whitespace-nowrap font-serif text-[18px]/[1.4] font-bold" style={{ color: th.seal }}>
              {c.era ? `${c.year} · ${c.era}` : String(c.year)}
            </p>
            {horizontal ? (
              <span className="relative flex h-3.5 items-center">
                {/* Trục nối sang mốc sau, qua cả khe cột. */}
                {i < items.length - 1 && <span className="absolute -right-4 left-3.5 h-0.5" style={{ background: th.line }} />}
                {dot}
              </span>
            ) : (
              <span className="absolute left-0 top-[5px]">{dot}</span>
            )}
            <Clickable c={c} onSelect={onSelect} className="mt-1 min-w-0 rounded-md">
              <p className="line-clamp-2 break-words text-[17px]/[1.35] font-bold max-sm:text-[18px]/[1.4]" style={{ color: th.ink }} title={c.title}>
                {c.title}
              </p>
            </Clickable>
            {c.context ? <ContextLine era={c.context} quiet /> : <span />}
            <div className="min-w-0">
              {c.body && (
                <ClampedBlock title={c.title} tooltip={c.body} full={<p className="whitespace-pre-line break-words">{c.body}</p>} lines={TEXT_LINES} className="break-words text-[14px]/[1.45] max-sm:text-[16px]/[1.55]">
                  {c.body}
                </ClampedBlock>
              )}
              {/* Ảnh đặt cuối để các hàng chữ luôn ngang nhau. */}
              {(c.imageUrl || photoUrl) && (
                <div className="mt-2 max-w-sm">
                  <Photo c={c} photoUrl={photoUrl} tilt={0} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ─── Kiểu ngang: SO LE trên / dưới trục ────────────────────────────
// Mốc lẻ (1, 3, …): thẻ bối cảnh PHÍA TRÊN trục, ảnh + mô tả PHÍA DƯỚI; mốc chẵn đảo lại.

function Horizontal({
  items,
  onSelect,
  iconFrames,
  compact,
}: {
  items: PosterMilestone[];
  onSelect?: (c: PosterEntry) => void;
  iconFrames?: boolean;
  compact?: boolean;
}) {
  const th = useTheme();
  // Không mốc nào có thẻ bối cảnh (dòng thời gian một người): so le trên / dưới chỉ để lại những khoảng trống lớn và
  // chữ trôi lơ lửng → xếp MỘT phía (dưới trục), mỗi mốc là một thẻ nối với dấu triện, cột cố định xếp từ trái.
  const oneSide = items.every((it) => !it.c.context);
  // Poster dòng họ: mỗi cột 20rem → 22rem, dải căn giữa (ít mốc không dồn về một bên); nhiều mốc thì cuộn ngang.
  const n = Math.max(items.length, 1);
  // Cột rộng để 2 dòng chữ còn đủ nghĩa; điện thoại rất hẹp thì theo bề ngang màn hình.
  const colMin = compact ? "min(15rem, 82vw)" : "min(20rem, 82vw)";
  const cols = oneSide ? `repeat(${n}, ${colMin})` : `repeat(${n}, minmax(${colMin}, ${compact ? "16rem" : "22rem"}))`;
  return (
    <div className="overflow-x-auto">
      <div className={`px-2 pb-6 sm:px-8 ${oneSide ? "pt-6" : "pt-5"}`}>
        <div
          className={`grid gap-x-4 ${oneSide ? "" : "justify-center"}`}
          style={{
            gridTemplateColumns: cols,
            minWidth: oneSide ? undefined : `calc(${n} * ${colMin} + ${n - 1} * 1rem)`,
          }}
        >
          {/* Hàng 1 (trên trục): mốc lẻ = thẻ bối cảnh, mốc chẵn = ảnh + mô tả — chỉ khi xếp so le */}
          {!oneSide &&
            items.map(({ c, photoUrl }, i) => {
              const flip = i % 2 === 1; // flip: ảnh + mô tả ở TRÊN, bối cảnh ở DƯỚI
              return flip ? (
                <Clickable
                  key={`top-${c.key}`}
                  c={c}
                  onSelect={onSelect}
                  className="flex flex-col items-stretch self-end rounded-xl p-3"
                  style={{ gridRow: 1, gridColumn: i + 1 }}
                >
                  {(iconFrames || c.imageUrl || photoUrl) && (
                    <div className="w-full">
                      <Photo c={c} photoUrl={photoUrl} tilt={i % 2 ? 1.2 : -1.2} />
                    </div>
                  )}
                  <Text c={c} align="left" tight={!(iconFrames || c.imageUrl || photoUrl)} />
                </Clickable>
              ) : (
                <div
                  key={`top-${c.key}`}
                  className="self-end"
                  style={{ gridRow: 1, gridColumn: i + 1 }}
                >
                  <EraNote era={c.context} i={i} />
                </div>
              );
            })}

          {/* Hàng 2: trục thời gian + con triện năm */}
          <div className="relative my-4 h-14" style={{ gridColumn: "1 / -1", gridRow: 2 }}>
            <div
              className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full"
              style={{ background: th.line }}
            />
          </div>
          {items.map(({ c }, i) => (
            <div
              key={`d-${c.key}`}
              data-tl-stop
              className={`relative z-10 my-4 flex h-14 items-center ${oneSide ? "justify-start" : "justify-center"}`}
              style={{ gridRow: 2, gridColumn: i + 1 }}
            >
              <Seal year={c.year} era={c.era} tilt={i % 2 ? 1.5 : -1.5} />
              {oneSide && (
                // nét nối con triện → thẻ nội dung bên dưới
                <span
                  className="absolute left-[2.375rem] top-full h-4 w-0.5 -translate-x-1/2"
                  style={{ background: th.line }}
                />
              )}
            </div>
          ))}

          {/* Hàng 3 (dưới trục): so le thì ngược với hàng 1; một phía thì mọi mốc đều ở đây, trong thẻ */}
          {items.map(({ c, photoUrl }, i) => {
            const flip = !oneSide && i % 2 === 1;
            return flip ? (
              <div
                key={`bot-${c.key}`}
                className="self-start"
                style={{ gridRow: 3, gridColumn: i + 1 }}
              >
                <EraNote era={c.context} i={i} />
              </div>
            ) : (
              <Clickable
                key={`bot-${c.key}`}
                c={c}
                onSelect={onSelect}
                className={`flex flex-col items-stretch self-start rounded-xl p-3 ${
                  oneSide ? "border" : ""
                }`}
                style={{
                  gridRow: 3,
                  gridColumn: i + 1,
                  ...(oneSide ? { borderColor: th.border, background: "rgba(255,255,255,.35)" } : {}),
                }}
              >
                {(iconFrames || c.imageUrl || photoUrl) && (
                  <div className="w-full">
                    <Photo c={c} photoUrl={photoUrl} tilt={i % 2 ? 1.2 : -1.2} />
                  </div>
                )}
                <Text c={c} align="left" tight={!(iconFrames || c.imageUrl || photoUrl)} />
              </Clickable>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Kiểu dọc: SO LE — thẻ bối cảnh và (ảnh + mô tả) đổi bên trái/phải xen kẽ quanh trục ─
// Mốc lẻ (1, 3, …): thẻ bối cảnh bên TRÁI, ảnh + mô tả bên PHẢI; mốc chẵn đảo lại.
// Điện thoại (màn hẹp): một cột, trục sát lề trái; ảnh + mô tả trước, thẻ bối cảnh ngay sau.

function Vertical({
  items,
  onSelect,
  iconFrames,
}: {
  items: PosterMilestone[];
  onSelect?: (c: PosterEntry) => void;
  iconFrames?: boolean;
}) {
  const th = useTheme();
  // Không mốc nào có thẻ bối cảnh → xếp MỘT bên ở mọi cỡ màn hình (so le sẽ chỉ để lại nửa trống).
  const oneSide = items.every((it) => !it.c.context);
  const wide = (cls: string) => (oneSide ? "" : cls); // lớp chỉ áp cho màn rộng khi xếp so le
  return (
    <ol className={`relative px-4 pb-4 pt-6 ${oneSide ? "" : "mx-auto max-w-4xl"}`}>
      {items.map(({ c, photoUrl }, i) => {
        // flip = true: ảnh + mô tả nằm bên TRÁI, thẻ bối cảnh bên PHẢI.
        const flip = i % 2 === 1;
        return (
          <li
            key={c.key}
            className={`relative mb-8 flex flex-col pl-[5.75rem] last:mb-2 max-sm:pl-7 ${wide("sm:grid sm:grid-cols-[1fr_4.75rem_1fr] sm:pl-0")}`}
          >
            {/* Đoạn trục (dày 4px) — vẽ trong từng mốc để luôn thẳng hàng với chấm. Mốc nào cũng có đoạn:
                giữa các mốc nối liền nhau (kéo qua khoảng cách mb-8 + 1px chống hở), mốc cuối kéo hết hàng. */}
            <span
              className={`absolute top-0 w-1 rounded-full left-[calc(2.375rem-2px)] max-sm:left-[5px] ${wide("sm:left-[calc(50%-2px)]")}`}
              style={{
                bottom: i < items.length - 1 ? "calc(-2rem - 1px)" : "0",
                background: th.line,
              }}
            />
            <span className={`absolute left-0 top-0 z-10 flex w-[4.75rem] justify-center max-sm:hidden ${wide("sm:left-[calc(50%-2.375rem)] sm:top-1/2 sm:-translate-y-1/2")}`}>
              <Seal year={c.year} era={c.era} tilt={i % 2 ? 1.5 : -1.5} />
            </span>

            {/* Điện thoại: năm nằm ngang ngay trên mốc, chấm tròn trên trục thay cho con triện */}
            <div className="relative mb-1 font-serif text-[18px]/[1.4] font-bold sm:hidden" style={{ color: th.seal }}>
              <span
                aria-hidden="true"
                className="absolute -left-7 top-[5px] size-3.5 rounded-full border-[3px]"
                style={{ borderColor: th.seal, background: th.solid }}
              />
              {c.era ? `${c.year} · ${c.era}` : String(c.year)}
            </div>

            {c.context && <ContextLine era={c.context} className="order-2 mt-1 sm:hidden" />}

            {/* Thẻ bối cảnh thời đại: sát trục, căn giữa hàng (không có thì không vẽ) */}
            {c.context && (
              <div
                className={`order-2 mt-3 max-sm:hidden ${wide(
                  `sm:mt-0 sm:flex sm:self-center ${
                    flip
                      ? "sm:order-3 sm:justify-start sm:pl-4"
                      : "sm:order-1 sm:justify-end sm:pr-4"
                  }`,
                )}`}
              >
                <div className="w-full sm:max-w-xs">
                  <EraNote era={c.context} i={i} />
                </div>
              </div>
            )}

            {!oneSide && <div className="hidden sm:order-2 sm:block" />}

            {/* Năm, ảnh, mô tả: bên đối diện; bên trái thì chữ căn phải, ảnh dính trục */}
            <div
              className={`order-1 ${wide(
                `sm:self-center ${flip ? "sm:order-1 sm:pr-4" : "sm:order-3 sm:pl-4"}`,
              )}`}
            >
              <Clickable c={c} onSelect={onSelect} className="rounded-xl p-4 max-sm:border max-sm:border-black/10 max-sm:bg-[var(--tl-panel)] max-sm:p-3">
                {(iconFrames || c.imageUrl || photoUrl) && (
                  // Điện thoại chỉ hiện khung khi mốc có hình thật.
                  <div className={`max-w-sm ${c.imageUrl || photoUrl ? "" : "max-sm:hidden"}`}>
                    <Photo c={c} photoUrl={photoUrl} tilt={i % 2 ? 1 : -1} />
                  </div>
                )}
                <div className={`text-left ${c.imageUrl || photoUrl ? "" : "max-sm:[&_p:first-child]:mt-0"}`}>
                  <Text c={c} align="inherit" />
                </div>
              </Clickable>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
