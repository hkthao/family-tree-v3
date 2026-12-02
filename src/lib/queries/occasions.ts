import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import {
  addDays,
  templateItems,
  type ItemCategory,
  type OccasionKind,
  type Region,
} from "@/lib/occasions/templates";
import { supabase as defaultClient } from "@/lib/supabase";

type Client = SupabaseClient<Database>;

export interface OccasionPlan {
  id: string;
  clan_id: string;
  kind: OccasionKind;
  year: number;
  region: Region | null;
  anchor_date: string;
  title: string;
  public: boolean;
  created_at: string;
}

export interface OccasionItem {
  id: string;
  plan_id: string;
  offset_days: number;
  time_of_day: string | null;
  category: ItemCategory;
  title: string;
  note: string | null;
  whole_clan: boolean;
  assignee_person_id: string | null;
  done: boolean;
  sort: number;
}

const PLAN_COLS =
  "id, clan_id, kind, year, region, anchor_date, title, public, created_at";
const ITEM_COLS =
  "id, plan_id, offset_days, time_of_day, category, title, note, whole_clan, assignee_person_id, done, sort";

export const occasionKeys = {
  plans: (clanId: string) => ["occasion-plans", clanId] as const,
  items: (planId: string) => ["occasion-items", planId] as const,
};

export async function listOccasionPlans(
  clanId: string,
  client: Client = defaultClient,
): Promise<OccasionPlan[]> {
  const { data, error } = await client
    .from("occasion_plans")
    .select(PLAN_COLS)
    .eq("clan_id", clanId)
    .order("anchor_date", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as OccasionPlan[];
}

export async function listOccasionItems(
  planId: string,
  client: Client = defaultClient,
): Promise<OccasionItem[]> {
  const { data, error } = await client
    .from("occasion_items")
    .select(ITEM_COLS)
    .eq("plan_id", planId)
    .order("offset_days", { ascending: true })
    .order("sort", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as OccasionItem[];
}

export interface CreatePlanInput {
  clanId: string;
  userId: string;
  kind: OccasionKind;
  region: Region | null;
  anchorDate: string;
  title: string;
  /** Chỉ lấy các việc có chỉ số này trong danh sách mẫu; bỏ trống = lấy hết. */
  includeIdx?: number[];
}

/** Tạo lịch từ mẫu: chép các việc (đã tick) của mẫu thành `occasion_items` của họ. */
export async function createOccasionPlan(
  input: CreatePlanInput,
  client: Client = defaultClient,
): Promise<string> {
  const year = Number(input.anchorDate.slice(0, 4));
  const { data: plan, error } = await client
    .from("occasion_plans")
    .insert({
      clan_id: input.clanId,
      created_by: input.userId,
      kind: input.kind,
      region: input.region,
      year,
      anchor_date: input.anchorDate,
      title: input.title,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const all = templateItems(input.kind, input.region);
  const chosen = input.includeIdx
    ? all.filter((_, k) => input.includeIdx!.includes(k))
    : all;
  if (chosen.length > 0) {
    const rows = chosen.map((x, k) => ({
      plan_id: plan.id,
      clan_id: input.clanId,
      offset_days: x.offset,
      time_of_day: x.time ?? null,
      category: x.category,
      title: x.title,
      note: x.note ?? null,
      whole_clan: !!x.wholeClan,
      sort: k,
    }));
    const { error: e2 } = await client.from("occasion_items").insert(rows);
    if (e2) {
      // Không để lại lịch rỗng nửa vời.
      await client.from("occasion_plans").delete().eq("id", plan.id);
      throw new Error(e2.message);
    }
  }
  return plan.id;
}

export async function updateOccasionPlan(
  planId: string,
  patch: Partial<Pick<OccasionPlan, "title" | "public" | "anchor_date">>,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client
    .from("occasion_plans")
    .update(patch)
    .eq("id", planId);
  if (error) throw new Error(error.message);
}

export async function deleteOccasionPlan(
  planId: string,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client.from("occasion_plans").delete().eq("id", planId);
  if (error) throw new Error(error.message);
}

export type ItemInput = Pick<
  OccasionItem,
  | "offset_days"
  | "time_of_day"
  | "category"
  | "title"
  | "note"
  | "whole_clan"
  | "assignee_person_id"
>;

export async function addOccasionItem(
  plan: Pick<OccasionPlan, "id" | "clan_id">,
  input: ItemInput,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client.from("occasion_items").insert({
    ...input,
    plan_id: plan.id,
    clan_id: plan.clan_id,
    sort: 999,
  });
  if (error) throw new Error(error.message);
}

export async function updateOccasionItem(
  itemId: string,
  patch: Partial<ItemInput & { done: boolean }>,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client
    .from("occasion_items")
    .update(patch)
    .eq("id", itemId);
  if (error) throw new Error(error.message);
}

export async function deleteOccasionItem(
  itemId: string,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client.from("occasion_items").delete().eq("id", itemId);
  if (error) throw new Error(error.message);
}

/** Ngày dương lịch của một việc. */
export const itemDate = (plan: Pick<OccasionPlan, "anchor_date">, offset: number) =>
  addDays(plan.anchor_date, offset);
