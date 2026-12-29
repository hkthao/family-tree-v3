/**
 * @vitest-environment node
 */
import { renderToBuffer } from "@react-pdf/renderer";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { ClanBookPdf } from "@/lib/pdf/ClanBookPdf";
import { cleanBookStrings, cleanBookText, joinPlaces, splitLineage } from "@/lib/pdf/bookData";
import { paginateFolderRows, type FolderPdfRow } from "@/lib/pdf/folderTreeRows";
import { setPdfAssets } from "@/lib/pdf/pdfAssets";
import { BOOK_BANNERS } from "@/lib/pdf/bookBanners";

const pub = (p: string) => resolve(__dirname, "../../../public", p);

// Dòng chính: to → con → cháu. "dau" cưới vào; cha mẹ, chị của "dau" là thân quyến; chị ấy có chồng và con.
const families = [
  { id: "f1", husband_id: "to", wife_id: "ba" },
  { id: "f2", husband_id: "con", wife_id: "dau" },
  { id: "f3", husband_id: "ongngoai", wife_id: "bangoai" },
  { id: "f4", husband_id: "chongchi", wife_id: "chi" },
];
const childToFamily = { con: "f1", chau: "f2", dau: "f3", chi: "f3", chaungoai: "f4" };
const ids = ["to", "ba", "con", "dau", "chau", "ongngoai", "bangoai", "chi", "chongchi", "chaungoai", "lac"];
const refs = ids.map((id) => ({ id, is_root: id === "to" }));

describe("phân loại người trong sổ", () => {
  it("chỉ con cháu của Thuỷ tổ mới tính là huyết thống; bên dâu/rể xếp riêng", () => {
    const s = splitLineage(refs, families, childToFamily);
    expect([...s.lineage].sort()).toEqual(["chau", "con", "to"]);
    expect([...s.inLaws].sort()).toEqual(["ba", "dau", "lac"]);
    expect([...s.kin].sort()).toEqual(["bangoai", "chaungoai", "chi", "chongchi", "ongngoai"]);
  });

  it("chưa đánh dấu Thuỷ tổ thì giữ cách cũ: có cha mẹ là trong họ", () => {
    const s = splitLineage(ids.map((id) => ({ id })), families, childToFamily);
    expect(s.kin.size).toBe(0);
    expect(s.lineage.has("dau")).toBe(true);
  });
});

describe("làm sạch chữ in sách", () => {
  it("gỡ mã nội bộ và chữ Hán, giữ nguyên đường dẫn ảnh", () => {
    expect(cleanBookText("Thông tin hồ sơ: Mã cũ: MEM-DB02A\nGhi theo bia mộ.")).toBe("Ghi theo bia mộ.");
    expect(cleanBookText("Nghề: Nông dân\nMã cũ: MEM-69A3C")).toBe("Nghề: Nông dân");
    expect(cleanBookText("cùng viết là 黃.")).toBe("cùng viết là (chữ Hán).");
    expect(cleanBookStrings({ bio: "Mã cũ: MEM-1A", photo_path: "a/黃.jpg" })).toEqual({ bio: "", photo_path: "a/黃.jpg" });
  });

  it("bỏ địa danh lặp", () => {
    expect(joinPlaces(["Nghĩa trang Gò Vàng - Định Công", "Nghĩa trang Gò Vàng - Định Công, xã Hoài Mỹ"])).toBe(
      "Nghĩa trang Gò Vàng - Định Công, xã Hoài Mỹ",
    );
    expect(joinPlaces(["Gò Vàng", "gò vàng", null])).toBe("Gò Vàng");
    expect(joinPlaces(["Mộ tổ", "Đắk Hoà"], ", ")).toBe("Mộ tổ, Đắk Hoà");
  });
});

describe("sơ đồ thư mục khổ A4", () => {
  it("chia thành nhiều trang A4 đứng, không mất dòng", () => {
    const rows = Array.from({ length: 80 }, (_, i) => ({ key: String(i), depth: 0, name: "Nguyễn Văn A", spouses: [] })) as unknown as FolderPdfRow[];
    const pages = paginateFolderRows(rows, { padX: 56, padTop: 60, padBottom: 80, header: 78 }, true);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.every((p) => p.width === 595 && p.height === 842)).toBe(true);
    expect(pages.reduce((n, p) => n + p.rows.length, 0)).toBe(80);
  });
});

