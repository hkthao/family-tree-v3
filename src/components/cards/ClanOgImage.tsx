import { OG_H, OG_W } from "@/components/cards/KhoeOgImage";
import { clanOgStyle, type ClanOgStyleId } from "@/lib/cards/clanOgStyles";

/** Con triện của app (public/icons/app-icon.svg) nhúng thẳng để xuất JPEG không phải tải ảnh ngoài. */
function SealLogo({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="1024" height="1024" rx="228" ry="228" fill="#7A2230" />
      <rect
        x="150"
        y="150"
        width="724"
        height="724"
        rx="48"
        ry="48"
        fill="none"
        stroke="#F4EBDD"
        strokeWidth="26"
      />
      <g stroke="#F4EBDD" strokeWidth="26" strokeLinecap="round" fill="none">
        <path d="M512 360 L398 512" />
        <path d="M512 360 L626 512" />
        <path d="M398 512 L344 664" />
        <path d="M398 512 L452 664" />
        <path d="M626 512 L572 664" />
        <path d="M626 512 L680 664" />
      </g>
      <g fill="#F4EBDD">
        <circle cx="398" cy="512" r="40" />
        <circle cx="626" cy="512" r="40" />
        <circle cx="344" cy="664" r="30" />
        <circle cx="452" cy="664" r="30" />
        <circle cx="572" cy="664" r="30" />
        <circle cx="680" cy="664" r="30" />
      </g>
      <circle cx="512" cy="360" r="56" fill="#C19A5B" />
      <circle
        cx="512"
        cy="360"
        r="56"
        fill="none"
        stroke="#F4EBDD"
        strokeWidth="10"
      />
    </svg>
  );
}

export interface ClanOgData {
  clanName: string;
  /** Câu giới thiệu ngắn (đã cắt); trống thì bỏ dòng này. */
  tagline: string | null;
  persons: number;
  generations: number | null;
  /** Quê gốc / địa danh (tuỳ chọn). */
  place: string | null;
}

/**
 * Ảnh xem trước 1200×630 của trang chủ dòng họ (dán link lên Facebook / Zalo). Chỉ style nội tuyến để html-to-image xuất đúng;
 * bố cục: tên họ thật lớn + câu giới thiệu + hàng số liệu. Đổi giao diện = sửa CLAN_OG_STYLES (lib/cards/clanOgStyles).
 */
export function ClanOgImage({
  styleId,
  data,
}: {
  styleId: ClanOgStyleId;
  data: ClanOgData;
}) {
  const s = clanOgStyle(styleId);
  // Số liệu ngắn (số) → một dòng cỡ lớn; quê gốc thường dài → cỡ nhỏ hơn, cho phép xuống tối đa 2 dòng.
  const stats: Array<{ value: string; label: string; long?: boolean }> = [
    { value: String(data.persons), label: "Thành viên" },
  ];
  if (data.generations)
    stats.push({ value: String(data.generations), label: "Đời" });
  if (data.place) stats.push({ value: data.place, label: "Quê gốc", long: true });
  return (
    <div
      style={{
        width: OG_W,
        height: OG_H,
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 26,
        padding: "0 96px",
        background: s.background,
        color: s.text,
        fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 18,
          border: `1px solid ${s.frame}`,
          borderRadius: 20,
        }}
      />
      <div
        style={{
          fontSize: 26,
          letterSpacing: 6,
          textTransform: "uppercase",
          color: s.accent,
          fontWeight: 600,
        }}
      >
        Gia phả dòng họ
      </div>
      <div
        style={{
          fontFamily: "'Noto Serif', serif",
          fontWeight: 700,
          fontSize: 96,
          lineHeight: 1.1,
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          overflowWrap: "anywhere",
        }}
      >
        {data.clanName}
      </div>
      {data.tagline && (
        <div
          style={{
            fontSize: 30,
            lineHeight: 1.4,
            color: s.muted,
            maxWidth: 900,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {data.tagline}
        </div>
      )}
      <div
        style={{ display: "flex", alignItems: "stretch", gap: 20, marginTop: 6 }}
      >
        {stats.map(({ value, label, long }) => (
          <div
            key={label}
            style={{
              background: s.statBg,
              borderRadius: 16,
              padding: "14px 28px",
              maxWidth: long ? 460 : undefined,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: "'Noto Serif', serif",
                fontWeight: 700,
                fontSize: long ? 30 : 44,
                lineHeight: long ? 1.25 : 1.1,
                color: s.accent,
                ...(long
                  ? {
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical" as const,
                      overflow: "hidden",
                      overflowWrap: "anywhere" as const,
                    }
                  : { whiteSpace: "nowrap" as const }),
              }}
            >
              {value}
            </div>
            <div style={{ fontSize: 20, color: s.muted, marginTop: 2 }}>
              {label}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          right: 56,
          bottom: 40,
          display: "flex",
          alignItems: "center",
          gap: 12,
          fontSize: 24,
          fontWeight: 600,
          color: s.accent,
        }}
      >
        <SealLogo size={44} />
        Dòng Họ Việt
      </div>
    </div>
  );
}
