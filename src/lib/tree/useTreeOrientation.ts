import { useEffect, useState } from "react";

/** Cùng khoá với cây 2D (pages/clan/Tree.tsx): hướng cây chọn ở đâu cũng áp dụng cho cả hai. */
export const ORIENTATION_KEY = "family-tree:tree-orientation";
export type TreeOrientation = "vertical" | "horizontal";

/** Hướng cây (dọc / ngang) nhớ trên máy. Tách ra đây để thư mục cây cộng đồng không tự ghi vào localStorage dùng chung. */
export function useTreeOrientation(): [
  TreeOrientation,
  (o: TreeOrientation) => void,
] {
  const [orientation, setOrientation] = useState<TreeOrientation>(() => {
    try {
      return localStorage.getItem(ORIENTATION_KEY) === "horizontal"
        ? "horizontal"
        : "vertical";
    } catch {
      return "vertical";
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(ORIENTATION_KEY, orientation);
    } catch {
      /* chế độ riêng tư — bỏ qua */
    }
  }, [orientation]);
  return [orientation, setOrientation];
}
