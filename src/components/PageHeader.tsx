import type { ReactNode } from "react";

import { useHubEmbedded } from "@/components/hubEmbed";
import { PageHelpVideo } from "@/components/PageHelpVideo";
import { ActionArea } from "@/components/ui/button";

/**
 * Header chuẩn cho mọi page — pattern khớp Today.tsx:
 *   [Icon] Title (clan-name serif) — Description (text-sm muted)
 *           ? Xem hướng dẫn M:SS  (auto via PageHelpVideo)
 *
 * Bên phải optionally chứa action buttons — mặc định cùng hàng với
 * title (tiết kiệm chiều dọc). Page có nhiều/long actions thì truyền
 * `actionsBelow` để xuống hàng riêng.
 *
 * Icon size bị override về h-5 w-5 (sm: h-6 w-6) để mọi page nhất
 * quán, không phụ thuộc kích thước className caller truyền vào.
 */
export function PageHeader({
  icon,
  title,
  description,
  actions,
  actionsBelow = false,
  helpLink,
}: {
  icon: ReactNode;
  title: string;
  /** Bắt buộc: mọi trang đều có một câu mô tả ngắn để tiêu đề giống nhau. */
  description: ReactNode;
  actions?: ReactNode;
  /** Liên kết nối ngay sau câu mô tả, thay link video mặc định (vd mở hướng dẫn trang). */
  helpLink?: ReactNode;
  /**
   * Khi true, actions render dưới title (1 hàng riêng) thay vì inline.
   * "mobile": chỉ xuống hàng riêng trên màn hẹp (<sm), từ sm trở lên vẫn cùng hàng —
   * dùng khi nhiều nút làm title bị bóp xuống nhiều dòng trên điện thoại.
   */
  actionsBelow?: boolean | "mobile";
}) {
  const embedded = useHubEmbedded();
  // Trong tab của mục gộp: tiêu đề do mục gộp lo; chỉ giữ mô tả (nếu có) và hàng nút hành động.
  if (embedded) {
    if (!description && !actions) return null;
    return (
      <div className="flex flex-wrap items-start justify-between gap-2 [&:not(:first-child)]:!mt-2">
        {description ? (
          <p className="on-bg min-w-0 flex-1 text-sm leading-snug text-muted-foreground">
            {description}
          </p>
        ) : (
          <span className="flex-1" />
        )}
        {actions && (
          <ActionArea>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              {actions}
            </div>
          </ActionArea>
        )}
      </div>
    );
  }
  const header = (
    <header className="on-bg flex items-start gap-2 flex-1 min-w-0">
      <span
        className="text-primary shrink-0 mt-0.5 [&>svg]:h-5 [&>svg]:w-5 sm:[&>svg]:h-6 sm:[&>svg]:w-6"
        aria-hidden="true"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h1 className="clan-name text-lg sm:text-xl font-semibold leading-tight">
          {title}
        </h1>
        {/* Mọi trang cùng một bố cục: tiêu đề, mô tả, rồi link hướng dẫn ở dòng riêng. */}
        {description && (
          <p className="text-sm text-muted-foreground leading-snug">
            {description}
          </p>
        )}
        {/* <div> vì helpLink có thể dựng cả cột hướng dẫn, không đặt được trong <p>. */}
        {helpLink ? <div>{helpLink}</div> : <PageHelpVideo size="text" />}
      </div>
    </header>
  );

  // [&:not(:first-child)]:!mt-2 — khi PageHeader đứng sau Breadcrumb,
  // override mt-3/mt-6 do parent space-y-* gây ra, ép gap = 8px.
  // Đứng đầu (không Breadcrumb) thì selector ko match.
  if (actionsBelow === "mobile" && actions) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start [&:not(:first-child)]:!mt-2">
        {header}
        <ActionArea>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:ml-auto sm:gap-2">
            {actions}
          </div>
        </ActionArea>
      </div>
    );
  }

  if (actionsBelow && actions) {
    return (
      <div className="space-y-2 [&:not(:first-child)]:!mt-2">
        {header}
        <ActionArea>
          {/* Chỉ có nút nổi thì hàng này không chiếm chỗ (nút neo cố định ở đáy). */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2 flex-wrap has-[>.app-fab:only-child]:contents">
            {actions}
          </div>
        </ActionArea>
      </div>
    );
  }

  return (
    <div className={`flex flex-row gap-2 [&:not(:first-child)]:!mt-2 ${actions ? "on-bg-group items-center" : "items-start"}`}>
      {header}
      {actions && (
        <ActionArea>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 sm:ml-auto flex-wrap justify-end">
            {actions}
          </div>
        </ActionArea>
      )}
    </div>
  );
}
