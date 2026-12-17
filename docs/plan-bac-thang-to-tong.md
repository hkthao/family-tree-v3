# Kế hoạch: "Bậc thang tổ tông" (18 đời, xưng hô theo từng người)

Trạng thái: chờ bộ hình vẽ. Chưa có code.

## 1. Mục tiêu
Chọn một người làm "Bản thân", app dựng tranh bậc thang giống ảnh mẫu (9 đời tổ tiên bên trên, bản thân ở giữa, 8 đời con cháu bên dưới), điền tên người thật từ cây, tải về PNG/PDF để chia sẻ.

Thứ tự các bậc (từ trên xuống):
Thuỷ tổ, Viễn tổ, Thái tổ, Thiên tổ, Cao tổ, Kỵ nội, Cụ nội, Ông nội, Cha, **Bản thân**, Con, Cháu nội, Chắt, Chút, Lai tôn, Nhưng tôn, Vân tôn, Nhĩ tôn.

## 2. Cách ghép (giữ nguyên style ảnh mẫu)
Tranh là các lớp ghép bằng giao diện, không phải một ảnh cố định:
1. Phông nền: phong cảnh có bậc thang, không người, không chữ. Có HAI bản: ngang 16:9 cho máy tính (`phong-nen-ngang.png`), dọc 3:4 cho điện thoại (`phong-nen-doc.png`). App chọn theo bề rộng màn hình; mỗi bản có toạ độ 18 bậc riêng. Nhân vật dùng chung, chỉ đổi cỡ và vị trí.
2. Nhân vật: mỗi bậc một ảnh nền trong suốt, chọn theo giới tính và bậc.
3. Nhãn và tên người: chữ vẽ bằng giao diện (đổi được, sắc nét), dạng thẻ giấy như ảnh mẫu.
4. Xuất PNG: vẽ các lớp lên canvas rồi tải về.

## 3. Sống động theo từng trường hợp
| Trường hợp | Cách xử lý |
|---|---|
| Giới tính và tuổi | Chọn hình theo giới + tuổi + thời đại (mục 3b), không gắn cứng theo bậc |
| Bậc chưa có người | Bóng mờ nét đứt, nhãn "Chưa rõ", bấm để thêm người |
| Nhánh ngoại | Đổi nhãn: ông ngoại, cụ ngoại... (bảng tên riêng, cần soát nguồn) |
| Đã mất | Nhân vật có vầng sáng nhạt, tên kèm năm mất |
| Còn sống | Nhân vật bình thường; người còn sống chỉ hiện theo quyền riêng tư của dòng họ |
| Ít đời | Chỉ vẽ các bậc có dữ liệu, tranh ngắn lại |
| Nhiều con | Mặc định con đầu; có nút chuyển sang con khác |
| Ảnh thật | Tuỳ chọn: ảnh người thật bo tròn ở góc thẻ tên |
| Tên theo vùng | Cho dòng họ sửa tên từng bậc |


## 3b. Chọn hình theo TUỔI và GIỚI (quyết định 17/12, thay cho "mỗi bậc một hình cố định")
Người xem có thể 20 hay 60 tuổi, nên hình nhân vật không gắn cứng với bậc thang. Mỗi người trên thang được chọn hình theo **tuổi + giới + thời đại**; tên bậc (Cha, Ông nội...) vẫn là chữ.

### Tuổi dùng để chọn hình
- Còn sống: tuổi hiện tại. Đã mất: tuổi lúc mất (nếu biết năm mất), không biết thì lấy 65.
- Không có năm sinh thì ước tính từ người thân (ghi dấu "~" và chú thích "ước tính"):
  1. Cha mẹ có năm sinh: cha + 28, mẹ + 25 (nhiều người thì lấy trung bình).
  2. Con có năm sinh: năm sinh con nhỏ nhất − 28 (cha) hoặc − 25 (mẹ); với nhiều con lấy con lớn nhất.
  3. Vợ/chồng có năm sinh: cùng năm, lệch ± 3.
  4. Anh chị em: cùng năm, lệch ± 3 (+ 2 năm/khoảng cách thứ tự).
  5. Chỉ có năm mất: năm mất − 65.
  6. Chưa có gì: lan truyền theo thế hệ từ người có năm sinh gần nhất, mỗi đời 27 năm.
- Thực hiện bằng hàm thuần `estimateBirthYear(personId)` (đi theo quan hệ, tối đa vài bước), có test.

### Nhóm tuổi và hình dùng
| Tuổi | Nam | Nữ |
|---|---|---|
| 0–1 | `nhi-ton-nam` (cần vẽ) | `nhi-ton-nu` (cần vẽ) |
| 2 | `lai-ton` | `lai-ton-nu` (cần vẽ) |
| 3–4 | `chut` | `chut-nu` (cần vẽ) |
| 5–7 | `chat` | `chat-nu` |
| 8–12 | `chau-nam` | `chau-nu` |
| 13–17 | `con-nam` | `con-nu` |
| 18–29 | `thanh-nien-nam` (cần vẽ) | `thanh-nien-nu` (cần vẽ) |
| 30–44 | `ban-than-nam` | `ban-than-nu` |
| 45–59 | `to-nam-6` | `to-nu-5` |
| 60–74 | `to-nam-5` | `to-nu-4` |
| 75+ | `to-nam-4` | `to-nu-3` |

