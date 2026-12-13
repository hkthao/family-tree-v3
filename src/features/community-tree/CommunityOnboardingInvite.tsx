import { Link } from "react-router-dom";

import { IconSparkles } from "@/components/icons";
import { Button } from "@/components/ui/button";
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
    <aside className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card px-3 py-2 sm:flex-nowrap">
      <IconSparkles
        className="hidden size-5 shrink-0 text-primary sm:block"
        aria-hidden="true"
      />
      <p className="flex-1 basis-full text-[15px] leading-5 sm:basis-auto">
        <strong>Lần đầu đến Đại gia phả?</strong> Hướng dẫn 1 phút giúp bạn tìm
        đúng chỗ.
      </p>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <Button className="h-11" size="sm" asChild>
          <Link to={COMMUNITY_ONBOARDING_PATH}>Bắt đầu</Link>
        </Button>
        <Button
          className="h-11"
          size="sm"
          variant="ghost"
          onClick={() => skip(communityOnboarding.steps[0].id)}
        >
          Để sau
        </Button>
      </div>
    </aside>
  );
}
