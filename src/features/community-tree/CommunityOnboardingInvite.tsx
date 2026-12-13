import { Trans } from "@lingui/react/macro";
import { Link } from "react-router-dom";

import { IconSparkles } from "@/components/icons";
import { COMMUNITY_ONBOARDING_PATH } from "@/lib/daiGiaPhaAccess";
import { useOnboarding } from "@/lib/onboarding/useOnboarding";

import type { ViewMode } from "./listState";
import { communityOnboarding } from "./onboarding";

export function CommunityOnboardingInvite({
  view,
  center,
}: {
  view: ViewMode;
  center: string | null;
}) {
  const { shouldAutoOpen, skip } = useOnboarding(communityOnboarding);
  if (!shouldAutoOpen || center || view !== "cay") return null;

  return (
    <aside className="flex flex-wrap items-center gap-x-3 rounded-xl border bg-card px-3 py-2 sm:flex-nowrap">
      <IconSparkles
        className="hidden size-5 shrink-0 text-primary sm:block"
        aria-hidden="true"
      />
      <p className="flex-1 basis-full text-[15px] leading-5 sm:basis-auto">
        <Trans><strong>Lần đầu đến Đại gia phả?</strong> Hướng dẫn 1 phút giúp bạn tìm
        đúng chỗ.</Trans>
      </p>
      {/* Chữ liên kết cho gọn; vẫn giữ vùng bấm cao 44px để người lớn tuổi bấm trúng. */}
      <div className="ml-auto flex shrink-0 items-center gap-4 text-[15px]">
        <Link
          to={COMMUNITY_ONBOARDING_PATH}
          className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
        >
          <Trans>Bắt đầu</Trans>
        </Link>
        <button
          type="button"
          className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4"
          onClick={() => skip(communityOnboarding.steps[0].id)}
        >
          <Trans>Để sau</Trans>
        </button>
      </div>
    </aside>
  );
}
