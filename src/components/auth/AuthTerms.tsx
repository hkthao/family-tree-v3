import { t } from "@lingui/core/macro";

import { IconCheck } from "@/components/icons";
import { LegalLinks } from "@/components/LegalLinks";

export function AuthTerms({ consent }: {
  consent?: { checked: boolean; onChange: (checked: boolean) => void };
}) {
  if (!consent) {
    return (
      <p className="auth-terms-copy">
        {t`Tiếp tục nghĩa là bạn đồng ý với`} <LegalLinks />.
      </p>
    );
  }

  return (
    <label className="auth-consent">
      <span className="auth-check">
        <input type="checkbox" data-testid="signup-consent" checked={consent.checked}
          onChange={(event) => consent.onChange(event.target.checked)} />
        <IconCheck aria-hidden="true" />
      </span>
      <span>
        {t`Tôi đã đọc và đồng ý với`} <LegalLinks />,{" "}
        {t`gồm việc lưu dữ liệu trên máy chủ ngoài Việt Nam và xử lý dữ liệu nhạy cảm (tín ngưỡng, sức khoẻ, đời tư) nếu tôi nhập.`}
      </span>
    </label>
  );
}
