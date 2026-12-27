import type { ReactNode } from "react";

import { IconMail, IconShare2 } from "@/components/icons";

import { t } from "@lingui/core/macro";

function Target({ label, name, tone, onClick, children }: {
  label: string;
  name?: string;
  tone: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      onClick={onClick}
      className="grid min-w-0 flex-1 justify-items-center gap-[5px] rounded-[12px] text-[11px] tracking-tight sm:text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span aria-hidden="true" className={`flex size-12 items-center sm:size-[52px] justify-center rounded-full ${tone}`}>
        {children}
      </span>
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}

/** Hàng nút tròn "Gửi tới": các ứng dụng quen, thêm "Khác" khi máy có bảng chia sẻ sẵn. */
export function ShareTargets({ url, title, text, onNative }: {
  url: string;
  title: string;
  text: string;
  onNative?: () => void;
}) {
  const encoded = encodeURIComponent(url);
  const open = (target: string) => window.open(target, "_blank", "noopener,noreferrer,width=720,height=640");
  return (
    <div className="flex justify-between gap-0.5 rounded-[18px] bg-card px-1 pb-2 pt-3">
      <Target label="Zalo" tone="bg-[#0068ff]" onClick={() => open(`https://zalo.me/share/link?url=${encoded}`)}>
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
          <path d="M17 4C9.3 4 3 9.2 3 15.6c0 3.6 2 6.9 5.2 9L7 30l6.3-3c1.2.2 2.4.4 3.7.4 7.7 0 14-5.2 14-11.8S24.7 4 17 4Z" fill="#fff" />
          <text x="17" y="19.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0068ff">Zalo</text>
        </svg>
      </Target>
      <Target label="Facebook" tone="bg-[#1877f2]" onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encoded}`)}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff">
          <path d="M13.6 22v-8.3h2.8l.4-3.3h-3.2V8.3c0-1 .3-1.6 1.7-1.6H17V3.8a22 22 0 0 0-2.5-.1c-2.5 0-4.1 1.5-4.1 4.2v2.5H7.6v3.3h2.8V22z" />
        </svg>
      </Target>
      <Target
        label="Messenger"
        tone="bg-[#8b3ff5]"
        onClick={() => open(`https://www.facebook.com/dialog/send?app_id=140586622674265&link=${encoded}&redirect_uri=${encoded}`)}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff">
          <path d="M12 3C6.9 3 3 6.7 3 11.5c0 2.5 1 4.7 2.8 6.2V21l3-1.6c1 .3 2 .4 3.2.4 5.1 0 9-3.7 9-8.4S17.1 3 12 3Zm.9 11.2-2.3-2.4-4.4 2.4 4.8-5.1 2.3 2.4 4.4-2.4z" />
        </svg>
      </Target>
      <Target
        label="Email"
        tone="bg-[#6e655e] text-white"
        onClick={() => {
          window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}%0A%0A${encoded}`;
        }}
      >
        <IconMail className="size-[26px]" />
      </Target>
      {onNative && (
        <Target label={t`Khác`} name={t`Chia sẻ qua ứng dụng khác`} tone="bg-background text-primary" onClick={onNative}>
          <IconShare2 className="size-6" />
        </Target>
      )}
    </div>
  );
}
