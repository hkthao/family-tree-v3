import { useState } from "react";

import { ApiTokensAdminTab } from "@/components/admin/ApiTokensAdminTab";
import { IconSparkles } from "@/components/icons";
import { McpGuidePanel } from "@/components/McpGuidePanel";
import { AdminShell } from "@/pages/admin/AdminShell";

import { t } from "@lingui/core/macro";
export default function KetNoiAiPage() {
  const [guide, setGuide] = useState(false);
  return (
    <AdminShell
      guide="admin-ket-noi-ai"
      icon={<IconSparkles className="h-7 w-7" />}
      title={t`Kết nối AI`}
      description={t`Token để AI bên ngoài (Claude, ChatGPT…) tra cứu gia phả; thu hồi khi nghi bị lộ.`}
      onConnectionHelp={() => setGuide(true)}
    >
      <ApiTokensAdminTab onGuide={() => setGuide(true)} />
      <McpGuidePanel open={guide} onClose={() => setGuide(false)} admin />
    </AdminShell>
  );
}
