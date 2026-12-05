import { randomUUID } from "node:crypto";

import { readGedcomVn } from "gedcom-vn";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildGedcomVn } from "@/lib/gedcomVn/exportClan";
import { treeToPayload } from "@/lib/gedcomVn/importClan";
import { getClanBookData } from "@/lib/queries/clan-book";

import { createTestClan, createTestUser, deleteUser, type TestUser } from "../supabase-helpers";

/**
 * import_gedcom_vn: nhập GEDCOM-VN vào DB thật (local), nhận ra bản ghi trùng theo UID,
 * giữ cờ tháng nhuận / thứ tự vợ / con nuôi, và chặn người không có quyền sửa.
 */
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const GED = `0 HEAD
1 GEDC
2 VERS 7.0
1 SCHMA
2 TAG _GEDCOMVN https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_GEDCOMVN
2 TAG _COURTESY https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_COURTESY
2 TAG _LUNAR https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_LUNAR
2 TAG _GIO https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_GIO
2 TAG _SPOUSE_ORDER https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_SPOUSE_ORDER
2 TAG _UNION https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_UNION
1 _GEDCOMVN 0.1
0 @I1@ INDI
1 UID ${U(1)}
1 NAME /Nguyễn/ Văn Tổ
1 SEX M
1 _COURTESY Tự Y
1 BIRT
2 DATE ABT 1880
1 DEAT
2 DATE 1 MAR 1950
2 _LUNAR
3 YEAR 1950
3 MONTH 1
3 DAY 14
1 _GIO
2 MONTH 4
2 DAY 15
2 LEAP Y
1 FAMS @F1@
1 FAMS @F2@
0 @I2@ INDI
1 UID ${U(2)}
1 NAME /Trần/ Thị Cả
1 SEX F
1 FAMS @F1@
0 @I3@ INDI
1 UID ${U(3)}
1 NAME /Lê/ Thị Hai
1 SEX F
1 FAMS @F2@
0 @I4@ INDI
1 UID ${U(4)}
1 NAME /Nguyễn/ Văn Con
1 SEX M
1 FAMC @F1@
0 @I5@ INDI
1 UID ${U(5)}
1 NAME /Nguyễn/ Văn Nuôi
1 SEX M
1 FAMC @F2@
2 PEDI ADOPTED
0 @F1@ FAM
1 UID ${U(10)}
1 HUSB @I1@
1 WIFE @I2@
1 CHIL @I4@
1 _SPOUSE_ORDER 1
1 _UNION marriage
0 @F2@ FAM
1 UID ${U(11)}
1 HUSB @I1@
1 WIFE @I3@
1 CHIL @I5@
1 _SPOUSE_ORDER 2
1 _UNION remarriage
0 TRLR
`;

