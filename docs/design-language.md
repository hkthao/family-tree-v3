# Ngôn ngữ thiết kế

Quy ước trình bày của app. Quy ước icon là phần dài nhất nên đứng đầu; ba
phần sau (ngày, lưới, danh sách) cùng một loại lỗi: **không ai thấy khi review
code, chỉ lộ ra trên máy người dùng.** Phần ngăn kéo gom cách xem / sửa một bản
ghi và thứ tự nút. Hai phần cuối nói về **cỡ ô nhập / nút / form** và **Sổ gia
phả PDF** (bố cục, bảng, thẻ, số trang và các bẫy của react-pdf).

- [Quy tắc chốt](#quy-tắc-chốt-đọc-trước-dùng-cho-mọi-app)
- [Control phải có icon](#control-phải-có-icon)
- [Hiển thị ngày](#hiển-thị-ngày)
- [Lưới trên màn hẹp](#lưới-trên-màn-hẹp)
- [Màn hình danh sách: Danh bạ là chuẩn](#màn-hình-danh-sách-danh-bạ-là-chuẩn)
- [Ngăn kéo xem / sửa](#ngăn-kéo-xem--sửa)
- [Cỡ ô nhập, nút, ô nhiều dòng và form](#cỡ-ô-nhập-nút-ô-nhiều-dòng-và-form)
- [Sổ gia phả PDF](#sổ-gia-phả-pdf)
- [Thẻ và trang Tổng quan](#thẻ-và-trang-tổng-quan)
- [Cột phụ và hướng dẫn trang](#cột-phụ-và-hướng-dẫn-trang)
- [Điện thoại: lỗi đã gặp](#điện-thoại-lỗi-đã-gặp)

---

# Quy tắc chốt (đọc trước, dùng cho mọi app)

Áp dụng cho app gia phả, app Lịch và app Nghi Lễ. Mục nào bên dưới (hoặc trong file thiết kế của app phụ)
nói khác phần này thì **theo phần này**. Thêm quy tắc mới thì ghi vào đây, thay dòng cũ, không chép thêm bản thứ hai.

## Người dùng và cách làm
- Đa số là người lớn tuổi, dùng điện thoại. Vẽ và thử ở 360–390px trước, rồi máy tính (1440px). Luôn thử cả sáng và tối.
- Màn mới đặt cạnh màn đã có để so. Cùng một việc thì cùng một control, cùng một chỗ.
- Dùng từ 2 chỗ trở lên thì tách component: sửa một chỗ là đổi mọi nơi. Sửa quy tắc chung thì sửa cho cả ba app.
- Kiểu Apple: nhóm trong thẻ, ít đường kẻ, không đường kẻ dọc, không vạch màu trang trí.

## Chữ và màu

### Chữ (typography)

- **Họ chữ:** Be Vietnam Pro cho giao diện. App gia phả dùng thêm Noto Serif cho tiêu đề trang, tiêu đề ngăn kéo và tên dòng họ;
  app Lịch và Nghi Lễ **chỉ** dùng Be Vietnam Pro.
- **Cỡ gốc 17px**, dùng biến, không viết số lẻ:

| Bậc | Điện thoại | Máy tính (≥1024px) | Dùng cho |
|---|---|---|---|
| `xs` | 13px | 13px | nhãn phụ nhỏ nhất, huy hiệu |
| `sm` | 15px | 14px | dòng phụ, ghi chú |
| `base` | 17px | 15px | chữ thân |
| `lg` | 19px | 17px | tiêu đề thẻ (17px) |
| `xl` | 21px | 19px | tiêu đề mục |
| `2xl` | 24px | 24px | tiêu đề lớn (ngăn kéo 22px) |

- **Không dưới 12px.** Nội dung người già phải đọc thì từ 15px. Chữ trong ô nhập từ 16px.
- **Số ngày lớn** 48–64px đậm; ngày âm đi kèm 18–22px. Số dùng `tabular-nums` để cột thẳng.
- **Độ đậm:** 400 chữ thân, 600 tiêu đề, nút và giá trị đã nhập, 700 cho tiêu đề lớn và số. Đổi trạng thái không đổi độ đậm (dùng viền chữ).
- Chữ hoa đầu câu; không viết hoa toàn bộ. Đoạn dài căn đều hai bên; tiêu đề thì không.
- Dòng cao: tiêu đề 1,3; chữ thân 1,4–1,6.

### Màu, sáng và tối

Dùng **biến màu**, không viết mã màu cứng trong component. Bảng dưới là chủ đề mặc định (ba app cùng màu).

| Vai trò | Gia phả | Lịch, Nghi Lễ | Sáng | Tối |
|---|---|---|---|---|
| Nền trang | `--background` | `--bg` | `#E4E1DA` | `#0F0D0C` |
| Thẻ | `--card` | `--card` | `#F1EFEA` | `#211C1A` |
| Chữ | `--foreground` | `--ink` | `#292019` | `#F5F1EA` |
| Chữ phụ | `--muted-foreground` | `--mut` | `#564C45` | `#BEB4A8` |
| Đường kẻ, viền | `--border`, `--ke` | `--line` | `#C7C2B8` | `#4A413D` |
| Đỏ son: nền nút, nhấn | `--primary` | `--son` | `#792A2A` | `#B03A3A` |
| Đỏ son: **chữ, viền** | `--primary` / `--primary-text` | `--sont` | `#792A2A` | đỏ sáng hồng (khoảng `#F2A9A9`) |
| Nền đang chọn | `--soft` | `--redbg` | `#EBDDD8` | `#4A3230` |

Màu ý nghĩa: `--warn` cảnh báo, `--ok` thành công, `--del` nền nút xoá, `--destructive` lỗi và xoá hẳn, `--gold` viền và dấu nhấn nhỏ.

**Quy tắc sáng tối**
- Mọi màn đều có bản tối, kể cả máy tính. Có ba lựa chọn: Sáng, Tối, Theo máy; nút đổi ở thanh trên.
- Bản tối tách lớp **bằng độ sáng**, không bằng bóng: nền < thẻ < lớp nổi (ngăn kéo, hộp thoại, menu: nền `#1C1816`, thẻ `#2D2725`). Menu trái phải sáng hơn nền trang.
- Trong bản tối, chữ đỏ trên nền tối phải dùng màu đỏ sáng, không dùng màu nền nút.
- Viền ô nhập đứng riêng ở bản tối sáng hơn viền thẻ để đạt tương phản 3:1.
- Chữ đạt tương phản ít nhất 4,5:1. Không dùng riêng màu để báo ý nghĩa: kèm icon hoặc chữ.
- Ảnh nền có chữ đè lên luôn có lớp phủ tối. Ô nền vàng (Rằm) dùng màu chữ cố định.
- Chủ đề mùa (Tết, Noel…) chỉ đổi biến màu, nên component không được viết màu cứng.
- Thanh trạng thái điện thoại: sáng màu đỏ son, tối cùng màu nền.

## Thiết kế quanh ai, mỗi màn trả lời câu gì

### Người ở trung tâm
**Người lớn tuổi trong họ, cầm điện thoại, không rành công nghệ.** Khi hai nhu cầu chọi nhau thì chọn người này.

| Đối tượng | Vai | Thiết kế cho họ |
|---|---|---|
| Người lớn tuổi trong họ | **trung tâm** | chữ to, nút to có chữ, một việc mỗi bước, không phải nhớ gì từ màn trước |
| Người lo việc họ (trưởng tộc, quản trị, người nhập liệu) | thứ hai | làm được nhiều, nhanh, nhất là trên máy tính; công cụ quản trị không chen vào đường của người xem |
| Con cháu trẻ, người góp ảnh, góp thông tin | thứ ba | làm một việc rồi đi: ít bước, không bắt học cả app |
| Khách xem qua link, mã QR | khách | đọc được ngay, không cần tài khoản, không thấy thứ riêng tư |

Thử một màn: đưa cho một người lớn tuổi chưa dùng bao giờ, họ có biết đây là gì và bấm gì tiếp không, mà không cần ai chỉ?

### Mỗi màn trả lời câu hỏi của người dùng
Trước khi vẽ, viết ra **một câu hỏi chính** mà người dùng mang tới. Câu trả lời phải thấy được mà không cần bấm.

| Màn | Câu hỏi chính |
|---|---|
| Tổng quan | Sắp tới có gì, tôi cần làm gì? |
| Cây gia phả | Nhà mình gồm những ai, nối với nhau thế nào? |
| Danh bạ | Người này ở đâu, liên lạc thế nào? |
| Trang một người | Người này là ai, tôi gọi là gì? |
| Lịch | Hôm nay ngày gì, sắp giỗ ai? |
| Lễ (Nghi Lễ) | Lễ này cần chuẩn bị gì, làm khi nào? |

- Màn không trả lời được câu nào rõ ràng thì gộp hoặc bỏ.
- Mọi màn cũng phải trả lời: **Đang ở đâu? Làm được gì? Bấm rồi chuyện gì xảy ra? Quay lại thế nào?**

### Nguyên tắc UX
- **Nói tiếng của người dùng:** nhãn là câu hỏi đời thường, không thuật ngữ kỹ thuật; thuật ngữ bắt buộc thì giải thích một câu.
- **Nhận ra hơn là nhớ:** icon kèm chữ, cùng một việc cùng một chỗ, cùng một hình.
- **Ít bước:** chọn là áp dụng, không xác nhận thừa; điền sẵn được thì điền sẵn.
- **Không sợ bấm nhầm:** xoá thì hỏi lại, làm được khôi phục thì cho khôi phục; đang nhập dở thì không mất.
- **Luôn phản hồi:** đang tải, đã lưu, lỗi gì và sửa thế nào, viết bằng chữ dễ hiểu.
- **Đừng bắt học:** không giấu việc chính sau cử chỉ hay nhấn giữ; cử chỉ vuốt chỉ là lối tắt, luôn có nút.
- **Xem trước, sửa sau:** mở ra là xem, muốn sửa mới bấm Sửa.
- **Riêng tư:** thông tin người còn sống chỉ ra công khai khi người quản trị chủ động bật.

## Sắp xếp và thứ tự ưu tiên thông tin

### Thứ tự ưu tiên (chung cho mọi màn)
Xếp theo câu hỏi người dùng mang tới khi mở màn, từ trên xuống:

1. **Đang ở đâu:** tiêu đề trang, một câu mô tả.
2. **Làm nhanh việc hay làm nhất:** ô tìm, các lối tắt.
3. **Việc có hạn:** giỗ, sinh nhật, sự kiện sắp tới, nhắc việc.
4. **Đi đến đâu:** thao tác nhanh, các mục chính.
5. **Xem cho biết:** số liệu, bản đồ, ảnh, dòng thời gian.
6. **Cần bổ sung:** mức đầy đủ, đóng góp mới.
7. **Tham khảo:** hoạt động gần đây, podcast, hướng dẫn, tuỳ chỉnh.

- Thứ thay đổi theo ngày đứng trên thứ ít đổi. Thứ phải làm đứng trên thứ để xem.
- Thông tin phụ, ít dùng thì gập sẵn hoặc chuyển xuống cuối, không xoá khỏi tầm tìm.
- Mỗi thông tin chỉ hiện một chỗ trên một màn.
- Không có dữ liệu thì ẩn thẻ hoặc hiện lời mời bắt đầu, không để thẻ rỗng.
- Trong một hàng, thứ quan trọng nhất đứng đầu: tên trước, ngày giờ sau, chi tiết phụ ở dòng hai.
- Trong một form: ô bắt buộc trước, tuỳ chọn gập sau.

### Điện thoại (dưới 1024px): một cột
- Đúng thứ tự ưu tiên ở trên, không hai cột thẻ. Ô nhỏ đều nhau (lối tắt, thao tác nhanh, số liệu) thì được chia nhiều cột.
- Màn đầu tiên (chưa cuộn) phải thấy tiêu đề, việc hay làm và việc sắp tới.
- Điều hướng ở thanh tab dưới; menu đầy đủ mở bằng ngăn kéo.
- Phần của cột phụ (gợi ý, lịch ngày, đố vui) xếp vào trong dòng nội dung, gom ở nhóm "Khác" cuối trang.
- Nút Thêm là nút nổi, ẩn khi cuộn xuống, hiện khi cuộn lên.
- Xem, sửa, thêm mở ngăn kéo từ đáy, không chuyển trang khi không cần.
- Không cuộn ngang cả trang; chỉ hàng chip, hàng tab được cuộn ngang.

### Máy tính (từ 1024px): chia cột
- **Menu trái** (điều hướng, đủ mục) · **nội dung chính** · **cột phụ "Dành cho bạn"** khi màn đủ rộng (từ 1200px).
- Nội dung chính xếp **2 thẻ một hàng** cho các thẻ cùng mức ưu tiên, đọc trái sang phải rồi xuống dưới. Hai thẻ một hàng cao bằng nhau.
- Thẻ dài cạnh thẻ ngắn thì xếp chồng hai thẻ ngắn cùng cột (Số liệu bên trái; Bản đồ và Ảnh gia đình bên phải).
- Thẻ cần bề ngang (thao tác nhanh, dòng thời gian, bảng) chiếm cả hàng.
- Nửa hàng bị hẹp thì nội dung trong thẻ tự xếp dọc (theo bề rộng thẻ, không theo bề rộng màn).
- Không bỏ trống bề ngang; không kéo một dòng chữ hay một nút ra hết màn rộng.
- Đỉnh và mép các cột thẳng nhau; đáy khung nội dung ngang đáy menu trái.
- Cột phụ chỉ chứa thứ tham khảo và gợi ý; việc chính không được chỉ nằm ở đó. Đóng được, và nhớ lựa chọn.
- Ngăn kéo mở bên phải, cao hết màn; hộp thoại ở giữa.

### Giữa hai cỡ
- Cùng một nội dung, cùng thứ tự đọc: đổi số cột, không đổi thứ tự hay bớt tính năng.
- Kiểm ở 360, 390, khoảng 1100 và 1440px.

## Khoảng cách (đo bằng số, không nhìn bằng mắt)
| Chỗ | Số đo |
|---|---|
| Lề trang, lề cột bên và menu trái | 8px |
| Khe giữa hai thẻ, **cả dọc lẫn ngang** | 8px |
| Đầu thẻ: đỉnh → chữ, mép trái → icon | 14px |
| Dưới dòng phụ → đường kẻ đầu thẻ | 7px (thẻ đang gập: 14px) |
| Thân thẻ và chân thẻ: hai bên | 14px |
| Bo góc thẻ | 18px, không viền, không bóng |
| Khe ô lịch | hàng bằng cột (điện thoại 4px, máy tính 6px) |

- Cỡ chữ gốc khoảng 17px nên `gap-2` là 8,5px. Cần đúng 8px thì viết `gap-[8px]`.
- Đừng cộng dồn: `gap` của khung cộng `margin` của con thành gấp đôi. Đo cả khe ngang.

## Thẻ
- Ba phần: **đầu** (icon tròn + tiêu đề cùng một hàng, dòng phụ một câu ngắn, mũi tên thu gọn), **thân**, **chân**.
- Mọi thẻ có tiêu đề đều có dòng phụ (trừ thẻ menu trái). Có đường kẻ dưới đầu thẻ khi thẻ đang mở và có thân.
- Mọi nút hành động nằm ở chân thẻ, canh phải.
- **Không lồng thẻ trong thẻ**, không hộp viền trong thẻ. Khối con bên trong thẻ chỉ có tiêu đề chữ thường.
- Một thẻ chứa nhiều thứ không liên quan thì tách thành nhiều thẻ. Màn rộng xếp 2 thẻ một hàng, đừng bỏ trống bề ngang.
- Khung trống hoặc hướng dẫn cũng là thẻ có tiêu đề. Không có nội dung thì không có mũi tên thu gọn.
- Không phí chỗ: thẻ người, thẻ hồ sơ để ảnh bên trái, tên và thông tin cạnh ảnh; không xếp mọi thứ vào giữa theo cột dọc.
  Gọn bằng cách xếp, **không bớt thông tin**: đủ các ô như dữ liệu có, ô chưa nhập hiện "—"; mỗi ô một dòng "nhãn giá trị", rộng thì nhiều cột.
- Cùng một khối hiện ở hai màn (dòng thời gian ở Tổng quan và ở trang một người: `timeline/EmbeddedTimeline`) thì dùng một component, không truyền tuỳ chọn khác nhau ở từng nơi.
- Khối dài đi từng mục (dòng thời gian trong thẻ): nút chuyển cùng kiểu thanh phân trang (`PagerArrow`), cỡ nhỏ, nổi ở góc dưới phải khối, chừa đáy để không đè chữ, vùng bấm 44px.
- Nhấn đúng chỗ: nội dung của chính người / dòng họ (mốc, tên, ngày) là thứ to và rõ nhất; thông tin phụ trợ (bối cảnh thời đại, giải thích) chỉ một dòng chữ mờ, bấm mới mở. Thẻ người không viền màu trang trí.
- Nội dung đặt trong thẻ dùng đúng token màu của app (sáng / tối), không mang bảng màu riêng (mẫu poster chỉ ở trang poster và file in); không vẽ thêm hộp có nền / viền bên trong thẻ.
- Component: `SectionCard`, `FoldCard`, `card/CardParts` (`CardHead`, `CardFoot`), `form/HeadedCard`.

## Ngăn kéo, hộp thoại
- Cũng đủ đầu (tiêu đề, **dòng phụ bắt buộc**, đường kẻ dưới), thân, chân; đệm như thẻ; nút ở chân canh phải.
- Cao vừa nội dung (máy tính: ngăn kéo giữ chiều cao đầy), quá dài thì cuộn bên trong.
- Điện thoại: cách mép 8px, vuốt xuống để đóng (menu trái vuốt sang trái), đóng trượt mượt; không cần nút "Đóng" riêng.
- Nút ✕ một kiểu duy nhất. Không hiện thanh cuộn.
- Hộp hỏi xác nhận cũng đủ đầu, thân, chân; lời nhắn nằm ở thân.

## Danh sách
- Màn để xem thì chỉ xem: không ô nhập, không chip mẫu. Thêm nhanh và gợi ý nằm trong hộp Thêm.
- Đường kẻ bắt đầu từ cột chữ, không qua icon; bỏ sau dòng cuối. Có đường kẻ giữa mọi hàng, cùng một cột chữ.
- Một hàng tối đa hai dòng: tên ở trên, thông tin phụ nối bằng "·" ở dưới. Tránh ô màu, chip và cột phải khi chữ thường đủ nói.
- Trạng thái rê chuột, bấm, chọn, focus: theo bảng ngay dưới.
- Từ 2 thao tác trên một hàng thì gom vào menu ⋮ (`RowMenu`).
- Thông tin ngắn gắn với một đoạn mô tả (ví dụ dòng họ liên kết) thì viết nối vào đoạn đó và gắn link, không dựng thẻ riêng.

### Trạng thái của mục trong danh sách (rê chuột, bấm, chọn, focus)

Áp cho mọi mục bấm được: dòng danh sách, menu trái, menu ⋮, danh sách trong ô chọn, dòng có ô tích.

| Trạng thái | Nền | Chữ | Viền |
|---|---|---|---|
| Rê chuột (chỉ máy có con trỏ, `@media (hover: hover)`) | **không tô** | đổi sang màu chính | không |
| Đang bấm | xám: 8% màu chữ pha vào nền thẻ (app Lịch: `--seg`), hiện ngay, không co hàng | giữ nguyên | không |
| Đang chọn / đang mở | hồng nhạt: `bg-soft` (app Lịch: `--redbg`) | như cũ (menu trái: màu chính, đậm) | không |
| Focus bàn phím | 18% màu chính (đậm hơn rê chuột) | giữ nguyên | **không viền**, không bóng |
| Focus trên mục đang chọn | 36% màu chính | màu chữ chính | không |
| Chế độ tương phản cao (`forced-colors`) | như hệ thống | | viền 2px vẽ vào trong |

- Nền tô (bấm, chọn, focus) **phủ sát hai mép thẻ, không lùi vào, không bo góc**; chữ và icon vẫn đúng cột như khi không tô.
- Dòng đang được tô thì **ẩn đường kẻ ngay trên và dưới nó**.
- Danh sách có ô ngày: rê chuột chỉ tên đổi màu, ô ngày và số ngày còn lại giữ nguyên.
- Dòng tích chọn: rê chuột đổi màu tên việc, con trỏ bàn tay.
- Không chồng hai viền (viền hàng và viền ô tích), không viền bao riêng phần chữ.
- Rê chuột lên mục đang mở không được đổi độ sáng hay đổi nền.
- Màu rê chuột và màu tô phải phân biệt được với nền trang và nền thẻ, cả sáng lẫn tối.
- Vùng bấm là cả hàng, cao ít nhất 44px. Trên máy tính không hiện mũi tên "›" cuối hàng.
- **Khác với hàng ô nhập trong form:** không tô nền khi rê chuột hay đang focus, chỉ nhãn đậm và đổi màu chính.
- Nơi đặt luật: gia phả ở `src/index.css` (bọc danh sách bằng `.apple-lines` hoặc `.divide-y` là có sẵn);
  app Lịch ở `apps/web/src/styles.css`; Nghi Lễ ở `apps/nghi-le/src/styles.css`. Đừng viết hover riêng cho từng màn.

## Form
- Form nằm trong thẻ; hàng theo kiểu Apple: icon trái, nhãn, ô không viền. Dùng bộ `components/form`.
- Nhãn viết như câu hỏi thân thiện ("Bạn muốn xem gì?"); nút và tên trang thì ngắn gọn.
- Rê chuột và focus của ô nhập: theo bảng ở mục "Rê chuột và focus của ô nhập" bên dưới.
- Không dùng nút dạng tab trong form. Chọn một trong vài mục dùng ô chọn hoặc hàng có dấu tích. **Từ 5 mục** thì ô chọn có ô lọc.
- Switch hay ô tích tròn: theo mục "Switch hay ô tích tròn" bên dưới.
- Chữ hướng dẫn dùng "chọn", không dùng "chạm".
- Báo lỗi: dải nền đỏ nhạt có dấu chấm than, không viền.

### Switch hay ô tích tròn

Hỏi một câu: **người dùng đang bật/tắt một thứ, hay đang chọn/đánh dấu các mục trong một danh sách?**

| Việc | Dùng | Ví dụ |
|---|---|---|
| Bật/tắt một tính năng, một cách hiển thị, một quyền | **Switch** | tính năng của dòng họ, mục hiện trên trang chia sẻ, dòng hiện trong lịch ngày |
| Danh sách mà mỗi dòng là "hiện / ẩn", "cho / không cho" | **Switch** (mỗi dòng một cái) | cài đặt |
| Chọn nhiều mục trong một tập (chọn cái nào cũng được) | **Ô tích tròn** | loại sự kiện muốn nhắc, nhắc trước mấy ngày, kênh nhận, chọn nhiều dòng họ |
| Đánh dấu việc đã làm xong | **Ô tích tròn** | việc cần làm, danh sách chuẩn bị lễ |
| Đồng ý, xác nhận một câu | **Ô tích tròn** | đồng ý điều khoản |
| Chỉ chọn được một trong vài mục | **Dấu tích** (`ChoiceRow type="radio"`) hoặc ô chọn; từ 5 mục thì ô chọn có lọc | cách áp dụng chủ đề |

- Cách thử nhanh: đọc dòng đó với "đang bật / đang tắt" mà xuôi tai thì là switch; đọc với "đã chọn / đã xong" thì là ô tích.
- Switch nằm **bên phải**, icon bên trái, nhãn và dòng giải thích ở giữa. Ô tích tròn nằm **bên trái**, chữ bên phải.
- Icon và ô tích của hàng hai dòng đứng ngang dòng tiêu đề.
- Ô tích một kiểu duy nhất là hình tròn, dấu tích cỡ nhỏ; không dùng ô vuông.
- Trong một danh sách chỉ dùng một loại, không trộn switch với ô tích.
- Không dùng nút dạng tab thay cho switch hay ô tích.
- Component: `CheckRow toggle` là switch, `CheckRow` là ô tích; ô đứng riêng dùng `CheckControl` (`switch-control` cho switch, có `role="switch"`).

### Rê chuột và focus của ô nhập

Có hai kiểu ô, mỗi kiểu một luật. Đừng trộn.

**1. Hàng nhập trong form** (kiểu Apple: `TextField`, `SelectRow`, `FieldRow`; app Lịch `.ui-form-row`)

| Trạng thái | Nền, viền | Nhãn | Giá trị, chữ gợi ý |
|---|---|---|---|
| Rê chuột | **không đổi gì** | không đổi | không đổi |
| Đang focus (chuột, chạm hay bàn phím) | không nền, không viền, không bóng | đậm và đổi sang màu chính | không đổi |
| Đã có giá trị | | | giá trị **in đậm** (600) |
| Còn trống | | | chữ gợi ý chữ thường (400), màu phụ |
| Tương phản cao (`forced-colors`) | viền 2px vẽ vào trong quanh cả hàng | | |

- Nhãn đậm bằng `-webkit-text-stroke: .4px currentColor`, **không** đổi `font-weight` (chữ giãn ra làm xô hàng).
- Nút xoá trong ô chỉ hiện khi hàng đang focus (hoặc ô loại cần thấy luôn khi đã có giá trị).
- Nút mở lịch, mở danh sách nằm trong hàng cũng không tô nền, không viền.

**2. Ô có khung đứng riêng** (`Input`, `Textarea`, ô tìm; dùng ngoài thẻ form)

| Trạng thái | Viền | Nền |
|---|---|---|
| Bình thường | 1px màu `--input` (bằng màu viền thẻ), bo 14px | nền thẻ (tối: `muted`) |
| Rê chuột | viền đậm hơn (màu chữ phụ 60%) | không đổi |
| Focus | viền màu chính + 1px vẽ vào trong (nhìn như viền 2px) | không đổi |
| Bị khoá | mờ 55%, con trỏ cấm, rê chuột không đổi viền | |

- Không viền ngoài (`outline`), không quầng sáng lan ra, không đổi kích thước ô khi focus.
- Ô chọn đứng riêng (`select-row`) theo cùng bảng; nền tối dùng màu chữ chính-đỏ sáng (`--primary-text`) cho viền focus.
- Ô tìm của app Lịch (`.ui-search`): focus viền ngoài 2px quanh cả khung, ô bên trong không viền.
- Dùng sẵn `fieldSurface`, `fieldInteraction`, `fieldPlaceholder` (`ui/field-layout.ts`); đừng tự viết `focus:` ở từng màn.

**Ô tích, nút tròn, switch**
- Đứng riêng: focus bàn phím viền 2px màu chính, cách ô 2px.
- Trong hàng chọn (`ChoiceRow`): cả hàng tô nhạt (`--soft`), ô không viền riêng. Không chồng hai viền.
- Chữ trong ô nhập luôn từ 16px trở lên (iOS tự phóng to nếu nhỏ hơn).

### Gom nhóm trong form

**Chia nhóm**
- Gom theo việc người dùng đang nghĩ tới (tên và giới tính; sinh và mất; liên hệ), không theo bảng dữ liệu. Các ô cùng một việc nằm chung một thẻ.
- Một hàng một trường. Không lồng hộp, không lồng thẻ, không khung viền quanh ô.
- Tối đa 3 thẻ một form: **Thông tin chính** (luôn mở, nhãn "Bắt buộc") rồi các nhóm **tuỳ chọn** (gập sẵn; tự mở khi đã có dữ liệu).
- Form ngắn chỉ cần một thẻ. Hai nhóm cùng một việc (ví dụ "Lặp lại" và "Giờ nhắc") gộp thành một thẻ.
- Không trộn hai loại trong một nhóm nếu chúng lưu riêng: mỗi thẻ có nút Lưu riêng thì đặt nút ở chân thẻ đó.

**Đầu nhóm**
- Nhóm là một thẻ có icon, tiêu đề, dòng phụ một câu, đường kẻ, gập/mở được và nhớ trạng thái.
- Nhóm con bên trong một thẻ chỉ có **nhãn nhỏ đậm màu phụ** (viết hoa chữ đầu câu, không viết hoa hết), không dựng thẻ thứ hai.
- Giải thích cho cả nhóm nằm ở dòng phụ. Ghi chú cho một ô nằm dưới nhãn, trước ô. Ghi chú cuối nhóm (hiếm) nằm ngay dưới thẻ.
- Không ghi "(tuỳ chọn)" trong chữ gợi ý: nhãn nhóm đã nói.

**Trong nhóm**
- Đường kẻ giữa các hàng bắt đầu từ cột chữ, chừa lề phải 14px, bỏ sau hàng cuối. Khối đã là thẻ riêng thì không kẻ thêm giữa các thẻ.
- Icon, ô tích thẳng cột với icon đầu thẻ; chữ thẳng cột với tiêu đề. Chữ của hàng switch thẳng cột với chữ của ô nhập.
- Khoảng cách giữa các thẻ trong form 8px, như mọi nơi.
- Ô bắt buộc bị thiếu mà nằm trong thẻ đang gập thì tự mở thẻ ra.
- Nút của cả form ở chân ngăn kéo hoặc hộp thoại, canh phải; nút chỉ của một nhóm ở chân nhóm đó.

**Component** (`src/components/form`)

| Cần | Dùng |
|---|---|
| Nhóm hàng trong một thẻ | `FormSection` (có `title` và `subtitle` thì thành thẻ đủ đầu; đang nằm trong thẻ thì tự thành nhãn nhỏ) |
| Thẻ gập được, nhớ trạng thái | `HeadedCard`, `CollapsibleSection` |
| Hàng nhập | `TextField`, `TextAreaField`, `SelectRow`, `FieldRow` |
| Hàng chọn, hàng tích, hàng bấm | `ChoiceRow`, `CheckRow`, `ActionRow` |
| Nhóm bộ lọc | `FilterGroup` |

`<form>` bọc **ngoài** các thẻ, không nhét `<form>` vào trong thẻ.

### Nút chính, nút phụ, nút xoá, nút ✕

**Loại nút**

| Loại | Kiểu | Dùng cho |
|---|---|---|
| Chính | nền đỏ đặc, chữ sáng (`default`; app Lịch `ui-pill-primary`) | việc người dùng đến để làm: Lưu, Thêm, Gửi. **Mỗi vùng chỉ một nút chính** |
| Phụ | viền, nền thẻ (`outline`; `ui-pill-outline`) | Huỷ, Để sau, việc đi kèm |
| Nhấn nhẹ | nền hồng nhạt, chữ đỏ (`secondary`; `ui-pill-soft`) | việc phụ cần dễ thấy hơn nút viền |
| Chữ | liên kết chữ ở chân thẻ (`CARD_TEXT_ACTION`) | "Xem tất cả →", hành động của thẻ chỉ để xem |
| Xoá | `destructive-outline`; chỉ icon trong dòng: `destructive-ghost` | xoá được, có hỏi lại |
| Xoá hẳn | `destructive` (đỏ đặc) | việc không hoàn tác được |

**Hình và cỡ**
- Dạng viên thuốc, cao 44px trên điện thoại, 36px trên máy tính (chân ngăn kéo và hộp thoại: 44px; app Lịch chân hộp thoại điện thoại 48px).
- Rộng vừa chữ, không kéo hết bề ngang; nút chữ rộng tối thiểu 96px ở chân ngăn. Chữ không rớt dòng, đặt nhãn ngắn.
- Nút có chữ thì có icon đứng trước. Nút chỉ icon phải có `aria-label`, vùng chạm 44px.
- Rê chuột sáng nhẹ lên, bấm thì lún nhẹ, focus bàn phím viền 2px cách nút 2px, khoá thì mờ 45%.

**Vị trí và thứ tự**
- Luôn ở chân thẻ, chân ngăn kéo hoặc chân hộp thoại, **canh phải**.
- Thứ tự trái sang phải: **Xoá → phụ → chính**; chính ngoài cùng phải. Điện thoại chật thì xuống dòng, vẫn dồn phải, không giấu nút sau thanh cuộn.
- Form tạo và sửa luôn có "Huỷ". Xác nhận xoá thì nút chính là nút đỏ, nút kia là "Huỷ".
- Nút thuộc một dòng (xoá một link, thêm vào một nhóm) nằm ngay tại dòng đó, không kéo xuống chân.
- Chọn là áp dụng ngay thì không thêm nút xác nhận.

**Nút ✕ (đóng)**
- Một kiểu duy nhất cho ngăn kéo, hộp thoại, menu trượt, thẻ gợi ý: dùng `CloseButton`, không tự vẽ.
- Hình tròn nhỏ, nền nhạt, icon màu phụ, không viền; **vùng chạm vẫn 44px**. Gia phả: tròn 28px, icon 16px. Lịch: tròn 34px (máy tính 32px), icon 16–17px.
- Nằm góc trên bên phải, ngang dòng tiêu đề (không rơi xuống giữa tiêu đề và dòng phụ).
- Luôn có `aria-label` "Đóng". Rê chuột đổi màu, focus bàn phím viền 2px.
- Đang nhập dở mà bấm ✕ (hoặc vuốt đóng, Esc) thì hỏi lại trước khi bỏ.
- ✕ chỉ để đóng hoặc bỏ một gợi ý. Xoá dữ liệu dùng nút Xoá, không dùng ✕.

## Nút, thanh trên, chi tiết
- Chữ trên nút không rớt dòng, kể cả cửa sổ khoảng 1100px.
- Chỉ một kiểu nút quay lại. Nút sáng/tối ở thanh trên.
- Nút nổi không được đè lên nút của thẻ.
- Chữ đoạn dài căn đều hai bên.

## Kiểm trước khi báo xong
Chụp màn hình các màn đã đổi (điện thoại và máy tính, sáng và tối, cả trạng thái focus và mở dropdown) và đo khoảng cách bằng script.

---

# Control phải có icon

## Vì sao

Người dùng chính của app là **người lớn tuổi**. Với họ, đọc một dải chữ để tìm
đúng nút là việc mệt; nhận ra hình thì nhanh hơn nhiều. Icon không phải trang trí —
nó là **điểm neo thị giác** giúp quét màn hình mà không phải đọc.

Ba lý do cụ thể, đều đã gặp trong dữ liệu của chính app này:

1. **Chữ không phóng to được.** `index.html` đặt `user-scalable=no` và `main.tsx`
   chặn `gesturestart` (trang Cây cần thế). Mắt kém mà chữ nhỏ thì icon là thứ
   còn nhận ra được.
2. **Màn hình hẹp.** Umami ghi nhận màn 320×568 — nhãn dài bị cắt, icon thì không.
3. **Quen tay.** Người ta nhớ "cái hình cây" chứ ít khi nhớ chữ "Cây gia phả".

Quy ước này **đã tồn tại không thành văn**: 191/298 `<Button>` trong repo vốn đã
có icon. Văn bản này chốt lại, và đợt rà tháng 8/2026 đã phủ kín phần còn lại.

## Quy tắc

| Control | Bắt buộc | Vị trí icon |
|---------|----------|-------------|
| `<Button>` có chữ | ✅ | Trước chữ |
| `<Button size="icon">` | ✅ | Là toàn bộ nội dung, **bắt buộc có `aria-label`** |
| `<Input>` | ✅ | Trong ô, sát mép trái |
| `<Select>` | ✅ | Trong ô, sát mép trái (mũi tên bên phải là của trình duyệt) |
| `<Textarea>` | ✅ | **Trong ô**, sát mép trái, canh theo dòng đầu (`icon` prop) — như `Input` |

### Kích thước

- Trong nút chữ và trong ô nhập: `h-4 w-4`
- Nút chỉ-có-icon: `h-5 w-5`, vùng chạm tối thiểu `h-11 w-11` (44px)
- Tiêu đề mục / `PageHeader`: `h-7 w-7`

### Không lạm dụng

Thêm icon vào những nút này chỉ làm nhiễu, **đừng thêm**:

- Huỷ · Đóng · Bỏ qua · Để sau · Quay lại
- Có / Không, OK, Xong
- Nút phân trang bằng số

Nguyên tắc: icon phải **nói thêm** điều gì đó. "Huỷ" ai cũng hiểu; một dấu X cạnh
chữ "Huỷ" là thừa. "Xuất Excel" thì icon tải xuống giúp nhận ra ngay giữa một dải nút.

### Đặt hành động ở đâu

Hai chỗ, chọn theo việc control có nằm trong card hay không.

**Trong card → mọi hành động dồn xuống `<CardFooter>`.**

```tsx
<Card>
  <CardHeader>…tiêu đề + chip trạng thái…</CardHeader>
  <CardContent><Input icon={<IconKey />} … /></CardContent>
  <CardFooter className="justify-between gap-3 border-t pt-4">
    <span className="text-xs text-muted-foreground">…meta…</span>
    <div className="flex flex-wrap gap-2">…nút…</div>
  </CardFooter>
</Card>
```

Vì sao không để nút cạnh ô nhập: ở màn hẹp chúng **bóp ô nhập còn vài ký tự**,
mà ô nhập mới là thứ người ta cần nhìn. Dồn xuống footer thì ô nhập luôn được
trọn chiều ngang, và mắt có một chỗ cố định để tìm nút — không phải dò từng hàng.

Thứ tự trong footer: **phá huỷ → phụ → chính**, chính nằm ngoài cùng bên phải
(gần ngón cái nhất trên điện thoại). Meta text đẩy sang trái để hai bên cân nhau.

Hành động của cả thẻ **không đặt ở header** (vd nút "Thêm ảnh" cạnh tiêu đề):
- `Card` → `<CardFooter className="justify-end gap-2 border-t pt-4">`.
- `SectionCard` → prop `footer` (hàng căn phải dưới cùng thẻ), ví dụ link
  "Xem tất cả →". Prop `action` ở header **chỉ dành cho thông tin phụ không bấm
  được** ("3 sự kiện", dung lượng đã dùng).

**Vùng hành động tự đồng nhất cỡ nút.** `FormActions`, `PanelActionBar`, `CardFooter`, footer của
`SectionCard` và nút ở tiêu đề trang (`PageHeader actions`) bọc con trong `ActionArea`
(`ui/button.tsx`): mọi `<Button>` trong đó không tự khai `size` đều là `sm` (h-10), nên cả hàng
luôn cùng chiều cao — không cần nhớ gõ `size="sm"` từng nút. `size` khai tường minh vẫn thắng
(vd nút icon). Nút nằm cạnh một ô nhập h-12 (vd "Lấy vị trí hiện tại") nằm ngoài vùng hành động
nên giữ cỡ mặc định để thẳng hàng với ô.

**Thang cỡ nút CHÍNH THỨC (không tự khai chiều cao khác):**

| Loại | `size` | Cao |
|---|---|---|
| Nút chữ cỡ thường (ngoài vùng hành động, cạnh ô nhập h-12) | mặc định | 48px |
| Nút chữ trong vùng hành động / trang quản trị / hàng dày | `sm` | 40px |
| Nút CHỈ icon cỡ thường | `icon` | 48px |
| Nút CHỈ icon nhỏ (trong hàng, thẻ, thanh công cụ) | `icon-sm` | 40px |

Nhỏ nhất là 40px — **không** dùng `h-8` / `h-9` (hay `h-N w-N` bất kỳ) trên `<Button>`: dùng `icon-sm`
cho nút vuông, `sm` cho nút chữ. Test `conventions.test.ts` chặn các kiểu ép chiều cao đó. Riêng nút
icon vùng chạm 44px (`h-11 w-11`) và nút nằm TRONG ô nhập (rightSlot, `<button>` thường) là ngoại lệ có chủ đích.

**Trang quản trị dùng `size="sm"` (h-10) cho mọi nút hành động** — màn quản trị dày thông tin, nút cỡ mặc định (h-12) trông quá to.

**Cùng một hàng thì cùng một `size`.** Trộn `size="sm"` (h-10) với mặc định
(h-12) cho ra hai nút cao thấp so le, nhìn như lỗi dựng trang. Muốn nhấn nút
chính thì đổi `variant`, đừng đổi chiều cao.

**Không dùng card, và chỉ có ĐÚNG MỘT hành động → đưa vào trong ô nhập.**

```tsx
<Input
  icon={<IconSearch />}
  placeholder="Tìm theo tên…"
  action={
    <Button size="icon" variant="ghost" aria-label="Tìm">
      <IconArrowRight className="h-4 w-4" />
    </Button>
  }
/>
```

Một nút rời cạnh ô nhập chiếm cả một ô lưới chỉ để làm một việc hiển nhiên.
Đưa vào trong ô thì gọn hơn và quan hệ giữa ô với hành động là hiển nhiên.

Từ **hai hành động trở lên** thì đừng nhồi vào ô — bọc card rồi xuống footer.

### Hàng nút phải xuống dòng được trên điện thoại

Dùng `<FormActions>` cho hàng nút cuối form. Màn hẹp nhất ghi nhận được là
320px; ba nút "Lưu" · "Lưu & thêm nữa" · "Hủy" cộng lại ~420px, mà
`flex … justify-end` **không tự xuống dòng** — phần dư bị đẩy ra ngoài mép
TRÁI, nơi không cuộn tới được. Nút biến mất chứ không phải bị cắt nửa.

```tsx
<FormActions>
  <Button variant="outline">Hủy</Button>
  <Button type="submit">Lưu</Button>
</FormActions>
```

Với hàng nút không thuộc form (thanh chọn hàng loạt, hàng nút ở trang chi
tiết) thì tối thiểu phải có `flex-wrap`.

Kiểm bằng máy, đừng kiểm bằng mắt: mở app ở 360px rồi tìm phần tử có
`getBoundingClientRect().left < 0` hoặc `right > innerWidth`. Trang app đặt
`overflow-x-clip` nên tràn KHÔNG tạo thanh cuộn — nhìn ảnh chụp rất dễ tưởng
là bình thường.

### Nút xoá dùng đúng một kiểu

| Việc | Kiểu |
|------|------|
| Xoá một mục (nút **có chữ**, hoặc đứng cạnh các nút có viền), có hộp xác nhận, khôi phục được | `variant="destructive-outline"` |
| Xoá một mục bằng nút **chỉ có icon trong dòng danh sách** | `variant="destructive-ghost"` |
| Không hoàn tác được (xoá tài khoản, xoá sạch danh bạ) | `variant="destructive"` |

Trước đây mỗi nơi ghép một kiểu (`outline` + `text-destructive`, `outline`
trơn, `destructive` nền đặc) nên cùng một hành động lại trông khác nhau tuỳ
màn. Nền đỏ đặc để dành cho điểm dừng cuối — dùng khắp nơi thì nó hết sức
cảnh báo.

### Nút icon trong dòng danh sách: không viền

Mọi nút chỉ có icon thao tác trên **một dòng** (sao chép, mở link, QR, sửa, nhân bản, xoá; kể cả thanh thao tác hàng
loạt) dùng `size="icon-sm"` + `variant="ghost"`, nút xoá dùng `destructive-ghost`. Viền quanh từng nút làm dòng
rối và nút tranh chỗ với nội dung. `OpenLinkButton` chỉ có icon tự dùng `ghost`; khi đứng cặp với một nút chữ có viền
(vd "Chép") thì truyền `variant="outline"`. Nút phân trang và công cụ vẽ (bảng cây tự do) giữ viền.

### Nút của một dòng, không phải của cả thẻ

Rule "dồn xuống footer" chỉ áp cho hành động **của cả thẻ**. Nút thuộc về một
dòng hay một nhóm cụ thể thì ở nguyên chỗ đó:

- nút xoá từng link mời trong danh sách
- nút "Thêm" của từng nhóm quan hệ (cha mẹ / vợ chồng / con) ở trang cá nhân
- nút "Lấy vị trí hiện tại" nằm cạnh hai ô toạ độ

Kéo chúng xuống footer là mất thông tin "nút này tác động lên cái nào" — người
dùng phải đoán. Thử nhanh: nếu nhãn nút cần thêm chữ để biết nó nhắm vào đâu
("Xoá **link thứ hai**"), thì nó không thuộc về footer.

### Thẻ có form: `<form>` bọc cả content lẫn footer

```tsx
<Card>
  <CardHeader>…</CardHeader>
  <form onSubmit={…}>
    <CardContent className="space-y-4">…ô nhập…</CardContent>
    <CardFooter className="justify-end border-t pt-4">
      <Button type="submit">Lưu</Button>
    </CardFooter>
  </form>
</Card>
```

Nếu chỉ kéo nút ra ngoài `<form>`, nút submit rời khỏi form: bấm Enter trong ô
nhập không còn gửi được, mà đó lại là cách người quen máy tính hay dùng.

**Thẻ thu gọn được (`Card` mặc định `collapsible`) chỉ nhận ra phần thân khi
`CardContent` / `CardFooter` là con TRỰC TIẾP của `Card`.** Bọc chúng trong
`<form>` bên trong `Card` thì thẻ không thu gọn được (không có mũi tên, bấm
tiêu đề không có tác dụng). Muốn một thẻ vừa có form vừa thu gọn: đảo thứ tự,
`<form>` bọc **ngoài cả `Card`**:

```tsx
<form onSubmit={…}>
  <Card>
    <CardHeader>…</CardHeader>
    <CardContent>…ô nhập…</CardContent>
    <CardFooter className="justify-end border-t pt-4">…</CardFooter>
  </Card>
</form>
```

### Icon-only phải có nhãn cho trình đọc màn hình

```tsx
<Button size="icon" aria-label="Xoá lịch sử trò chuyện">
  <IconTrash className="h-5 w-5" />
</Button>
```

Thiếu `aria-label` là nút vô hình với người dùng trình đọc màn hình.

## Cách thêm icon vào ô nhập

Đừng tự dựng layout ở từng chỗ. Component đã nhận prop `icon`:

```tsx
import { IconSearch, IconUser } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

<Input icon={<IconSearch />} placeholder="Tìm theo tên…" />
<Select icon={<IconUser />} value={v} onChange={…}>…</Select>
<Textarea icon={<IconScroll />} label="Tiểu sử" />
```

Component tự lo padding trái, canh giữa theo chiều dọc, màu `text-muted-foreground`,
và `pointer-events-none` để icon không nuốt cú bấm vào ô.

## Bảng icon theo ngữ nghĩa

Dùng đúng bảng này để cùng một việc luôn cùng một hình, xuyên suốt app.

| Việc | Icon |
|------|------|
| Tìm kiếm | `IconSearch` |
| Thêm mới | `IconPlus` |
| Sửa | `IconPencil` |
| Xoá | `IconTrash` |
| Lưu / gửi | `IconCheck` · `IconSend` |
| Tải lên / xuống | `IconUpload` · `IconDownload` |
| Người / thành viên | `IconUser` · `IconUsers` |
| Cây gia phả | `IconTree` |
| Ngày tháng, sự kiện | `IconCalendar` |
| Địa điểm | `IconMapPin` |
| Email | `IconMail` |
| Khoá, bảo mật | `IconLock` · `IconShield` |
| Cấu hình | `IconSettings` |
| Trợ lý AI, tính năng thông minh | `IconSparkles` |
| Chia sẻ, liên kết | `IconShare` · `IconLink` |
| Ảnh, máy ảnh | `IconCamera` |
| Ghi âm, giọng nói | `IconMicrophone` |
| Tiền, quỹ | `IconWallet` |
| Mộ phần | `IconGrave` |
| Văn bản, sổ tay | `IconScroll` · `IconBook` |
| Làm mới, thử lại | `IconRefresh` |
| Khoá API, bí mật | `IconKey` |
| Cảnh báo, quan trọng | `IconFlame` |

Thiếu icon cho việc mới thì **thêm vào `src/components/icons.tsx`**, đừng import
lẻ từ thư viện khác — cả app dùng chung một bộ nét để nhìn không lệch nhau.

## Rà soát

```bash
node scripts/audit-control-icons.mjs        # liệt kê chỗ còn thiếu
node scripts/audit-control-icons.mjs --json # cho công cụ khác dùng
```

Script **không chặn commit**. Nó để biết còn nợ bao nhiêu.

Chỗ cố ý không icon thì **đánh dấu ngay tại chỗ**, kèm lý do:

```tsx
{/* icon-audit: ok — ba ô hẹp dưới 100px, nhãn đã nằm ngay trên */}
```

Dấu này che 14 dòng ngay dưới nó, đủ cho cả một khối (một hàng nhập, hai nút
của hộp thoại). **Bắt buộc có lý do sau dấu gạch** — miễn trừ không giải thích
thì lần sau không ai dám sửa. Có cơ chế này để danh sách "còn thiếu" chỉ chứa
việc thật; lẫn hơn chục chỗ cố ý vào đó là lần sau không ai buồn đọc.

## Tình trạng

| Mốc | Còn thiếu |
|-----|----------:|
| Khi bắt đầu | 292 |
| Sau đợt đầu (Login, NewPerson, People, Account…) | 258 |
| **Hiện tại** | **0** |

Đã quét hết. Con số 0 **không có nghĩa là mọi control đều có icon** — nó có
nghĩa là mọi control còn thiếu đều đã được cân nhắc, và chỗ nào cố ý bỏ trống
thì có dấu `icon-audit: ok` kèm lý do ngay tại chỗ.

Các nhóm cố ý bỏ trống, để khỏi tranh luận lại:

| Chỗ | Vì sao |
|-----|--------|
| Ba ô ngày/tháng/năm (`CalendarDateInput`) | Lưới 3 cột, mỗi ô dưới 100px; ba icon lịch giống hệt nhau chỉ gây rối |
| Hàng nhập nhiều người (`QuickAddSheet`) | Một hàng đã có số thứ tự, nút giới tính, hai ô năm và nút xoá |
| Ô nhập của khung chat | Chiếm gần hết chiều ngang, nút gửi nằm ngay cạnh |
| Nút cỡ chữ "A / A+" | Chính chữ cái là ký hiệu |
| Nút ★/☆ lưu bài | Hình sao vừa là icon vừa là trạng thái |
| Nút đăng nhập Google | Logo thương hiệu, không thuộc bộ icon chung |
| Component nhận icon qua prop (`EmptyState`, `SubscribeToggle`, `ConfirmDialog`…) | Nơi gọi quyết định icon |

Khi thêm màn mới, chạy lại script trước khi mở PR — 0 là mốc cần giữ.


---

# Hiển thị ngày

## Quy tắc

**Không bao giờ in chuỗi ngày của máy ra cho người đọc.** `2026-09-20` là cách
cơ sở dữ liệu lưu; người Việt đọc `20/09/2026`.

| Loại dữ liệu | Dùng hàm | Ra |
|---|---|---|
| Ngày lịch `yyyy-mm-dd` (ngày sinh, ngày sự kiện) | `formatDateOnly()` | `20/09/2026` |
| Mốc thời gian có giờ (`created_at`…) | `formatDate()` / `formatDateTime()` | `20/09/2026`, `20/09/2026 14:05` |
| Thời gian tương đối | `formatRelative()` | `3 ngày trước` |
| Ngày của một **sự kiện** (dương hoặc âm) | `eventWhenText()` | `20/09/2026 (dương lịch)` · `Ngày 3 tháng 3 (ÂL)` |
| Chỉ cần năm | `.slice(0, 4)` là được | `cụ Tường (1920–1998)` |

## Hai cái bẫy, đều đã sập

**1. Múi giờ.** `new Date("2026-09-20")` là *nửa đêm UTC*. Người dùng ở Mỹ mở
app sẽ thấy **19/09** — ngày giỗ lùi một ngày. Vì thế `formatDateOnly()` cắt
chuỗi chứ không đụng tới `Date`. Chỉ dùng `formatDate()` cho thứ THẬT SỰ có giờ.

**2. Ngày chảy sang chỗ khác.** Chuỗi ngày trong danh sách sự kiện được dùng lại
làm phụ đề **thiệp chia sẻ**. Một chỗ ghép sai là cả dòng họ nhận được tấm thiệp
in `2026-09-20`. Nên mọi nơi hỏi "sự kiện này ngày nào" đều gọi
`eventWhenText()` — đừng tự ghép lại.

---

# Lưới trên màn hẹp

## Quy tắc

Lưới có cột theo breakpoint thì **phải khai báo luôn cột cho màn hẹp**:

```tsx
<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">   // ✅
<ul className="grid gap-2 sm:grid-cols-2">               // ❌ tràn ngang
```

## Vì sao

Thiếu `grid-cols-1`, cột ngầm của CSS Grid là `auto` — nó **nở theo nội dung**,
không co theo màn hình. `min-w-0` ở bên trong không cứu được, vì chính cái ô lưới
mới là thứ nở ra.

Đo thật trên hàng "Sự kiện sắp tới" ở Tổng quan, màn 390px:

| | Bề ngang một hàng | Trang |
|---|---:|---|
| `grid gap-1.5 sm:grid-cols-2` | **523px** | trôi ngang, chữ "Còn 4 ngày" bị cắt |
| thêm `grid-cols-1` | **390px** | vừa khít, tên dài tự cắt bằng ba chấm |

Khai báo `grid-cols-1` biến cột thành `minmax(0, 1fr)` — đó mới là thứ `truncate`
và `min-w-0` cần để làm việc.

Ngoại lệ hợp lệ: `lg:grid lg:grid-cols-[...]` — màn hẹp không phải lưới, mà là
khối xếp chồng bình thường.

---

# Màn hình danh sách: Danh bạ là chuẩn

Mọi màn hình danh sách theo **Danh bạ** (`src/pages/clan/People.tsx`). Lệch khỏi
chuẩn chỉ khi dữ liệu không phải "danh sách để duyệt" (xem Ngoại lệ).

## Bố cục, từ trên xuống

1. `PageHeader` (có `Breadcrumb` ở màn con của một dòng họ).
2. **Một hàng tìm kiếm**: `CollapsibleFilters` + `SearchInput`, phễu nằm *trong* ô
   tìm kiếm. **Mọi bộ lọc nằm trong ngăn kéo của phễu** — loại, trạng thái, vùng,
   và cả việc chọn *nguồn* (vd "Của dòng họ / Sổ tay Văn hoá", "Tỉnh / Xã").
   Không có chip lọc hay tab hiện sẵn trên trang. Phễu hiện số bộ lọc đang bật;
   ngăn kéo có "Đặt lại".
   Tiêu chí **sắp xếp** cũng nằm trong ngăn kéo (một ô chọn, lưu trên URL).
   Danh sách dòng họ có: Số thành viên · Tên · Mới tạo · **Cập nhật gần đây**
   (theo `updated_at`, đổi cả khi cây thay đổi).
3. **Danh sách một khung chia vạch**:
   `ul.divide-y.overflow-hidden.rounded-xl.border.bg-card.shadow-sm`, mỗi dòng
   `p-3`, `hover:bg-muted/40`, bấm cả dòng.
4. **`Pagination` luôn hiện** (không ẩn khi ít dòng), có chọn 10/20/50 mỗi trang.
5. **Nút nổi `Fab`** để thêm — không nút "Thêm" ở header hay trong thanh lọc.

## Dòng danh sách

- Danh sách **Di sản** và **Mộ phần** KHÔNG hiện ảnh thu nhỏ ở đầu dòng (đã bỏ — ảnh xem ở trang
  chi tiết); dòng chỉ có chữ + chip. Thẻ "Dung lượng ảnh & ghi âm" cũng không đặt trên danh sách
  (hạn mức vẫn được kiểm khi tải ảnh lên).
- Dòng **không có ảnh** (Quỹ họ, Bảng vàng…) vẫn có ô bên trái: `IconTile`
  (`src/components/IconTile.tsx`) — icon + tông màu cùng loại với chip của dòng
  (Thu = tải xuống / xanh, Chi = tải lên / đỏ; công đức theo loại).
- Thứ tự trong dòng: **tên → thông tin (nơi chốn, mô tả) → ngày tạo/cập nhật →
  hàng chip căn phải ở dòng cuối cùng.**
- **Danh sách dạng tin** (Thông báo hệ thống, Cập nhật mới, Trợ giúp — và ngăn kéo Thông báo
  là mẫu): `FeedRow` (`src/components/FeedRow.tsx`) — **icon thuần, không khung viền, không
  nền** (màu theo mức độ: `TONE_TEXT`), tiêu đề tối đa 2 dòng, vài ý đầu mỗi ý một dòng cắt
  "…", chip dồn phải ở cuối. Bấm dòng **mở ngăn kéo xem trọn tin** (`AnnouncementPanel`),
  không chuyển trang.
- **Thông tin dài không làm chip.** Tên nghĩa trang, địa chỉ, nơi chôn cất → dòng
  chữ có icon dưới tên (cho xuống dòng, `line-clamp-2`). Chip chỉ cho giá trị
  *ngắn, rời rạc*: loại, trạng thái, số lượng.

### Bố cục một dòng người (Danh bạ dòng họ và Đại gia phả, 12/2026)

Mẫu: `PersonListItem` (`src/pages/clan/People.tsx`), `src/features/community-tree/CommunityPeople.tsx`.

- Hàng trên: ảnh đại diện + khối tên (cao tối thiểu bằng ảnh, canh giữa theo ảnh). Ô chọn và nút thao tác canh ngang
  với ảnh, không trôi theo chiều cao của dòng.
- **Hàng chip luôn là dòng riêng, nằm dưới cùng, dồn phải.** Trên điện thoại giữ **một dòng, cuộn ngang** (ẩn thanh
  cuộn; phần tử đầu `ml-auto` để vẫn dồn phải khi còn chỗ). Không để chip rớt dòng lung tung.
- **Nút thao tác không đè và không ăn chỗ của hàng chip**: máy tính đặt tuyệt đối ở góc trên phải (khối tên chừa
  `pr-*`); điện thoại cho một hàng riêng dưới cùng (hoặc góc trên nếu chỉ có một nút).
- **Tên và quan hệ không cắt "…"** (`break-words`): tên người Việt dài, cắt là mất nghĩa.
- Chip ngày chỉ một cái (ngày tạo); ngày cập nhật nằm trong tooltip.
- Nút phản ứng (vd "Cảm ơn") là **nút tim nhỏ cùng cỡ chip**, nằm chung hàng chip: rỗng = bấm được, đặc = đã bấm,
  kèm số. Vùng chạm nới bằng `after:absolute after:-inset-2`, có `aria-label` và `title` (mẫu: `ThankButton` trong
  `ActivityFeed.tsx`). Không dùng nút chữ to chiếm một hàng.

## Chip (`src/components/Chip.tsx`)

- **Mọi chip đều có icon** và mỗi nhóm một màu — chip có icon xen chip không icon
  trông lệch.
- Tông theo nghĩa: `success` = tốt / hiện hữu / thu; `warning` = cần để ý / cải
  táng; `danger` = có vấn đề / thất lạc / chi; `info`, `teal`, `violet`, `rose`,
  `orange`, `indigo` = phân loại, chọn để các chip cạnh nhau khác màu.
- **Không chỉ dựa vào màu**: luôn có chữ. Chip không bấm được.
- Một nguồn cho cả chip và ô ảnh đại diện (`heritageCategoryStyle.ts`,
  `restingPlaceStyle.ts`) để hai nơi luôn cùng màu, cùng hình.

## Trạng thái

- Đang tải: hộp `rounded-xl border bg-card p-4` + "Đang tải…".
- Trống: `EmptyState` có icon; **hai thông điệp riêng** — "không khớp bộ lọc" (kèm
  gợi ý bỏ bộ lọc) và "chưa có dữ liệu" (kèm gợi ý nút +).

## Phân trang và URL

Danh sách tải đủ rồi cắt trang ở client dùng `useClientPaging`
(`src/hooks/useClientPaging.ts`): số trang nằm trên URL (`?trang=`).

**Bẫy:** hai setter `useUrlState` gọi liền nhau **ghi đè nhau** (react-router đọc
params của lần render, không phải bản mới nhất). Đổi bộ lọc *và* về trang 1 phải
là một lần ghi: `patchAndResetPage({ loai: "story" })`. Đừng viết
`setLoai(x); setPage("")`.

Danh sách **phân trang phía máy chủ** (Đại gia phả: Danh bạ, Bảng hoạt động):

- Hàm trả `{ total, items }`; `total` đếm có chặn trên (vd 2000) để không quét cả lịch sử.
- Ô tìm và bộ lọc phải vào **truy vấn**, không lọc trên trang đang xem.
- Trang vượt số trang (đổi bộ lọc, sửa URL) → tự về trang 1.

Danh sách **máy chủ chỉ trả tối đa N mục** (Thông báo, Hàng chờ xử lý): tải N mục rồi tìm / lọc / chia trang tại chỗ
(`matchText` — không phân biệt dấu); khi còn nhiều hơn N thì ghi rõ "Đang hiện N mục…".

## Ngoại lệ hợp lệ

- Thư viện ảnh / video (Phòng ký ức, Video): lưới thẻ có hình.
- Dòng tin (Bảng tin): thẻ bài viết, phân trang phía máy chủ — chỉ đồng bộ trạng
  thái trống, tải và chọn số bài mỗi trang.
- Sự kiện: giữ `UpcomingEventRow` vì dùng chung với trang Hôm nay; chỉ đồng bộ
  tìm kiếm / ngăn kéo / phân trang.
- Công cụ thao tác (Việc làm, Gộp trùng): không phải danh sách để duyệt.

---

# Ngăn kéo xem / sửa

Bấm một dòng **không chuyển trang**: mở ngăn kéo bên phải.

Dùng `SidePanel size="xl"` cho form cần khung thao tác rộng, như chấm điểm
trên hình nền Bậc thang. Ngăn kéo rộng 70% màn hình từ `lg` và chiếm
trọn chiều ngang trên điện thoại.

## Hai bước: xem rồi mới sửa

1. **Xem** = chính *form sửa* ở chế độ **chỉ đọc** — không dựng một bản "xem nhanh"
   riêng (hai bản sẽ lệch nhau mỗi lần thêm trường). Bật bằng
   `EmbeddedForm.readOnly` (hoặc `readOnly` của form).
   - Toàn bộ ô nằm trong `<fieldset disabled>`; thêm
     `[&_:disabled]:!opacity-100 !cursor-default` để chữ vẫn rõ, không mờ như ô
     bị khoá thông thường.
   - **Nút chỉnh sửa trong thân form ẩn đi** (Gắn người, dấu X gỡ người, Lấy vị trí
     hiện tại, Thêm đoạn, ▲ ▼ ✕): gắn `data-edit-only`, khung chỉ đọc có
     `[&_[data-edit-only]]:hidden`.
   - Thanh nút dính đáy chỉ còn **một nút "Sửa"** (chính), và chỉ hiện với người
     có quyền sửa.
   - **Ô khoá phải ĐỌC như chữ, không như form**: `ReadOnlyFieldset` gắn lớp `read-view`
     (`src/index.css`) — ô nhập/ô chọn/ô nhiều dòng thành chữ thường (bỏ khung, nền, icon,
     mũi tên), nhãn nhỏ màu nhạt ở trên, **dòng trống tự ẩn**, nhóm lựa chọn chỉ hiện giá
     trị đang chọn (radio chưa chọn và nút `aria-pressed="false"` trong `role="group"` bị ẩn —
     nút chọn tự viết phải có `role="group"` + `aria-pressed`). `Label` tự bỏ đuôi
     "(tuỳ chọn)" khi xem (đọc `useReadOnlyView()`). Số tiền: khi xem render `formatVnd`
     (5.000.000 đ) thay cho ô số. Ô chỉ có ích khi nhập (URL ảnh trống…) thì ẩn hẳn khi xem.
   - Bản ghi có **trang chi tiết riêng** (Người, Nơi an nghỉ, Mục di sản) thì ngăn kéo xem
     dùng *chính trang chi tiết* với `embedded={{ id, onClose }}`: bỏ breadcrumb, thông tin lên
     đầu, ảnh/ghi âm xuống cuối, ẩn khối trống và công cụ tải/chụp; link người → mở ngăn kéo
     người đó (`PersonViewLink`). Bấm ảnh mở `ImageLightbox` (z-60, nằm trên ngăn kéo).
2. **Sửa** = bấm "Sửa" thì ngăn kéo **chuyển sang form sửa** (không chuyển route).
   "Hủy" ở form sửa quay về ngăn kéo xem; "Lưu" xong thì đóng.

Xoá nằm **trong form sửa**, không ở từng dòng danh sách.

## Khối dùng chung

Màn mới (nhất là màn quản trị) không tự dựng lại — dùng:

- `ReadOnlyFieldset` (`ui/readonly-fieldset.tsx`): khung bọc các ô, `readOnly` thì khoá
  nhưng giữ chữ rõ và ẩn `data-edit-only`.
- `ViewEditActions` (`ui/view-edit-actions.tsx`): thanh nút dính đáy đúng thứ tự —
  xem `[ Sửa ]`, sửa `[ Xoá ] [ Hủy ] [ Lưu ]`, tạo `[ Hủy ] [ Thêm ]`.
- `IconTile`, `Chip`: ô icon bên trái và chip ở dòng cuối của mỗi dòng danh sách.
- `useClientPaging` + `useSearchBox` (`hooks/useClientPaging.ts`): phân trang và ô tìm
  kiếm có debounce, cả hai nằm trên URL. Đổi từ khoá / bộ lọc thì về trang đầu trong
  một lần ghi URL.

Khuôn một màn quản trị dạng danh sách (Người dùng, Dòng họ, Góp ý, Thông báo, Podcast):
tìm kiếm + phễu (bộ lọc trong ngăn kéo) → danh sách chia vạch có `IconTile` và chip →
`Pagination` → ngăn kéo xem (chỉ đọc) → "Sửa" → form sửa. Thao tác nguy hiểm (khoá, cấp
quyền, đổi trạng thái) là *trường của form sửa* (checkbox / ô chọn), áp dụng khi Lưu —
không phải nút rời trên dòng.

## Cách điều khiển

- Màn có route chi tiết: `?panel=<id>-view|-edit&pid=` qua `PanelLink` — Back đóng
  ngăn kéo, tải lại khôi phục ngăn kéo, Ctrl/Cmd-click vẫn mở route đầy đủ. Thêm
  loại mới = một `PanelId` trong `usePanel.ts` + một nhánh trong `PanelHost.tsx`.
- Màn chỉ có danh sách (Quỹ họ, Bảng vàng, Danh mục địa giới): trạng thái cục bộ
  `{ mode: "new" | "view" | "edit", … }`. Khác biệt đã biết: Back không đóng ngăn
  kéo, tải lại thì đóng.
- `SidePanel`: `guard={false}` cho chế độ xem (không hỏi "bỏ thay đổi").

## Thanh nút dính đáy

- Dùng `FormActions` — trong ngăn kéo nó tự thành `PanelActionBar` dính đáy.
- **Nút co theo nội dung, dồn phải; đệm hai bên bằng lề của nội dung** — mép phải nút chính thẳng hàng với mép phải các ô nhập, kể cả khi ngăn kéo có thanh cuộn (không để nút nhô ra sát thanh cuộn). Không `flex-1` / full-width (đã bỏ — nút
  giãn kín chiều ngang trông thô và khó phân biệt nút chính).
- **Thứ tự: phá huỷ → phụ → chính**, chính ngoài cùng bên phải. Ví dụ đầy đủ:

  `[ Xoá ]  [ Hủy ]  [ Lưu ]`  ·  tạo mới: `[ Hủy ]  [ Lưu ]`  ·  xem: `[ Sửa ]`

- **Chính = nền đặc** (variant mặc định). Đừng để "Lưu" là `outline` — cạnh "Hủy" cũng
  `outline` thì không còn nút nào nổi bật.
- Xoá dùng `variant="destructive-outline"` (xem "Nút xoá dùng đúng một kiểu").
- "Hủy" luôn có ở form tạo / sửa — kể cả form chỉ có Xoá và Lưu.
- **Ngăn kéo xem có nhiều nút** (Người: Xoá · Khoe · QR · Sửa): `DrawerViewActions`
  (`ui/form-actions.tsx`) — cùng thanh dính đáy, thứ tự phá huỷ → phụ → **Sửa (chính, nền đặc)
  ngoài cùng phải**; điện thoại thì các nút **chia đều một hàng** (không rớt dòng). Không đặt
  nút ở đầu ngăn kéo. Trang đầy đủ (không phải ngăn kéo) giữ hàng nút cũ.
- **Vùng an toàn đáy iPhone chỉ chừa MỘT lần** — ở khung `SidePanel`/`FilterDrawer`. Thanh nút
  không cộng `env(safe-area-inset-bottom)` nữa (cộng hai lần = hở một khoảng dưới nút).
- **Lớp phủ toàn màn cao `h-[100dvh]` (`fixed inset-x-0 top-0`), KHÔNG `fixed inset-0` / `top-0 bottom-0`**: trên Safari
  iOS khung `inset-0` cao bằng khung nhìn lớn nhất, thanh công cụ dưới của Safari che mất đáy (thanh nút, nội dung
  cuối). Trang ngoài dòng họ (không có thanh tab) chừa `pb-[env(safe-area-inset-bottom)]` ở khung trang.
- Nội dung ngăn kéo tự dựng (không qua `<form>`) mà muốn thanh nút dính đáy: khung bọc phải là
  cột flex giãn hết (`flex flex-1 flex-col`), nếu không `mt-auto` không đẩy thanh xuống đáy.

## Độ rộng ngăn kéo

Điện thoại: full chiều ngang · `sm`: 32rem (`size="md"`) hoặc 40rem (`size="lg"`) ·
**desktop (`lg`+): 45% chiều rộng màn hình**, không hẹp hơn cỡ `sm` tương ứng
(`lg:w-[max(32rem,45vw)]`). Form dài (tạo dòng họ, sổ gia phả) cần chỗ nên đừng
đặt cỡ cố định ở nơi gọi.

## Trường trong ngăn kéo hẹp (~32rem)

- Trường dài mỗi trường **một hàng riêng** (Mục đích, Ngày, Tên…). Chỉ ghép hai
  cột khi cả hai trường đều ngắn (Số tiền + Quỹ).
- Ghi chú dùng `Textarea` (tự giãn theo nội dung, tối thiểu 3 dòng, tối đa 10
  dòng rồi cuộn trong ô) — không dùng ô một dòng `Input`. Nhớ có `placeholder`.
- Ô ngày, toạ độ… đều phải có icon (quy ước icon ở đầu tài liệu).

---

# Điện thoại trước: khuôn dùng lại

Chốt qua đợt rà giao diện điện thoại (2026-11). Màn mới làm theo đây trước khi nghĩ cách khác.

## Nút "Tuỳ chọn" luôn là icon trong ô

**Một ô tìm + ngăn Tuỳ chọn** là đầu trang chuẩn của mọi màn danh sách, kể cả Thông báo, Bảng hoạt động, Hàng chờ:
một ô duy nhất, không có hàng nút hay bộ lọc hiện sẵn bên cạnh.

- **Làm mới nằm TRONG ô**, và **chỉ ở đó**: không thêm nút Làm mới ở header trang, trong ngăn kéo hay ở "Thao tác
  nhanh". Màn không có ô tìm thì dựa vào "Tải lại dữ liệu" ở menu đầu app.
- **Thứ tự cố định: Làm mới → Tuỳ chọn** (Tuỳ chọn luôn sát mép phải). Nút xoá lựa chọn, nếu có, đứng trước cả hai.
- Cỡ nút trong ô `h-8 w-8`, không viền, không nền (`RefreshButton compact` +
  `h-8 w-8 border-0 bg-transparent text-muted-foreground shadow-none hover:bg-muted`); hai nút thì ô chừa
  `pr-[4.75rem]`.
- Ô tìm ở Tổng quan nhận nút qua `OverviewSearch rightSlot`.

- Màn có ô tìm kiếm: icon thanh trượt (`IconSliders`) nằm **trong** ô (`CollapsibleFilters` +
  `SearchInput rightSlot={toggle}`). Không còn biến thể nút chữ "Tuỳ chọn" đứng cạnh ô.
- Màn mà ô đầu trang là **ô chọn** (Cây: chọn người trung tâm, trang Chia sẻ cây):
  `FilterableSelect rightSlot={…}` — icon Tuỳ chọn (và Làm mới nếu có) nằm trong ô, chừa
  `pr-*` đủ chỗ.
- Màn không có ô tìm (Lịch âm dương, Ảnh ghép chi tiết): nút viền `IconSliders` + chữ
  "Tuỳ chọn", đặt cuối hàng (`ml-auto`), mở `FilterDrawer`.
- Danh sách phân trang **phía máy chủ** (Nhật ký, Podcast) vẫn có ô tìm: lọc trong truy vấn
  (`or(... .ilike ...)`, bỏ ký tự `, ( ) * % \` của cú pháp PostgREST trước khi ghép), từ khoá
  nằm trên URL (`?q=`), đổi từ khoá thì về trang 1 trong **một** lần ghi URL (`useUrlPatch`).

## Cái gì vào ngăn kéo Tuỳ chọn

Đầu trang trên điện thoại chỉ giữ: ô tìm/ô chọn chính + **một** thao tác hay dùng nhất (vd Sắp
xếp ở Ảnh ghép). Mọi thứ khác vào ngăn kéo Tuỳ chọn, chia mục có tiêu đề (`text-base
font-medium`), mục quản trị cách bằng `border-t pt-4`:

- Cách xem (Danh sách / Thẻ / Lưới / Lịch / Puzzle…) — **`ViewModeSelect`** (ô chọn có nhãn "Cách xem", đứng đầu
  ngăn kéo). Không để nhóm nút cách xem cạnh ô tìm hay nhóm nút trong ngăn kéo.
- Bộ lọc, thứ tự, khoảng thời gian.
- Thao tác trên cả danh sách (vd "Đánh dấu tất cả đã đọc"). **Không** đặt nút Làm mới ở đây.
- **Thao tác phụ**: Xuất PDF, Xuất sổ, Chia sẻ, Sửa/Hoàn tất/Xoá của một bức ảnh ghép… — nút
  `outline` full chiều ngang, `justify-start`, có icon; Xoá dùng `destructive-outline`.
- Nút từng rớt dòng trên điện thoại thì đưa vào ngăn kéo **chỉ trên điện thoại**
  (`useMediaQuery("(min-width: 640px)")`), máy tính giữ ngoài hàng.

`FilterDrawer` vẽ qua portal ra `<body>` (giống `SidePanel`), chừa vùng an toàn trên/dưới và
khoá cuộn trang sau. Vẽ tại chỗ trong trang có `transform` thì `position: fixed` lệch → hở phía
trên.

## Thêm mới: nút "+" nổi, form vào ngăn kéo

- Thêm = `Fab` (nút "+" nổi). Không nút "Thêm" ở header, không form mở sẵn trên trang.
- Vị trí: cách mép trên thanh tab dưới 1rem — `BottomTabBar` khai báo chiều cao qua `--tabbar-h`; màn không có
  thanh tab thì nút chỉ cách đáy 1rem. **Cuộn xuống thì ẩn, cuộn lên thì hiện** (`useHideOnScroll`, chỉ điện thoại;
  nhóm nút đang mở thì luôn hiện) — `Fab`/`FabGroup` đã có sẵn, màn mới không tự làm lại.
- Một việc có nhiều cách làm (Mời thành viên: bằng link / bằng email) → **một** ngăn kéo,
  trên cùng là `SegmentedControl` chia tab, mỗi tab một form có thanh nút dính đáy riêng.
  Component vốn là thẻ (`InviteLinkCard`) thêm chế độ `bare` (bỏ khung thẻ, nút qua
  `FormActions`) để dùng trong ngăn kéo.

## Link chia sẻ: Sao chép đi kèm Mở

Chỗ nào có nút sao chép một link công khai thì đặt cạnh nó `OpenLinkButton`
(`src/components/OpenLinkButton.tsx`, mở tab mới) để người dùng xem trước thứ mình sắp gửi. Không thêm khi link chỉ
có hiệu lực sau lúc bấm sao chép (chưa xuất bản), khi link là tệp (`.ics`), hay khi đang đứng ngay trên trang đó.

Trang chia sẻ chỉ xem **dùng lại đúng component của app** (cùng hook dữ liệu, vd `useCommunityTree`), không dựng một
bản hiển thị riêng — bản riêng sẽ lệch.

## Thêm hàng loạt từ file

Mẫu: `ImportFilePanel` (Đại gia phả).

1. Ngăn kéo: giải thích ngắn → nút tải file mẫu → vùng chọn file `FileDropzone`.
2. **Không hiện ô `<input type="file">` của trình duyệt** (chữ tiếng Anh, khó bấm): mở bằng nút của vùng chọn.
3. Xem trước ngay: sẽ thêm bao nhiêu, bỏ qua bao nhiêu và vì sao, lỗi từng dòng, cảnh báo trùng, hạn mức còn lại.
4. Nút xác nhận ghi rõ số lượng ("Thêm 12 người"), khoá khi chưa đủ điều kiện.
5. Máy chủ kiểm lại toàn bộ và ghi trong **một giao dịch** (lỗi thì không ghi gì); có chế độ chạy thử (`dry run`).

## Ô chọn: từ 5 lựa chọn thì có ô gõ để lọc

**Khi nào dùng**

| Trường hợp | Dùng |
|---|---|
| 2–4 lựa chọn cố định, chỉ cần chữ | ô chọn thường (`OptionSelect`) hoặc hàng có dấu tích |
| **Từ 5 lựa chọn** (tính cả dòng "Tất cả" hay dòng bỏ chọn) | ô chọn có lọc (`FilterableSelect`) |
| Danh sách động có thể dài: người, chi, quỹ, dòng họ, tỉnh, xã | ô chọn có lọc, kể cả khi lúc này còn ít mục |
| Mục cần hình, ảnh hoặc dòng giải thích | `RichSelect` (từ 5 mục tự có ô lọc) |
| Danh sách rất lớn, tìm trên máy chủ | `FilterableSelect` với `onQueryChange` |

- Nhóm nút tròn hay nút rời có từ 5 mục cũng đổi sang ô chọn có lọc.
- Không dùng `<select>` trần cho danh sách dài, không tự dựng ô tìm riêng ở từng màn.

**Ô và danh sách**
- Ô đóng trông y như ô chọn thường: cùng chiều cao, bo góc, mũi tên chừa lề phải.
- Mở ra: ô lọc nằm trên cùng, có icon kính lúp, con trỏ đặt sẵn; chữ gợi ý "Gõ để tìm (không cần dấu)".
- Lọc **không phân biệt dấu**, tìm cả tên và dòng mô tả. Không có gì khớp thì hiện "Không có kết quả khớp."
- Mục gọn; tên ở trên, phụ đề ở dưới; người thì có ảnh. Dấu tích ở mục đang chọn.
- Đường kẻ từ cột chữ, chừa lề phải. Rê chuột, focus theo bảng "Trạng thái của mục trong danh sách".
- Danh sách vẽ nổi qua portal: không bị ngăn kéo, thẻ cắt; tự mở lên trên khi dưới hết chỗ; dài thì cuộn bên trong, không hiện thanh cuộn.
- Bàn phím: ↑ ↓ để đi, Enter chọn, Esc hoặc bấm ra ngoài để đóng.
- Chọn là áp dụng ngay, đóng danh sách; không có nút xác nhận phụ.

**Khai báo**
- Ô bắt buộc: `required`, danh sách không có dòng rỗng (`emptyLabel` chỉ là chữ khi chưa chọn).
- Luôn có nhãn: `id` cho `<Label htmlFor>`, hoặc `aria-label`. Trong form dùng `variant="row"` để thành hàng như các ô khác.
- Trong hộp thoại thì truyền `withinDialog` để focus không thoát ra ngoài.
- Khi xem (`read-view`) ô chọn hiện như chữ thường.
- App Lịch và Nghi Lễ **chưa có** component này; gặp ô từ 5 mục thì làm một bản trong `packages/ui` rồi dùng chung.

## Tab trang: hàng tab gạch chân, không khung (nội dung dùng trọn bề rộng)

Mọi mục có nhiều tab (Lịch, Đóng góp, Ảnh & ký ức, Di sản & mộ phần, Quỹ & công đức, Dữ liệu,
Chia sẻ & xuất, Bản đồ & dòng thời gian, Cài đặt dòng họ; Thông báo ↔ Có gì mới; Chính sách ↔
Điều khoản) dùng MỘT kiểu, không tự vẽ:

- **Bố cục (`TabFrame`, `ui/underline-tabs.tsx`)**: KHÔNG khung, KHÔNG viền, KHÔNG nền, KHÔNG đệm ngang
  (trước đây là khung viền `bg-card/40` đệm `p-3 sm:p-4`, ăn mất bề rộng trên điện thoại). Hàng tab ở
  ĐẦU, nội dung của tab ngay dưới (`role="tabpanel"`, chỉ cách hàng tab `pt-3`); thẻ / danh sách trong
  tab tự có viền riêng nếu cần.
- **Hàng tab (`UnderlineTabs`)**: chữ `text-sm font-medium`, cao `min-h-12`; tab đang chọn chữ màu
  chủ đạo + đậm + gạch chân 3px; tab còn lại `text-foreground/70` (không mờ quá). Trong khung thì
  thêm `className={TAB_BAR_IN_FRAME}` (không nền, không viền khung, không đệm ngang — chỉ còn đường kẻ dưới). Cuộn ngang khi hẹp,
  ẩn thanh cuộn, `overflow-y-hidden` (không lệch 1px gây thanh cuộn dọc). Bàn phím: ← → Home End.
- **Tab theo gì**: mục gộp trong dòng họ → `?muc=<tab>` (`ClanHub`, khai báo ở `lib/clanHubs.ts`;
  KHÔNG dùng `?tab=` vì Di sản đã dùng). Các trang rời nhau nhưng chung một mục menu → tab theo
  địa chỉ (`RouteTabs`, `components/RouteTabs.tsx`).
- **Trang nhúng trong tab** tự bỏ tiêu đề + breadcrumb (`useHubEmbedded`), vẫn giữ mô tả và hàng nút.
  Bộ lọc dạng hàng tab của trang nhúng (vd loại liên kết ở Trung tâm chia sẻ) đổi thành ô chọn, để
  không có hai hàng tab chồng nhau.
- **Một tab = một kết quả tìm kiếm** ("Mục › Tab"); tên cũ của tab (`aliases`) vẫn tìm ra; trang
  "Tất cả tính năng" lọc theo cả tên tab.
- **Không dùng** `SegmentedControl`; đổi cách xem dùng `Select`.

## Tab nhanh / nút lọc: một hàng, cuộn ngang

Nhóm tab/nút lọc nhanh (Việc cần làm…) **không xuống dòng**: `flex overflow-x-auto`, nút
`shrink-0 whitespace-nowrap`, ẩn thanh cuộn, tràn sát mép màn (`-mx-4 px-4`) để thấy còn tab phía
sau; bấm tab thì `scrollIntoView` tab đó. Từ `sm` cho xuống dòng như cũ.

## Thẻ dài: chia nhóm, mỗi nhóm một thẻ thu gọn được

- Một thẻ gom nhiều nhóm ô (Thông tin dòng họ: cơ bản + cho sổ + hiển thị) → tách mỗi nhóm một thẻ
  có tiêu đề và mô tả riêng.
- `Card` tự có nút thu gọn/mở rộng **chỉ khi `CardContent`/`CardFooter` là con TRỰC TIẾP** của nó.
  Bọc `<form>` bên trong thẻ là mất nút thu gọn → đặt `<form>` **ngoài** các thẻ; mỗi thẻ có nút
  Lưu riêng (`type="submit"`, cùng lưu cả form).

## Thông báo nội tuyến: dùng `Callout`

Mọi ghi chú, cảnh báo, kết quả, lỗi nằm trong trang/form dùng **một** component `Callout`
(`src/components/ui/callout.tsx`) — không tự dựng `rounded border bg-muted/…` hay `border-amber-…`.

| Tông | Dùng khi |
|---|---|
| `note` (mặc định) | giải thích thêm, trung tính (vd. "Ngày tốt chỉ để tham khảo") |
| `info` | thông tin cần chú ý |
| `success` | đã xong / kết quả tốt |
| `warning` | hành động có hệ quả, bản nháp chưa lưu |
| `danger` | lỗi |

- Nền chỉ nhuộm nhẹ, chữ luôn là màu chữ chính (đọc được trên nền tối); màu tông ở viền + icon.
- Có `title` và `action` (nút bên phải) cho trường hợp "Có bản nháp chưa lưu — [Khôi phục] [Bỏ]".
- `Alert` (kết quả/lỗi của một thao tác, có `role="alert"`) chỉ là vỏ mỏng trên `Callout`:
  `variant` = `default` (info) / `success` / `warning` / `destructive`.
- Khối **dữ liệu** có viền màu (tổng công đức, sự kiện trong ngày) không phải thông báo, không dùng Callout.

## Form thêm / sửa một thực thể: một bộ ô dùng chung

- Thêm và sửa dùng **cùng** một component ô nhập: `PersonFormFields` (người), `ClanFormGroups`
  (dòng họ), `PersonCoreFields` (phần lõi của Thêm con / cha mẹ / vợ chồng). Trang chỉ lo nạp dữ
  liệu, nút Lưu và phần riêng của nó (ảnh, dòng thời gian, Con chung với ai…) qua prop/slot.
- Dữ liệu form gom thành **một object** `values` + `onChange(patch)`, kèm hàm `…ToColumns` dùng
  chung cho tạo và sửa — không rải 15 `useState`.
- Tối đa **3 card** `FormGroup` mỗi form: Thông tin chính (luôn mở, nhãn Bắt buộc) → các nhóm
  Tuỳ chọn (thu gọn sẵn; tự mở nếu đã có dữ liệu). Thu gọn bằng chevron đơn như `CardHeader`.
- Chú thích đặt **dưới nhãn, trước ô** (không dưới ô — dễ đọc nhầm là của ô kế tiếp).
  Placeholder là **hướng dẫn** ("Vd: …"), không ghi "(tuỳ chọn)" — nhãn nhóm đã nói điều đó.

## Ô chọn trong form: không dùng dải nút tab

- Chọn một trong vài mục loại trừ nhau (cách thêm, vai trò, loại giao dịch, lịch dương/âm):
  `OptionSelect` (`ui/select.tsx`). **Không dùng dãy nút dạng tab (`SegmentedControl`) nữa** — chọn chế độ, cách xem, kiểu mời… đều dùng `Select`.
- Mục cần hình hoặc lời giải thích (Con chung với ai, Viền avatar, năm/tháng trên lịch):
  `RichSelect` (`ui/rich-select.tsx`) — ô cao `h-12` như `Input`, danh sách có hình + mô tả,
  từ 5 mục tự có ô lọc không dấu.

## Ngày: `DatePicker`, không `<input type="date">`

`<input type="date">` / `datetime-local` gốc hiện lịch theo ngôn ngữ máy (tiếng Anh) và lệch style.
Dùng `DatePicker` / `DateTimePicker` (`ui/date-picker.tsx`): gõ `ngày/tháng/năm` hoặc bấm vào ô để
mở lịch tiếng Việt; giá trị vẫn là `yyyy-mm-dd`. Ngày sinh/mất của người dùng `CalendarDateInput`.

## Hub "Tất cả tính năng": một nguồn dữ liệu, một chỗ vẽ

Hub có HAI nơi hiện: trang `/clans/:id/menu` (`ClanMenu`) và ngăn kéo "Tính năng" mở từ nút lưới ở
thanh đầu trang (`FeaturesButton`, `?panel=features`) để chuyển tính năng mà không rời trang. Hai nơi
**không** tự vẽ gì cả:

- **Mục nào hiện / badge / quyền**: `navModel` → `useNavSections` → `useHubGroups`. Thêm một tính năng
  = thêm vào `navModel`, cả hai nơi tự có.
- **Cách vẽ** (ô lọc, tiêu đề nhóm, lưới ô, tô sáng trang đang mở): `HubView` (`variant="page"` lưới 2/3/4
  cột, `variant="panel"` 3 cột ô gọn, chừa đệm dưới). Đổi kiểu ô = sửa `HubView`.
- Nơi dùng chỉ thêm phần riêng: trang hub thêm nhóm Hệ thống (`extraGroups`), ngăn kéo truyền
  `onSelect` để THAY history entry khi chuyển trang.

## Lối tắt quản trị: ở hub, không ở Cài đặt

Lối tắt tới trang khác (Sổ gia phả, Thành viên, Nhật ký, Xuất QR, Xuất/nhập dữ liệu) là mục của
nhóm "Công cụ & Quản trị" trong `buildSections` (`src/lib/navModel.tsx`). Hub "Tính năng" **và**
tìm kiếm toàn cục cùng đọc nguồn này nên thêm một chỗ là có cả hai. Mục trỏ tới một thẻ trong
trang dùng neo (`/settings#xuat-du-lieu`) — trang đích tự cuộn tới `id` khi có `hash`.

## Tìm kiếm toàn cục

Ô tìm phải có con trỏ và bàn phím **ngay khi bấm** nút Tìm kiếm: `autoFocus` trên ô (React gọi
focus lúc gắn ô, vẫn trong cú chạm). iOS Safari chỉ mở bàn phím khi `focus()` chạy trong thao tác
của người dùng — `setTimeout(focus)` không ăn.

## Vị trí cuộn khi quay lại: chỉ `ScrollManager`

- Không trang nào tự lưu/khôi phục vị trí cuộn. `ScrollManager` (một lần trong router) lo hết:
  PUSH → lên đầu, POP (Back, vuốt quay lại) → về đúng chỗ, REPLACE (lọc/tìm) → đứng yên,
  mở/đóng ngăn kéo → đứng yên.
- Khoá theo `history.state.idx` (mục đầu tiên của tab cũng có), lưu cả sessionStorage để iOS
  nạp lại trang nền vẫn khôi phục được. **Một** bộ nghe `scroll` cho cả app, ghi vào mục đang hiện
  — đừng gắn bộ nghe theo từng trang (sự kiện cuộn của trang mới tới lúc bộ nghe trang cũ còn
  gắn → vị trí cũ bị ghi thành 0).
- Đổi bộ lọc/trang phải dùng `replace: true` (`useUrlState`/`useUrlPatch` đã làm), nếu không mỗi
  lần gõ là một mục lịch sử và vuốt quay lại không về trang trước.

---

# Cỡ ô nhập, nút, ô nhiều dòng và form

## Cỡ ô nhập và nút

- Mặc định `Input` / `Select` / `Button` cao 48px (`h-12`). Màn quản trị, cài đặt
  và các form dày thông tin dùng **ô nhập `h-10` và nút `size="sm"` (cũng
  `h-10`)** để chữ, ô và nút cùng một hàng thẳng nhau.
- **Cùng một hàng thì cùng chiều cao**: ô chọn + nút "Dùng mẫu", ô URL + nút QR/
  Thu hồi/Xoá, ô nhập + nút "Thêm". Nút icon trong hàng đó là `h-10 w-10`.
- Ô nhập giữ cỡ chữ `text-base` — **không** hạ xuống `text-sm`: iOS Safari tự
  phóng to trang khi bấm vào ô có chữ dưới 16px.
- Ô chọn đi cùng nút trên một hàng: ô co giãn (`w-full flex-1`), nút `shrink-0`,
  để tên mục dài không bị cắt.

## Ô nhiều dòng (`Textarea`)

Mặc định tự giãn theo nội dung: **tối thiểu 3 dòng, tối đa 10 dòng rồi cuộn trong
ô** (`maxRows`, mặc định 10; `rows` đặt sàn). Không `resize-y` đi kèm (xung đột với
tự giãn). `autoResize={false}` trả lại ô cố định kéo tay.

## Form thêm mới và sửa phải giống nhau

Tạo và sửa cùng một thứ thì **cùng một bộ ô, một nguồn code**, không hai bản rồi
lệch dần. Ví dụ dòng họ: `ClanFormFields` (tên, mô tả, viền avatar, chế độ hiển
thị, người xem công khai, cách hiển thị) + `BookMetaFields` (thông tin biên soạn)
+ `BookTextsSection` (lời nói đầu, phả ký, ngoại phả, phụ khảo). Dùng ở form Tạo
(ngăn kéo / `/clans/new`), trang Thông tin & Sổ gia phả và Cài đặt dòng họ.

- Phần dùng chung nhận giá trị và `onChange` (điều khiển từ ngoài); nơi gọi lo việc
  lưu. Phần nhúng trong form khác **không được lồng thêm `<form>`**.
- Tính năng cần dữ liệu đã tồn tại (vd AI soạn cần `clanId`) thì ẩn ở form tạo và
  nói rõ "dùng được sau khi tạo".
- Phần lưu phụ (thông tin sổ) lỗi không được làm hỏng việc chính: dòng họ vẫn tạo,
  hiện toast lỗi nói rõ và chỉ cách nhập lại.

## Thẻ công cụ: gộp các thẻ chỉ có một nút

Các thẻ chỉ gồm tiêu đề + mô tả + **một nút** (Thành viên, Nhật ký, Xuất QR, Xuất
CSV…) gộp thành **một thẻ "Quản lý & công cụ"**: mỗi dòng là tiêu đề đậm, mô tả
xám, nút bên phải (xuống dưới trên điện thoại), các dòng chia vạch. Thẻ có nhiều
hơn một thao tác hoặc có nội dung riêng (Link chia sẻ, Giới hạn, form) thì giữ
thẻ riêng.

Danh sách có hàng thao tác lặp lại (Link chia sẻ): mỗi mục **hai dòng** — dòng
trạng thái, dòng URL kèm nút icon (chép nằm trong ô); hành động của dòng là nút
icon `h-10 w-10` có `title` + `aria-label`.

---

# Sổ gia phả PDF

Cuốn sổ (`src/lib/pdf/ClanBookPdf.tsx` + `bookSections.tsx`) dựng bằng
`@react-pdf/renderer` ngay trên trình duyệt. Bố cục theo "bộ gia phả hoàn chỉnh":
**Tựa → Mục lục → Phàm lệ → Giới thiệu dòng họ → Lời nói đầu → Phả ký (kèm số
liệu) → Phả hệ → Phả đồ → Danh bạ → Dâu/rể → Ngoại phả (+ ngày giỗ, cưới gả) →
Bảng vàng → Mộ phần → Di sản → Phụ khảo.** Văn bản tự soạn lưu ở
`clan_book_texts` (xem `docs/` và migration `clan_book_texts`, `clan_book_meta`).

## Xem chi tiết nội dung để đọc: dạng bài báo (`components/Article`)

Trang/ngăn kéo XEM của thứ có nội dung để đọc — Di sản, Mộ phần, Sổ tay, Hướng dẫn, Thông báo, Cập nhật mới — trình
bày như một bài báo, **không** chia thành các thẻ:

- Thứ tự: chuyên mục (`ArticleHeader` `kicker`, chữ hoa nhỏ) → tít serif → sapo (`deck`) → dòng thông tin (`meta`,
  cách nhau bởi `·`, có "Cập nhật dd/mm/yyyy") → ảnh lớn (`ArticleFigure`, bấm để phóng to) → thân bài.
- Thân bài: `ArticleSection` (tít mục serif màu chính) + `ArticleProse` (17px, giãn dòng 2rem, căn đều hai bên). Hiện đầy đủ —
  không gập/mở từng đoạn, không "Xem thêm". Từ 3 mục trở lên thì có `ArticleToc` ("Trong bài này").
- Dữ kiện dạng nhãn–giá trị (địa chỉ, năm xây, hướng…) gom vào **một** `ArticleFactBox` (vạch màu bên trái), không
  rải thành từng dòng trong thẻ. Đừng lặp cùng dữ kiện ở dòng thông tin.
- Danh sách người: `ArticleList` (dòng có gạch phân cách, không viền từng ô). Nguồn/ghi chú cuối bài: `ArticleFooter`.
- Công cụ sửa (thêm ảnh, ghi âm, cải táng, đặt nhắc) nằm ở cuối bài dưới tít mục riêng, form mở ra trong khung viền
  mảnh — chỉ người có quyền thấy. Thanh nút Xoá → … → Sửa vẫn dính đáy ngăn kéo như mọi ngăn kéo XEM.
- Ngăn kéo xem một tin: tên ngăn kéo là loại ("Thông báo", "Cập nhật mới"), tít tin nằm trong bài — không lặp hai lần.
- Tít mục có số đếm: `ArticleSection aside={n}` → "Người liên quan (1)", cùng màu/cỡ với tít (không chữ nhỏ xám).
- Số đếm trên tab / nút chọn ("Hôm nay (1)", "7 ngày (1)") cũng viết `(n)` cùng màu chữ của tab — không viên tròn màu
  riêng. Viên tròn đặc chỉ dành cho số CHƯA ĐỌC / cần xử lý (chuông, menu, số bộ lọc đang áp dụng).
- **Mở bài = ngăn kéo.** Bấm một bài ở danh sách (Bảng tin, Sổ tay, Di sản, Mộ phần, Hướng dẫn, Thông báo, Cập nhật
  mới) mở ngăn kéo đọc (`board-view`, `custom-view`, `heritage-view`, `grave-view`, `?bai=` ở Hướng dẫn) qua
  `PanelLink`. Route chi tiết (`/board/:id`, `/so-tay/:id`, `/docs/:slug`, `/share/:token`…) **giữ nguyên** cho link
  chia sẻ / mở tab mới — cùng một component, nhận `embedded={{ id, onClose }}` khi nằm trong ngăn kéo.
- **Nút thao tác của bài ở đáy, không ở đầu trang.** Ngăn kéo: `DrawerViewActions`; trang đầy đủ: `ArticleActionBar`
  (dính ngay trên thanh tab, `safeArea` cho trang không có thanh tab). Không dùng menu ba chấm hay hàng icon trên tít.
- Trang chia sẻ công khai (QR di sản / mộ phần) và `/announcements/:id` dùng cùng khuôn, để người nhận link thấy giống
  hệt trong app.

## Trang và mục lục

- Mọi trang (trừ bìa) có **số trang giữa chân trang** (`PageNumber`).
- **Mục lục** liệt kê đúng các trang sẽ có, đúng thứ tự và đúng tiêu đề trang, mỗi
  dòng: số La Mã · tên · dòng chấm · số trang, bấm nhảy tới mục. Điều kiện hiện từng
  mục (`tocItems`) phải khớp điều kiện dựng trang đó.
- Số trang lấy bằng **dựng hai lượt** (`bookPages.tsx`): lượt một để tiêu đề từng mục
  ghi số trang vào `pageRegistry`, lượt hai in vào mục lục (trang mục lục không đổi
  cỡ nên không lệch). Hệ quả: xuất sổ chậm gần gấp đôi.
- Tiêu đề mục dùng `SectionTitle` (có `id` để mục lục nhảy tới).

## Kiểu chữ

- Cỡ chữ thân bài 12 (đoạn văn), 11 (bảng, phàm lệ), 10–10,5 (kỷ sự, dữ kiện).
  Thẻ nhỏ giữ 8,5.
- **Chỉ mục đánh số "1.", "2)", "II.", "PHẦN …" luôn in đậm** (`parseNumbered`):
  dòng ngắn đậm cả dòng, dòng dài chỉ đậm phần số. Bỏ ký hiệu markdown (`#`, `**`).
- Đoạn văn, Phàm lệ và chữ trong thẻ **căn đều hai bên (justify)**.

## Phả hệ

Theo **ĐỜI**: dải đời (nền rượu vang, bo `5`, ghi "N người") → tiêu đề nhóm "Con của
…" (nền vàng nhạt) → mỗi người một thẻ nền kem nhạt bo nhẹ: số thứ tự trong vòng
tròn vàng, tên đậm + giới tính, dòng tự/hiệu/thuỵ, dữ kiện có nhãn (Sinh – mất,
Giỗ ÂL, Mộ), dòng **Con: trưởng …; thứ 2 …**, vợ/chồng nền kem đậm, kỷ sự nền xám be
có vạch vàng. Mỗi loại thông tin một sắc nền để phân biệt.

- Người **quá nhiều vợ/con** (khối cao hơn một trang — `estHeight > 440`) được phép
  ngắt trang; còn lại khối "dải đời + nhóm + người đầu" không ngắt (tránh dải mồ côi
  cuối trang). Mỗi hàng vợ/chồng không bị cắt ngang.

## Bảng (chuẩn: bảng "Theo đời")

`DataTable`: khung viền rượu vang **bo nhẹ** (`borderRadius: 5`, `overflow: hidden`),
hàng tiêu đề tô nền `divider`, kẻ ngang giữa các hàng, kẻ dọc giữa các cột, số căn
giữa, hàng "Tổng" ở cuối nếu là bảng số liệu, chú thích đơn vị ("đơn vị: người").
Mọi bảng (Giới thiệu, Theo đời/chi, Ngày giỗ, Cưới gả) dùng chung. Bảng dài chia
thành **khối 24 hàng** (`ChunkedTable`), mỗi khối đủ khung + tiêu đề, để khung không
bị cắt giữa trang.

## Thẻ lưới (Danh bạ, Dâu/rể, Mộ phần, Di sản)

- **Mọi thẻ trong sổ cùng chiều cao** = thẻ cao nhất (ước lượng từ nội dung). Lưới
  3 cột; danh bạ tối đa **6 thẻ/trang** (cao ≤ 288pt).
- Để không thẻ nào kéo cả lưới cao theo: **rút gọn nội dung** — danh sách vợ/con dài
  thành "A, B và N người khác" (`fitCardModel`), tiểu sử cắt ở 200 ký tự, thẻ Mộ
  phần/Di sản cắt tiêu đề 44, tóm tắt 90, nội dung 110, liên quan 80 ký tự (`clip`).
  Ước lượng số dòng phải **dư** (dòng 8,5pt cao ~12,4pt; ~23–27 ký tự/dòng) — thiếu
  thì chữ tràn khỏi thẻ.
- Thẻ danh bạ/dâu rể: **khung gỗ** giống thẻ trên cây — viền gỗ sẫm 3,5pt, đường chỉ
  vàng bên trong, bốn góc vàng (`CardFrameDeco`).
- Thẻ chưa có ảnh dùng **ảnh mặc định cùng cỡ ảnh thật** (`CoverPlaceholder`: bia mộ có
  vạch chữ khắc, mái đình). Không dùng chữ thập cho mộ phần.
- QR ở bìa nền **trong suốt** (`makeQrDataUrl(url, "#00000000")`) cho khớp nền giấy.

## Bẫy của react-pdf (đã dính, đừng lặp lại)

| Bẫy | Triệu chứng | Cách tránh |
|-----|-------------|------------|
| Phần tử `fixed` dùng `bottom` | Trang có khối `wrap={false}` chạm mép trang → "unsupported number: -1.5e22" | Đặt số trang bằng `top` tính từ cỡ trang (`PageNumber pageHeight`) |
| Khối `wrap={false}` cao hơn một trang | Chữ vẽ chồng lên nhau | Cho phép ngắt trang khi ước lượng quá cao |
| `wrap={false}` lồng trong `View` bọc ngoài | Tiêu đề đè lên khung | Bỏ khối bọc trung gian, dùng `Fragment` có `key` |
| `Text render` + font tuỳ chỉnh | Chữ không hiện | Tiêu đề là `Text` thường; số trang lấy từ `Text render` vô hình riêng |
| Dải tô nền bị tách khi ngắt trang | Dải trơ cuối trang, chữ sang trang sau | Gom dải + tiêu đề nhóm + hàng đầu vào một khối không ngắt |
| `minPresenceAhead` | Không đủ tin cậy để giữ tiêu đề đi cùng nội dung | Dùng khối `wrap={false}` |
| Số trang mục lục | `Text render` không tham chiếu được trang khác | Dựng hai lượt, thu số trang vào `pageRegistry` |

Kiểm bố cục: dựng sổ bằng vitest trong Node (đặt `setPdfAssets` trỏ tới `public/`,
lấy dữ liệu bằng `adminClient`), mở bằng PyMuPDF hoặc xem ảnh trang. Thử cả **ca
cực đoan** (một người 20+ vợ, 20 con; thẻ có chữ rất dài) — lỗi bố cục chỉ lộ ở đó.

---

# Kiểm tự động

```bash
npx vitest run src/test/ui/conventions.test.ts
```

Hai phép kiểm quét mã nguồn: lưới thiếu cột nền, và ngày thô lọt ra giao diện.
Khác script icon (chỉ liệt kê), hai phép này **chặn CI** — vì cả hai lỗi đều
từng ra tới tay người dùng rồi mới có người báo.

## Control dùng chung: một loại, một dáng (12/2026)
Người dùng chủ yếu là người lớn tuổi, không rành công nghệ: **cùng một việc chọn thì phải trông giống nhau ở mọi form**, không đổi kiểu theo từng màn.
- **Giới tính** → luôn dùng `GenderRadioGroup` (`components/GenderRadioGroup.tsx`): nhãn + hai nút tròn Nam / Nữ trên MỘT hàng. Không dùng nút dạng tab
  (`SegmentedControl`) cho lựa chọn này. Chỗ quá hẹp (dòng nhập nhiều người) dùng `showLabel={false}`, vẫn là nút tròn.
- **Chọn lịch Dương / Âm** (`CalendarDateInput`) cũng là nút tròn một hàng, cùng kiểu với Giới tính; ngày sinh chỉ dương lịch (`allowLunar={false}`).
- Ô chọn từ danh sách dài (năm Can Chi…) dùng `RichSelect` có ô lọc không dấu, cao bằng các ô nhập, rộng hết bề ngang.

### Chọn file để nhập dữ liệu

Dùng `FileDropzone` (`src/components/FileDropzone.tsx`) cho các luồng nhập
Excel/CSV, GEDCOM, gói .gpvn và Đại gia phả. **Cả phần thân là vùng kéo thả**: một nút lớn viền nét đứt, rộng hết cột,
cao tối thiểu `min-h-40`, có `IconUpload` + nhãn + hướng dẫn và các đuôi được chấp nhận; bấm, chạm, Enter hoặc Space để chọn,
đổi màu khi kéo file qua. **Không đặt nút nào khác trong phần thân cạnh vùng này** — "Tải file mẫu", "Thêm N người"… nằm ở vùng
hành động (`CardFooter` / `PanelActionBar`). Các nút này `size="sm"`; nút chính màu đỏ (variant mặc định) — "Tải file mẫu" là nút đỏ khi
chưa chọn file, lùi về `outline` khi đã có nút "Nhập". Khi chọn thành công, hiện tên đầy đủ có thể xuống dòng, dung lượng và loại theo đuôi file.
Mỗi lần nhận một file. Kiểm tra đuôi không phân biệt hoa thường cho cả hai
cách chọn. Hiện lỗi ngay dưới vùng chọn bằng `Callout tone="danger"` và giữ
file hợp lệ đã chọn trước đó. Khoá vùng chọn khi luồng đang đọc hoặc nhập.
Màn nhập sở hữu file đã chọn và tiếp tục đọc, kiểm tra nội dung, xem trước
và nhập theo luồng hiện có.

## Đầu trang Tổng quan
Thứ tự: tiêu đề → **mô tả dòng họ, nối liền các dòng họ liên kết (có link)** → ô tìm và lối tắt → các thẻ.
- Lối tắt là các ô đều nhau trên MỘT hàng (icon trên, chữ dưới), không dùng dãy nút rời dễ rớt hàng.
- Lời nhắc bước tiếp theo: một dòng bấm được nền đỏ nhạt + nút × tách cột; màn rộng nằm đầu cột phụ.
- Nhắc ngày giỗ trên máy nằm TRONG thẻ "Theo dõi sự kiện", không làm thẻ riêng.

## Viền
Thẻ, ô nhập, ô chọn và nút viền dùng CÙNG một màu viền: `--input` luôn bằng `--border` (cả sáng và tối).

## Giao diện mới (12/2026)

- Dùng `soft` cho nền nhấn nhẹ, `warn` cho cảnh báo, `ok` cho thành công và `del` cho lỗi. `soft` pha từ màu chủ đạo và nền thẻ để theo chủ đề. `--ke` là màu viền với độ đục 65%.
- Thẻ dùng `rounded-xl` (18 px), ô nhập và điều khiển dùng `rounded-md` hoặc `rounded-lg` (14 px), chi tiết nhỏ dùng `rounded-sm` (8 px). Ngăn kéo dùng `rounded-sheet` (28 px) khi triển khai. Nút viên thuốc làm ở giai đoạn 1.
- Các cỡ `xs`, `sm`, `base`, `lg`, `xl`, `2xl` lần lượt là 13, 15, 17, 19, 21, 24 px dưới 1024 px và 13, 14, 15, 17, 19, 24 px từ 1024 px. Thân trang dùng `base`. Hình xuất và cảnh vẽ dùng cỡ cố định.
- Trong danh sách nhóm, đường kẻ mảnh bắt đầu từ cột chữ. Bỏ đường kẻ sau dòng cuối.

## Trang có tab

- Tiêu đề và phụ đề trang giữ NGUYÊN ở mọi tab, hiện cả trên điện thoại (không `max-sm:hidden`), để đổi tab không làm khung nhảy. Hướng dẫn riêng của một tab đặt bên trong nội dung tab.

---

# Thẻ và trang Tổng quan

- **Hành động của thẻ là liên kết chữ** (`CARD_TEXT_ACTION` trong `SectionCard.tsx`), không phải nút lớn: rê chuột đổi nền như nút, không gạch chân. Đặt ở `footer` của thẻ, không để trôi trong thân hay ở đầu thẻ.
- **Thẻ thu gọn được phải có `description`** nói bên trong có gì (chỉ hiện khi đóng, tối đa 2 dòng). Mũi tên canh theo mép trên.
- **Xếp theo hàng cùng ý nghĩa** (`.home-row` trong `index.css`), thẻ cùng hàng cao bằng nhau, `footer` dính đáy. Thẻ cần bề rộng (Dòng thời gian, Thao tác nhanh) đứng một hàng. Không dùng cột kiểu CSS `columns`: hở và lộn xộn.
- **Phần chính là việc của dòng họ** (giỗ, sự kiện, theo dõi); thứ phụ (tin mới, đố vui, lịch ngày) vào cột phụ trên màn rộng, về lại phần chính trên màn hẹp.
- **Lịch ngày** dùng một kiểu tờ lịch gọn (`calendar/DayCard.tsx`) ở cả cột phụ và trang Lịch.

# Cột phụ và hướng dẫn trang

## Khung cột phụ

- Chỉ hiện từ `HOME_SIDE_QUERY` (1500px). Rộng 328px, từ 1656px là 368px, thu gọn còn 48px.
- `ClanLayout` chừa chỗ theo thuộc tính `data-home-side="open" | "closed"` trên cột, và nới khung trang (`homeWide`) cho các trang có cột. **Thêm cột cho trang mới phải thêm tên đường dẫn vào `homeWide`**, nếu không sẽ hở khoảng trống cạnh cột.
- Đầu cột cao 65px cho thẳng đường kẻ với thanh trên; thu gọn bằng nút "–"; nhớ lựa chọn trong `localStorage`; ẩn khi ngăn kéo `?panel=` đang mở; `print-hide`.
- Ẩn thanh cuộn của cột. Nút nổi (`Fab`) phải né `--home-side-w`, không đè lên cột.
- Trong cột không lồng khung và đường kẻ cho từng mục: phân nhóm bằng khoảng cách và chữ đậm.

## Hướng dẫn trang (`PageGuide`)

Đang có ở Cây gia phả, Danh bạ, Dữ liệu. Màn rộng là cột mở sẵn; màn hẹp là liên kết chữ "Xem hướng dẫn" (không icon) nối ngay sau câu mô tả dưới tiêu đề, mở bảng trượt từ dưới. **Không thêm nút riêng** cạnh tiêu đề: liên kết này thay cho liên kết video mặc định (`PageHeader` prop `helpLink`), video nằm bên trong.

Thêm cho trang mới:

1. `src/lib/pageGuide.ts`: thêm trang vào `pageGuides` và `pageGuideIntro`; mỗi tab có `summary` + `tasks`, thêm `article` / `video` nếu có. Việc cần quyền thì lọc qua `GuideOptions`.
2. Ở trang: `helpLink={<PageGuide page=… tab={tab đang xem} tabs={các tab người dùng thấy} options={…} />}`.
3. Thêm đường dẫn vào `homeWide` trong `ClanLayout`.
4. Sửa test `src/test/components/pageGuide.dom.test.tsx`, chạy `npm run i18n:extract`.

## Cách viết lời hướng dẫn

Viết cho người lớn tuổi, ít rành công nghệ. Giới thiệu trang dùng để làm gì, rồi mô tả ngắn từng mục và hướng dẫn từng việc.

- Gọi người đọc là “bạn”. Dùng từ đời thường như “người phụ trách”, “khung viết”, “khung chọn” và “ô tìm có hình kính lúp”. Khi nhắc tới nhãn trên màn hình, chép đúng chữ đang hiện.
- Đánh số từng bước. Mỗi bước nói một việc, chỉ rõ chỗ bấm và giải thích ngắn kết quả khi cần. Đặt các lựa chọn dưới bước đó bằng danh sách gạch đầu dòng. Nói riêng cách dùng chuột và cách chạm khi thao tác khác nhau.
- Giải thích trạng thái theo cách phần mềm xử lý. Ví dụ, góp ý “Chờ xem” vẫn sửa hoặc xoá được. Khi người phụ trách đã đổi trạng thái, quyền sửa và xoá của người gửi hết.
- Chỉ đúng dấu X, nút “Đóng” hoặc nút huỷ đang có. Nói rõ cách tiếp tục nếu lỡ mở khung hoặc gõ nhầm. Nếu đóng làm mất phần đang viết, chỉ cách giữ lại khi màn hình hỏi xác nhận.
- Với thao tác ghi ngay như lưu, gửi, xoá, gộp hoặc nhập dữ liệu, nói rõ điều sẽ xảy ra trước khi người dùng bấm. Chỉ nhắc đến khôi phục khi mã có lối khôi phục và nêu đúng phần có thể lấy lại.
- Hiển thị lời hướng dẫn từ 16 px, dòng thoáng. Đặt nhãn trong dấu “…” ở chuỗi dịch. Component hiển thị các nhãn này bằng chữ đậm, nền nhạt. Chuỗi dịch chỉ chứa chữ.
- Đối chiếu nhãn, biểu tượng, vị trí, quyền và kết quả với mã. Khi đổi nút hoặc đường đi, sửa hướng dẫn trong cùng thay đổi. Trước khi phát hành, làm theo từng bước trên điện thoại thật.

# Điện thoại: lỗi đã gặp

- Nút chữ dài (vd kèm ngày âm) phải cho xuống dòng: `h-auto max-w-full whitespace-normal`.
- Danh sách dài không giới hạn (dòng họ liên kết) phải cắt bớt và có nút "+n"; tên dài dùng `truncate`.
- Không để hai lối vào cùng một thứ: nút "Tính năng" trên thanh đầu ẩn ở trang dòng họ vì thanh tab dưới đã có.
