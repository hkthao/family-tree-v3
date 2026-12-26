import { useState } from "react";

import { authErrorText } from "@/lib/authError";
import { supabase } from "@/lib/supabase";

export type OAuthProvider = "google" | "facebook";

/**
 * Đăng nhập bằng nhà cung cấp ngoài. `busy` giữ nguyên khi thành công (trình duyệt đang chuyển hướng),
 * để trang khoá các cách đăng nhập khác trong lúc đó.
 */
export function useOAuthSignIn() {
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(provider: OAuthProvider, redirectTo?: string) {
    setError(null);
    setBusy(provider);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          // Về thẳng /clans chứ không phải "/": route "/" chuyển hướng ngay ở lần vẽ đầu, làm mất
          // `#access_token=…` trước khi Supabase kịp đọc, rồi người dùng bị đá về đăng nhập.
          redirectTo: redirectTo ?? `${window.location.origin}/clans`,
        },
      });
      if (error) throw error;
    } catch (error) {
      setError(authErrorText(error));
      setBusy(null);
    }
  }

  return { busy, error, signIn };
}
