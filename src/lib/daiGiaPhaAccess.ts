/**
 * Ai thấy Đại gia phả. Đang trong giai đoạn DỰNG CÂY CƠ BẢN: chỉ admin hệ thống thấy mục menu và dùng được trang; mọi người
 * khác chỉ thấy thông báo "sắp mở". Dựng xong thì đổi `DAI_GIA_PHA_OPEN` thành `true` (menu + banner + trang mở cho tất cả) và
 * (nếu muốn mọi tài khoản thêm sửa được) bỏ danh sách cho phép ở máy chủ. Đây chỉ là cổng GIAO DIỆN; quyền ghi thật do máy
 * chủ quyết định (danh sách cho phép, community_members.allowed).
 */
export const DAI_GIA_PHA_OPEN = false;

export const COMMUNITY_REPLAY_PARAM = "huong-dan";
export const COMMUNITY_REPLAY_PATH = `/dai-gia-pha?${COMMUNITY_REPLAY_PARAM}=1`;
