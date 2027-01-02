import { t } from "@lingui/core/macro";
import { SidePanel } from "@/components/SidePanel";

interface RelationSheetProps {
  open: boolean;
  title: string;
  /** Thường là tên người đang thao tác; thiếu thì dùng câu chung. */
  subtitle?: string;
  onClose: () => void;
  size?: "md" | "lg";
  children: React.ReactNode;
}

/**
 * Giữ tên cũ cho các nơi nhúng form quan hệ / sửa người (Chi tiết người, Cây,
 * Việc làm…). Nay hiển thị là ngăn kéo bên phải (SidePanel): mobile full màn
 * hình, desktop cột bên phải — có bảo vệ dữ liệu chưa lưu.
 */
export function RelationSheet(props: RelationSheetProps) {
  return <SidePanel {...props} subtitle={props.subtitle ?? t`Nối người thân trên cây.`} />;
}
