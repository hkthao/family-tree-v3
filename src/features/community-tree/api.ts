import type { FileTree } from "./fileImport";
import { lazyMessages } from "@/lib/i18n/lazy";
import { msg, t } from "@lingui/core/macro";
import type { PersonRole } from "@/lib/personRoles";
import type { CommunityRoles } from "./types";
import { supabase } from "@/lib/supabase";

import type {
  AddPersonInput,
  ClanImportOptions,
  ClanImportPreferences,
  CommunityEra,
  CommunityList,
  CommunityStatus,
  CommunityComment,
  CommunityNotification,
  CommunityWindow,
  Contributor,
  DescentAncestor,
  DescentClaim,
  DescentClaimInput,
  DuplicateCandidate,
  FeedItem,
  HistoryEntry,
  LinkProposal,
  ListGender,
  ListSort,
  ModAction,
  ModQueue,
  ModReport,
  PersonPatch,
  ReportReason,
} from "./types";

/**
 * Các hàm community_* chưa có trong kiểu Database sinh tự động (khối này tách riêng khỏi hệ thống cũ),
 * nên gọi qua một lớp mỏng không kiểm kiểu ở đây — chỉ chỗ này biết điều đó.
 */
type Rpc = (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{
  data: unknown;
  error: { message: string } | null;
}>;
const rpc: Rpc = (fn, args) =>
  (supabase as unknown as { rpc: Rpc }).rpc(fn, args);

/** Mã lỗi server → thông báo tiếng Việt. */
const ERROR_TEXT: Record<string, string> = lazyMessages({
  community_login_required: msg`Bạn cần đăng nhập.`,
  community_not_allowed: msg`Tài khoản của bạn đang bị chặn đóng góp vào Đại gia phả.`,
  community_rules_required: msg`Bạn cần đồng ý bộ luật của Đại gia phả trước.`,
  community_suspended: msg`Tài khoản đang bị khoá.`,
  community_quota_exceeded:
    msg`Hôm nay bạn đã thêm đủ số lượng cho phép. Mai quay lại nhé.`,
  community_living_not_allowed:
    msg`Thêm người còn sống cần bậc Thành viên trở lên.`,
  community_bad_name:
    msg`Tên không hợp lệ (không chứa liên kết, không giả danh người điều hành).`,
  community_bad_gender: msg`Chọn giới tính.`,
  community_import_bad: msg`Dữ liệu trong file chưa hợp lệ (tên quá dài, năm ngoài khoảng 1–2100 hoặc trùng ID).`,
  community_import_size: msg`Mỗi file thêm được từ 1 đến 500 người.`,
  community_import_source: msg`Ghi nguồn của dữ liệu (tối đa 500 ký tự).`,
  community_import_cycle: msg`Quan hệ cha mẹ trong file bị vòng (một người là tổ tiên của chính mình).`,
  community_bad_years: msg`Năm mất không thể trước năm sinh.`,
  community_bad_relation: msg`Quan hệ không hợp lệ.`,
  community_anchor_missing: msg`Không tìm thấy người được chọn.`,
  community_parent_younger: msg`Cha / mẹ phải sinh trước con.`,
  community_parent_slot_taken: msg`Người này đã có cha (hoặc mẹ) trong cây.`,
  community_person_missing: msg`Không tìm thấy người này.`,
  community_restricted:
    msg`Tài khoản của bạn đang bị giới hạn: chỉ xem được, chưa thêm hoặc báo cáo được.`,
  community_account_too_new: msg`Tài khoản mới cần chờ 24 giờ trước khi báo cáo.`,
  community_already_reported:
    msg`Bạn đã báo cáo người này rồi. Báo cáo đang chờ xử lý.`,
  community_bad_reason: msg`Chọn lý do báo cáo.`,
  community_invalid_role: msg`Vai trò không có trong danh mục.`,
  community_moderator_only: msg`Chỉ người điều hành làm được việc này.`,
  community_bad_action: msg`Thao tác không hợp lệ.`,
  community_link_cycle:
    msg`Không nối được: sẽ tạo vòng (người này là tổ tiên hoặc hậu duệ của người kia).`,
  community_already_linked: msg`Hai người này đã được nối rồi.`,
  community_merge_mismatch:
    msg`Không gộp được hai người khác giới hoặc khác tình trạng (còn sống / đã mất).`,
  community_merge_direction:
    msg`Bản đã khoá luôn là bản được giữ: hãy gộp bản chưa khoá vào bản đã khoá.`,
  community_merge_related:
    msg`Không gộp được: hai người này là tổ tiên / hậu duệ của nhau.`,
  community_unmerge_conflict:
    msg`Không hoàn tác gộp được vì dữ liệu đã thay đổi nhiều sau đó.`,
  community_bad_comment: msg`Bình luận không hợp lệ (1–1000 ký tự).`,
  community_comment_link:
    msg`Không dán liên kết trong bình luận. Hãy ghi nguồn bằng chữ (tên sách, bia mộ, lời kể của ai).`,
  community_locked:
    msg`Dữ kiện này đã được khoá: chỉ bậc Tin cậy trở lên sửa được.`,
  community_edit_tier: msg`Bậc hiện tại của bạn chưa làm được việc này.`,
  community_reason_required:
    msg`Sửa dữ kiện do người khác thêm cần ghi lý do (ít nhất 3 ký tự).`,
  community_revert_conflict:
    msg`Không hoàn tác được vì giá trị đã được sửa tiếp sau đó.`,
  community_already_reverted: msg`Lần sửa này đã được hoàn tác rồi.`,
  community_edit_missing: msg`Không tìm thấy lần sửa này.`,
  community_bad_code: msg`Mã không đúng hoặc đã hết hạn.`,
  community_already_claimed:
    msg`Hồ sơ này (hoặc tài khoản của bạn) đã nhận một hồ sơ rồi.`,
  community_lock_needs_source: msg`Chỉ khoá được khi dữ kiện đã có nguồn.`,
  community_bad_field: msg`Không có gì để sửa.`,
  community_rate_limited:
    msg`Bạn xem quá nhanh. Đợi một phút rồi thử lại, hoặc đăng nhập để xem thoải mái hơn.`,
  community_descent_ancestor_unavailable: msg`Vị tổ này không còn hiển thị trong dòng họ lịch sử.`,
  community_descent_bad_details: msg`Ghi căn cứ (tối đa 500 ký tự) và số đời thất truyền từ 1 đến 999 nếu biết.`,
  community_clan_missing: msg`Không tìm thấy dòng họ này.`,
  community_living_consent_required: msg`Hãy xác nhận bạn đã được người thân đồng ý.`,
  community_origin_managed: msg`Hồ sơ này được quản lý trong danh bạ dòng họ.`,
  community_clan_owner_only:
    msg`Chỉ chủ dòng họ (hoặc admin hệ thống) mới thêm dòng họ vào Đại gia phả.`,
  community_clan_not_public:
    msg`Chỉ dòng họ công khai (đang bật hiện cây ở trang công khai) mới thêm vào được.`,
  community_gender_locked:
    msg`Người này đã có con trong cây nên không đổi giới tính.`,
});

export function communityErrorText(message: string): string {
  const code = Object.keys(ERROR_TEXT).find((c) => message.includes(c));
  return code ? ERROR_TEXT[code] : t`Có lỗi xảy ra. Thử lại sau.`;
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const getEras = (per = 12) =>
  call<CommunityEra[]>("community_eras", { p_per: per });

export const getRoot = () => call<string | null>("community_root");

export const getStatus = () => call<CommunityStatus>("community_status");

export const acceptRules = () => call<void>("community_accept_rules");

export const getWindow = (center: string, up = 3, down = 3, limit = 300) =>
  call<CommunityWindow>("community_window", {
    p_center: center,
    p_up: up,
    p_down: down,
    p_limit: limit,
  });

export interface ListArgs {
  query: string;
  limit: number;
  offset: number;
  gender: ListGender;
  sort: ListSort;
}

const listArgs = (a: ListArgs) => ({
  p_query: a.query || null,
  p_limit: a.limit,
  p_offset: a.offset,
  p_gender: a.gender || null,
  p_sort: a.sort,
});

export const getBranchHeads = (a: ListArgs) =>
  call<CommunityList>("community_branch_heads", listArgs(a));

export const searchPeople = (a: ListArgs) =>
  call<CommunityList>("community_search", listArgs(a));

export const addPerson = (i: AddPersonInput) =>
  call<string>("community_add_person", {
    p_name: i.name,
    p_gender: i.gender,
    p_relation: i.relation,
    p_anchor: i.anchor ?? null,
    p_birth_year: i.birthYear ?? null,
    p_death_year: i.deathYear ?? null,
    p_birth_place: i.birthPlace ?? null,
    p_source: i.source ?? null,
    p_is_living: i.living ?? false,
  });

export const reportPerson = (
  person: string,
  reason: ReportReason,
  note: string,
) =>
  call<{ hidden: boolean }>("community_report_person", {
    p_person: person,
    p_reason: reason,
    p_note: note || null,
  });

export const getModQueue = (limit: number, offset: number) =>
  call<ModQueue>("community_mod_queue", { p_limit: limit, p_offset: offset });

export const getModReports = (person: string) =>
  call<ModReport[]>("community_mod_reports", { p_person: person });

export const modResolve = (person: string, action: ModAction) =>
  call<void>("community_mod_resolve", { p_person: person, p_action: action });

export const modRestrict = (user: string, days: number, reason: string) =>
  call<void>("community_mod_restrict", {
    p_user: user,
    p_days: days,
    p_reason: reason || null,
  });

export const editPerson = (id: string, patch: PersonPatch, reason: string) =>
  call<void>("community_edit_person", {
    p_id: id,
    p_patch: patch,
    p_reason: reason || null,
  });

export const getHistory = (id: string) =>
  call<HistoryEntry[]>("community_person_history", { p_id: id, p_limit: 30 });

export const revertEdit = (editId: number) =>
  call<void>("community_revert_edit", { p_edit: editId });

export const getRoles = () => call<CommunityRoles>("community_person_roles");

export const setRole = (id: string, role: PersonRole | null) =>
  call<void>("community_set_role", { p_id: id, p_role: role });

export const setLock = (id: string, locked: boolean) =>
  call<void>("community_set_lock", { p_id: id, p_locked: locked });

export const ownerHide = (id: string, hide: boolean) =>
  call<void>("community_owner_hide", { p_id: id, p_hide: hide });

export const createClaimCode = (id: string) =>
  call<string>("community_claim_code_create", { p_id: id });

export const redeemClaimCode = (code: string) =>
  call<string>("community_claim_redeem", { p_code: code });

export const setDisplayName = (name: string) =>
  call<void>("community_set_display_name", { p_name: name });

export const getComments = (person: string) =>
  call<CommunityComment[]>("community_comments", { p_person: person });

export const addComment = (
  person: string,
  body: string,
  parent: number | null,
) =>
  call<number>("community_add_comment", {
    p_person: person,
    p_body: body,
    p_parent: parent,
  });

export const deleteComment = (id: number) =>
  call<void>("community_delete_comment", { p_id: id });

export const reportComment = (id: number, reason: ReportReason, note: string) =>
  call<{ hidden: boolean }>("community_report_comment", {
    p_comment: id,
    p_reason: reason,
    p_note: note || null,
  });

export const modComment = (id: number, action: "hide" | "restore" | "delete") =>
  call<void>("community_mod_comment", { p_id: id, p_action: action });

export const thankEdit = (editId: number) =>
  call<void>("community_thank", { p_edit: editId });

export const getFeed = (
  limit: number,
  offset: number,
  actor: string | null,
  branch: string | null,
  query = "",
) =>
  call<{ total?: number; items: FeedItem[] }>("community_feed", {
    p_limit: limit,
    p_offset: offset,
    p_actor: actor,
    p_branch: branch,
    p_query: query.trim() || null,
  });

export const getContributor = (publicId: string) =>
  call<Contributor>("community_contributor", { p_public: publicId });

export const getNotifications = () =>
  call<CommunityNotification[]>("community_my_notifications", { p_limit: 50 });

export const markNotificationsRead = () =>
  call<void>("community_mark_notifications_read");

export const getDuplicates = (id: string) =>
  call<DuplicateCandidate[]>("community_suggest_duplicates", {
    p_person: id,
    p_limit: 8,
  });

export const mergePersons = (keep: string, dup: string, reason: string) =>
  call<number>("community_merge", {
    p_keep: keep,
    p_dup: dup,
    p_reason: reason || null,
  });

export const unmergePersons = (mergeId: number) =>
  call<void>("community_unmerge", { p_merge: mergeId });

export const linkPropose = (
  kind: "parent" | "spouse",
  a: string,
  b: string,
  note: string,
) =>
  call<{ applied: boolean; id: number | null }>("community_link_propose", {
    p_kind: kind,
    p_a: a,
    p_b: b,
    p_note: note || null,
  });

export const linkResolve = (id: number, accept: boolean) =>
  call<void>("community_link_resolve", { p_id: id, p_accept: accept });

export const getLinkProposals = () =>
  call<LinkProposal[]>("community_link_proposals", { p_limit: 50 });

export interface ImportResult {
  imported: number;
  parent_links: number;
  spouse_links: number;
  skipped_living: number;
  skipped_other: number;
}

export const getClanImportPreferences = (clan: string) =>
  call<ClanImportPreferences & { has_imported_people: boolean }>(
    "community_clan_import_preferences",
    { p_clan: clan },
  );

/** Bỏ qua tuỳ chọn để dùng cài đặt đã lưu của dòng họ. */
export const importClan = (clan: string, options?: ClanImportOptions) =>
  call<ImportResult>("community_import_clan", options ? {
    p_clan: clan,
    p_include_living: options.include_living,
    p_abbreviate_name: options.abbreviate_name,
    p_hide_birth_year: options.hide_birth_year,
    p_hide_birth_place: options.hide_birth_place,
    p_living_consent: options.include_living && options.living_consent,
  } : { p_clan: clan });

export interface FileImportResult {
  imported: number;
  parent_links: number;
  spouse_links: number;
  possible_duplicates: number;
}

/** Thêm cả nhánh đọc từ file Excel / GEDCOM. `dryRun`: chỉ kiểm, trả số người có thể trùng và hạn mức còn lại. */
export const importFile = (
  tree: Pick<FileTree, "persons" | "parents" | "spouses">,
  source: string,
  descent?: { clanId: string; claim: DescentClaimInput },
) =>
  call<FileImportResult>(descent ? "community_descent_import_file" : "community_import_file", {
    ...(descent && descentArgs(descent.clanId, descent.claim)),
    p_persons: tree.persons,
    p_parents: tree.parents,
    p_spouses: tree.spouses,
    p_source: source,
  });

export const checkImportFile = (tree: FileTree) =>
  call<{ count: number; possible_duplicates: number; quota_left: number }>(
    "community_import_file",
    {
      p_persons: tree.persons,
      p_parents: tree.parents,
      p_spouses: tree.spouses,
      p_dry_run: true,
    },
  );

/** Cập nhật thông tin các bản sao từ danh bạ dòng họ. */
export const syncClan = (clan: string) =>
  call<{ updated: number; retired: number; hidden: number }>(
    "community_sync_origin",
    { p_clan: clan },
  );

const descentArgs = (clanId: string, claim: DescentClaimInput) => ({
  p_clan: clanId,
  p_ancestor: claim.ancestor_id,
  p_gap: claim.gap,
  p_evidence: claim.evidence,
});

export const listDescentClaims = () =>
  call<DescentClaim[]>("community_descent_claims_list");

export const searchDescentAncestors = (query: string) =>
  call<DescentAncestor[]>("community_descent_ancestors", { p_query: query });

export const hasDescentClaim = (clanId: string) =>
  call<boolean>("community_descent_claim_exists", { p_clan: clanId });

export const setDescentClaim = (clanId: string, claim: DescentClaimInput) =>
  call<void>("community_descent_claim_set", descentArgs(clanId, claim));

export const removeDescentClaim = (clanId: string) =>
  call<void>("community_descent_claim_remove", { p_clan: clanId });

export const importClanWithDescent = (clanId: string, claim: DescentClaimInput) =>
  call<ImportResult>("community_descent_import_clan", descentArgs(clanId, claim));

export const listDescentClans = () =>
  call<Array<{ id: string; name: string }>>("community_descent_clans");
