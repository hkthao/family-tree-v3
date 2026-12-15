import { lazyMessages } from "@/lib/i18n/lazy";
import { msg } from "@lingui/core/macro";
import type { PersonRole } from "@/lib/personRoles";

export type CommunityRoles = Partial<Record<string, PersonRole>>;

/** Kiểu dữ liệu của cây cộng đồng (khớp các hàm community_* ở migration 20261211140000). */

export interface CommunityPerson {
  role?: PersonRole;
  id: string;
  full_name: string;
  gender: "M" | "F";
  birth_year: number | null;
  death_year: number | null;
  is_living: boolean;
  birth_place: string | null;
  source: string | null;
  created_by: string;
  origin_clan?: string | null;
  /** Số con THẬT trong dữ liệu (để biết nhánh còn chưa tải). */
  children_count: number;
  parent_count: number;
  /** Đang bị ẩn: người thường chỉ thấy "Nội dung đã ẩn"; Điều hành thấy đủ. */
  hidden?: boolean;
  /** Server che nội dung: "hidden" (bị ẩn) hoặc "living" (người còn sống mà bạn không có quyền xem). */
  masked?: "hidden" | "living" | null;
  /** Đã khoá dữ kiện: chỉ bậc Tin cậy trở lên sửa được. */
  locked?: boolean;
  /** Của bạn (bạn tạo hoặc đã nhận hồ sơ). */
  mine?: boolean;
  claimed?: boolean;
}

export interface CommunityParentLink {
  child_id: string;
  parent_id: string;
  role: "father" | "mother";
}

export interface CommunitySpouseLink {
  a_id: string;
  b_id: string;
}

export interface CommunityWindow {
  center: string;
  truncated: boolean;
  persons: CommunityPerson[];
  parents: CommunityParentLink[];
  spouses: CommunitySpouseLink[];
}

export interface CommunityStatus {
  signed_in: boolean;
  allowed: boolean;
  rules_accepted: boolean;
  tier: "new" | "member" | "trusted" | "moderator";
  /** Điều hành (admin hệ thống hoặc bậc moderator): thấy hàng chờ xử lý, người bị ẩn. */
  moderator: boolean;
  /** Còn hạn thì tài khoản chỉ đọc được, không ghi. */
  restricted_until: string | null;
  contributions: number;
  hidden_contributions: number;
  days_member: number;
  daily_cap: number;
  used_today: number;
  has_claim: boolean;
  display_name: string | null;
  label: string | null;
  public_id: string | null;
  unread_notifications: number;
}

export interface CommunityListItem {
  role?: PersonRole;
  id: string;
  full_name: string;
  gender: "M" | "F";
  birth_year: number | null;
  death_year: number | null;
  birth_place: string | null;
  source: string | null;
  created_at: string;
  children_count: number;
  hidden?: boolean;
  is_living?: boolean;
}

export interface CommunityList {
  total: number;
  items: CommunityListItem[];
}

export type CommunityRelation =
  "branch" | "child" | "father" | "mother" | "spouse";

export interface AddPersonInput {
  name: string;
  gender: "M" | "F";
  relation: CommunityRelation;
  anchor?: string | null;
  birthYear?: number | null;
  deathYear?: number | null;
  birthPlace?: string | null;
  source?: string | null;
  living?: boolean;
}

export type ListSort = "ten" | "moi";
export type ListGender = "" | "M" | "F";

/** Bộ giá trị của form thêm / sửa một người — MỘT object + onChange(patch), dùng chung cho thêm và (sau này) sửa. */
export interface PersonFormValues {
  role: PersonRole | null;
  relation: CommunityRelation;
  name: string;
  gender: "M" | "F";
  birth: string;
  death: string;
  place: string;
  source: string;
  /** Người còn sống (chỉ bậc Thành viên trở lên thêm được). */
  living: boolean;
}

export type ReportReason =
  "false_info" | "living" | "abuse" | "spam" | "duplicate";

export interface ModQueueItem extends CommunityListItem {
  hidden: boolean;
  hidden_reason: "auto" | "living" | "moderator" | null;
  created_by: string;
  report_count: number;
  score: number;
  has_living: boolean;
  reasons: ReportReason[];
  last_report_at: string;
}

export interface ModQueue {
  total: number;
  items: ModQueueItem[];
}

export interface ModReport {
  reason: ReportReason;
  note: string | null;
  weight: number;
  at: string;
}

export type ModAction = "hide" | "restore" | "dismiss";

export const REPORT_REASON_LABEL: Record<ReportReason, string> = lazyMessages({
  false_info: msg`Sai sự thật`,
  living: msg`Người còn sống`,
  abuse: msg`Xúc phạm / nội dung xấu`,
  spam: msg`Rác / quảng cáo`,
  duplicate: msg`Trùng người đã có`,
});

