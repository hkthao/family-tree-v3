import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { AuthButton, AuthLinkButton, AuthNotice } from "@/components/auth/AuthControls";
import { AuthEntering } from "@/components/auth/AuthEntering";
import { AuthTerms } from "@/components/auth/AuthTerms";
import { AuthLayout } from "@/components/AuthLayout";
import { IconCheck } from "@/components/icons";
import { signOutAndClearCache } from "@/lib/auth-actions";
import { acceptTerms, hasAcceptedTerms, TERMS_VERSION } from "@/lib/terms";

import { t } from "@lingui/core/macro";

/**
 * Chặn tài khoản CHƯA đồng ý Điều khoản + Chính sách (phiên bản hiện hành) cho tới khi họ đồng ý.
 * Chỉ hỏi ở lần đăng nhập kế tiếp; đã đồng ý rồi thì không hiện gì. Lỗi mạng khi kiểm tra
 * KHÔNG chặn người dùng (fail-open) — nhật ký là bằng chứng, không phải cổng bảo mật.
 */
export function TermsConsentGate({
  userId,
  children,
}: {
  userId: string;
  children: React.ReactNode;
}) {
  const qc = useQueryClient();
  const key = ["terms-consent", userId, TERMS_VERSION];
  const [agreed, setAgreed] = useState(false);

  const { data: accepted, isLoading } = useQuery({
    queryKey: key,
    queryFn: hasAcceptedTerms,
    // Chỉ tin kết quả "đã đồng ý" (không bao giờ đổi lại). Kết quả "chưa" thì luôn kiểm tra lại khi mở: cache được lưu
    // bền trong IndexedDB, nên nếu từng lưu "chưa" rồi người dùng đồng ý ở tab / máy khác, giá trị cũ sẽ hỏi lại mãi.
    staleTime: (q) => (q.state.data === true ? Infinity : 0),
    refetchOnMount: true,
    retry: 1,
  });

  const accept = useMutation({
    mutationFn: acceptTerms,
    onSuccess: () => qc.setQueryData(key, true),
  });
  // Chống bấm đúp: nút bị khoá khi đang lưu, nhưng khoảng trống giữa hai lần bấm rất nhanh vẫn có thể gửi hai lần.
  const submit = () => {
    if (!accept.isPending && !accept.isSuccess) accept.mutate();
  };

  if (isLoading) return <AuthEntering />;
  // `accepted === undefined` = kiểm tra lỗi → cho qua.
  if (accepted !== false) return <>{children}</>;

  return (
    <AuthLayout title={t`Trước khi tiếp tục`} subtitle={t`Xem và đồng ý điều khoản để tiếp tục.`}>
      <AuthTerms consent={{ checked: agreed, onChange: setAgreed }} />
      {!agreed && <p className="auth-note">{t`Đánh dấu đồng ý ở trên để tiếp tục.`}</p>}
      {accept.error && <AuthNotice kind="error">{t`Kiểm tra mạng rồi thử lại.`}</AuthNotice>}
      <AuthButton disabled={!agreed || accept.isPending || accept.isSuccess} onClick={submit}>
        <IconCheck />
        {accept.isPending ? t`Đang lưu…` : t`Đồng ý và tiếp tục`}
      </AuthButton>
      <AuthLinkButton onClick={() => void signOutAndClearCache()}>{t`Đăng xuất`}</AuthLinkButton>
    </AuthLayout>
  );
}