### Trang phục theo thời đại (chỉ cho người từ 45 tuổi trở lên)
Theo năm sinh (thật hoặc ước tính): trước 1600 dùng `to-nam-1` / `to-nu-1` (gấm vàng, đỏ thẫm); 1600–1799 dùng `to-nam-2` / `to-nu-2`; 1800–1899 dùng `to-nam-3` / `to-nu-2`; từ 1900 dùng bộ theo tuổi ở bảng trên. Trẻ em và người dưới 45 luôn dùng hình hiện đại ở bảng (chưa có hình cổ trang cho nhóm này; có thể vẽ thêm sau).

### Các trường hợp đặc biệt
- Không rõ giới: bóng mờ nét đứt, nhãn "Chưa rõ".
- Hai người cùng bậc dùng cùng hình: thêm một hình dự phòng cho mỗi nhóm tuổi phổ biến (`chat-2`, `chau-nu-2` đã có) để chọn xoay vòng theo id người, tránh nhìn giống hệt nhau.
- Người chênh tuổi bất thường (vd cha trẻ hơn con 10 tuổi do dữ liệu sai): vẫn vẽ theo tuổi, kèm cảnh báo nhỏ "kiểm tra năm sinh".

## 4. Vị trí trong app
- Nút "Các đời tổ tiên" trong thẻ người trên cây (mở bảng bên).
- Trang chia sẻ dòng họ: mục "Tổ tiên của tôi".
- Gợi ý cho người mới: bảng gọi tên các đời.
- Sổ in: một trang đầu sổ cho trưởng họ.

## 5. Dữ liệu và kỹ thuật
- Lấy tổ tiên bằng đi ngược `birth_family_id` (đã có logic tương tự ở `src/lib/lineage.ts`, `src/lib/relations.ts`); lấy con cháu bằng đi xuôi. Mỗi bậc một người (đường trực hệ).
- Hàm thuần `buildLadder(personId, side)` trả về 18 bậc {tên bậc, người | trống, giới tính}; có test.
- Giao diện: SVG hoặc HTML trên nền ảnh, toạ độ 18 bậc lưu trong một file cấu hình; xuất PNG bằng canvas.
- Tên các bậc đưa vào i18n (Lingui) như các chữ khác.
- Tài nguyên ảnh đặt ở `public/bac-thang/` (nén WebP/PNG, tổng dưới 3 MB).

## 6. Các bước làm
1. Bạn vẽ bộ hình (mục 7), gửi vào thư mục `public/bac-thang/`.
2. Tôi cắt nền, đo toạ độ 18 bậc trên phông.
3. Viết `buildLadder` + test.
4. Làm trang, nhãn, chế độ bóng mờ "Chưa rõ", xuất PNG.
5. Gắn vào thẻ người, trang chia sẻ, sổ in.
6. Bạn test local rồi mới deploy.

Bản nhanh để chạy thử khi chưa có hình: dùng bóng đen thay nhân vật.

## 7. Bộ hình cần vẽ (dùng Gemini hoặc ChatGPT trên web)

### 7.1 Câu khoá phong cách (dán ĐẦU MỌI câu lệnh)
> Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình (đầu to vừa phải), mặt đơn giản, quần áo truyền thống Việt Nam. Không chữ, không logo, không chữ ký.

### 7.2 Quy tắc chung cho mỗi nhân vật
- Một nhân vật duy nhất, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng trên một bục đá tròn nhỏ.
- Nền trắng tinh (hoặc trong suốt nếu công cụ làm được), không bóng đổ trên nền, không cảnh vật.
- Khung dọc tỉ lệ 2:3.
- Cùng một bộ màu và độ dày nét cho cả bộ. Nên vẽ trong CÙNG MỘT cuộc trò chuyện để các hình đồng đều; sau hình đầu tiên nói: "Giữ đúng phong cách và độ đậm nét của hình trước."

Mẹo: tải ảnh mẫu (bậc thang 18 đời) lên cùng và ghi "vẽ nhân vật theo đúng phong cách ảnh này, nhưng chỉ một người, nền trắng".

### 7.3 Phông nền (2 hình: ngang 16:9 và dọc 3:4)
Câu lệnh đầy đủ nằm ở `docs/bac-thang-prompts.md`. Dưới đây là bản cũ chỉ để tham khảo ý, hãy dùng file kia.
> [Câu khoá phong cách] Phong cảnh dọc 3:4: bậc thang đá đi xuống chéo từ góc trên trái xuống góc dưới phải, đủ rộng cho 18 người đứng, mỗi bậc cách đều nhau. Nền: núi non thuỷ mặc, thông cổ thụ bên phải, ruộng bậc thang, sông; phía dưới trái có cổng làng, mái đình, cây đa, ao sen. KHÔNG có người, KHÔNG có chữ, KHÔNG có khung tiêu đề. Giữ trống phần trên cùng để đặt tiêu đề.

