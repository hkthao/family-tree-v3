import { supabase } from "@/lib/supabase";

/**
 * Phiên bản Điều khoản sử dụng + Chính sách quyền riêng tư người dùng phải đồng ý.
 * Khi sửa nội dung hai trang đó theo hướng ảnh hưởng quyền lợi/dữ liệu → đổi giá trị
 * này (vd "2027-03-01") để mọi tài khoản được hỏi lại một lần ở lần đăng nhập kế tiếp.
 */
export const TERMS_VERSION = "2026-12-14";

type Rpc = (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string } | null }>;
const rpc: Rpc = (fn, args) =>
  (supabase as unknown as { rpc: Rpc }).rpc(fn, args);

/** Tài khoản hiện tại đã đồng ý phiên bản này chưa. */
export async function hasAcceptedTerms(): Promise<boolean> {
  const { data, error } = await rpc("terms_my_status", {
    p_version: TERMS_VERSION,
  });
  if (error) throw new Error(error.message);
  return data === true;
}

/** Ghi nhận đồng ý (nhật ký chỉ thêm, không sửa). */
export async function acceptTerms(): Promise<void> {
  const { error } = await rpc("terms_accept", {
    p_version: TERMS_VERSION,
    p_source: "prompt",
  });
  if (error) throw new Error(error.message);
}
