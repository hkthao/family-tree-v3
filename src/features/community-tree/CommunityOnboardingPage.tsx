import { PageHeader } from "@/components/PageHeader";
import { PageGuide } from "@/components/PageGuide";
import { IconTree } from "@/components/icons";
import { t } from "@lingui/core/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/hooks/useAuth";
import { useOnboarding } from "@/lib/onboarding/useOnboarding";

import { communityErrorText, importClan } from "./api";
import { communityOnboarding } from "./onboarding";
import { communityStatusQuery } from "./queryOptions";

const TREE_PATH = "/dai-gia-pha";

export default function CommunityOnboardingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const { finish, skip } = useOnboarding(communityOnboarding);
  const status = useQuery(communityStatusQuery(user?.id));
  const signedIn = !!status.data?.signed_in || !!user;
  const mayWrite =
    !!status.data?.signed_in &&
    !!status.data.allowed &&
    !!status.data.rules_accepted &&
    !status.data.restricted_until;

  return (
    <div className="flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center gap-3">
      <PageHeader
        icon={<IconTree />}
        title={t`Đại gia phả`}
        description={t`Chọn việc bạn muốn làm để bắt đầu.`}
        helpLink={<PageGuide page="community-start" />}
      />
      <OnboardingCard
        flow={communityOnboarding}
        context={{
          ownerId: user?.id,
          signedIn,
          mayWrite,
          importClan: async (id) => {
            try {
              const result = await importClan(id);
              toast.success(
                result.imported > 0
                  ? t`Đã thêm ${result.imported} người vào Đại gia phả.`
                  : t`Không có người mới để thêm.`,
              );
              void qc.invalidateQueries({ queryKey: ["community"] });
            } catch (err) {
              throw new Error(communityErrorText((err as Error).message));
            }
          },
        }}
        onFinish={(stepId, destination) => {
          finish(stepId);
          navigate(destination?.to ?? TREE_PATH, { replace: true });
        }}
        onSkip={(stepId) => {
          skip(stepId);
          navigate(TREE_PATH, { replace: true });
        }}
        onExit={() => navigate(TREE_PATH, { replace: true })}
      />
    </div>
  );
}
