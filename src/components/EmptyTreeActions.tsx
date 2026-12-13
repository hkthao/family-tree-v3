import { t } from "@lingui/core/macro";
import { Link, useLocation } from "react-router-dom";

import { IconPlus, IconUpload } from "@/components/icons";
import { PanelLink } from "@/components/panel/PanelLink";
import { Button } from "@/components/ui/button";

export function EmptyTreeActions({ clanId }: { clanId: string }) {
  const { pathname } = useLocation();
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button asChild size="sm" variant="outline">
        <Link to={`/clans/${clanId}/du-lieu?muc=nhap-xuat`}>
          <IconUpload className="h-4 w-4" />
          {t`Nhập / xuất`}
        </Link>
      </Button>
      <Button asChild size="sm">
        <PanelLink to={`${pathname}?panel=tree-start`} panel="tree-start">
          <IconPlus className="h-4 w-4" />
          {t`Thêm Thuỷ tổ`}
        </PanelLink>
      </Button>
    </div>
  );
}
