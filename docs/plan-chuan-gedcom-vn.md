# Kế hoạch: Chuẩn mở GEDCOM-VN + SDK

> Plan tự-chứa để Claude Code triển khai trong session sau. Tiếng Việt mô tả;
> tên bảng/cột/tag giữ tiếng Anh. Trạng thái: **đã chốt 6 quyết định (03/12/2026), chưa code. Bước tiếp: Pha 0.**

## Mục tiêu
Một **chuẩn file mở** để dữ liệu gia phả Việt mang đi / mang đến giữa các ứng
dụng mà không mất thông tin, kèm **SDK nhẹ** cho dev tích hợp. Giải đúng nỗi đau:
người dùng mất cả tháng nhập liệu cho một app thì không dám chuyển sang app khác.

**Không làm**: giao thức thời gian thực (handshake, token, federation, chữ ký
số). Đã cân nhắc và loại: chưa có consumer, chi phí vận hành thật không bằng 0,
bài toán liên thông danh tính chưa giải. Chỉ quay lại bàn khi ≥3 dev ngoài tự
tìm đến xin tích hợp. Phần "đọc có phạm vi" đã có qua MCP server (`mcp-server/`).

## Hiện trạng repo (đã có, không làm lại từ đầu)
- `src/lib/gedcom/{serialize,parse,import,exportClan}.ts` — GEDCOM **5.5.1**, ~850 dòng.
- Tag tuỳ biến hiện có: `_CLAN _BRANCH _COURTESY _NICKNAME _POSTHUMOUS _ROOT _GEN
  _LUNAR_BIRTH _LUNAR_DEATH _GIO _INLAW`.
- CSV: `src/lib/csv/`; nhập Excel: `src/lib/excel.ts`, `src/lib/importPersons.ts`.
- Âm lịch: `src/lib/lunarDate.ts`, `canChi.ts`.

### Lỗ hổng cần vá (xác minh từ code/schema)
| # | Lỗ hổng | Hệ quả |
|---|---|---|
| 1 | ID dạng `@I1@` đánh theo thứ tự, **không có UID ổn định** | xuất→nhập lại = nhân đôi người; không merge được |
| 2 | Không xuất `families.spouse_order`, `union_type`, `persons.birth_order`, `adoptive_family_id` | mất thứ tự vợ, con nuôi |
| 3 | Không xuất mộ phần (`resting_places*`), di sản, sự kiện/giỗ, `person_titles`, `person_timeline`, `person_citations`, ảnh | mất phần lớn giá trị riêng của app |
| 4 | Khai báo GEDCOM 5.5.1, tag `_` không có schema công bố | app khác không biết nghĩa tag |
| 5 | Chưa có test round-trip, chưa có file mẫu/fixture | không chứng minh được "không mất gì" |
| 6 | Không có tuỳ chọn ẩn người còn sống khi xuất | rủi ro riêng tư khi chia sẻ file |

## Thiết kế: hai lớp

### Lớp 1 — `GEDCOM-VN` (file `.ged`, tương thích ngược)
- Nền **GEDCOM 7.0**; dùng cơ chế mở rộng chính thức: tag `_` + khai báo trong
  `HEAD.SCHMA` với `TAG _XXX <URI>` trỏ tới trang spec công bố.
- App cũ gặp tag lạ sẽ bỏ qua → file vẫn nhập được vào Gramps/MyHeritage.
- Dùng `UID` (có sẵn trong GEDCOM 7) cho định danh ổn định = `persons.id` / `external_key`.
- **Đường lùi**: vẫn xuất được 5.5.1 (nhiều tool cũ chỉ đọc 5.5.1) — chọn khi xuất.

Bảng trường (cột "Tag" là đề xuất, chốt ở Pha 0):