function person(id: string, full_name: string, extra: Record<string, unknown> = {}) {
  return { id, full_name, gender: "M", is_living: false, generation: null, is_root: false, bio: null, ...extra };
}

describe("cả cuốn sổ", () => {
  it("mọi trang đều khổ A4 và dựng được", async () => {
    setPdfAssets({
      banners: Object.fromEntries(Object.keys(BOOK_BANNERS).map((id) => [id, pub(`hoanh-phi/${id}.png`)])),
      font400: pub("fonts/be-vietnam-pro-400.ttf"),
      font600: pub("fonts/be-vietnam-pro-400.ttf"),
      nameFonts: {},
      logo: pub("avatars/male.png"),
      avatarM: pub("avatars/male.png"),
      avatarF: pub("avatars/female.png"),
    });
    const bio = "Ông sinh ra ở làng Đông. ".repeat(60) + "Hết tiểu sử. Mã cũ: MEM-ABC12";
    const persons = [
      person("to", "Nguyễn Văn Phúc", { is_root: true, generation: 1, bio, death_anniv_lunar_month: 2, death_anniv_lunar_day: 14, burial_place: "Gò Vàng" }),
      person("ba", "Trần Thị Lan", { gender: "F", generation: 1, bio: "Quê ở Bình Định, 黃." }),
      person("con", "Nguyễn Văn An", { generation: 2, is_living: true, birth_date: "1970-05-01" }),
      person("dau", "Đặng Thị Tần", { gender: "F", generation: 2, is_living: true }),
      person("chau", "Nguyễn Văn Bảo", { generation: 3, is_living: true, birth_date: "1999-02-03" }),
      person("ongngoai", "Đặng Văn Trác"),
      person("bangoai", "Trần Thị Hạnh", { gender: "F" }),
      person("chi", "Đặng Thị Thục", { gender: "F" }),
      person("chongchi", "Tạ Quang Trung"),
      person("chaungoai", "Tạ Quang Dũng"),
      person("lac", "Lê Văn Lạc"),
    ];
    const data = {
      persons,
      families,
      childToFamily,
      branches: [],
      heritage: [],
      honor: [],
      restingPlaces: [
        { id: "r", name: "Mộ cụ Phúc", location_name: "Gò Vàng", location_detail: "Gò Vàng", address: "Định Công", kind: "grave", status: "existing", occupant_names: ["Nguyễn Văn Phúc"] },
      ],
      texts: { preface: "Cây có gốc mới nở cành xanh ngọn, nước có nguồn mới bể rộng sông sâu. Con người ta sinh ra ai cũng có tổ có tông.\n\nCuốn gia phả này ghi lại tên tuổi, quan hệ và công đức của các đời.", compilers: "Nguyễn Văn Hai", phu_khao: "Ghi chú địa danh.", place_line: "Làng Đông" },
    };
    const clan = { id: "c", name: process.env.BOOK_NAME || "Họ Nguyễn", description: "Mô tả dòng họ. ".repeat(80), generation_offset: 0, display_living_full_dob: false, display_death_details: true };
    const buf = await renderToBuffer(
      <ClanBookPdf
        clan={clan as never}
        data={data as never}
        coverQrDataUri={pub("icons/app-icon-192.png")} include={{ treeSinglePage: false, stats: true, timeline: false, border: (process.env.BOOK_BORDER as "fret") || undefined, banner: (process.env.BOOK_BANNER as "long-phung") || undefined }}
      />,
    );
    const raw = buf.toString("latin1");
    const boxes = [...raw.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Math.round(+m[1]), Math.round(+m[2])].sort((a, b) => a - b).join("x"));
    expect(boxes.length).toBeGreaterThan(10);
    expect(new Set(boxes)).toEqual(new Set(["595x842"]));
    if (process.env.BOOK_OUT) writeFileSync(process.env.BOOK_OUT, buf);
  }, 120_000);
});
