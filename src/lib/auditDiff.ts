import { t } from "@lingui/core/macro";

import type { AuditAction } from "@/lib/queries/audit";

export interface AuditFieldChange {
  key: string;
  label: string;
  text: string;
}

type Row = Record<string, unknown>;
type Kind = "text" | "secret"; // secret: chỉ báo đã đổi, không in giá trị (mã tham chiếu, mã nội bộ).

/** Chỉ cột có trong bảng này mới hiện ra; cột kỹ thuật (mã, thời điểm tạo, cột tìm kiếm…) không có ở đây. */
function fields(): Record<string, [string, Kind?]> {
  return {
    full_name: [t`Họ và tên`], name: [t`Tên`], gender: [t`Giới tính`], nickname: [t`Tên thường gọi`],
    courtesy_name: [t`Tên tự`], posthumous_name: [t`Tên thụy`], is_living: [t`Còn sống`], is_root: [t`Thuỷ tổ`],
    birth_date: [t`Ngày sinh`], death_date: [t`Ngày mất`], birth_place: [t`Nơi sinh`], burial_place: [t`Nơi an táng`],
    birth_date_precision: [t`Độ chính xác ngày sinh`, "secret"], death_date_precision: [t`Độ chính xác ngày mất`, "secret"],
    birth_date_qualifier: [t`Cách ghi ngày sinh`, "secret"], death_date_qualifier: [t`Cách ghi ngày mất`, "secret"],
    bio: [t`Tiểu sử`], education: [t`Học vị`], occupation: [t`Nghề nghiệp`], role: [t`Chức vụ`],
    death_circumstance: [t`Hoàn cảnh mất`], generation: [t`Đời`], birth_order: [t`Thứ tự con`], lifespan_years: [t`Tuổi thọ`],
    photo_path: [t`Ảnh`, "secret"], avatar_frame: [t`Khung ảnh`, "secret"], branch_id: [t`Chi`, "secret"],
    birth_family_id: [t`Cha mẹ`, "secret"], adoptive_family_id: [t`Cha mẹ nuôi`, "secret"],
    husband_id: [t`Chồng`, "secret"], wife_id: [t`Vợ`, "secret"], union_type: [t`Loại hôn nhân`],
    spouse_order: [t`Thứ tự vợ/chồng`], notes: [t`Ghi chú`], note: [t`Ghi chú`],
    head_person_id: [t`Trưởng chi`, "secret"], ancestral_house: [t`Nhà thờ chi`],
    link_type: [t`Loại liên kết`], status: [t`Trạng thái`], person_a_id: [t`Người được liên kết`, "secret"],
    person_b_id: [t`Người bên họ kia`, "secret"], person_b_name_hint: [t`Tên người bên họ kia`],
  };
}

const empty = (v: unknown) => v === null || v === undefined || v === "";
// Mã kiểu "war", "partner"… là giá trị của máy, không in ra cho người đọc.
const CODED = new Set(["death_circumstance", "role", "union_type", "link_type", "status"]);

function valueText(key: string, value: unknown): string {
  if (empty(value)) return t`Chưa ghi`;
  if (typeof value === "boolean") return value ? t`Có` : t`Không`;
  if (key === "gender") return value === "M" ? t`Nam` : value === "F" ? t`Nữ` : t`Khác`;
  if (typeof value === "string") {
    const date = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (date) return `${Number(date[3])}/${Number(date[2])}/${date[1]}`;
    if (CODED.has(key) && /^[a-z_]+$/.test(value)) return t`Đã ghi`;
  }
  return String(value);
}

/** Âm lịch lưu thành nhiều cột (ngày, tháng, năm, nhuận): gộp thành một dòng. */
function lunarText(row: Row, prefix: string): string {
  const day = row[`${prefix}_day`];
  const month = row[`${prefix}_month`];
  const year = row[`${prefix}_year`];
  const parts = [day, month, year].filter((v) => !empty(v)).join("/");
  if (!parts) return t`Chưa ghi`;
  return row[`${prefix}_is_leap`] ? `${parts} ${t`(tháng nhuận)`}` : parts;
}

function lunarFields(): [string, string][] {
  return [
    ["birth_lunar", t`Ngày sinh âm lịch`],
    ["death_lunar", t`Ngày mất âm lịch`],
    ["death_anniv_lunar", t`Ngày giỗ (âm lịch)`],
  ];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Danh sách dễ đọc của một dòng nhật ký: thêm mới / xoá thì liệt kê nội dung, sửa thì chỉ chỗ đã đổi. */
export function auditChangeSummary(action: AuditAction, before: Row | null, after: Row | null): AuditFieldChange[] {
  const oldRow = before ?? {};
  const newRow = after ?? {};
  // Xoá mềm chỉ đổi `deleted_at`: phải liệt kê nội dung đã xoá chứ không so trước / sau.
  const update = action === "update";
  const shown = action === "delete" ? oldRow : newRow;
  const out: AuditFieldChange[] = [];

  if (update && empty(oldRow.deleted_at) !== empty(newRow.deleted_at)) {
    out.push({ key: "deleted_at", label: t`Trạng thái`, text: empty(newRow.deleted_at) ? t`Đã khôi phục` : t`Đã xoá` });
  }
  for (const [key, [label, kind]] of Object.entries(fields())) {
    if (update ? same(oldRow[key], newRow[key]) : empty(shown[key]) || (key === "is_root" && shown[key] === false)) continue;
    const text = kind === "secret"
      ? update ? (empty(newRow[key]) ? t`Đã bỏ` : t`Đã thay đổi`) : t`Đã ghi`
      : update ? `${valueText(key, oldRow[key])} → ${valueText(key, newRow[key])}` : valueText(key, shown[key]);
    out.push({ key, label, text });
  }
  for (const [prefix, label] of lunarFields()) {
    const from = lunarText(oldRow, prefix);
    const to = lunarText(newRow, prefix);
    if (update) {
      if (from !== to) out.push({ key: prefix, label, text: `${from} → ${to}` });
    } else {
      const text = lunarText(shown, prefix);
      if (text !== t`Chưa ghi`) out.push({ key: prefix, label, text });
    }
  }
  return out.length ? out : [{ key: "technical", label: t`Chỉ có thông tin kỹ thuật thay đổi`, text: "" }];
}