| Khái niệm | Nguồn DB | Tag đề xuất |
|---|---|---|
| Tên húy / tự / hiệu / thụy | `full_name`, `courtesy_name`, `nickname`, `posthumous_name` | `NAME` + `_TU`, `_HIEU`, `_THUY` (giữ `_COURTESY/_NICKNAME/_POSTHUMOUS` làm alias khi nhập) |
| Đời thứ | `generation` | `_DOI` |
| Chi / phái / nhánh | `branch_id` → `branches` | `_CHI` (+ record `_CHI` ở mức 0: tên, nhà thờ họ `ancestral_house`, trưởng chi) |
| Thuỷ tổ | `is_root` | `_THUYTO` |
| Ngày sinh/mất âm lịch | `*_lunar_*` | `_AL` dưới `BIRT/DEAT`: `YEAR`, `MONTH`, `DAY`, `LEAP Y/N` + `_CANCHI` |
| Ngày giỗ (âm lịch hằng năm) | `death_anniv_lunar_*` | `_GIO` (đã có) |
| Thứ tự vợ/chồng, loại hôn nhân | `families.spouse_order`, `union_type` | `_THUTU` dưới `FAM`; `MARR` + `_LOAI` (chính thất/thứ thất/…) |
| Thứ tự con | `birth_order` | `_THUTUCON` |
| Con nuôi / thừa tự | `adoptive_family_id` | `ADOP` + `FAMC` có `PEDI adopted` (chuẩn sẵn) |
| Quê gốc / nơi chôn | `birth_place`, `burial_place` | `PLAC`, `BURI` |
| Chức tước | `person_titles` | `TITL` (chuẩn sẵn) / `_CHUCTUOC` nếu cần cấu trúc |
| Nguồn trích dẫn | `person_citations` | `SOUR` + `PAGE` (chuẩn sẵn) |
| Dòng họ | `clans` | `_DONGHO` ở HEAD (đã có `_CLAN`) |

**Điểm khó nhất — ngày âm lịch**: GEDCOM chỉ có lịch Gregorian/Julian/Hebrew/French.
Quy ước: `DATE` luôn là dương lịch (để app cũ vẫn hiểu); âm lịch nằm trong `_AL`
song song, **không suy ra lẫn nhau khi nhập** (nhập thì tin cả hai, đánh dấu nếu
lệch). Ngày trước 1800 trong repo từng phải sửa (`scripts/fix-pre1800-lunar-dates.ts`)
→ spec phải nêu rõ nguồn quy đổi và cho phép chỉ có một trong hai.

### Lớp 2 — Gói đầy đủ `.gpvn` (zip)
```
manifest.json     # version chuẩn, app tạo ra, ngày, danh sách file, checksum
tree.ged          # lớp 1 (luôn có, đọc được độc lập)
extension.json    # phần GEDCOM không diễn tả được
media/            # ảnh người, ảnh mộ, ảnh di sản (tham chiếu bằng UID)
```
`extension.json` chứa: mộ phần & tro cốt (kind, vị trí, GPS, người gắn, cải táng),
di sản, sự kiện/giỗ, dòng thời gian, phòng trưng bày, quỹ (tuỳ chọn). Mỗi mục có
`schema_version` riêng để thêm dần mà không phá cũ. Tham chiếu người bằng UID
trong `tree.ged`.

Lý do tách: app đơn giản chỉ cần lớp 1; app đầy đủ đọc cả hai; không nhồi mộ phần
vào GEDCOM bằng tag gượng.

## SDK
Repo **riêng** (đúng tinh thần [[feedback-data-separate-from-code]]): `giapha-vn-spec` (spec + schema + fixture, **CC0**) và
`giapha-vn-sdk` (**MIT**). Đặt tên cuối cùng ở câu hỏi mở.

- **TypeScript**, không phụ thuộc thư viện ngoài, chạy được ở Node và trình duyệt:
  `parseGedcom`, `serializeGedcom`, `validate` (theo JSON Schema cho lớp 2),
  `readGpvn/writeGpvn`, `lunar` (quy đổi + can chi, tách từ `lunarDate.ts`/`canChi.ts`),
  `redactLiving(tree, rule)`.
