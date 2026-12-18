# Câu lệnh vẽ bộ hình "Bậc thang tổ tông"

Dùng với Gemini hoặc ChatGPT web. Kế hoạch tổng thể: `docs/plan-bac-thang-to-tong.md`.

## Cách dùng
1. Mở MỘT cuộc trò chuyện mới, tải ảnh mẫu (bậc thang 18 đời) lên và gõ: "Đây là phong cách tôi muốn. Tôi sẽ nhờ bạn vẽ từng nhân vật riêng, giữ đúng phong cách, độ đậm nét và bảng màu của ảnh này."
2. Dán lần lượt từng câu lệnh bên dưới, mỗi lần một hình. Bắt đầu bằng phông nền ngang, rồi phông nền dọc.
3. Hình nào lệch phong cách thì nói: "Vẽ lại, giữ đúng phong cách và độ đậm nét của các hình trước."
4. Tải từng hình về, đặt tên file đúng tên trong dấu ngoặc, cho vào `public/bac-thang/`.
5. Nếu công cụ làm được nền trong suốt thì tốt, không thì nền trắng tinh là đủ.

## 0. Phông nền: vẽ HAI bản (máy tính dùng bản ngang, điện thoại dùng bản dọc)

Hai bản cùng một cảnh, cùng phong cách. Vẽ bản ngang trước, rồi nhờ vẽ bản dọc "cùng cảnh, cùng màu".

