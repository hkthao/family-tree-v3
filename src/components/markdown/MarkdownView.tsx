import MDEditor from "@uiw/react-md-editor";
import "@uiw/react-markdown-preview/markdown.css";
import { useEffect, useRef } from "react";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";

import { installBrokenImageFallback } from "./brokenImage";
import { markdownSanitizeSchema } from "./schema";

const isDark = () => typeof document !== "undefined" && document.documentElement.classList.contains("dark");

/**
 * Hiển thị nội dung Markdown (cho phép HTML an toàn) với kiểu chữ đẹp, đồng bộ với bản xem trước của trình soạn.
 * Ảnh trong bài (cả `![](url)` lẫn `<img>` trong HTML do AI/MCP viết) lỗi tải thì hiện khung placeholder thay vì icon ảnh vỡ.
 */
export default function MarkdownView({ source }: { source: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? installBrokenImageFallback(ref.current) : undefined), [source]);
  return (
    <div ref={ref} data-color-mode={isDark() ? "dark" : "light"}>
      <MDEditor.Markdown
        source={source}
        style={{ background: "transparent", fontSize: 17, lineHeight: 1.9 }}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]}
      />
    </div>
  );
}
