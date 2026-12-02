# Thư viện mẫu dựng sẵn cho Lịch dịp lễ

Mục tiêu: admin không phải nghĩ. Chọn dịp, chọn miền, bỏ tick việc không cần, giao người, xong. Thành viên muốn chúc ai thì chọn người nhận, chọn mẫu, sửa vài chữ, gửi.

Quy ước: `T-n` là trước ngày chính n ngày, `T+n` là sau, `T0` là ngày chính. Ngày chính của Tết là mùng 1. Mẫu nằm trong code (`lib/occasions/templates/*.ts`), admin chép ra lịch của họ rồi sửa tự do, không sửa được mẫu gốc.

Cách chọn (3 bước, mặc định đã tick sẵn hết):
1. Chọn dịp. Dịp có miền thì chọn miền (Bắc, Trung, Nam). Mẹo: đoán miền từ quê quán của họ, vẫn cho đổi.
2. Danh sách việc hiện sẵn, nhóm theo ngày, mỗi việc có ô tick. Bỏ tick việc không cần. Dòng "Thêm việc" cuối mỗi ngày.
3. Chọn ngày chính (ngày âm hoặc dương, có sẵn gợi ý), bật chia sẻ, xong. Giao người làm sau, ngay trên lịch.

Mỗi việc có: tên, mốc ngày, giờ gợi ý, loại (Cúng, Nấu, Mua sắm, Dọn dẹp, Thăm họ hàng, Kiêng, Khác), ghi chú ngắn, và cờ "cả họ" hoặc "một người lo".

---

## A. Tết Nguyên Đán

Chung cho 3 miền:

| Mốc | Giờ | Loại | Việc | Ghi chú |
|---|---|---|---|---|
| T-15 | cả ngày | Mua sắm | Lên danh sách mua Tết | Bánh mứt, trái cây, hoa, đồ cúng, lì xì |
| T-12 | cả ngày | Mua sắm | Mua đồ khô, bánh kẹo, mứt | Mua sớm cho rẻ, đỡ chen |
| T-10 | cả ngày | Dọn dẹp | Tổng vệ sinh nhà cửa | Lau chùi, giặt rèm, sắp xếp lại |
| T-9 | cả ngày | Khác | Chốt ai về, ai ở, ngày về quê | Báo cho người lo đón, bố trí chỗ ngủ |
| T-8 | cả ngày | Cúng | Dọn dẹp, lau chùi bàn thờ | Lau bát hương, đồ thờ, thay cát, tro nếu cần |
| T-7 | cả ngày | Khác | Gửi thiệp, tin chúc Tết sớm cho người ở xa | Dùng mẫu lời chúc ở mục C |
| T-5 | cả ngày | Mua sắm | Mua hoa, cây cảnh (mai, đào, quất, cúc) | Mua sát Tết cho tươi |
| T-3 | cả ngày | Mua sắm | Mua thực phẩm tươi: thịt, cá, rau, gà | |
| T-2 | cả ngày | Mua sắm | Đổi tiền mới, bỏ lì xì | Chuẩn bị theo tuổi, theo vai vế |
| T-1 | sáng | Cúng | Cúng tất niên, lễ tạ cuối năm | |
| T-1 | tối | Cúng | Cúng Giao thừa trong nhà | Hương, hoa, trà, rượu, mâm cúng |
| T0 | 06:30 | Cúng | Dọn bàn thờ, thắp hương sáng mùng 1 | |
| T0 | 09:00 | Cúng | Lễ cúng sáng tại từ đường | Cả họ cùng dâng hương |
| T0 | 11:00 | Thăm họ hàng | Mừng tuổi ông bà, cha mẹ | Chúc đúng vai vế |
| T0 | cả ngày | Kiêng | Điều nên kiêng | Không quét nhà, không cãi vã, không đòi nợ |
| T+1 | cả ngày | Thăm họ hàng | Mùng 2: thăm bên ngoại | |
| T+2 | cả ngày | Thăm họ hàng | Mùng 3: thăm thầy cô, họ hàng xa | |
| T+3 | cả ngày | Khác | Hạ nêu, dọn bàn tiệc, chuẩn bị đi làm lại | |