- **Python**: làm sau, chỉ khi có người xin. Đừng làm sớm.
- **Bộ kiểm thử tuân thủ (conformance)**: thư mục `fixtures/` gồm file hợp lệ
  (nhỏ → lớn, có âm lịch nhuận, nhiều vợ, con nuôi, mộ chung) và file cố tình sai
  (thiếu UID, tham chiếu treo, ngày lệch). Mỗi fixture có `expected.json`. Đây là
  thứ khiến các app khác **thật sự** tương thích.
- **Validator tĩnh** (Cloudflare/GitHub Pages): dán/kéo file → báo đúng/sai kèm
  dòng lỗi. Chạy hoàn toàn trong trình duyệt, không upload.

## Lộ trình

### Pha 0 — Spec nháp (1–2 tuần, chỉ tài liệu)
- Chốt bảng trường ở trên, đối chiếu với `database.types.ts` từng cột.
- Viết `SPEC.md`: phạm vi, thuật ngữ, quy tắc UID, quy ước ngày âm/dương, quy tắc
  người còn sống, versioning (semver; chỉ thêm tag = minor).
- Rà GEDCOM 7.0 spec: tag nào đã có sẵn thì dùng, tránh tự chế.
- **Cửa kiểm tra**: nhờ 2–3 dev app gia phả Việt khác đọc nháp trước khi code.

### Pha 1 — Lõi SDK (2–3 tuần)
- Tách `parse/serialize` hiện có ra repo SDK, nâng lên 7.0 + tag mới, thêm UID.
- Test round-trip: DB mẫu → .ged → parse → so sánh; fixture từ dữ liệu thật đã
  ẩn danh (gồm một dòng họ lịch sử trong repo `family-tree-data`).
- Chạy thử file xuất với Gramps (mở được, tag lạ bị bỏ qua, không crash).

### Pha 2 — Nhập/xuất trong app (1–2 tuần)
- App dùng chính SDK: xuất `.ged` + `.gpvn`; nhập có **bước xem trước & phát hiện
  trùng theo UID** (chọn: bỏ qua / cập nhật / tạo mới).
- Tuỳ chọn xuất: ẩn người còn sống, ẩn ảnh. Tôn trọng `hide_living_for_nonmembers`.
- Nhập từ định dạng khác: GEDCOM 5.5.1 thuần, Gramps XML, CSV/Excel (đã có một phần).
- **Không nghẽn server**: parse ở trình duyệt, ghi theo lô (xem
  [[project-historical-import-perf]]); không gọi thẳng từng người một.
- Giữ `serializeClanToGedcom` cũ chạy song song cho đến khi bản mới qua hết test.

### Pha 3 — Validator + tài liệu (1 tuần)
- Trang validator, trang spec, ví dụ tích hợp 10 dòng, hướng dẫn "chuyển từ app X sang".

### Pha 4 — Ra mắt & mời cộng đồng
- Bài đăng giới thiệu (bản nháp đã soạn trong phiên trao đổi), mời dev góp ý ở GitHub Discussions.
- Mục tiêu đo được: số app khác đọc/ghi được; số file xuất ra mỗi tuần; số issue/PR ngoài.

## Rủi ro
- **Không ai theo** → chuẩn chỉ có app mình dùng. Giảm thiểu: giá trị độc lập
  (xuất sạch cho người dùng, nhập vạn năng) nên không lỗ; mời đồng tác giả sớm.
- **Âm lịch lệch giữa các thư viện** → nêu rõ bảng tra/nguồn, cho phép lưu cả hai, fixture bao các ca nhuận.
- **Rò thông tin người sống/riêng tư** → mặc định ẩn khi xuất ra gói chia sẻ; test chặn.
- **Rò hạ tầng vào repo** → fixture/spec không chứa IP, hostname, đường dẫn server ([[feedback-no-infra-in-repo]]).
- **Trôi phiên bản** → mỗi file ghi `manifest.version`; bộ test chạy với mọi phiên bản đã phát hành.
- **Công sức bảo trì cho dev solo** → giữ spec nhỏ; chỉ thêm tag khi có ca dùng thật.

