# Ánh xạ DB của app ↔ GEDCOM-VN (bản nháp 0.1)

Spec công khai (github.com/hkthao/gedcom-vn) **không** nhắc tên bảng/cột của app. Đối chiếu nằm ở đây.
Trạng thái: ✅ đã xuất ở `src/lib/gedcom/serialize.ts` · ⚠️ xuất thiếu/lệch · ❌ chưa xuất.

## persons
| Cột | Tag GEDCOM-VN | TT |
|---|---|---|
| `id` / `external_key` | `UID` (7.0) / `_UID` (5.5.1) | ❌ hiện dùng `@I<n>@` theo thứ tự |
| `full_name` | `NAME` + `GIVN`/`SURN` | ✅ chỉ ghi họ (từ đầu tiên), chưa ghi `GIVN/SURN` |
| `gender` | `SEX` | ✅ |
| `courtesy_name` | `_COURTESY` | ✅ |
| `nickname` | `_NICKNAME` | ✅ |
| `posthumous_name` | `_POSTHUMOUS` | ✅ |
| `generation` | `_GEN` | ✅ |
| `is_root` | `_ROOT Y` | ✅ |
| `branch_id` | `_BRANCH @B@` | ⚠️ hiện ghi tên chuỗi |
| `birth_order` | `_BIRTH_ORDER` | ❌ |
| `birth_date`+`birth_date_precision` | `BIRT.DATE` | ✅ |
| `birth_date_qualifier` (circa/before/after) | `ABT`/`BEF`/`AFT` | ❌ |
| `birth_lunar_year/month/day/is_leap` | `BIRT._LUNAR` | ⚠️ ghi `_LUNAR_BIRTH`, **mất `is_leap`**, chỉ ghi khi đủ cả 3 |
| `death_*` (tương tự) | `DEAT.DATE`, `DEAT._LUNAR` | ⚠️ như trên |
| `death_anniv_lunar_month/day/is_leap` | `_GIO` | ⚠️ mất `is_leap` |
| `birth_place` / `burial_place` | `BIRT.PLAC` / `DEAT.PLAC` (+ `BURI`) | ✅ (burial đang dồn vào `DEAT.PLAC`) |
| `bio` | `NOTE` | ✅ (văn bản thuần) |
| `is_living` | suy từ `DEAT` / `RESN PRIVACY` khi ẩn | ⚠️ chưa có chế độ ẩn |
| `birth_family_id` | `FAMC` + `PEDI BIRTH` | ⚠️ có `FAMC`, chưa có `PEDI` |
| `adoptive_family_id` | `FAMC` + `PEDI ADOPTED` | ❌ |
| `photo_path` | `media/` (lớp 2) | ❌ |
| `avatar_frame`, `todo_excluded`, `search_text`… | không thuộc chuẩn | — |

## families
| Cột | Tag | TT |
|---|---|---|
| `id` / `external_key` | `UID` | ❌ |
| `husband_id` / `wife_id` | `HUSB` / `WIFE` | ✅ |
| `spouse_order` | `_SPOUSE_ORDER` | ❌ |
| `union_type` | `_UNION` | ❌ |
| `notes` | `NOTE` | ❌ |
| con (qua `birth_family_id`) | `CHIL` | ✅ |

## branches
`id` → `UID`; `name` → `NAME`; `ancestral_house` → `_HOUSE`; `head_person_id` → `_HEAD`; `notes` → `NOTE`. ⚠️ chỉ xuất tên chuỗi.

