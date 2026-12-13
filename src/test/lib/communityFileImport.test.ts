import { describe, expect, it } from "vitest";

import {
  readTreeFile,
  withoutLiving,
} from "@/features/community-tree/fileImport";

const GED = `0 HEAD
0 @I1@ INDI
1 NAME Nguyễn /Tổ/
1 SEX M
1 BIRT
2 DATE 1800
1 DEAT Y
0 @I2@ INDI
1 NAME Trần Thị /Bà/
1 SEX F
0 @I3@ INDI
1 NAME Nguyễn Văn /Cháu/
1 SEX M
1 BIRT
2 DATE 2010
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 CHIL @I3@
0 TRLR
`;

const file = (text: string, name: string) =>
  ({
    name,
    text: async () => text,
    arrayBuffer: async () => new TextEncoder().encode(text).buffer,
  }) as unknown as File;

describe("Đại gia phả — đọc file để thêm vào cây", () => {
  it("GEDCOM: ra người + quan hệ, loại người còn sống và cạnh trỏ tới họ", async () => {
    const r = await readTreeFile(file(GED, "ho.ged"));
    if (!r.ok) throw new Error(r.errors.join());
    expect(r.tree.persons).toHaveLength(3);
    expect(r.tree.spouses).toHaveLength(1);
    expect(r.tree.parents).toHaveLength(2);

    const safe = withoutLiving(r.tree, false, 2026);
    // Bà không ghi năm sinh / mất và cháu sinh 2010 đều bị coi là có thể còn sống.
    expect(safe.tree.persons).toHaveLength(1);
    expect(safe.skipped).toBe(2);
    expect(safe.tree.parents).toEqual([]);
    expect(withoutLiving(r.tree, true).skipped).toBe(0);
  });

  it("CSV theo mẫu: đọc được cha mẹ; sinh đã hơn 110 năm thì coi là đã mất", async () => {
    const csv = [
      "ID,Họ tên,Giới tính,Năm sinh,Năm mất,ID cha,ID mẹ",
      "1,Lê Cụ,Nam,1850,,,",
      "2,Lê Con,Nam,1880,1940,1,",
    ].join("\n");
    const r = await readTreeFile(file(csv, "ho.csv"));
    if (!r.ok) throw new Error(r.errors.join());
    const safe = withoutLiving(r.tree, false, 2026);
    expect(safe.skipped).toBe(0);
    expect(safe.tree.parents).toEqual([
      expect.objectContaining({ role: "father" }),
    ]);
  });
});
