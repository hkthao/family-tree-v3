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

export const localStorageStore: OnboardingStore = {
  get(flowId) {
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
    } catch {
      // Vẫn cho phép hoàn thành trong lần sử dụng hiện tại.
    }
  },
  reset(flowId) {
    try {
      localStorage.removeItem(key(flowId));
    } catch {
      // Bộ nhớ có thể bị chặn.
    }
  },
};
