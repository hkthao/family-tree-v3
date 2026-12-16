import { supabase } from "@/lib/supabase";
import { TERMS_VERSION } from "@/lib/termsVersion";

export { TERMS_VERSION };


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
