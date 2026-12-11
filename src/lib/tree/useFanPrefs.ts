import { useCallback, useState } from "react";

import {
  clampFanGens,
  FAN_PREF_KEY,
  readFanPrefs,
  type FanDirection,
} from "@/lib/tree/fanModel";

export interface FanPrefs {
  dir: FanDirection;
  gens: number;
}

/** Kiểu quạt đang xem (hướng + số đời), nhớ trên máy; đổi hướng thì số đời tự kẹp vào khoảng hợp lệ của hướng đó. */
export function useFanPrefs(): FanPrefs & {
  setPrefs: (next: FanPrefs) => void;
} {
  const [prefs, setState] = useState<FanPrefs>(readFanPrefs);
  const setPrefs = useCallback((next: FanPrefs) => {
    const clean = { dir: next.dir, gens: clampFanGens(next.dir, next.gens) };
    setState(clean);
    try {
      localStorage.setItem(FAN_PREF_KEY, JSON.stringify(clean));
    } catch {
      /* không lưu được thì thôi */
    }
  }, []);
  return { ...prefs, setPrefs };
}
