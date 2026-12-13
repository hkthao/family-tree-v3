import { useState } from "react";

import { ApiTokensAdminTab } from "@/components/admin/ApiTokensAdminTab";
import { IconSparkles } from "@/components/icons";
import { GuideLink } from "@/components/GuideLink";
import { McpGuidePanel } from "@/components/McpGuidePanel";
import { AdminShell } from "@/pages/admin/AdminShell";

import { t } from "@lingui/core/macro";
export default function KetNoiAiPage() {
  const [guide, setGuide] = useState(false);
  return (
    <AdminShell
      icon={<IconSparkles className="h-7 w-7" />}
      title={t`Kết nối AI`}
      description={
        <>
          {t`Token để AI bên ngoài (Claude, ChatGPT…) tra cứu gia phả; thu hồi khi nghi bị lộ.`}{" "}
          <GuideLink onClick={() => setGuide(true)} />
        </>
      }
    >
      <ApiTokensAdminTab />
      <McpGuidePanel open={guide} onClose={() => setGuide(false)} admin />
    </AdminShell>
  );
}
