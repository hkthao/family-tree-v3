import { t } from "@lingui/core/macro";
import { Link, useLocation } from "react-router-dom";

import { IconPlus, IconUpload } from "@/components/icons";
import { PanelLink } from "@/components/panel/PanelLink";
import { Button } from "@/components/ui/button";

export function EmptyTreeActions({ clanId, overview = false, layout }: { clanId: string; overview?: boolean; layout?: "tree" }) {
  const { pathname } = useLocation();
  const actionClass = layout === "tree" ? "h-11 w-full rounded-full text-base hover:bg-hover hover:text-foreground" : overview ? "min-h-12 whitespace-nowrap px-2.5" : undefined;
  return (
    <div className={layout === "tree" ? "mt-1 grid w-full gap-2" : overview ? "flex flex-wrap justify-end gap-2 max-sm:grid max-sm:grid-cols-2" : "flex flex-wrap justify-end gap-2"}>
      <Button asChild size="sm" variant="outline" className={actionClass}>
        <Link to={`/clans/${clanId}/du-lieu?muc=nhap-xuat`}>
          <IconUpload className="h-4 w-4" />
          {t`Nhập / xuất`}
        </Link>
      </Button>
      <Button asChild size="sm" className={layout === "tree" ? "h-11 lg:h-9 lg:text-[14px] w-full rounded-full text-base hover:bg-hover hover:text-foreground" : actionClass}>
        <PanelLink to={`${pathname}?panel=tree-start`} panel="tree-start">
          <IconPlus className="h-4 w-4" />
          {t`Thêm Thuỷ tổ`}
        </PanelLink>
      </Button>
    </div>
  );
}