Riêng miền Bắc: T-30 trồng cây quất, đào; T-7 (23 tháng Chạp) cúng ông Công ông Táo (cá chép, mũ, hia); T-5 chợ hoa, cắm cành đào; T-4 làm giò chả, nấu bánh chưng (nếu tự gói, thức đêm canh nồi); T-1 sáng cúng tất niên, dựng nêu (nếu có); T0 cúng gà luộc, xôi, giò, canh măng, miến; ăn cỗ cùng họ; mùng 3 hoặc 4 hoá vàng (tiễn ông bà). Tên phong tục: gói bánh chưng, hái lộc đầu năm, xông đất.

Riêng miền Trung: T-5 gói bánh tét/bánh chưng nhỏ, làm mứt gừng, mứt dừa; T-4 làm dưa món, củ kiệu; T-1 cúng chiều 30 có cá kho, canh khổ qua (xua điều không may); T0 cúng "cơm cúng ông bà" buổi sáng; thăm mộ, rước ông bà chiều 30; mùng 4 hoặc 5 cúng tiễn ông bà.

Riêng miền Nam: T-5 gói bánh tét nhân chuối hoặc đậu; T-4 muối dưa cải, củ kiệu, kho thịt nước dừa (thịt kho tàu, trứng); T-3 mua mai vàng, vạn thọ, mâm ngũ quả cầu dừa đủ xoài; T-1 cúng rước ông bà chiều 30; T0 cúng mặn: thịt kho, canh khổ qua, dưa giá; mùng 2 hoặc 3 cúng, rồi đi chúc Tết.

Mâm ngũ quả (gợi ý theo miền, ghi vào ghi chú việc "Chuẩn bị mâm ngũ quả"): Bắc (chuối, bưởi, cam, quýt, hồng, phật thủ). Trung (mãng cầu, dừa, đu đủ, xoài, sung hoặc trái cây theo mùa). Nam (cầu dừa đủ xoài: mãng cầu, dừa, đu đủ, xoài, sung).

## B. Các dịp khác

Giỗ (giỗ đầu, giỗ thường):

| Mốc | Loại | Việc |
|---|---|---|
| T-14 | Khác | Báo giỗ, chốt người về và số mâm |
| T-10 | Khác | Phân công: người nấu, người đi chợ, người đón khách |
| T-7 | Cúng | Dọn dẹp, lau bàn thờ, bày di ảnh, đồ thờ |
| T-3 | Mua sắm | Đi chợ: thịt, cá, rau, gạo nếp, hoa, trái cây, hương, vàng mã |
| T-1 | Nấu | Sơ chế, nấu món chuẩn bị trước (giò, xôi, chè) |
| T-1 | Cúng | Cúng tiền (hôm trước giỗ) với một số nhà |
| T0 sáng | Nấu | Nấu cỗ, bày mâm cúng |
| T0 11:00 | Cúng | Lễ cúng chính, cả họ dâng hương |
| T0 | Khác | Dọn dẹp, chia lộc, tiễn khách, ghi sổ người về |
| T+1 | Khác | Thông báo cảm ơn, chia lại phần cho người ở xa |

Giỗ đầu thêm: T-30 đặt tiệc, thuê rạp nếu đông; T-14 gửi thiệp mời (mẫu thiệp giỗ); T0 lễ mãn tang (nếu theo phong tục). Giỗ Tổ họ: thêm đọc văn cúng, ghi sổ đóng góp, trao giải khuyến học (nếu có).

Thanh minh, tảo mộ:

| Mốc | Việc |
|---|---|
| T-7 | Chốt ngày giờ đi, báo cả họ, chốt người đi |
| T-5 | Mua dụng cụ: dao phát cỏ, găng tay, bao rác, nước, khăn |
| T-3 | Mua lễ: hương, hoa, trái cây, rượu, nước, vàng mã, xôi, gà |
| T-1 | Chuẩn bị xe cộ, phân đường đi, kiểm tra thời tiết |
| T0 sáng | Dọn cỏ, sửa mộ, lau bia, thắp hương |
| T0 | Khấn, chụp ảnh nhóm, ghi tình trạng mộ cần sửa |
| T+1 | Tổng kết, ghi những mộ cần sửa vào mục Mộ phần |

Rằm, Vu Lan (Rằm tháng 7):

| Mốc | Việc |
|---|---|
| T-3 | Chuẩn bị mâm cỗ chay hoặc mặn, hoa, hương, trái cây |
| T-1 | Mua hoa hồng cài áo (người còn mẹ, cha) |
| T0 | Cúng gia tiên, đi chùa (nếu có) |
| T0 | Cúng cô hồn chiều tối (miền Bắc, gồm cháo, bánh kẹo, tiền vàng) |
| T0 | Gọi, thăm cha mẹ, ông bà |