describe("RPC import_gedcom_vn (DB local)", () => {
  let owner: TestUser;
  let stranger: TestUser;
  let clanA: string;
  let clanB: string;

  beforeAll(async () => {
    owner = await createTestUser({ displayName: "VnImportOwner", maxClans: 5 });
    stranger = await createTestUser({ displayName: "VnImportStranger" });
    clanA = await createTestClan(owner, { name: "Họ Nhập A" });
    clanB = await createTestClan(owner, { name: "Họ Nhập B" });
  });
  afterAll(async () => {
    await deleteUser(owner.id);
    await deleteUser(stranger.id);
  });

  const payload = () => treeToPayload(readGedcomVn(GED).tree);

  it("tạo người/gia đình, giữ cờ nhuận, thứ tự vợ, con nuôi", async () => {
    const { data, error } = await owner.client.rpc("import_gedcom_vn", { target_clan: clanA, payload: payload() });
    expect(error).toBeNull();
    expect(data).toMatchObject({ persons_created: 5, persons_skipped: 0, families_created: 2, families_skipped: 0 });

    const { data: to } = await owner.client.from("persons")
      .select("full_name, external_key, courtesy_name, birth_date_qualifier, birth_date_precision, death_anniv_lunar_month, death_anniv_lunar_day, death_anniv_lunar_is_leap, death_lunar_is_leap, is_living")
      .eq("clan_id", clanA).eq("external_key", U(1)).single();
    expect(to).toMatchObject({
      full_name: "Nguyễn Văn Tổ", courtesy_name: "Tự Y", birth_date_qualifier: "circa", birth_date_precision: "year",
      death_anniv_lunar_month: 4, death_anniv_lunar_day: 15, death_anniv_lunar_is_leap: true, is_living: false,
    });

    const { data: fams } = await owner.client.from("families").select("external_key, spouse_order, union_type").eq("clan_id", clanA).order("spouse_order");
    expect(fams).toEqual([
      { external_key: U(10), spouse_order: 1, union_type: "marriage" },
      { external_key: U(11), spouse_order: 2, union_type: "remarriage" },
    ]);
    const { data: adopted } = await owner.client.from("persons").select("adoptive_family_id, birth_family_id").eq("clan_id", clanA).eq("external_key", U(5)).single();
    expect(adopted!.adoptive_family_id).not.toBeNull();
    expect(adopted!.birth_family_id).toBeNull();
  });

  it("nhập lại cùng tệp: bỏ qua, không nhân đôi", async () => {
    const { data, error } = await owner.client.rpc("import_gedcom_vn", { target_clan: clanA, payload: payload() });
    expect(error).toBeNull();
    expect(data).toMatchObject({ persons_created: 0, persons_skipped: 5, families_created: 0, families_skipped: 2 });
    const { count } = await owner.client.from("persons").select("id", { count: "exact", head: true }).eq("clan_id", clanA);
    expect(count).toBe(5);
  });

  it("xuất lại giữ UID gốc và cờ nhuận (khép vòng)", async () => {
    const book = await getClanBookData(clanA, owner.client);
    const { text } = buildGedcomVn({ name: "Họ Nhập A", description: null }, book);
    const back = readGedcomVn(text).tree;
    expect(back.persons.map((p) => p.uid).sort()).toEqual([U(1), U(2), U(3), U(4), U(5)]);
    expect(back.persons.find((p) => p.uid === U(1))!.anniversary).toEqual({ month: 4, day: 15, leap: true });
    expect(back.families.map((f) => f.uid).sort()).toEqual([U(10), U(11)]);

    // Nhập tiếp bản xuất ra vào dòng họ khác rồi vào chính nó: vẫn nhận ra UID.
    const p2 = treeToPayload(back);
    const { data: toB } = await owner.client.rpc("import_gedcom_vn", { target_clan: clanB, payload: p2 });
    expect(toB).toMatchObject({ persons_created: 5 });
    const { data: again } = await owner.client.rpc("import_gedcom_vn", { target_clan: clanA, payload: p2 });
    expect(again).toMatchObject({ persons_created: 0, persons_skipped: 5 });
  });

  it("người ngoài dòng họ không nhập được", async () => {
    const { error } = await stranger.client.rpc("import_gedcom_vn", { target_clan: clanA, payload: payload() });
    expect(error).not.toBeNull();
  });

  it("vượt max_persons thì không nhập gì cả", async () => {
    const small = await createTestClan(owner, { name: "Họ Nhỏ", maxPersons: 3 });
    const { error } = await owner.client.rpc("import_gedcom_vn", { target_clan: small, payload: payload() });
    expect(error?.message).toMatch(/max_persons/);
    const { count } = await owner.client.from("persons").select("id", { count: "exact", head: true }).eq("clan_id", small);
    expect(count).toBe(0);
  });

  it("cây lớn (3000 người) nhập trong vài giây, không hết thời gian chờ", async () => {
    const big = await createTestClan(owner, { name: "Họ Lớn", maxPersons: 10000 });
    const ids = Array.from({ length: 3000 }, () => randomUUID());
    const fams = Array.from({ length: 1000 }, () => randomUUID());
    const persons = ids.map((uid, i) => ({
      uid, full_name: `Người ${i}`, gender: i % 2 ? "F" : "M", is_living: false,
      birth_family_uid: i >= 2 ? fams[(i - 2) % fams.length] : null,
    }));
    const families = fams.map((uid, i) => ({ uid, husband_uid: ids[(i * 2) % 3000], wife_uid: ids[(i * 2 + 1) % 3000] }));
    const t0 = Date.now();
    const { data, error } = await owner.client.rpc("import_gedcom_vn", { target_clan: big, payload: { persons, families, branches: [] } });
    expect(error).toBeNull();
    expect(data).toMatchObject({ persons_created: 3000, families_created: 1000 });
    expect(Date.now() - t0).toBeLessThan(5000);
    const { data: clanRow } = await owner.client.from("clans").select("person_count").eq("id", big).single();
    expect(clanRow!.person_count).toBe(3000);
  }, 30000);
});