### 0a. Bản ngang cho máy tính (`phong-nen-ngang.png`, khung 16:9, khoảng 2400x1350)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Phong cảnh NGANG tỉ lệ 16:9: một bậc thang đá đi xuống chéo thoai thoải từ góc trên trái xuống góc dưới phải, kéo dài gần hết chiều ngang khung, đủ rộng và đủ bậc cho 18 người đứng nối tiếp, các bậc cách đều nhau, mỗi bậc đủ chỗ cho một người đứng. Nền: núi non thuỷ mặc phía sau bên trên, thông cổ thụ ở bên phải, ruộng bậc thang và dòng sông ở giữa; góc dưới trái có cổng làng, mái đình, cây đa và ao sen. KHÔNG có bất kỳ người nào, KHÔNG có chữ, KHÔNG có khung tiêu đề. Chừa trống dải trên cùng để đặt tiêu đề, và dải dưới cùng để đặt chú thích. Các chi tiết quan trọng đặt gần giữa khung, vì khung có thể bị cắt nhẹ hai bên.
```

### 0b. Bản dọc cho điện thoại (`phong-nen-doc.png`, khung 3:4, khoảng 1500x2000)

```
Vẽ cùng cảnh và cùng phong cách với bản ngang vừa rồi, nhưng khung DỌC tỉ lệ 3:4: bậc thang đá đi xuống chéo từ góc trên trái xuống góc dưới phải, đủ cho 18 người đứng nối tiếp, các bậc cách đều nhau. Giữ núi non thuỷ mặc phía trên, thông cổ thụ bên phải, ruộng bậc thang, dòng sông; góc dưới trái có cổng làng, mái đình, cây đa và ao sen. KHÔNG có người, KHÔNG có chữ, KHÔNG có khung tiêu đề. Chừa trống phần trên cùng cho tiêu đề.
```

## 1. Thuỷ tổ (nam) (`to-nam-1.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: cụ ông rất già, râu tóc bạc dài, áo gấm vàng nâu thêu hoa văn, đội mũ cánh chuồn, tay cầm quạt, dáng uy nghi. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 2. Viễn tổ / Thái tổ (nam) (`to-nam-2.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: cụ ông già, râu bạc dài, áo gấm đỏ thẫm, đội khăn xếp, dáng uy nghi. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 3. Thiên tổ / Cao tổ (nam) (`to-nam-3.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: cụ ông già, râu bạc ngắn, áo the xanh chàm, đội khăn xếp, tay chắp trước ngực. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 4. Kỵ nội / Cụ nội (nam) (`to-nam-4.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: cụ ông tóc bạc, áo nâu giản dị, chống gậy tre, dáng lưng hơi còng. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 5. Ông nội (`to-nam-5.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: ông khoảng 70 tuổi, tóc bạc, áo dài đen, đội khăn xếp, tay cầm quạt. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 6. Cha (`to-nam-6.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: người đàn ông khoảng 50 tuổi, áo dài xanh lá, dáng điềm đạm, khoanh tay trước bụng. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 7. Thuỷ tổ / Viễn tổ / Thái tổ (nữ) (`to-nu-1.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: cụ bà rất già, tóc bạc búi cao, áo dài gấm đỏ thẫm, khăn vấn, dáng đoan trang. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 8. Thiên tổ / Cao tổ / Kỵ nội (nữ) (`to-nu-2.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: cụ bà già, áo nâu, khăn mỏ quạ, chống gậy, nét mặt hiền. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 9. Cụ nội (nữ) (`to-nu-3.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: cụ bà tóc bạc, áo bà ba nâu, dáng hơi còng, nét mặt hiền. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 10. Bà nội (`to-nu-4.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bà khoảng 70 tuổi, áo bà ba, khăn vấn, nụ cười hiền. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 11. Mẹ (`to-nu-5.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: người phụ nữ khoảng 50 tuổi, áo dài thướt tha màu xanh nhạt, tóc búi thấp. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 12. Bản thân (nam) (`ban-than-nam.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: người đàn ông 30–40 tuổi, áo sơ mi trắng, quần tây xanh đen, hiện đại, dáng tự tin. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 13. Bản thân (nữ) (`ban-than-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: người phụ nữ 30–40 tuổi, áo sơ mi trắng và quần tây hoặc váy giản dị, hiện đại, dáng tự tin. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 14. Con (nam) (`con-nam.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: thiếu niên khoảng 15 tuổi, áo sơ mi trắng, quần xanh, đeo cặp. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 15. Con (nữ) (`con-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: thiếu nữ khoảng 15 tuổi, áo dài trắng học sinh, tóc dài. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 16. Cháu nội (nam) (`chau-nam.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé trai 8–10 tuổi, áo trắng quần ngắn xanh, đeo cặp sách. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 17. Cháu nội (nữ) (`chau-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé gái 8–10 tuổi, váy xanh, buộc tóc hai bên. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 18. Chắt (nam) (`chat.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé trai 5–6 tuổi, áo sơ mi nhỏ, quần yếm, nụ cười tươi. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 19. Chắt (nữ) (`chat-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé gái 5–6 tuổi, váy nhỏ, tóc buộc một túm. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 20. Chút (`chut.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé 3–4 tuổi, áo thun, đang chạy, tay giơ lên. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 21. Lai tôn (`lai-ton.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: em bé khoảng 2 tuổi, loạng choạng bước đi, giơ hai tay vui vẻ. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

## 22. Nhĩ tôn (`nhi-ton.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: em bé khoảng 1 tuổi, ngồi bệt, bú tay hoặc cầm đồ chơi. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

---

## Bổ sung: các hình còn thiếu khi chọn hình theo tuổi (quyết định 17/12)

Dán vào CÙNG cuộc trò chuyện đã vẽ các hình trước để giữ đồng phong cách. Tên file đặt đúng như trong ngoặc.

### B1. Bé trai 0–1 tuổi (`nhi-ton-nam.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé trai khoảng 1 tuổi, ngồi bệt hoặc bò, áo thun đỏ nhạt, nụ cười tươi, cầm đồ chơi nhỏ. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

### B2. Bé gái 0–1 tuổi (`nhi-ton-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé gái khoảng 1 tuổi, ngồi bệt hoặc bò, váy hoa nhỏ, tóc búi một túm nhỏ, nụ cười tươi. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

### B3. Bé gái 2 tuổi (`lai-ton-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé gái khoảng 2 tuổi, loạng choạng bước đi, váy hoa nhỏ, giơ hai tay vui vẻ. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

### B4. Bé gái 3–4 tuổi (`chut-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: bé gái 3–4 tuổi, váy đỏ có hoa sen nhỏ, đang chạy, tóc buộc một túm, tay giơ lên. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

### B5. Thanh niên nam 18–29 tuổi (`thanh-nien-nam.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: thanh niên khoảng 22 tuổi, áo thun trắng hoặc áo sơ mi xắn tay, quần jean hoặc quần tây, đeo ba lô một bên vai, dáng năng động. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

### B6. Thanh nữ 18–29 tuổi (`thanh-nien-nu.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: thiếu nữ khoảng 22 tuổi, áo sơ mi trắng và váy dài hoặc quần culottes, tóc dài thả, dáng nhẹ nhàng, hiện đại. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, hơi nghiêng 3/4 sang phải, đứng thẳng trên nền trắng, KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

### Tuỳ chọn (cổ trang cho nhóm trẻ, vẽ sau nếu cần)

Để người sinh trước năm 1900 vẫn đúng thời, có thể vẽ thêm bản cổ trang cho nhóm 3–17 tuổi và 18–44 tuổi, nam và nữ (áo tứ thân, áo ngũ thân, khăn xếp, yếm). Chưa cần cho bản đầu.

### Bổ sung 2: cổ trang trung niên (cho người sinh trước 1900 mất khi dưới 45 tuổi, thay hình thanh niên áo sơ mi)

### C1. Nam trung niên cổ trang 25–44 tuổi (`trung-nien-nam-co.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: người đàn ông khoảng 35 tuổi thời xưa, tóc đen búi tó, đội khăn đen (khăn xếp), KHÔNG có râu bạc, râu chỉ lún phún hoặc không râu, áo dài the màu xanh chàm hoặc nâu, quần trắng, giày vải đen, dáng đĩnh đạc, hai tay chắp trước bụng. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang PHẢI (mặt và thân cùng nhìn về phía bên phải của người xem), KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```

### C2. Nữ trung niên cổ trang 25–44 tuổi (`trung-nien-nu-co.png`)

```
Phong cách: tranh minh hoạ thuỷ mặc Việt Nam màu nước nhẹ, nét mực mảnh, tông giấy dó ấm, màu nâu đỏ, xanh lam xám, vàng đất dịu. Nhân vật dễ thương, tỉ lệ hơi hoạt hình, mặt đơn giản. Không chữ, không logo, không chữ ký. Nhân vật: người phụ nữ khoảng 35 tuổi thời xưa, tóc đen vấn khăn mỏ quạ hoặc búi thấp, áo tứ thân nâu hoặc áo dài the màu nâu đất, váy đen, yếm lụa hé ở cổ, dáng nền nã, hai tay chắp trước bụng, nét mặt hiền. Chỉ MỘT nhân vật, toàn thân từ đầu đến chân, đứng thẳng, hơi nghiêng 3/4 sang PHẢI (mặt và thân cùng nhìn về phía bên phải của người xem), KHÔNG có bục đá, KHÔNG có đế, KHÔNG có bóng đổ dưới chân. Nền trắng tinh, không cảnh vật, không bóng đổ lên nền. Khung dọc tỉ lệ 2:3, kích thước khoảng 1024x1536.
```



---

# Phông nền CÓ SẴN BẬC THANG (kiểu mới, 12/2026)

Kiểu này thay cách cũ (ghép bậc thang gốc lên phong cảnh). AI vẽ luôn cả cảnh và bậc thang trong một tranh, nên cảnh và bậc thang cùng nét, cùng màu; toạ độ chỗ người đứng thì đánh dấu tay (xem bên dưới).

## Prompt mẫu đã dùng
Mỗi chủ đề có hai tệp nguyên văn (gửi nguyên cho ChatGPT, không thêm bớt) trong `docs/bac-thang-prompts/nen/`:
`hue`, `muagat`, `mientay`, `tayboc`, `tayguyen`, `bien`, `tet` × `doc` (dọc 3:4) / `ngang` (16:9), ví dụ `muagat-ngang.txt`.

Cấu trúc chung của prompt, để làm chủ đề mới chỉ cần đổi ba khối cảnh:
1. **Mở đầu (giữ nguyên):** tranh thuỷ mặc + màu nước nhẹ trên giấy dó, phong cách minh hoạ nhỏ xinh nhìn từ trên cao, không người, không chữ, không viền.
2. **Bậc thang (giữ nguyên):** dải bậc thang đá chéo từ trái-trên xuống phải-dưới, rộng khoảng 18–20% chiều ngang, ĐÚNG 18 bậc cách đều, mỗi bậc đủ chỗ một người đứng, mặt bậc không bị rêu hay cây che, hai bên chừa nhiều phong cảnh.
3. **PHẦN TRÊN bậc thang (đổi theo chủ đề):** cảnh lớn phía trên.
4. **GÓC DƯỚI-TRÁI bậc thang (đổi theo chủ đề):** một góc làng nhỏ gọn, không đè lên bậc thang.
5. **Kết (giữ nguyên):** phong cách, tuyệt đối không người/chữ/logo, tỉ lệ khung.

| Chủ đề | Phần trên | Góc dưới-trái |
|---|---|---|
| muagat | cánh đồng lúa chín vàng, cò trắng, trâu, đường làng, đụn rạ, núi xanh xa | cây đa, mái đình, rặng tre, vườn gà |
| mientay | sông rạch, dừa nước, ruộng xanh, sen, ghe xuồng | nhà sàn lá bên sông, hai xuồng, vườn rau |
| tayboc | ruộng bậc thang đầy nước, núi sương, thác, hoa đào | nhà sàn gỗ, suối, hoa |
| tayguyen, bien, tet, hue | xem tệp tương ứng | xem tệp tương ứng |

## Quy trình đưa chủ đề mới vào app
1. **Sinh ảnh** bằng skill `tao-anh-chatgpt` (chạy `gen-raw.ts`, gửi nguyên văn từng tệp prompt, tên ảnh kết thúc `-ngang` hoặc `-doc`). ChatGPT chậm, mỗi ảnh vài phút; chạy lần lượt từng chủ đề, không chạy song song. Hoặc dán thẳng prompt vào Gemini rồi tự tải ảnh về.
2. **Xem ảnh**: phải thấy đủ 18 bậc rõ ràng, không người, không chữ. Hỏng thì sinh lại.
3. **Đổi sang webp đúng khổ** rồi đặt vào `public/bac-thang/nen/<chủ đề>-<doc|ngang>.webp`:
   dọc 1500×2000, ngang 2000×1125, cắt kiểu `cover` neo phía dưới (`position: south`) bằng `sharp`, chất lượng khoảng 82.
4. **Đánh dấu chỗ người đứng**: vào quản trị `/admin/diem-bac-thang`, chọn hình nền và khổ ảnh, bấm lần lượt từng bậc (bậc đầu = tổ tiên xa nhất, ở trên cùng), chỉnh bằng kéo hoặc phím mũi tên, chỉnh "Cỡ người", bấm **Lưu**. Lưu theo từng chủ đề và từng khổ (dọc và ngang riêng).
   Toạ độ lưu bằng điểm ảnh trên ảnh gốc, hiển thị quy ra % khung nên đúng trên mọi cỡ màn hình.
5. Ảnh chưa có toạ độ thì tab Bậc thang dùng cách tính cũ của phông gốc: người sẽ lệch bậc thang mới. Vì vậy đánh dấu xong rồi mới deploy.
6. Thêm chủ đề mới vào danh sách `THEMES` trong `src/pages/clan/BacThang.tsx`.
