/** Thẻ dọc của cây 2D (family-chart): kích thước + bố cục chữ dùng chung. */

export const TALL_NAME_LINE = 26;

/** Viết hoa chữ đầu mỗi tiếng của tên: "lê  thị hà" → "Lê Thị Hà" (cả sau "(" và "-"). */
export function titleCaseName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("vi")
    .replace(
      /(^|[\s(\-])(\p{L})/gu,
      (_m, pre: string, ch: string) => pre + ch.toLocaleUpperCase("vi"),
    );
}

/** Nhiều nhất 4 dòng tên: một người tên 6 tiếng không được kéo MỌI thẻ cao theo. */
export const TALL_NAME_MAX_LINES = 4;

/** Ngắt tên cho thẻ dọc: mỗi tiếng một dòng; quá 4 tiếng thì gộp dần hai dòng kề nhau ngắn nhất. */
export function tallNameLines(fullName: string): string[] {
  const lines = titleCaseName(fullName).split(" ").filter(Boolean);
  while (lines.length > TALL_NAME_MAX_LINES) {
    let at = 0;
    for (let i = 1; i < lines.length - 1; i++)
      if ((lines[i] + lines[i + 1]).length < (lines[at] + lines[at + 1]).length)
        at = i;
    lines.splice(at, 2, `${lines[at]} ${lines[at + 1]}`);
  }
  return lines;
}

/**
 * Phải đẩy chữ xuống bao nhiêu để nhường hàng chip (thẻ không ảnh: chip nằm dưới triện đời). Thẻ tên ngắn
 * đã trống sẵn phía trên (`padTop`) nên không cần thêm gì; thẻ có ảnh: chip nằm gọn giữa ảnh và tên.
 */
export function tallChipShift(padTop: number, showAvatar: boolean): number {
  return showAvatar ? 0 : Math.max(0, Math.ceil(19 - padTop));
}

type FitJob = { maxWidth: number; size?: number; min: number };
const fitJobs = new Map<SVGTSpanElement, FitJob>();

/**
 * Đo chữ buộc trình duyệt tính lại bố cục; đo xen kẽ với sửa thẻ thì mỗi thẻ tính lại một lần và cây đứng hình.
 * Vì vậy gom hết lại: sửa cỡ gốc → đo một lượt → thu nhỏ một lượt (chạy ngay sau khi vẽ xong, trước khi hiện hình).
 */
function flushFits() {
  const jobs = [...fitJobs];
  fitJobs.clear();
  for (const [el, job] of jobs) {
    if (job.size) el.style.fontSize = `${job.size}px`;
    else el.removeAttribute("font-size");
  }
  const measured = jobs.map(([el, job]) => ({
    el,
    job,
    width: el.getComputedTextLength(),
    current: job.size ?? (parseFloat(getComputedStyle(el).fontSize || "") || 15),
  }));
  for (const { el, job, width, current } of measured) {
    if (width <= job.maxWidth || job.maxWidth <= 0) continue;
    const next = (current * job.maxWidth) / width;
    if (job.size) el.style.fontSize = `${Math.max(job.min, Math.floor(next * 10) / 10)}px`;
    else el.setAttribute("font-size", String(Math.max(job.min, Math.floor(next))));
  }
}

/**
 * Thu nhỏ cỡ chữ cho vừa bề ngang thẻ (tên gộp, ngày sinh đầy đủ) thay vì bị cắt ở mép.
 * Không truyền `size` thì lấy cỡ đang đặt bằng CSS.
 */
export function fitTspan(el: SVGTSpanElement, maxWidth: number, size?: number, min = 9) {
  if (size) el.style.fontSize = `${size}px`;
  if (typeof el.getComputedTextLength !== "function") return;
  if (!fitJobs.size) queueMicrotask(flushFits);
  fitJobs.set(el, { maxWidth, size, min });
}

/** Phần đáy thẻ dọc chừa cho nút "+N" / "Thu gọn", để không đè lên dòng năm. */
const TALL_ACTION_ROW = 28;

export type TallMetrics = {
  w: number;
  h: number;
  nameTop: number;
  nameLines: number;
  slack: number;
  imgX: number;
  imgY: number;
  textX: number;
  showAvatar: boolean;
};