## Quyết định đã chốt (03/12/2026)
1. **Tên chuẩn: GEDCOM-VN.** Spec ghi rõ "không phải chuẩn của FamilySearch/GEDCOM chính thức; là phần mở rộng".
2. **Giữ 5.5.1**: xuất được cả 7.0 lẫn 5.5.1 (chọn khi xuất); nhập nhận cả hai.
3. **Lớp 2 đợt đầu**: mộ phần & tro cốt (kể cả cải táng), sự kiện/giỗ, di sản & văn hoá. Để sau: phòng trưng bày, quỹ, bài viết.
4. **Tự soạn spec trước**, xong bản nháp mới mời dev ngoài góp ý (cửa kiểm tra Pha 0 dời sang cuối Pha 0).
5. **Tạo repo mới**, tách khỏi repo app (spec + SDK). Tên/chủ sở hữu/công khai hay riêng: xem việc cần làm bên dưới.
6. **Ngày trước 1800 và lịch Việt cổ nằm trong v1.** Hệ quả: spec phải nêu nguồn quy đổi âm↔dương cho giai đoạn này, cho phép ghi năm niên hiệu (vd "Gia Long 3") và đánh dấu độ chắc chắn; fixture lấy từ dòng họ lịch sử trong `family-tree-data`. Đây là phần rủi ro nhất của v1, làm sau cùng trong Pha 0–1 để không chặn phần còn lại.

## Việc cần làm ngay (Pha 0)
- [x] Tạo repo mới: https://github.com/hkthao/gedcom-vn (CÔNG KHAI, tài khoản cá nhân; local `~/SourceCode/gedcom-vn`). Một repo chung (`spec/`, `sdk/`, `fixtures/`); giấy phép: spec+fixture CC0 (`LICENSE-SPEC`), SDK MIT (`LICENSE`).
- [x] Đối chiếu cột DB ↔ tag: `docs/gedcom-vn-mapping.md` (ở repo app, không đưa lên repo công khai). Spec nháp 0.1: `spec/SPEC.md` ở repo gedcom-vn.
- [x] Rà GEDCOM 7.0 (UID, SCHMA, PHRASE, PEDI, RESN dùng sẵn). **Quyết định mới:** tên tag mở rộng dùng **tiếng Anh** (`_GEN`, `_LUNAR`, `_COURTESY`…) cho dev quốc tế và tương thích export cũ, không dùng `_DOI/_CHI/_AL` như bảng ban đầu.
- [x] Spec ngày (§6): `DATE` dương lịch + `_LUNAR` (có `LEAP`) + `_ERA` niên hiệu. Đã kiểm chứng chéo 03/12 (xem SPEC §13-1, `tools/calendar-check/`): trước 1582 là lịch Julian; ~12% Tết 1200–1799 lệch. **Còn dở:** nguồn thứ ba để biết bên nào đúng; múi giờ GMT+7/+8.
- [x] JSON Schema lớp 2 (`spec/schema/`) + `tools/check-schema` (12 tệp sai cố ý). [x] Fixture lớp 1: valid 001/003/004, invalid 101–109. [x] SDK TS: `parseGedcom`, `validateGedcom`, `readGedcomVn`, `serializeGedcom` (7.0 + 5.5.1, round-trip, 38 test đạt). **Chưa mang:** SOUR, OBJE, TITL, sự kiện ngoài sinh/mất/táng/hôn nhân; `.gpvn`; redactLiving. **Pha 1 xong phần lõi:** `.gpvn` (ZIP tự viết, có test tấn công), kiểm tra liên tệp, `redactLiving` (74 test). Còn: SOUR/OBJE/TITL, quy đổi âm↔dương trong SDK. **Bước kế: Pha 2 đưa SDK vào app.**
- [~] (ghi chú cũ) Fixture đầu tiên có (`001-basic-7.0.ged`: nhiều vợ, nhuận, niên hiệu 1804). **Thiếu:** mộ chung (lớp 2), ca trước 1800, file sai cố ý.

