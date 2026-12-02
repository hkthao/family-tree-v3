import { useState } from "react";

import { IconSparkles } from "@/components/icons";
import { ShareCardDialog } from "@/components/ShareCardDialog";
import { Button } from "@/components/ui/button";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { templatesByGenre } from "@/lib/cards/registry";

import { t } from "@lingui/core/macro";

/** Tab "Thiệp" của mục Tết: mở kho thiệp ở thể loại Tết (các mẫu Đinh Mùi 2027, lì xì, đèn lồng…). */
export default function TetCards() {
  const { clan } = useClanContext();
  const [open, setOpen] = useState(false);
  if (effectiveRole(clan) === null)
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn cần là thành viên dòng họ để làm thiệp.`}
      </p>
    );
  const count = templatesByGenre("tet").length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t`Chọn một trong ${count} mẫu thiệp Tết, sửa lời chúc, rồi tải ảnh hoặc lấy đường dẫn để gửi qua Zalo, Facebook. Muốn lời chúc theo vai vế của từng người thì dùng tab “Lời chúc” rồi bấm “Làm thiệp”.`}
      </p>
      <Button
        type="button"
        size="sm"
        className="px-3 text-sm"
        onClick={() => setOpen(true)}
      >
        <IconSparkles className="mr-1.5 h-4 w-4" />
        {t`Làm thiệp Tết`}
      </Button>
      {open && (
        <ShareCardDialog
          open
          onClose={() => setOpen(false)}
          clanName={clan.name}
          shareUrl=""
          clanId={clan.id}
          initialTitle={t`Chúc mừng năm mới`}
          initialExcerpt={t`Năm Mùi dê hiền, mong gia đình ta êm ấm, sum vầy, được mùa niềm vui.`}
          defaultGenre="tet"
        />
      )}
    </div>
  );
}
