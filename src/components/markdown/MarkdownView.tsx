import MDEditor from "@uiw/react-md-editor";
import "@uiw/react-markdown-preview/markdown.css";
import { useState, type ImgHTMLAttributes } from "react";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";

import { markdownSanitizeSchema } from "./schema";

const isDark = () => typeof document !== "undefined" && document.documentElement.classList.contains("dark");

/** Ảnh trong bài: tải lười, không gửi referrer; lỗi tải (link hỏng/bị chặn) → khung placeholder thay vì icon vỡ. */
function MdImage({ src, alt, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        role="img"
        aria-label={alt || "Ảnh"}
        className="my-3 flex min-h-32 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="9" cy="9" r="1.6" />
          <path d="m21 15-4.5-4.5L6 21" />
        </svg>
        <span>{alt ? `${alt} — không tải được ảnh` : "Không tải được ảnh"}</span>
      </span>
    );
  }
  return <img {...rest} src={src} alt={alt ?? ""} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

/** Hiển thị nội dung Markdown (cho phép HTML an toàn) với kiểu chữ đẹp, đồng bộ với bản xem trước của trình soạn. */
export default function MarkdownView({ source }: { source: string }) {
  return (
    <div data-color-mode={isDark() ? "dark" : "light"}>
      <MDEditor.Markdown
        source={source}
        style={{ background: "transparent", fontSize: 17, lineHeight: 1.9 }}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]}
        components={{ img: MdImage }}
      />
    </div>
  );
}