/** Số dòng tên = số dòng của tên dài nhất (2–4), để mọi thẻ cao bằng nhau. */
export function tallMetrics(
  names: string[],
  opts: { showAvatar: boolean; extraLine?: boolean },
): TallMetrics {
  const w = 108;
  const nameLines = Math.max(2, ...names.map((n) => tallNameLines(n).length));
  const nameTop = opts.showAvatar ? 72 : 26;
  const content =
    nameTop +
    24 +
    (nameLines - 1) * TALL_NAME_LINE +
    30 +
    (opts.extraLine ? 20 : 0) +
    TALL_ACTION_ROW;
  // Hình chữ nhật đứng cân đối: cao ≥ 1,55 × rộng.
  const h = Math.max(content, Math.round(w * 1.55));
  return {
    w,
    h,
    nameTop,
    nameLines,
    slack: h - content,
    imgX: (w - 50) / 2,
    imgY: 8,
    textX: w / 2,
    showAvatar: opts.showAvatar,
  };
}

/**
 * Bố cục chữ trong thẻ dọc: mỗi tiếng tên một dòng (căn giữa, đậm, 18px), năm
 * nằm đáy thẻ. `tspans` là [tên, năm, (giỗ/thọ)] do family-chart dựng.
 */
export function layoutTallText(
  tspans: SVGTSpanElement[],
  fullName: string,
  m: TallMetrics,
): void {
  const nameTspan = tspans[0];
  if (!nameTspan) return;
  nameTspan.parentNode
    ?.querySelectorAll(".name-extra")
    .forEach((n) => n.remove());
  const lines = tallNameLines(fullName);
  const diff = (m.nameLines - lines.length) * TALL_NAME_LINE;
  nameTspan.textContent = lines[0] ?? "";
  nameTspan.setAttribute("dy", String(24 + m.slack / 2 + diff / 2));
  nameTspan.setAttribute("text-anchor", "middle");
  nameTspan.style.fontWeight = "700";
  fitTspan(nameTspan, m.w - 8, 18);
  let anchor: Element = nameTspan;
  for (const ln of lines.slice(1)) {
    const t = nameTspan.cloneNode(false) as SVGTSpanElement;
    t.setAttribute("class", "name-extra");
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("x", "0");
    t.setAttribute("dy", String(TALL_NAME_LINE));
    t.textContent = ln;
    // CSS chỉ định dòng thứ 2 là dòng năm (nhỏ, mờ): trả lại kiểu tên.
    t.style.opacity = "1";
    t.style.fontWeight = "700";
    anchor.after(t);
    fitTspan(t, m.w - 8, 18);
    anchor = t;
  }
  const meta = tspans[1];
  if (meta) {
    meta.textContent = (meta.textContent ?? "").trim();
    meta.setAttribute("text-anchor", "middle");
    meta.setAttribute("x", "0");
    meta.setAttribute("dy", String(28 + m.slack / 2 + diff / 2));
    meta.style.opacity = "0.7";
    meta.style.fontWeight = "400";
    fitTspan(meta, m.w - 10, 14);
  }
  const extra = tspans[2];
  if (extra) {
    extra.textContent = (extra.textContent ?? "").trim();
    extra.setAttribute("text-anchor", "middle");
    extra.setAttribute("x", "0");
    extra.setAttribute("dy", "20");
    extra.setAttribute("font-size", "11");
    extra.setAttribute("fill", "#8A7A66");
  }
}

/** Cao một dòng phụ (giỗ / tuổi thọ) trong thẻ dọc. */
export const TALL_EXTRA_LINE = 12;

/**
 * Dòng phụ của thẻ dọc ("Hưởng dương 31 tuổi · Giỗ 12/3"): thẻ chỉ rộng 108px nên KHÔNG để một dòng dài
 * tràn mép. Mỗi phần cách nhau " · " là một dòng; phần nào quá `max` ký tự thì ngắt theo từ.
 */
export function wrapTallExtra(text: string, max = 19): string[] {
  const out: string[] = [];
  for (const part of text.split(" · ")) {
    let line = "";
    for (const w of part.trim().split(/\s+/).filter(Boolean)) {
      if (line && (line + " " + w).length > max) {
        out.push(line);
        line = w;
      } else line = line ? line + " " + w : w;
    }
    if (line) out.push(line);
  }
  return out;
}
