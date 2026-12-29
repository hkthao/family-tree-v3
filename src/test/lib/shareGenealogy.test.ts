import { describe, expect, it } from "vitest";

import { computeStats } from "@/lib/genealogy/analysis";
import { genealogyCounts, type RawFamily, type RawPerson } from "../../../supabase/functions/share-view/genealogy";

const P = (id: string, over: Partial<RawPerson> = {}): RawPerson => ({
  id,
  gender: "M",
  is_living: false,
  birth_date: null,
  death_date: null,
  birth_lunar_year: null,
  death_lunar_year: null,
  lifespan_years: null,
  death_anniv_lunar_month: null,
  education: null,
  occupation: null,
  death_circumstance: null,
  ...over,
});

describe("chỉ số gia phả học của trang chia sẻ (bản sao trong edge function)", () => {
  it("khớp computeStats của web trên cùng dữ liệu", () => {
    const persons: RawPerson[] = [
      P("a", { birth_date: "1900-01-01", death_date: "1985-01-01", death_anniv_lunar_month: 3, education: "Cử nhân" }),
      P("b", { gender: "F", birth_lunar_year: 1905, death_lunar_year: 1960 }),
      P("c", { gender: "F", is_living: true }),
      P("d", { birth_date: "1940-01-01", death_date: "1947-01-01", death_circumstance: "chet_tran" }),
      P("e", { lifespan_years: 21, death_circumstance: "hy_sinh", occupation: "Giáo viên" }),
      P("f", { death_circumstance: "mat_tich", education: "  " }),
    ];
    const families: RawFamily[] = [
      { husband_id: "a", wife_id: "b" },
      { husband_id: "a", wife_id: "c" },
      { husband_id: "a", wife_id: "b" },
      { husband_id: "d", wife_id: null },
      { husband_id: "a", wife_id: "da-xoa" },
    ];
    const server = genealogyCounts(persons, families);
    const web = computeStats(
      persons.map((p) => ({
        id: p.id,
        full_name: p.id,
        gender: p.gender,
        is_living: p.is_living,
        birth_year: p.birth_date ? Number(p.birth_date.slice(0, 4)) : p.birth_lunar_year,
        death_year: p.death_date ? Number(p.death_date.slice(0, 4)) : p.death_lunar_year,
        lifespan_years: p.lifespan_years,
        death_circumstance: p.death_circumstance as "hy_sinh" | "chet_tran" | "mat_tich" | null,
        education: p.education,
        occupation: p.occupation,
        has_anniversary: p.death_anniv_lunar_month != null,
      })),
      families as unknown as Parameters<typeof computeStats>[1],
    );
    expect(server).toEqual({
      lifespan_known: web.lifespanKnown,
      lived60: web.lived60,
      lived70: web.lived70,
      lived80: web.lived80,
      remarried: web.remarried,
      multiple_wives: web.multipleWives,
      died_young: web.diedYoung,
      killed_in_action: web.killedInAction,
      died_in_battle: web.diedInBattle,
      missing: web.missing,
      educated: web.educated,
      with_occupation: web.withOccupation,
      marriages: web.marriages,
      with_anniversary: web.withAnniversary,
    });
    expect(server.killed_in_action).toBe(1);
    expect(server.educated).toBe(1);
  });
});
