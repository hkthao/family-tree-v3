import { useState } from "react";

import { track } from "@/lib/analytics";

import { localStorageStore, type OnboardingStore, type State } from "./store";

export function useOnboarding(
  flow: { id: string; version: number },
  { store = localStorageStore }: { store?: OnboardingStore } = {},
) {
  // Ghi nhớ trong phiên ngay cả khi localStorage bị chặn.
  const [session, setSession] = useState<{
    id: string;
    store: OnboardingStore;
    value: State | null;
  }>();
  const state =
    session?.id === flow.id && session.store === store
      ? session.value
      : store.get(flow.id);

  function record(status: State["status"], step: string) {
    const value = { version: flow.version, status, at: Date.now() };
    store.set(flow.id, value);
    setSession({ id: flow.id, store, value });
    track(`onboarding_${flow.id}_${status === "done" ? "finish" : "skip"}`, {
      step,
    });
  }

  return {
    skip: (step = "") => record("skipped", step),
    finish: (step = "") => record("done", step),
    reset: () => {
      store.reset(flow.id);
      setSession({ id: flow.id, store, value: null });
    },
    shouldAutoOpen: !state || state.version < flow.version,
  };
}
