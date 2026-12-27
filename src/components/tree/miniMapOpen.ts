import { useSyncExternalStore } from "react";

/** Bật / tắt bản đồ thu nhỏ: nút ở cụm góc dưới và bản đồ ở góc dưới dùng chung. Mặc định tắt. */
const OPEN_KEY = "tree.minimap";
const listeners = new Set<() => void>();
let fallback = false;

function read() {
  try {
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved) return saved === "1";
  } catch {
    /* bỏ qua */
  }
  return fallback;
}

export function setMiniMapOpen(open: boolean) {
  fallback = open;
  try {
    localStorage.setItem(OPEN_KEY, open ? "1" : "0");
  } catch {
    /* bỏ qua */
  }
  listeners.forEach((l) => l());
}

export function useMiniMapOpen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => false,
  );
}
