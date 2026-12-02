import { createContext, useContext } from "react";

/**
 * Đang nằm trong một tab của mục gộp (ClanHub). Trang nhúng bỏ phần tiêu đề + breadcrumb (mục gộp đã có tiêu đề
 * riêng) nhưng giữ mô tả và hàng nút hành động của PageHeader — xem PageHeader và Breadcrumb.
 */
export const HubEmbedContext = createContext(false);
export function useHubEmbedded(): boolean {
  return useContext(HubEmbedContext);
}
