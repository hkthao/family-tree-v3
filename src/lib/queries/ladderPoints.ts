import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase as defaultClient } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import {
  parseStepPoints,
  STEP_POINTS_KEY_PREFIX,
  stepPointsSettingKey,
  type ServerStepPoints,
  type StepPoints,
} from "@/lib/ladder/themeLayout";
import { setPlatformSetting } from "@/lib/queries/platformSettings";

type Client = SupabaseClient<Database>;

export const LADDER_POINTS_QUERY_KEY = ["ladder-step-points"] as const;

/** Toàn bộ toạ độ bậc thang đã lưu trên máy chủ (đọc công khai). */
export async function fetchLadderStepPoints(
  client: Client = defaultClient,
): Promise<ServerStepPoints> {
  const { data, error } = await client
    .from("platform_settings")
    .select("key,value")
    .like("key", `${STEP_POINTS_KEY_PREFIX}%`);
  if (error) throw new Error(error.message);
  const out: ServerStepPoints = {};
  for (const row of data ?? []) {
    const p = parseStepPoints(row.value);
    if (p) out[row.key.slice(STEP_POINTS_KEY_PREFIX.length)] = p;
  }
  return out;
}

/** Lưu (hoặc xoá khi `value` = null) toạ độ một hình nền — chỉ platform admin (theo RLS). */
export function saveLadderStepPoints(
  theme: string,
  kind: "doc" | "ngang",
  value: StepPoints | null,
  client: Client = defaultClient,
) {
  return setPlatformSetting(
    stepPointsSettingKey(theme, kind),
    value ? JSON.stringify(value) : null,
    client,
  );
}
