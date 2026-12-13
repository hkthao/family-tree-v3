export interface State {
  version: number;
  status: "done" | "skipped";
  at: number;
}

export interface OnboardingStore {
  get(flowId: string): State | null;
  set(flowId: string, state: State): void;
  reset(flowId: string): void;
}

const key = (flowId: string) => `onboarding:${flowId}`;

// Giữ kết quả qua các route khi trình duyệt chặn ghi bộ nhớ.
const fallback = new Map<string, State | null>();

export const localStorageStore: OnboardingStore = {
  get(flowId) {
    if (fallback.has(flowId)) return fallback.get(flowId) ?? null;
    try {
      const value = JSON.parse(localStorage.getItem(key(flowId)) ?? "null");
      if (
        value &&
        Number.isInteger(value.version) &&
        (value.status === "done" || value.status === "skipped") &&
        Number.isFinite(value.at)
      )
        return value;
    } catch {
      // Trình duyệt có thể chặn bộ nhớ hoặc dữ liệu cũ bị hỏng.
    }
    return null;
  },
  set(flowId, state) {
    try {
      localStorage.setItem(key(flowId), JSON.stringify(state));
      fallback.delete(flowId);
    } catch {
      fallback.set(flowId, state);
    }
  },
  reset(flowId) {
    try {
      localStorage.removeItem(key(flowId));
      fallback.delete(flowId);
    } catch {
      fallback.set(flowId, null);
    }
  },
};