## Lớp 2 (`extension.json`)
| Bảng | Mục | TT |
|---|---|---|
| `resting_places` (+`cemeteries`, `_occupants`, `_relocations`, `_photos`) | `restingPlaces[]` | ❌ |
| `events` (`event_type` ∈ custom/reunion/memorial/tomb_visit) | `events[]` | ❌ |
| `heritage_items` (+`heritage_people`, `heritage_media`) | `heritage[]` | ❌ |
| `person_titles` (`title`, `from_year`, `to_year`, `sort`) | `TITL` + `DATE FROM … TO …` | ✅ xuất; ✅ nhập (chỉ cho người mới) |
| `person_citations` + `historical_sources` | `SOUR` + `PAGE`/`DATA.TEXT`/`_CONF` | ✅ xuất; ✅ nhập khi nguồn đã có trong app (xem bên dưới) |
| `person_reigns` | `EVEN` + `TYPE Trị vì` | ✅ xuất (niên hiệu, vai trò vào `NOTE`); ❌ nhập (app chưa có nơi lưu từ tệp) |
| `person_timeline`, `person_reigns` | ngoài phạm vi v1 | — |

## Điểm cần xử lý khi làm Pha 1–2
1. **Mất cờ nhuận** (`*_lunar_is_leap`) khi xuất → nhập lại sai ngày giỗ ở năm có tháng nhuận. Ưu tiên cao.
2. `lunar` chỉ xuất khi đủ năm+tháng+ngày → người chỉ biết năm âm lịch bị mất.
3. `province_code`/`ward_code` (resting_places, heritage_items, person_addresses): **không đưa vào chuẩn**, xuất tên địa danh dạng chuỗi (mã đổi theo cải cách hành chính).
4. `heritage_items.sections` (Json): chưa rõ cấu trúc; cần đọc code để mô tả trong spec §14.
5. `nickname` là "hiệu" hay "biệt danh"? Xem SPEC §13-3.
6. Ngày trước 1800: thư viện `@dqcai/vn-lunar` đã được vá bảng ở `lunarDate.ts`; cần đối chiếu độc lập (SPEC §13-1).

## Đã kiểm chứng bằng thư viện của app (03/12/2026)
- 06/06/2020 ↔ âm 15/4 **nhuận** 2020 ✅
- 12/02/1804 ↔ âm 2/1/1804; mùng 1 Tết Giáp Tý 1804 = 11/02/1804 ✅
- 30/01/1789 ↔ âm 5/1/1789 (mùng 5 Tết Kỷ Dậu) ✅

## Ngày dương trước 15/10/1582: quy ước lưu của app (chốt 06/12/2026)
**Cột `date` trước 15/10/1582 chứa chữ số của lịch Julian** (như sử liệu ghi, và như `lunarToSolarString` trả về); từ 15/10/1582 là Gregorian.
Đây là quy ước, KHÔNG phải lỗi cần sửa dữ liệu.

Kiểm chứng trên prod (truy vấn chỉ đọc, 06/12/2026): chỉ có 12 ngày đủ ngày trước 1582, đều ở dòng họ lịch sử (triều Lý, 974–1210),
đều kèm ngày âm. Quy đổi độc lập (`tools/calendar-check/lunar_indep.py` của repo gedcom-vn): đọc là **Julian** → 8/12 (GMT+7) hoặc 9/12 (GMT+8)
khớp ngày âm đã lưu, 3–4 mốc còn lại lệch ±1 ngày (sai lệch sử liệu ↔ thiên văn); đọc là **Gregorian** → 0/12 (lệch 5–7 ngày).
Dòng họ thường: 2 người, chỉ có năm (không phụ thuộc lịch). Không có sự kiện nào trước 1582.

Hệ quả trong code (`src/lib/gedcomVn/calendar.ts`):
- **Xuất:** năm < 1582, hoặc 1582 trước 15/10 → `DATE JULIAN …` (5.5.1: `@#DJULIAN@ …`), kể cả khi chỉ có năm.
- **Nhập:** ngày đủ năm-tháng-ngày được quy về quy ước trên (Gregorian trước 1582 → chữ số Julian; Julian sau 15/10/1582 → Gregorian). Thiếu ngày thì giữ chữ số.
- Không cần migrate dữ liệu prod.
- Giới hạn: người dùng nhập tay ngày dương trước 1582 ở form (hiện chưa ai) sẽ được hiểu là Julian khi xuất.

