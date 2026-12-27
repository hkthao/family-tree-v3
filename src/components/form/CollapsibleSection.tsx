import type { ReactNode } from "react";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import { FormSection } from "@/components/form/FormSection";

/** Một thẻ thu gọn được chứa các hàng chọn (ngăn kéo Tuỳ chọn cây, Xuất sổ). */
export function CollapsibleSection({ title, description = "", children }: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <CollapsibleCard title={title} description={description} contentClassName="p-0 sm:p-0">
      <FormSection className="[&_.field-group]:rounded-none">{children}</FormSection>
    </CollapsibleCard>
  );
}
