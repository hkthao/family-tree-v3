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
| `person_titles` | `TITL` (lớp 1) | ❌ |
| `person_citations` + `historical_sources` | `SOUR` + `_CONF` | ❌ |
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

## Phát hiện 03/12/2026: ngày dương trước 1582 trong app
`lunarToSolarString` (thư viện `@dqcai/vn-lunar`) trả ngày **Julian** cho năm < 1582, nhưng cột `date` của
PostgreSQL là Gregorian thuần → lưu thẳng thì lệch 7–9 ngày. Dòng họ lịch sử đã né vì chỉ lưu âm lịch + năm;
dòng họ thường nhập ngày âm đầy đủ trước 1582 (hiếm) vẫn có thể dính. Cần: (a) chặn/cảnh báo ở form nhập ngày
âm trước 1582, hoặc (b) đổi Julian→Gregorian khi lưu. Kiểm tra bằng truy vấn đếm `birth_date`/`death_date` < 1582-10-15
có `*_lunar_*` kèm theo ở dòng họ không phải `historical`.