Rằm tháng Giêng: cúng gia tiên, cúng thần linh, tục "hóa vàng", đi chùa đầu năm, họp mặt.

Trung thu, Đoan Ngọ: Trung thu (T-5 mua bánh, đèn, đồ chơi cho các cháu; T0 cúng ông bà, phá cỗ, rước đèn). Đoan Ngọ mùng 5/5 (T-1 mua trái cây mùa, rượu nếp, bánh tro; T0 sáng sớm ăn "giết sâu bọ", cúng gia tiên).

Giỗ Tổ Hùng Vương (10/3): T-7 chốt kế hoạch; T-3 mua lễ (bánh chưng, bánh giầy, hương, hoa); T0 cúng tại nhà, hoặc đi đền Hùng (nếu về Phú Thọ); chụp ảnh, gửi lời nhắn lại cho các cháu.

Cưới hỏi (Bắc, Trung, Nam):

| Mốc | Việc |
|---|---|
| T-90 | Chốt ngày cưới, xem tuổi, báo hai họ |
| T-60 | Đặt tiệc, chụp ảnh cưới, thuê rạp, váy áo |
| T-45 | Dạm ngõ (hai họ gặp nhau) |
| T-30 | Lễ ăn hỏi: danh sách tráp (6, 8, 10), phân công nhà trai |
| T-14 | In và gửi thiệp mời, báo họ hàng |
| T-7 | Chốt số bàn, chốt người đón khách, người nhận phong bì |
| T-1 | Lễ gia tiên nhà gái (có nơi làm trước 1-2 ngày) |
| T0 | Rước dâu: đoàn nhà trai, nhà gái đón, lễ gia tiên, tiệc |
| T+1 | Lại mặt (về nhà ngoại) |
| T+7 | Cảm ơn người đến, gửi quà cưới, trả đồ thuê |

Tân gia, Thôi nôi, Mừng thọ (theo mốc ngày chính):

| Dịp | Việc |
|---|---|
| Tân gia | T-14 chọn ngày giờ tốt; T-3 sắp xếp đồ, mua lễ (gạo muối, nước, than, trái cây); T0 bê bát hương lên trước, đốt lửa hoặc bật bếp, mời họ đến ăn cơm; T+7 cúng lại |
| Thôi nôi | T-14 gửi mời, đặt tiệc; T-1 chuẩn bị mâm bốc đồ (sách, bút, kéo, tiền, ...); T0 cúng mụ, bốc đồ, tiệc; T+1 cảm ơn |
| Mừng thọ (60, 70, 80, 90) | T-30 chốt số người, địa điểm; T-14 gửi thiệp; T-3 chuẩn bị quà (áo, gậy, bánh) ; T0 lễ mừng thọ, chúc thọ, chụp ảnh gia đình; T+1 cảm ơn và gửi ảnh |

Họp họ, lễ chạp: T-30 báo ngày, chương trình; T-14 chốt số người, ăn; T-7 đối chiếu thu chi; T0 điểm danh, đọc báo cáo, bàn việc, ăn cơm; T+1 gửi biên bản vào nhóm.

---

## C. Lời chúc dựng sẵn

Chọn theo hai trục: người nhận và giọng văn. Mỗi ô có 3 đến 5 câu. Lời chúc có placeholder `{ten}` (tên người nhận), `{xung_ho}` (con, cháu, em, anh, mình), `{nam}` (Đinh Mùi 2027), `{chu_ky}` (tên người gửi).

Người nhận: Ông bà, Cha mẹ, Anh chị em, Cô dì chú bác, Họ hàng nhỏ tuổi, Thầy cô, Đồng nghiệp, Sếp, Bạn bè, Người yêu, Gia đình bạn.
Giọng văn: Trang trọng, Thân mật, Vui (hài).
Độ dài: Ngắn (1 câu, để gửi tin nhắn), Vừa (2 đến 3 câu, để dán vào thiệp).

Ví dụ (nguồn mẫu trong code, sau đó đưa cho chủ dự án duyệt):

