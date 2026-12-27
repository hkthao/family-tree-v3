import { clearAllCache } from "@/lib/queryClient";
import { supabase } from "@/lib/supabase";

/**
 * Sign out + wipe cache + clear IndexedDB + drop AI chat history.
 *
 * Critical for shared devices: without clearing the persisted RQ cache,
 * the next user signing in on the same browser would see the previous
 * user's data hydrate instantly before the new RLS-filtered queries land.
 *
 * Trợ lý AI cũng vào diện này — người lớn tuổi hay dùng chung máy tính
 * bảng với con cháu, và lịch sử trò chuyện nằm ở localStorage nên không
 * tự mất theo phiên đăng nhập.
 */
export async function signOutAndClearCache(): Promise<void> {
  await supabase.auth.signOut();
  await clearAllCache();
}

/**
 * Đăng xuất từ màn tải bị kẹt: máy có thể đang mất mạng hoặc máy chủ treo. Khi đó `signOut` trả lỗi
 * (hoặc không bao giờ xong) và GIỮ NGUYÊN phiên, nên phải tự xoá phiên trên máy để chắc chắn thoát được.
 */
export async function signOutEvenOffline(timeoutMs = 5_000): Promise<void> {
  const within = (job: Promise<unknown>) =>
    Promise.race([
      job.catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  await within(supabase.auth.signOut());
  for (const key of Object.keys(localStorage)) {
    if (/^sb-.+-auth-token/.test(key)) localStorage.removeItem(key);
  }
  await within(clearAllCache());
}