## Pha 2 — tiến độ (04/12/2026)
- [x] SDK `gedcom-vn@0.1.0` đã publish npm, app cài từ npm.
- [x] **Xuất** : `src/lib/gedcomVn/{toTree,exportClan}.ts` (UID = id DB; giữ cờ nhuận, ABT/BEF/AFT, spouse_order, union, con nuôi, chi thành bản ghi, BURI riêng; ẩn người còn sống). Nút "Xuất GEDCOM-VN" + ô chọn ẩn người sống ở `GedcomButtons`. Test: `src/test/lib/gedcomVn.test.ts` (14).
- [x] **Nhập** (DB local, chưa lên prod): RPC `import_gedcom_vn` (migration 20261204100000, một giao dịch, nhận ra trùng theo external_key/id → bỏ qua, nhập lại không nhân đôi, chặn max_persons) + `src/lib/gedcomVn/importClan.ts` + nút "Nhập GEDCOM-VN" có xem trước. Test: `src/test/rls/gedcom-vn-import.test.ts`. UID xuất = external_key (nếu là UUID) hoặc id. Chưa làm: chế độ cập nhật/ghi đè bản ghi đã có; áp migration lên prod (áp tay, xem memory migrations self-host); importer/nút cũ vẫn giữ.
- [ ] Gói `.gpvn` (mộ phần, sự kiện, di sản, ảnh) từ app.
- [x] Ngày trước 1582 (06/12/2026): xuất đánh dấu Julian, nhập quy đổi về chữ số Julian (`calendar.ts`); đã kiểm trên prod, không cần migrate dữ liệu. Chi tiết ở docs/gedcom-vn-mapping.md.
- [x] **Gói `.gpvn` từ app** (06/12/2026): xuất mộ phần/sự kiện/di sản (`exportGpvn.ts`, `toExtension.ts`). **Quyết định: giai đoạn này chỉ lưu liên kết ngoài, KHÔNG đóng ảnh/âm thanh vào `media/`** (bucket private, link ký hết hạn; đóng ảnh để sau). Tệp lưu trên máy chủ bị bỏ qua và báo `local-media-skipped`.
- [x] Nhập `.gpvn` vào app (06/12/2026, local, CHƯA lên prod): RPC `import_gedcom_vn_layer2` (migration 20261206100000) + `importGpvn.ts`; nút "Nhập GEDCOM" nhận cả .gpvn. Bỏ qua bản ghi trùng UID; ảnh trong media/ chưa nhập (chỉ liên kết ngoài).
- [ ] (Sau) Đóng ảnh vào gói, tuỳ chọn "kèm ảnh".
- [x] (06/12/2026) SDK 0.2.0: nguồn, trích dẫn, chức tước, sự kiện/thuộc tính khác. App: xuất chức tước, trị vì, trích dẫn + nguồn; nhập chức tước + trích dẫn (RPC v2, chỉ bản ghi mới, nguồn khớp mã/tên). Chờ: publish npm 0.2.0, cập nhật lockfile, áp migration 20261206200000 lên prod, deploy.
- [x] (07/12/2026, local) Chế độ cập nhật khi nhập (skip/fill/update; migration 20261207100000). Lưu nghề nghiệp, nơi ở, tôn giáo… (`person_facts`, migration 20261207200000 + 20261207300000, thẻ ở trang chi tiết người). Chờ: áp 3 migration lên prod theo thứ tự, deploy. Việc phụ: SDK đọc sự kiện khác theo thứ tự tag cố định chứ không theo thứ tự trong tệp (sửa ở bản 0.2.1).
