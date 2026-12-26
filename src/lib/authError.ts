import { t } from "@lingui/core/macro";

/** Đổi lỗi đăng nhập của máy chủ (tiếng Anh) sang câu người dùng đọc được; lỗi lạ thì giữ nguyên để còn tra. */
export function authErrorText(error: unknown): string {
  const message = (error as { message?: string } | null)?.message ?? "";
  if (/invalid login credentials/i.test(message)) return t`Email hoặc mật khẩu không đúng.`;
  if (/already registered|already been registered/i.test(message)) return t`Email này đã có tài khoản. Hãy đăng nhập.`;
  if (/email not confirmed/i.test(message)) return t`Email chưa được xác nhận. Xem hộp thư rồi bấm vào liên kết.`;
  if (/rate limit|too many requests|only request this after/i.test(message)) return t`Bạn thử quá nhiều lần. Đợi một lát rồi thử lại.`;
  if (/password should be different|new password should be different/i.test(message)) return t`Mật khẩu mới phải khác mật khẩu cũ.`;
  if (/captcha/i.test(message)) return t`Bước kiểm tra bảo mật chưa đạt. Hãy thử lại.`;
  if (!message || /failed to fetch|network|load failed/i.test(message)) return t`Không kết nối được. Kiểm tra mạng rồi thử lại.`;
  return message;
}
