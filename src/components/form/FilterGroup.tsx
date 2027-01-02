import type { ReactNode } from "react";

import { FormSection } from "@/components/form/FormSection";

/**
 * Một nhóm trong ngăn "Bộ lọc & tuỳ chọn": tiêu đề và một khung chứa các hàng (ô chọn, ô tích, hàng thao tác).
 * Mọi trang dựng nhóm lọc qua đây để đổi kiểu dáng chỉ sửa một chỗ.
 */
export function FilterGroup({ title, subtitle, icon, children }: { title?: string; subtitle?: string; icon?: ReactNode; children: ReactNode }) {
  return <FormSection title={title} subtitle={subtitle} icon={icon}>{children}</FormSection>;
}
