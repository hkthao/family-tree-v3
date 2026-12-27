import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";

import { AppVersion } from "@/components/AppVersion";

/** Dòng bản quyền và phiên bản ở chân các trang đứng riêng (đăng nhập, trang lỗi). */
export function AppFooter({ className, versionClassName, children }: {
  className?: string;
  versionClassName?: string;
  /** Nội dung đứng trước dòng bản quyền (vd. liên kết hỗ trợ). */
  children?: ReactNode;
}) {
  return (
    <footer className={className}>
      {children}
      <span>{t`© 2026 Dòng Họ Việt`}</span>
      <span aria-hidden="true">·</span>
      <AppVersion className={versionClassName} />
    </footer>
  );
}
