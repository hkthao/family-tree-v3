import { CustomsPanelHost } from "@/components/panel/CustomsPanelHost";
import { PlatformShell } from "@/components/PlatformShell";

/**
 * Khung trang Sổ tay Văn hoá — nay chỉ là `PlatformShell` với logo trỏ về
 * sổ tay. Giữ tên cũ vì các trang sổ tay đang gọi theo tên này.
 */
export function CustomsShell({
  children,
  pageGuide = false,
  backTo,
}: {
  children: React.ReactNode;
  pageGuide?: boolean;
  backTo?: string;
}) {
  return (
    <PlatformShell homeTo="/so-tay" pageGuide={pageGuide} backTo={backTo}>
      {children}
      <CustomsPanelHost />
    </PlatformShell>
  );
}