## Nguồn, trích dẫn, chức tước, trị vì (06/12/2026)
Xuất (`src/lib/gedcomVn/provenance.ts`): `person_citations.field` quyết định vị trí trong tệp:
`birth`/`death` → trích dẫn của sinh/mất · `title:N` → chức tước có `sort = N` · `reign:N` → sự kiện "Trị vì" thứ N ·
`union` (gắn gia đình) → trích dẫn của gia đình · còn lại (`bio`, `parents`, `existence`, `full_name`, `lifespan`, `nickname`,
`posthumous_name`, `burial_place`…) → trích dẫn cấp người. `locator` → `PAGE`, `quote` → `DATA.TEXT`, `confidence` → `_CONF`.
Chuẩn chưa có chỗ nói trích dẫn chứng cho trường nào, nên **tên trường và giá trị `value` không ra tệp**.
Trích dẫn của mộ phần / di sản / sự kiện (lớp 2) chưa được mang theo.

Nhập (`import_gedcom_vn` v2, migration 20261206200000): trong cùng giao dịch với cây, **chỉ cho người/gia đình mới tạo**.
Trích dẫn cấp người → `field = existence`; sinh/mất/an táng → `birth`/`death`/`burial_place`; chức tước i → `title:i`; hôn nhân → `union`.
`historical_sources` là bảng dùng chung (chỉ quản trị viên nền tảng ghi): nguồn trong tệp khớp theo id, mã viết tắt (`ABBR`) hoặc tên;
không khớp thì **bỏ trích dẫn đó và báo lại**. Nghề nghiệp, nơi ở, tôn giáo… (`facts`) chưa có chỗ lưu trong app nên không nhập, xem trước có báo số lượng.

## Nghề nghiệp, nơi ở, tôn giáo… — `person_facts` (07/12/2026)
Bảng mới `person_facts` (migration 20261207200000): `tag` (OCCU, RESI, EDUC, RELI, NATI, PROP, CAST, DSCR, NCHI, CHR, BAPM, CREM, EMIG, IMMI, NATU,
GRAD, RETI, PROB, WILL, CENS, EVEN), `fact_type` (tên loại, cho EVEN), `value`, `place`, `from_year`/`to_year`, `note`.
- Xuất: `OCCU Làm ruộng` + `DATE FROM … TO …` + `PLAC` + `NOTE`; nhập: nhập qua `import_gedcom_vn` v4 (migration 20261207300000), như chức tước:
  người mới thì thêm, người đã có chỉ khi chế độ fill/update và chưa có mục y hệt.
- Thời gian lưu theo NĂM (khoảng `from_year`/`to_year`; tháng/ngày DƯƠNG trong tệp bị bỏ) và tuỳ chọn NGÀY ÂM (`lunar_year/month/day/is_leap`, chỉ năm hoặc chỉ tháng+ngày đều được) vì người lớn tuổi thường chỉ nhớ năm hoặc ngày âm. Ngày âm ra tệp là `_LUNAR`.
- **Riêng tư:** CHỈ thành viên dòng họ đọc được (RLS), kể cả dòng họ công khai; không có ở trang chia sẻ hay `persons_public_safe`.
  Có test chặn người ngoài và khách. `IDNO` (số định danh) cố ý KHÔNG lưu. Sự kiện của gia đình (`DIV`, `ENGA`…) chưa có chỗ lưu.
- Giao diện: thẻ "Nghề nghiệp & sự kiện khác" ở trang chi tiết người (`PersonFactsCard`), thêm/sửa/xoá bằng ngăn kéo bên phải.
- `person_facts` chưa có trong `database.types.ts` (client không gắn kiểu, như `clan_timeline_milestones`): chạy `npm run db:types` khi DB local đồng bộ với prod.