### 7.4 Bộ tối thiểu (21 hình), mỗi hình ghi rõ tuổi và trang phục
Các hình dùng chung cho nhiều bậc, đổi nhãn bằng chữ.

Tổ tiên nam:
1. `to-nam-1`: Thuỷ tổ — cụ ông râu tóc bạc dài, áo gấm vàng nâu, khăn xếp hoặc mũ cánh chuồn, cầm quạt hoặc gậy.
2. `to-nam-2`: Viễn tổ / Thái tổ — cụ ông áo gấm đỏ thẫm hoặc xanh chàm, râu bạc, dáng uy nghi.
3. `to-nam-3`: Thiên tổ / Cao tổ — cụ ông áo the xanh chàm, khăn xếp, râu bạc ngắn.
4. `to-nam-4`: Kỵ nội / Cụ nội — cụ ông áo nâu, chống gậy, tóc bạc.
5. `to-nam-5`: Ông nội — ông 70 tuổi áo dài đen khăn xếp, cầm quạt.
6. `to-nam-6`: Cha — người đàn ông 50 tuổi áo dài xanh lá hoặc áo bà ba, dáng điềm đạm.

Tổ tiên nữ (cùng cấp bậc, cùng trang phục tông màu):
7. `to-nu-1`: Thuỷ tổ / Viễn tổ / Thái tổ — cụ bà tóc bạc búi, áo dài gấm đỏ thẫm, khăn vấn.
8. `to-nu-2`: Thiên tổ / Cao tổ / Kỵ nội — cụ bà áo nâu, khăn mỏ quạ, chống gậy.
9. `to-nu-3`: Cụ nội — cụ bà tóc bạc, áo bà ba nâu.
10. `to-nu-4`: Bà nội — bà 70 tuổi áo bà ba, khăn vấn.
11. `to-nu-5`: Mẹ — người phụ nữ 50 tuổi áo dài thướt tha.

Bản thân:
12. `ban-than-nam`: người đàn ông 30–40 tuổi, quần tây, áo sơ mi trắng, hiện đại.
13. `ban-than-nu`: người phụ nữ 30–40 tuổi, váy hoặc áo dài hiện đại.

Con cháu (dùng chung nam và nữ, mỗi bậc 1 hình nam 1 hình nữ càng tốt):
14. `con-nam`: thiếu niên 15 tuổi, áo sơ mi trắng, quần xanh.
15. `con-nu`: thiếu nữ 15 tuổi, áo dài trắng học sinh.
16. `chau-nam`: bé trai 8–10 tuổi, cặp sách, áo trắng quần ngắn.
17. `chau-nu`: bé gái 8–10 tuổi, váy, buộc tóc hai bên.
18. `chat`: bé 5–6 tuổi, áo sơ mi nhỏ (nam), một bản nữ `chat-nu`.
19. `chut`: bé 3–4 tuổi, áo thun, đang chạy.
20. `lai-ton`: em bé 2 tuổi, giơ hai tay.
21. `nhi-ton`: em bé 1 tuổi, ngồi hoặc bò.

Bộ đầy đủ thêm một bản nam/nữ cho mỗi bậc con cháu và chút/lai tôn/nhưng tôn/vân tôn/nhĩ tôn (5 bậc còn lại): khoảng 36 hình. Làm bộ tối thiểu trước.

### 7.5 Mẫu câu lệnh cho từng nhân vật
> [Câu khoá phong cách] [Quy tắc chung] Nhân vật: `<mô tả ở mục 7.4>`. Chỉ một người, toàn thân, nền trắng tinh, đứng trên bục đá tròn, khung dọc 2:3.

Ví dụ `to-nam-1`:
> Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, quần áo truyền thống Việt Nam. Không chữ. Nhân vật: cụ ông râu tóc bạc dài, áo gấm vàng nâu, mũ cánh chuồn, cầm quạt. Chỉ một người, toàn thân từ đầu đến chân, hơi nghiêng 3/4 sang phải, đứng trên bục đá tròn nhỏ, nền trắng tinh, khung dọc 2:3.

### 7.6 Khi gửi hình cho tôi
- Đặt tên file đúng như mục 7.4 (ví dụ `to-nam-1.png`).
- Cùng kích thước (khoảng 1024x1536) càng tốt.
- Nếu nền không trong suốt, cứ gửi nền trắng tinh, tôi sẽ tách nền.
- Hình lệch phong cách thì vẽ lại hình đó trong cùng cuộc trò chuyện.

## 8. Rủi ro và câu hỏi còn mở
- Tên các bậc và thứ tự (viễn tổ, thái tổ, thiên tổ...) khác nhau giữa các nguồn: cần chọn một nguồn chuẩn và ghi chú; cho dòng họ sửa tên.
- Tên bậc nhánh ngoại (ông ngoại, cụ ngoại...) cần soát lại.
- Bản quyền hình: hình do AI vẽ theo yêu cầu của bạn, nên dùng bộ hình của riêng mình, không cắt từ ảnh mẫu có sẵn trên mạng.
- Người còn sống hiện trên tranh phải theo quyền riêng tư (cùng cách che như trang công khai).
