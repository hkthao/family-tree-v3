import { CheckControl } from "@/components/ui/check-control";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { LegalLinks } from "@/components/LegalLinks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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

  if (isLoading) {
    return (
      <main className="min-h-dvh flex items-center justify-center">
        <p className="text-muted-foreground">{t`Đang tải…`}</p>
      </main>
    );
  }
  // `accepted === undefined` = kiểm tra lỗi → cho qua.
  if (accepted !== false) return <>{children}</>;

  return (
    <main className="min-h-dvh flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-5 rounded-lg border bg-card p-6 shadow-sm">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl">{t`Trước khi tiếp tục`}</h1>
          <p className="text-base text-muted-foreground">
            {t`Chúng tôi cần bạn xem và đồng ý với điều khoản và chính sách của Dòng Họ Việt để tiếp tục sử dụng.`}
          </p>
        </div>

        <label className="flex items-start gap-2 text-base">
          <CheckControl
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            {t`Tôi đã đọc và đồng ý với`} <LegalLinks />, {t`gồm việc lưu dữ liệu trên máy chủ ngoài Việt Nam và xử lý dữ liệu nhạy cảm (tín ngưỡng, sức khoẻ, đời tư) nếu tôi nhập.`}
          </span>
        </label>

        {accept.error && (
          <Alert variant="destructive">
            <AlertDescription>
              {(accept.error as Error).message}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <Button
            className="w-full"
            disabled={!agreed || accept.isPending || accept.isSuccess}
            onClick={submit}
          >
            {accept.isPending ? t`Đang lưu…` : t`Đồng ý và tiếp tục`}
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => void signOutAndClearCache()}
          >
            {t`Đăng xuất`}
          </Button>
        </div>
      </div>
    </main>
  );
}
