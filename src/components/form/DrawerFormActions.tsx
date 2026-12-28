import type { ReactNode } from "react";

import { FormActions } from "@/components/ui/form-actions";

/** Hàng nút đáy của form trong ngăn kéo (bản vẽ OChanNganKeo): kẻ ngăn phía trên, nút chia đều một hàng. */
export function DrawerFormActions({ children }: { children: ReactNode }) {
  return (
    <FormActions className="!mt-0 sticky bottom-0 z-10 -mx-3.5 flex-nowrap border-t bg-background px-3.5 pb-3 pt-3 [&>*]:min-h-11 [&>*]:flex-1 [&>*]:whitespace-nowrap">
      {children}
    </FormActions>
  );
}
