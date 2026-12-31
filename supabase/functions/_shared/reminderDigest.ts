/**
 * Gộp mọi lời nhắc trong ngày của một người thành MỘT email.
 *
 * Gửi mỗi sự kiện một thư thì ngày nhiều giỗ là cả chục thư liền nhau:
 * người nhận khó chịu, máy lọc thư dễ xếp vào Spam.
 *
 * Module thuần (không đụng Deno) để test được bằng vitest.
 */

export interface ReminderLine {
  /** Ví dụ "Giỗ Nguyễn Văn A". */
  title: string;
  /** Ví dụ "Ngày giỗ", "Sinh nhật". */
  kindLabel: string;
  /** yyyy-mm-dd */
  date: string;
  leadDays: number;
  clanName?: string;
}

const APP_ICON = "https://giapha.thaohk.com/icons/app-icon-192.png";
/** Số tên tối đa đưa lên tiêu đề; phần còn lại ghi "+n". */
const SUBJECT_TITLES = 2;

export function whenLabel(leadDays: number): string {
  if (leadDays === 0) return "Hôm nay";
  if (leadDays === 1) return "Ngày mai";
  return `Còn ${leadDays} ngày`;
}

function dmy(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function sorted(lines: ReminderLine[]): ReminderLine[] {
  return [...lines].sort(
    (a, b) => a.leadDays - b.leadDays || a.title.localeCompare(b.title, "vi"),
  );
}

export function digestSubject(lines: ReminderLine[]): string {
  const list = sorted(lines);
  if (list.length === 1) {
    return `[Dòng Họ Việt] ${whenLabel(list[0].leadDays)}: ${list[0].title}`;
  }
  const names = list.slice(0, SUBJECT_TITLES).map((l) => l.title).join(", ");
  const rest = list.length - SUBJECT_TITLES;
  return `[Dòng Họ Việt] ${list.length} việc cần nhớ: ${names}${rest > 0 ? ` +${rest}` : ""}`;
}

export function digestHtml(lines: ReminderLine[]): string {
  const rows = sorted(lines)
    .map((l) => {
      const meta = [l.kindLabel, dmy(l.date), l.clanName ? `Gia phả ${l.clanName}` : ""]
        .filter(Boolean)
        .join(" · ");
      return `<div style="border-top:1px solid #D8CFC2; padding:14px 0;">
      <p style="font-size:13px; font-weight:bold; color:#7A2230; margin:0 0 4px;">${esc(whenLabel(l.leadDays))}</p>
      <p style="font-size:18px; margin:0 0 4px;">${esc(l.title)}</p>
      <p style="font-size:13px; color:#6F665F; margin:0;">${esc(meta)}</p>
    </div>`;
    })
    .join("\n    ");

  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"/></head>
<body style="font-family: -apple-system, Segoe UI, sans-serif; background:#FBF7F0; margin:0; padding:24px; color:#1F1A17;">
  <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #D8CFC2; border-radius:8px; padding:24px;">
    <img src="${APP_ICON}" alt="Dòng Họ Việt" width="48" height="48" style="display:block; margin:0 0 10px; border-radius:10px;" />
    <h1 style="color:#7A2230; font-size:22px; margin:0 0 16px;">Nhắc việc dòng họ</h1>
    ${rows}
    <p style="color:#6F665F; font-size:11px; margin:20px 0 0;">
      Bạn nhận email này vì đã bật nhắc việc trên Dòng Họ Việt. Tắt trong trang
      Sự kiện → "Theo dõi sự kiện"; nhắc mùng 1, rằm tắt trong trang Tài khoản.
    </p>
  </div>
</body></html>`;
}