- Ông bà, trang trọng: "Nhân dịp xuân Đinh Mùi, {xung_ho} kính chúc ông bà năm mới sức khoẻ dồi dào, tâm an, phúc thọ vẹn toàn. {xung_ho} luôn nhớ ơn và mong được về sum họp bên ông bà."
- Ông bà, thân mật: "Năm mới {xung_ho} chúc ông bà thật nhiều sức khoẻ, ăn ngon ngủ yên, vui với con cháu thật nhiều ạ."
- Cha mẹ, trang trọng: "Con kính chúc cha mẹ một năm mới an khang, mạnh khoẻ. Cảm ơn cha mẹ đã luôn che chở cho con. Con sẽ cố gắng hơn nữa để cha mẹ yên lòng."
- Cha mẹ, thân mật: "Năm mới bố mẹ khoẻ nhé, con thương bố mẹ nhiều. Con hứa sẽ về ăn Tết đủ."
- Anh chị em, vui: "Năm mới chúc anh/chị/em tiền vào như nước, tình yêu rực rỡ, mong ít deadline và nhiều chuyến đi."
- Cô dì chú bác, trang trọng: "Chúc cô/dì/chú/bác một năm mới vạn sự như ý, gia đạo bình an, con cháu thảo hiền."
- Họ hàng nhỏ tuổi (lì xì): "Chúc cháu ăn chóng, chóng lớn, ngoan ngoãn, học giỏi. Chúc cháu năm mới nhiều niềm vui, bác lì xì đây."
- Thầy cô: "Nhân dịp xuân mới em kính chúc thầy cô năm mới sức khoẻ, hạnh phúc và thành công. Em luôn biết ơn những điều thầy cô đã dạy."
- Đồng nghiệp: "Chúc anh/chị năm Đinh Mùi nhiều sức khoẻ, công việc thuận lợi, gia đình hạnh phúc."
- Sếp: "Em kính chúc anh/chị và gia đình năm mới an khang, thịnh vượng. Cảm ơn anh/chị đã luôn hỗ trợ em trong năm qua."
- Bạn bè, vui: "Năm mới chúc mày giàu, đẹp, khoẻ và không phải đi làm vào cuối tuần. Hẹn gặp ở đâu đó sớm nhé."
- Người yêu: "Chúc em/anh một năm mới thật nhiều niềm vui. Năm nay mình đi nhiều nơi cùng nhau nhé."

Lời chúc theo con giáp của năm (Đinh Mùi, con dê): 3 câu hợp chủ đề "dê": "Năm Mùi dê hiền, mong gia đình ta êm ấm, sum vầy, được mùa niềm vui." Dê mang ý hiền lành, cần mẫn; câu vui: "Năm dê, chúc cả nhà ăn ngon, ngủ kỹ, không 'dê' ai." Chốt duyệt trước khi dùng.

Lời chúc theo dịp khác:
- Giỗ: lời mời về giỗ, lời cảm ơn người đến, lời nhắc con cháu ("Giỗ ông tổ vào ngày … mời cả nhà về sum họp, thắp một nén hương").
- Cưới: chúc cô dâu chú rể, chúc hai họ; mẫu thiệp mời hai họ.
- Mừng thọ, thôi nôi, tân gia: chúc theo từng dịp.
- Sinh nhật người trong họ: lời chúc theo tuổi, theo vai vế.
- Vu Lan, Trung thu, Phụ nữ: ngắn, thân mật.

Quy tắc xưng hô: lấy từ quan hệ trong gia phả (`get_kinship`), người dùng chọn một thành viên làm người nhận thì tự điền `{xung_ho}` và cách gọi ("con chúc bác", "cháu chúc ông"). Không tự suy luận, dùng hàm xưng hô đã có.

## D. Cách làm

- Dữ liệu mẫu nằm trong code, kiểu: `{id, kind, region, offsetDays, time, category, title, note, scope}` và `{id, audience, tone, length, text}`. Dịch ra tiếng Anh sau theo kế hoạch i18n.
- Thêm bảng `occasion_templates_custom` nếu muốn họ tự lưu mẫu riêng (làm sau, không bắt buộc).
- Lời chúc: người dùng thêm câu riêng, dòng họ lưu "câu hay" dùng chung (sau).
- Duyệt nội dung: chủ dự án đọc và sửa các mẫu trước khi đưa vào app. Phong tục khác nhau theo vùng, theo dòng họ, nên mẫu chỉ là gợi ý, luôn sửa được.
- Kiểm tra mẫu: test đảm bảo `offsetDays` hợp lệ, không trùng id, mọi mẫu có tiếng Việt có dấu, mọi `{placeholder}` đều nằm trong danh sách cho phép.
