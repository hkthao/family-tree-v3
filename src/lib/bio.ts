/**
 * Tách / chuẩn hoá tiểu sử có mục — thuần TypeScript (không React) để PDF, CSV,
 * GEDCOM và Zalo dùng chung với giao diện web.
 */
/**
 * Tiểu sử có cấu trúc: dòng "## Tiêu đề" là một mục, dòng "- …" là một ý trong
 * danh sách, còn lại là đoạn văn. Tiểu sử thường (không có "##") hiện như văn
 * bản cũ, nên người dùng nhập tay không bị đổi cách hiển thị.
 */
export type BioBlock =
  | { kind: "h"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "q"; text: string }
  | { kind: "p"; text: string };

/** Tiểu sử có định dạng Markdown (tiêu đề #, danh sách - hoặc 1., trích dẫn >, **đậm**) — khác văn bản thường. */
export function hasBioMarkdown(src: string): boolean {
  return /^(#{1,6}\s|[-*+•]\s|>\s?|\d+[.)]\s)|\*\*\S|!?\[[^\]]*\]\([^)]*\)/m.test(src);
}

/** Gỡ ký hiệu inline (đậm, nghiêng, liên kết, ảnh) để ra chữ thuần. */
export function stripBioInline(t: string): string {
  return t
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    // Liên kết: giữ chữ, kèm tên miền để biết nguồn nào (URL đầy đủ quá dài cho bản in): [Nguồn](https://a.vn/x) → "Nguồn (a.vn)".
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_m, text: string, url: string) => {
      const host = url.replace(/^https?:\/\//, "").split(/[/?#]/)[0].replace(/^www\./, "");
      return text.includes(host) ? text : `${text} (${host})`;
    })
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^*])\*(?!\*)([^*]+)\*(?!\*)/g, "$1$2");
}

export function parseBio(src: string): BioBlock[] {
  const out: BioBlock[] = [];
  for (const line of src.split("\n")) {
    const t = line.trim();
    if (!t || /^(-{3,}|\*{3,}|_{3,})$/.test(t)) continue;
    const h = /^#{1,6}\s+(.+)$/.exec(t);
    const li = /^[-*+•]\s+(.+)$/.exec(t);
    const ol = /^\d+[.)]\s+(.+)$/.exec(t);
    const q = /^>\s?(.+)$/.exec(t);
    const last = out[out.length - 1];
    if (h) out.push({ kind: "h", text: h[1] });
    else if (li) {
      if (last?.kind === "ul") last.items.push(li[1]);
      else out.push({ kind: "ul", items: [li[1]] });
    } else if (ol) {
      if (last?.kind === "ol") last.items.push(ol[1]);
      else out.push({ kind: "ol", items: [ol[1]] });
    } else if (q) {
      if (last?.kind === "q") last.text += "\n" + q[1];
      else out.push({ kind: "q", text: q[1] });
    } else if (last?.kind === "p") last.text += "\n" + t;
    else out.push({ kind: "p", text: t });
  }
  // Mục không có nội dung (tiêu đề đứng liền tiêu đề khác hoặc cuối bài) thì ẩn.
  return out.filter((b, i) => b.kind !== "h" || (out[i + 1] && out[i + 1].kind !== "h"));
}

/**
 * Tiểu sử dạng văn bản thường (cho PDF, thẻ in…): bỏ dấu "##", bỏ mục trống;
 * "Tóm lược" giữ nguyên đoạn đầu, mục khác thành "Tiêu đề: nội dung"; ý "- …" thành "• …".
 */
export function bioToPlainText(src: string | null | undefined): string {
  if (!src) return "";
  if (!hasBioMarkdown(src)) return src;
  const lines: string[] = [];
  let heading = "";
  for (const b of parseBio(src)) {
    if (b.kind === "h") {
      heading = stripBioInline(b.text);
      continue;
    }
    const body = stripBioInline(
      b.kind === "ul"
        ? b.items.map((x) => `• ${x}`).join("\n")
        : b.kind === "ol"
          ? b.items.map((x, i) => `${i + 1}. ${x}`).join("\n")
          : b.text,
    );
    lines.push(heading && heading !== "Tóm lược" ? `${heading}: ${body}` : body);
    heading = "";
  }
  return lines.join("\n");
}

/**
 * Cho phép xuống dòng trong chuỗi dài không dấu cách (URL, mã dài) bằng ký tự rộng-bằng-không sau / - . _ ? & = —
 * bộ dàn trang PDF không ngắt được chữ liền nên URL dài tràn khỏi thẻ. CHỈ dùng khi in PDF (không đưa vào CSV / GEDCOM).
 */
export function softWrapLongTokens(text: string, min = 24): string {
  return text.replace(new RegExp(`\\S{${min},}`, "g"), (tok) => tok.replace(/([/\-._?&=])/g, "$1\u200B"));
}