export interface HistoryEntry {
  id: number;
  action: string;
  field: string | null;
  old: unknown;
  new: unknown;
  reason: string | null;
  at: string;
  mine: boolean;
  by_tier: "new" | "member" | "trusted" | "moderator";
  reverts: number | null;
  reverted: boolean;
}

export type Tier = CommunityStatus["tier"];

export const TIER_LABEL: Record<Tier, string> = lazyMessages({
  new: msg`Thành viên mới`,
  member: msg({ message: "Thành viên", context: "community tier" }),
  trusted: msg`Tin cậy`,
  moderator: msg`Điều hành`,
});

/** Các trường sửa được (khớp community_edit_person). */
export interface PersonPatch {
  full_name?: string;
  gender?: "M" | "F";
  birth_year?: number | null;
  death_year?: number | null;
  birth_place?: string | null;
  source?: string | null;
  is_living?: boolean;
}

export interface CommunityComment {
  id: number;
  parent_id: number | null;
  body: string;
  hidden: boolean;
  mine: boolean;
  author: string;
  label: string;
  tier: Tier;
  at: string;
}

export interface FeedItem {
  kind: "edit" | "comment";
  id: number;
  at: string;
  action: string;
  field: string | null;
  old: unknown;
  new: unknown;
  body: string | null;
  person_id: string;
  person_name: string;
  person_gender: "M" | "F";
  actor: string;
  label: string;
  tier: Tier;
  mine: boolean;
  thanks: number;
  thanked: boolean;
}

export interface Contributor {
  label: string;
  tier: Tier;
  since: string;
  mine: boolean;
  contributions: number;
  comments: number;
  thanks: number;
  recent: { id: string; name: string; at: string }[];
}

export interface CommunityNotification {
  id: number;
  kind:
    | "comment"
    | "reply"
    | "thanks"
    | "comment_hidden"
    | "link_proposal"
    | "link_resolved"
    | "merged";
  at: string;
  read: boolean;
  person_id: string | null;
  person_name: string | null;
  label: string | null;
  actor: string | null;
}

export type FeedFilter = "tat" | "nhanh" | "toi";

export interface DuplicateCandidate {
  id: string;
  full_name: string;
  gender: "M" | "F";
  birth_year: number | null;
  death_year: number | null;
  birth_place: string | null;
  source: string | null;
  locked: boolean;
  score: number;
}

export interface LinkProposal {
  id: number;
  kind: "parent" | "spouse";
  note: string | null;
  at: string;
  a_id: string;
  a_name: string;
  a_birth: number | null;
  b_id: string;
  b_name: string;
  b_birth: number | null;
  mine: boolean;
  can_resolve: boolean;
}

/** Cách nối trong ngăn kéo "Nối với người đã có", tính từ người ĐANG XEM. */
export type LinkMode = "child_of" | "parent_of" | "spouse_of";

/** Một "thời đại" trên trục thời gian của cây mặc định: một triều / dòng họ đã đưa vào + các đầu nhánh của nó (community_eras). */
export interface CommunityEra {
  /** Khoá nhóm: id dòng họ nguồn, "hb" (họ Hồng Bàng nạp tay) hoặc "members" (nhánh do thành viên thêm). */
  key: string;
  clan_id: string | null;
  name: string;
  /** Loại dòng họ lịch sử nguồn (royal|noble|official|military); null với Hồng Bàng nạp tay và nhánh thành viên. */
  category?: string | null;
  /** Năm kết thúc ghi trong tên dòng họ (âm = TCN); null nếu không ghi. */
  end_year?: number | null;
  /** Chỉ có khi mốc bắt đầu suy từ THẾ KỶ (số La Mã), không có năm nào chính xác hơn. */
  century?: string | null;
  /** Năm bắt đầu (âm = TCN); 9999 = thời nay. */
  start_year: number;
  descent_ancestor_name?: string;
  descent_anchor?: boolean;
  /** Tổng số đầu nhánh của thời đại (heads chỉ là một phần). */
  total: number;
  heads: Array<{
    id: string;
    full_name: string;
    gender: "M" | "F";
    birth_year: number | null;
    death_year: number | null;
    is_living: boolean;
    hidden: boolean;
    children_count: number;
  }>;
}
export interface ClanImportPreferences {
  include_living: boolean;
  abbreviate_name: boolean;
  hide_birth_year: boolean;
  hide_birth_place: boolean;
}

export type ClanImportOptions = Omit<ClanImportPreferences, "include_living"> &
  ({ include_living: false } | { include_living: true; living_consent: true });

export interface DescentClaimInput {
  ancestor_id: string;
  gap: number | null;
  evidence: string;
}

export interface DescentClaim extends DescentClaimInput {
  clan_id: string;
  clan_name: string;
  ancestor_name: string;
  ancestor_clan_id: string;
  ancestor_clan_name: string;
  ancestor_clan_category: string | null;
  ancestor_birth_year: number | null;
}

export interface DescentAncestor {
  id: string;
  full_name: string;
  clan_name: string;
  birth_year: number | null;
}
