# Kế hoạch thêm cột hướng dẫn cho Dòng Họ Việt

## 1. Mục tiêu và nguyên tắc

Giúp người mới biết màn này dùng để làm gì và tìm được những nút dễ bỏ sót. Mỗi mục mở đầu bằng một câu ngắn, theo sau là hai hoặc ba việc hay làm. Dùng đúng chữ trên nút, gọi tên biểu tượng nếu nút chỉ có hình và chỉ dẫn theo thứ tự bấm. Dùng chữ dễ đọc, nút có chữ “Hướng dẫn”, vùng bấm rộng và độ tương phản đủ rõ. Khi cần giải thích thêm, mở bài hoặc video sẵn có. Chỉ hiện lời chỉ dẫn mà người đang xem có quyền thực hiện.

## 2. Thiết kế chung

| Chỗ đang có | Cách dùng lại |
|---|---|
| `src/pages/clan/Dashboard.tsx:103,251,256,286,675` | Dùng lại mẫu ghi nhớ thu gọn, thanh mở lại, tiêu đề và vùng cuộn của “Dành cho bạn”. Tổng quan giữ nội dung riêng. Hiện nó chỉ xuất hiện khi đủ rộng, có nội dung và URL không mở `panel`. |
| `src/hooks/useMediaQuery.ts:33`, `src/components/ClanLayout.tsx:175,219` | Mốc hiện tại 1.500 px. Layout chừa menu trái 288 px ở desktop và chừa bên phải qua biến CSS. Cột hiện tại rộng 328 px, lên 368 px từ 1.656 px, thu còn 48 px. Dùng chung quy tắc chừa chỗ cho một cột phải, tính cả `--ai-dock-w`. |
| `src/components/SidePanel.tsx:118,124,139,147,249` | Khi hướng dẫn mở theo yêu cầu trên màn hẹp hoặc màn toàn ngang, dùng ngăn kéo sẵn có. Ngăn có portal, lớp phủ z-50, cuộn riêng, xử lý Escape và trả tiêu điểm. Cột ghim là `aside` có tên, không bẫy tiêu điểm. |
| `src/components/PageHeader.tsx:77`, `src/components/PageHelpVideo.tsx:16`, `src/components/HelpButton.tsx:24` | Dùng bộ mở video hiện có và tra cứu bài theo ngữ cảnh. Bố trí một chỗ hiện mỗi liên kết. Nếu đầu trang đã có video phù hợp, cột dẫn người xem đến chỗ đó hoặc chuyển chính nút video vào cột; màn hẹp vẫn tìm được cùng video. |

- Mở cột ghim từ **1.500 CSS px** và khi phần chính còn ít nhất **800 px** sau menu, cột và phần chừa cho khung AI, tính cả khoảng đệm thực tế. Điểm 800 px là đề xuất cần thử với bảng dài. Dưới ngưỡng, đặt nút “Hướng dẫn” gần tiêu đề/tab. Ngăn kéo mở khi bấm, trên điện thoại dùng bề ngang khả dụng. Giữ vị trí đọc, bộ lọc và tab khi đóng.
- Cây 2D, Cây 3D, Quạt, Bậc thang có khung vẽ, Bản đồ và cây công khai giữ toàn bề ngang mặc định. Dùng nút “Hướng dẫn” mở ngăn theo yêu cầu. Thư mục có thể ghim ở màn rộng sau khi thử với tên dài và nhiều cấp thụt lề. Ẩn hướng dẫn khỏi bản in, ảnh xuất và khi vào toàn màn hình. Khi đổi kích thước, giữ tâm/mức phóng nếu công cụ hỗ trợ; tránh tự đưa người dùng về toàn cảnh.
- Nhớ mở/thu gọn theo trình duyệt và nhóm màn (Cây, Danh bạ, Dữ liệu), dùng khóa phiên bản riêng, không chứa ID người/dòng họ. Mở mặc định ở màn ưu tiên đủ rộng, thu gọn mặc định ở màn mức vừa. Màn hẹp luôn chờ bấm. Khi đổi tab chỉ đổi nội dung, giữ lựa chọn; khi thiếu chỗ hoặc gặp hộp thoại, tạm ẩn và khôi phục theo lựa chọn đã lưu. Trình duyệt chặn lưu trữ vẫn dùng được trong phiên.
- Ưu tiên ngăn thao tác: `?panel=` (hồ sơ, thêm/sửa, gộp), Tuỳ chọn cây, chi tiết bản đồ, video, tìm kiếm và thông báo xác nhận. Với drawer quản lý qua URL dùng tín hiệu sẵn có; với drawer/dialog giữ state tại trang, dùng trạng thái mở từ chủ sở hữu hoặc đăng ký vòng đời trong cơ chế panel. Tránh chỉ dò URL. Không tự mở một ngăn trợ giúp lên trên biểu mẫu. Khi chọn liên kết mở video từ ngăn hướng dẫn, đóng ngăn trước và trả tiêu điểm hợp lý khi video đóng.

## 3. Rà soát màn hình

Đường dẫn trong hai bảng đầu tính từ `/clans/:clanId`. Dấu “—” là màn không có tab riêng; chế độ, bộ lọc và các ngăn thao tác được ghi ở ô tương ứng. Tên tệp rút gọn trong từng nhóm thuộc thư mục ghi ở tiêu đề. “Cao” là đáng có hướng dẫn theo màn/tab, cả khi nơi hiện phù hợp là nút mở theo yêu cầu. “Vừa” có thể bắt đầu bằng bài/help ngắn; “Thấp” ưu tiên lời nhắc ngay cạnh thao tác; “Không” dùng giao diện hiện tại.

### Dòng họ · màn độc lập và tab lồng · `src/pages/clan/`

| Màn hình | Tab | Chức năng ẩn khó thấy trong mã | Cần cột phụ | Lý do |
|---|---|---|---|---|
| Tổng quan · index | — | Tuỳ chỉnh trang chủ, liên kết dòng họ, cài đặt và nhóm thao tác nhanh (`Dashboard`) | Không | Đã có “Dành cho bạn” và nội dung nhập môn. |
| Cây · `tree` | Cây 2D | Tìm người làm trung tâm; Toàn cảnh; PNG phần đang xem/SVG cả cây; thẻ người mở menu hồ sơ, nhánh và quan hệ (`Tree:1834,2174,2391`) | Cao | Nhiều nút hình và menu ẩn. |
| Cây | Cây 3D | “Cách xem” thu gọn; chuột trái xoay, chuột phải kéo, R toàn cảnh, thẻ mở menu (`src/components/Tree3DView.tsx:1135`) | Cao | Tận dụng chỉ dẫn có sẵn trong khung. |
| Cây | Thư mục | Mũi tên mở nhánh; Mở rộng tất cả có giới hạn đời; mỗi hàng có “Xem riêng nhánh này trở xuống” (`src/components/TreeFolderView.tsx:357,642,723`) | Cao | Dễ tưởng chỉ là danh sách tên. |
| Cây | Quạt | Bấm ô đổi người làm tâm; hướng và số đời nằm trong Tuỳ chọn (`Tree:1975`, `src/components/tree/TreeOptionsPanel.tsx:114`) | Cao | Chức năng đổi tâm khó đoán. |
| Cây | Bậc thang | Chọn bên nội/ngoại theo đời, Tuỳ chọn và Hiện hướng dẫn (`Tree:1955,1977`, `BacThang:330,866`) | Cao | Dùng hướng dẫn tích hợp; tab dành cho thành viên. |
| Danh bạ · `people` | Danh sách | Tuỳ chọn đổi Danh sách/Thẻ, lọc chi/đời, sắp xếp; nút thêm có Excel/GEDCOM; chọn nhiều hiện đổi chi, đặt nơi ở; từng hàng có quan hệ, sao chép và mời góp khi đủ điều kiện (`People:477,592,660,1211`) | Cao | Các nút thay đổi theo quyền và lựa chọn. |
| Danh bạ | Quan hệ | Báo cáo theo người, Xuất PDF kèm quạt tổ tiên hoặc con cháu (`Relations:236–327`) | Cao | Dễ bỏ sót PDF và trang kèm. |
| Danh bạ | Bậc thang | Ngăn Tuỳ chọn và hướng dẫn có thể thu gọn (`BacThang:330,379,866`) | Cao | Giữ cùng lời dẫn với Cây khi thao tác trùng. |
| Danh bạ | Xưng hô | Chọn A/B, Đổi chỗ, Cách gọi khác (`Kinship:128–195,351–364`) | Vừa | Cần nói rõ chiều A gọi B. |
| Hồ sơ · `people/:personId` | — | Theo dõi, Quan hệ và dòng dõi, Đề xuất sửa, ảnh phóng lớn (`PersonDetail:238,289,508,610`) | Vừa | Dùng chung chỉ dẫn khi mở hồ sơ trong ngăn. |
| Thêm / sửa hồ sơ · `people/new`, `people/:personId/edit` | — | Trường ngày âm và quan hệ trong biểu mẫu; sửa có bản nháp, có thể bỏ bản nháp (`NewPerson`, `EditPerson:275`) | Thấp | Nhắc tại trường và dùng bài/video thêm sửa. |
| Thêm con / cha mẹ / vợ chồng · `people/:personId/add-child`, `add-parent`, `add-spouse` | Người mới / Chọn người đã có | Đổi cách nhập để nối hồ sơ có sẵn (`AddChild:199`, `AddParent:194`, `AddSpouse:177`) | Vừa | Giúp tránh tạo người trùng ngay trong form. |
| `people?panel=merge-persons` | Gộp người trùng | Đề xuất cặp, Giữ lại/Gộp vào, bảng so sánh xung đột (`Merge:131,208,456`) | Cao | Giải thích trong ngăn gộp trước xác nhận. |
| Cấp quyền · `members` | — | Mời bằng link/email; chỉnh vai trò, gắn “Tự xưng là” và xác nhận (`Members:184,197,584,605`) | Cao | Vai trò và gắn danh tính dễ nhầm. |
| `relations` | Quan hệ / Bậc thang | Hai tab cùng báo cáo và bậc thang như Danh bạ (`Relations:57,79`) | Cao | Dùng lại chỉ dẫn tương ứng, vẫn kiểm tra cách vào trực tiếp. |
| `kinship` | — | Đổi chỗ và cách gọi vùng miền (`Kinship:162,302,364`) | Vừa | Dùng lại nội dung tab Xưng hô. |
| `bac-thang` | — | Tuỳ chọn và Hiện hướng dẫn (`BacThang:379,866`) | Vừa | Đã có cách xem tại chỗ. |
| `my-lineage` | — | Đường trực hệ chỉ xem, chọn đường tổ tiên (`MyLineage`) | Vừa | Dẫn bài “Đường trực hệ” và video sẵn có. |
| `timeline/clan`, `timeline/p/:personId` | — | Tuỳ chọn đổi kiểu xem; chỉnh mốc ở màn dòng họ hoặc cá nhân (`TimelineDetail:198–216`) | Vừa | Giải thích phạm vi mốc và chế độ xem. |
| `memory-room/:roomId` | — | Thêm ảnh và xem ảnh trong phòng (`MemoryRoom`) | Vừa | Chỉ dẫn đóng góp ảnh dùng chung bài phòng ký ức. |
| `mosaics/:mosaicId` | Chế độ ảnh/lưới | Tuỳ chọn bức ảnh; Thêm mảnh của tôi bằng avatar, tệp hoặc link (`MosaicDetail:249,305,361,520`) | Vừa | Mảnh ghép là khái niệm mới. |
| `graves/new`, `graves/:graveId/edit` | — | Trường nơi an nghỉ thay đổi theo loại; đính kèm ảnh (`RestingPlaceForm`) | Thấp | Đặt giải thích tại các trường. |
| `graves/:graveId` | — | Nhắc tảo mộ/chạp họ và thao tác trên ảnh (`RestingPlaceDetail:331,545`) | Vừa | Mục nhắc có thể bị bỏ qua. |
| `heritage/new`, `heritage/:itemId/edit` | — | Sắp lại các đoạn nội dung bằng nút Lên/Xuống (`HeritageForm:470–502`) | Thấp | Dùng chữ ngay cạnh nút. |
| `heritage/:itemId` | — | Ảnh, ghi âm, video và liên kết ngoài (`HeritageDetail:335,455,561`) | Vừa | Giúp chọn cách bổ sung tư liệu. |
| `thiep/new`, `thiep/:cardId/edit` | — | Mẫu lời theo người nhận/giọng; tải ảnh, sao chép và chia sẻ (`TetCardEditor:125–139,289–325`) | Vừa | Hướng dẫn cạnh khung xem trước. |
| `thiep/khoe/new` | — | Chọn mẫu, xem trước và đặt thời hạn (`KhoeCardEditor:372,417,610`) | Vừa | Nêu thời hạn ở nơi chọn. |
| `contributions/:contribId` | — | Xử lý đề xuất theo trạng thái và quyền duyệt (`ContributionDetail`) | Vừa | Ưu tiên giải thích cạnh nút duyệt. |
| `inlaws` | Đã liên kết / Đang chờ | Xem đề nghị chờ, mở chi tiết và chép link mời (`Inlaws:180,230,615`) | Vừa | Dẫn bài liên kết thông gia. |
| `inlaws/new` | Các bước | Loại liên kết, chọn người và hai cách đề nghị Gửi mã mời/Tìm dòng họ công khai (`InlawsNew:232,309,415`) | Vừa | Giải thích ngay ở bước chọn cách gửi. |
| `board` | Bộ lọc loại | Duyệt bài theo quyền; lọc loại bài (`Board:120,165`) | Vừa | Dẫn bài Bảng tin. |
| `board/new`, `board/:postId/edit` | — | Form bài viết dùng chung, thông tin theo loại bài (`BoardPostNew`, `BoardPostEdit`) | Thấp | Nhắc theo trường. |
| `board/:postId` | — | Người liên quan và nút gửi bình luận (`BoardPostDetail:173,347–398`) | Thấp | Nút nằm sát nội dung. |
| `board/moderation` | — | Xử lý bài chờ duyệt (`BoardModeration`) | Thấp | Màn có mục đích đơn nhất. |
| `ket-noi-ai` | — | Cấu hình qua thành phần kết nối nhúng (`AiConnect`) | Thấp | Ưu tiên chỉ dẫn có sẵn tại bước thiết lập. |
| `do-vui` | — | Luồng câu hỏi và kết quả (`Quiz`) | Không | Tự dẫn qua từng câu. |
| `menu` | — | Tìm kiếm và đổi ngôn ngữ trong nhóm Hệ thống (`ClanMenu:34–46`) | Không | Đây đã là trang dẫn đường. |

### Dòng họ · toàn bộ 23 mục của ClanHub

`ClanHub.tsx:36–61,72–96` gắn màn vào mục theo `?muc=` và quyền, với nhãn từ `src/lib/clanHubs.ts:95–436`. Thiệp là màn một mục, không hiện hàng tab.

| Màn hình | Tab | Chức năng ẩn khó thấy trong mã | Cần cột phụ | Lý do |
|---|---|---|---|---|
| `events` | Sự kiện | Tuỳ chọn Danh sách/Lưới/Lịch; khoảng thời gian; bấm sự kiện mở chi tiết; Thêm sự kiện mở ngăn (`Events:297,311,492,781`) | Vừa | Nối bài Sự kiện và nhắc giỗ. |
| `events` | Lịch âm dương | Đổi giữa Lịch ngày, Lịch tháng và Đổi ngày, chọn tháng/năm, ngày có sự kiện và “Vì sao là ngày tốt?” (`GoodDays:288,588–731,1152`) | Vừa | Chỉ cách đọc thông tin theo ngày. |
| `thiep` | Danh sách thiệp | Lọc loại thiệp, sao chép link, sửa và gỡ/xoá theo loại (`TetCardList:351–411`) | Vừa | Thiệp chúc và thiệp giới thiệu dùng khác nhau. |
| `dong-gop` | Câu chuyện và ảnh | Lọc theo trạng thái, loại, người góp và đã đưa vào gia phả; nút thêm có Hỏi ông bà/Mời người thân góp (`Memories:262,293–330,406–416`) | Cao | Quy trình nhận, duyệt và đưa vào hồ sơ dễ nhầm. |
| `dong-gop` | Đề xuất sửa | Lọc chờ duyệt/đã duyệt/từ chối/cần thêm, mở chi tiết (`Contributions:76,175`) | Vừa | Phân biệt đề xuất sửa với câu chuyện. |
| `memory-room` | Phòng ký ức | Sắp xếp theo tên hoặc cập nhật, mở ngăn tạo/sửa (`MemoryRooms:163,228`) | Vừa | Dẫn bài Phòng ký ức & Ảnh ghép. |
| `memory-room` | Ảnh ghép | Tạo/mở bức ảnh rồi thêm từng mảnh ở màn chi tiết (`Mosaics`, `MosaicDetail:361`) | Vừa | Lời dẫn nên đưa tới đúng bước thêm mảnh. |
| `heritage` | Di sản | Lọc loại và thêm mục theo quyền (`Heritage:129,185,236`) | Vừa | Dẫn bài Di sản, Quỹ họ, Bảng vàng. |
| `heritage` | Mộ phần | Tra nơi an nghỉ theo loại, mở chi tiết để xem vị trí và nhắc tảo mộ (`RestingPlaces`, `RestingPlaceDetail:331`) | Vừa | Phân biệt hồ sơ mộ và danh mục cơ sở. |
| `heritage` | Cơ sở an táng | Quản lý cơ sở/nghĩa trang qua ngăn (`Cemeteries:109,210`) | Thấp | Bài mộ phần dùng chung đủ cho luồng phụ. |
| `fund` | Quỹ họ | Tuỳ chọn lọc thu/chi, ngăn giao dịch (`ClanFund:183,202,282,533`) | Vừa | Nói rõ cách xem từng loại giao dịch. |
| `fund` | Bảng vàng | Lọc loại ghi nhận và ngăn thêm/sửa (`HonorBook:171,190,218`) | Vừa | Phân biệt ghi công và ghi thu chi. |
| `du-lieu` | Cần bổ sung | Thiếu cha/mẹ, thiếu năm sinh/mất, nhánh nghi sót, thiếu ảnh/âm lịch; chọn và loại khỏi danh sách (`Todo:49–61,448,497`) | Cao | Phân biệt ẩn việc với sửa hồ sơ. |
| `du-lieu` | Thống kê & kiểm tra | Bảng tổng hợp đời người và kiểm tra dữ liệu (`DataCheck:117–143`) | Vừa | Nêu cách đọc các nhóm số liệu. |
| `du-lieu` | Nhập / xuất | Tải mẫu, kiểm tra, tải lỗi, xem trước; GEDCOM/gói Gia Phả Việt và xuất CSV theo quyền (`DataTransfer:25–76`, `Import:183–289`, `ImportGedcom:45–52`) | Cao | Chọn đúng tệp và xem trước khi ghi. |
| `du-lieu` | Nhật ký | Lọc đối tượng/hành động; xem chi tiết và Khôi phục khi được phép (`Audit:132–160,291,313`) | Cao | Hành động khôi phục nằm trong từng dòng. |
| `chia-se` | Liên kết & QR | Lọc loại/trạng thái; mở mã QR, sao chép link và quản lý thời hạn (`ShareHub:256–308,392–415,441`) | Cao | Giúp hiểu link nào dùng để mời hoặc xem. |
| `chia-se` | QR cá nhân | Lọc tên/chi/đời; chọn người mới hiện Xuất PDF; bốn thẻ A6 trên một trang A4 (`QrExport:170,187–275,294`) | Vừa | Có lời hướng dẫn trong trang và bài QR. |
| `map` | Bản đồ | Tuỳ chọn tìm tỉnh, đổi lớp, loại trừ người đã mất; bấm tỉnh mở danh sách; có số liệu thiếu vị trí (`MapStats:311–386,491,536`) | Cao | Cần hướng dẫn theo yêu cầu để giữ bản đồ rộng. |
| `map` | Dòng thời gian | Sắp tên hoặc số mốc; mở ngăn thêm dòng thời gian riêng (`TimelineList:213,307`) | Vừa | Giúp tìm dòng của cả họ hoặc một người. |
| `settings` | Chung | Các thẻ thu gọn cho hiển thị, chủ đề, giới hạn và quyền xem trang chia sẻ (`Settings:150,182,242,350`) | Vừa | Điều hướng tới đúng thẻ theo việc cần làm. |
| `settings` | Sổ gia phả | Thông tin dòng họ và thiết lập xuất sổ; hộp Xuất sổ PDF có bìa, sơ đồ, thứ tự danh bạ (`BookInfo`, `Tree:2774–3033`) | Cao | Có nhiều lựa chọn in; dùng bài sẵn. |
| `settings` | Chi (nhánh) | Tuỳ chọn sắp xếp, ngăn thêm/sửa chi (`Branches:177,193,274`) | Vừa | Giải thích liên hệ với bộ lọc Danh bạ. |

### Trang chia sẻ, xem trước và Đại gia phả

Hai gốc `/share/:token` và `/xem/clans/:clanId` cùng dùng `src/pages/site/ClanSiteRoot.tsx:137–201`; đường dẫn con tại `src/lib/siteSections.ts:82–98`. Chỉ dẫn tôn trọng mục được công bố và quyền đóng góp. Nút tìm kiếm của khung site có Ctrl/⌘+K (`SiteSearch:114–145`); lời nhắc dùng ở khung chung.

| Màn hình | Tab | Chức năng ẩn khó thấy trong mã | Cần cột phụ | Lý do |
|---|---|---|---|---|
| Trang chủ công khai · index | — | Các mục bật theo cấu hình, Xem lịch/Xem tất cả, bản đồ và bảng vàng (`SiteHome:311–495`) | Không | Có liên kết ngay từng khối. |
| `cay` | Cây 2D | Ô chọn người làm trung tâm, Tuỳ chọn cây, menu Xem hồ sơ / Xem nhánh người này trên cây khi có quyền (`src/components/share/ShareTree.tsx:977–1085`) | Vừa | Chỉ hướng dẫn các nút có trong bản xem. |
| `cay` | Cây 3D | Tuỳ chọn cây và Cách xem của khung 3D; mở rộng nhánh khi có thể (`ShareTree:1060`, `Tree3DView:1135`) | Vừa | Dùng cách xem tích hợp. |
| `cay` | Quạt | Tuỳ chọn chuyển hướng quạt và đổi số đời (`ShareTree:1085–1104`) | Vừa | Điều khiển nằm sau biểu tượng. |
| `cay` | Bậc thang | Thanh chọn người chung ẩn khi vào tab; menu Quan hệ và dòng dõi có thể mở tab cho người đang xem (`ShareTree:994,1048–1057`) | Vừa | Giải thích điểm vào theo ngữ cảnh. |
| `nguoi/:personId` | — | Bấm xem ảnh lớn; quan hệ, dấu mốc, ký ức và tư liệu liên quan (`SitePerson:65,297–397`) | Thấp | Đã có phân mục và cột thông tin hồ sơ. |
| `bang-tin` | Lọc loại bài | Ghim, lọc và phân trang (`SiteBoard:84,159,207`) | Thấp | Bộ lọc đã nằm trên trang. |
| `bang-tin/:postId` | — | Cột “Đọc tiếp” (`SitePost:204`) | Không | Giữ không gian cho bài và bài liên quan. |
| `su-kien`, `su-kien/:ref` | Danh sách / chi tiết | Danh sách mở chi tiết trong ngăn, đường dẫn riêng dùng chung nội dung (`SiteEvents:99`, `SiteEventItem`, `SiteEventView`) | Thấp | Tập trung vào lịch và địa điểm. |
| `dong-thoi-gian` | — | Dòng thời gian công khai dạng trình bày (`SiteTimeline`) | Không | Mục đích và thứ tự đọc đã rõ. |
| `di-san` | Lọc loại | Lọc và mở tư liệu (`SiteHeritage:31`) | Thấp | Bộ lọc tại chỗ. |
| `di-san/:itemId` | — | Ghi âm, video, xem ảnh lớn và cột “Di sản khác” (`SiteHeritageView:34–60`, `SiteHeritageOthers:29`) | Không | Dùng vùng đọc tiếp sẵn có. |
| `mo-phan` | Lọc loại | Lọc loại nơi an nghỉ và mở chi tiết (`SiteGraves:26,62,71`) | Thấp | Các nút đi cùng danh sách. |
| `mo-phan/:restingPlaceId` | — | Thông tin nơi an nghỉ và cột “Nơi an nghỉ khác” (`SiteGraveItem`, `SiteGraveView`, `SiteGravesOthers:26`) | Không | Ưu tiên nội dung chỉ đường. |
| `bang-vang` | Lọc loại | Bấm ghi nhận để xem chi tiết (`SiteHonor:88–103`) | Thấp | Nút đã gắn từng mục. |
| `cung-gop` | Cùng góp / Hỏi & trả lời | Tab hỏi chỉ hiện khi có câu hỏi; link `?q=` mở đúng câu; bài góp qua duyệt (`SiteContribute:21–28,59–101`) | Vừa | Trang đã giải thích cách góp, chỉ bổ sung lời nhắc theo tab nếu cần. |
| `/khoe/:token/*` | — | Thiệp giới thiệu trong khung trang chia sẻ (`src/pages/KhoeCard.tsx`) | Không | Nội dung được thiết kế như thiệp. |
| `/dai-gia-pha` | Cây cộng đồng | Chọn/bỏ người đang xem, mở các ngăn của cây; có cổng nhập môn (`src/features/community-tree/CommunityTreePage.tsx:491–552`) | Vừa | Giữ vùng cây rộng và dùng luồng nhập môn. |
| `/dai-gia-pha/bat-dau` | Các bước | Luồng nhập môn chuyên biệt (`CommunityOnboardingPage.tsx`) | Không | Đã dẫn người dùng theo bước. |
| `/xem/dai-gia-pha/*` | Index / `cay` / `nguoi/:personId` | Cây chỉ xem và hồ sơ qua tuyến riêng (`CommunityShareRoot.tsx:79–86`) | Vừa ở cây, thấp ở hồ sơ | Dùng lời dẫn chỉ đọc. |

### Trang nền tảng · `src/pages/`

| Màn hình | Tab | Chức năng ẩn khó thấy trong mã | Cần cột phụ | Lý do |
|---|---|---|---|---|
| `/login` | — | Quét mã QR trong hộp riêng (`Login:316`) | Thấp | Có video đăng nhập và chỗ giải thích cạnh nút. |
| `/signup`, `/forgot-password`, `/reset-password` | — | Đăng ký, gửi email đặt lại, đặt mật khẩu mới (`Signup`, `ForgotPassword`, `ResetPassword`) | Không | Các biểu mẫu ngắn. |
| `/join/:token`, `/inlaws/confirm/:token` | — | Trạng thái lời mời và bước xác nhận (`JoinClan`, `InlawsConfirm`) | Không | Giải thích ở trạng thái hiện tại. |
| `/ket-noi-ai/cap-quyen` | — | Chọn phạm vi/dòng họ trước khi cấp quyền (`ConnectAiAuthorize:253`) | Không | Tập trung vào quyết định cấp quyền. |
| `/clans` | Nhóm dữ liệu / Danh sách, Lưới | Làm mới, lọc theo nhóm/hiển thị/quy mô, đổi kiểu xem và sắp xếp (`Clans:350–471`) | Vừa | Có nhiều bộ lọc nhưng thao tác chính vẫn rõ. |
| `/clans/new` | — | Biểu mẫu tạo dòng họ (`NewClan`) | Thấp | Đã có bài và video tạo dòng họ. |
| `/account` | — | Các thiết lập tài khoản và thông báo (`Account`) | Thấp | Đặt giải thích tại từng thiết lập. |
| `/announcements`, `/changelog` | Thông báo / Có gì mới | Lọc mức độ hoặc lọc cập nhật (`Announcements:131–166`, `Changelog:93–102`) | Thấp | Điều hướng và bộ lọc đã có tên. |
| `/announcements/:id` | — | Trang bài thông báo (`AnnouncementDetail`) | Không | Dành chỗ cho bài đọc. |
| `/so-tay` | Bộ lọc | Chủ đề, vùng, dấu độ tin cậy (`Customs:107,120,233`) | Thấp | Giải thích cạnh bộ lọc. |
| `/so-tay/:entryId`, `/xem/so-tay/:entryId` | — | Tóm lược, câu hỏi thường gặp, bài liên quan (`CustomsDetail:225–258`) | Không | Bài tự giải thích và đã có đường đọc tiếp. |
| `/podcast` | — | Tuỳ chọn thứ tự (`Podcast:86–98`) | Thấp | Nhắc tại bộ lọc hoặc trình phát. |
| `/gop-y` | Bộ lọc | Ngăn chi tiết, lọc trạng thái và loại (`MyFeedback:172,236–273`) | Thấp | Dùng nhắc ngay danh sách. |
| `/lien-he` | — | Luồng liên hệ/phản hồi (`Contact`) | Không | Mục đích rõ trong biểu mẫu. |
| `/chinh-sach-rieng-tu`, `/dieu-khoan-su-dung` | — | Nội dung chính sách/điều khoản | Không | Trang đọc. |
| `/docs`, `/docs/:slug`, `/huong-dan-video` | Loại hướng dẫn / bài / video | Lọc loại, mục lục và ngăn hướng dẫn/video (`Docs:104–160,253`, `Videos`) | Không | Đây là các đích trợ giúp. |

### Quản trị nền tảng · `src/pages/admin/`

| Màn hình | Tab | Chức năng ẩn khó thấy trong mã | Cần cột phụ | Lý do |
|---|---|---|---|---|
| `/admin` | — | Lưới mở từng màn (`AdminHub`) | Không | Màn điều hướng. |
| `/admin/he-thong` | — | Chỉ số hoạt động và lượt xem theo kỳ (`HeThongPage`, `Health:48–58`) | Thấp | Giải nghĩa cạnh số liệu. |
| `/admin/nguoi-dung` | — | Lọc trạng thái, sửa qua ngăn (`Users:103–178`) | Thấp | Dành cho quản trị nền tảng. |
| `/admin/dong-ho` | — | Lọc hiển thị, mở chi tiết trong ngăn (`Clans:78–148`) | Thấp | Dùng mô tả trong ngăn. |
| `/admin/gop-y` | — | Lọc trạng thái, xử lý trong ngăn (`Feedback:165–242`) | Thấp | Giải thích theo trạng thái. |
| `/admin/ket-noi-ai` | — | Màn cấu hình quản trị kết nối (`KetNoiAiPage`) | Thấp | Nhắc cạnh từng thiết lập. |
| `/admin/cau-hinh` | — | Màn cấu hình nền tảng (`CauHinhPage`, `Config`) | Thấp | Dùng trợ giúp tại trường. |
| `/admin/thong-bao` | — | Lọc trạng thái và ngăn chỉnh thông báo (`Announcements:150–233`) | Thấp | Hướng dẫn cạnh thao tác đăng. |
| `/admin/chu-de` | Chế độ sáng / Chế độ tối trong ngăn bảng màu | Lọc, lịch hiển thị, bảng màu theo chế độ và hình chủ đề (`ThemesAdmin:147,585,623–649`, `ThemeImages`) | Vừa | Đặt hướng dẫn ngay trong ngăn sửa. |
| `/admin/danh-muc-dia-gioi` | Cấp tỉnh / xã | Bộ lọc, chọn cấp và ngăn chi tiết theo cấp (`DanhMucDiaGioiPage:90,222,483,799`) | Vừa | Chỉ rõ cấp đang sửa. |
| `/admin/diem-bac-thang` | — | Chọn bậc, sửa điểm, phóng to/thu nhỏ và Tuỳ chọn (`BacThangDiemPage:219–327`) | Vừa | Vùng đặt điểm cần bề ngang. |
| `/admin/podcast` | — | Tuỳ chọn lọc hiển thị và ngăn biên tập (`PodcastPage:126–147,252`) | Thấp | Bộ lọc có nhãn. |

**Tuyến chuyển tiếp.** `src/App.tsx:150–664` còn có `/`, wildcard, `/xem/demo`, `/cay-cong-dong`, `/admin/cai-dat` và link `/admin?tab=…`. Trong dòng họ có `timeline`, `mosaics`, `graves`, `graves/cemeteries`, `dip-le`, `honor`, `so-gia-pha`, `branches`, `import`, `import-gedcom`, `merge`, `audit`, `qr-export`, `today`, `xem-ngay`, `todo`, `tools`, `contributions`. Các tuyến này có mức **Không** ở điểm chuyển; lấy nội dung ở đích, giữ query/hash theo quy tắc chuyển hiện tại. Kiểm tra thêm `settings#xuat-du-lieu`, `?muc=nhap-excel`, `nhap-gedcom`, `gop-trung`, `thiep-khoe` trong ClanHub và wildcard của các site. Hai tệp `TreeCanvases.tsx` và `TreeCanvas.tsx` có giao diện canvas, nhưng router snapshot không đăng ký route tương ứng; nếu bật tuyến sau này, ưu tiên mức Cao cho trình sửa với trợ giúp mở theo yêu cầu.

## 4. Nội dung mẫu cho ba màn ưu tiên

Các đoạn trích là chữ sẽ hiện. Điều kiện hiển thị và đích liên kết ghi dưới đoạn trích. Tiêu đề chung là **Hướng dẫn**. Nút trên thanh thu gọn là **Mở hướng dẫn**; khi cột đã mở, nút là **Thu gọn hướng dẫn**.

### Cây gia phả

**Cây 2D**

> Tìm một người để xem họ ở giữa cây. Bấm “Toàn cảnh” để nhìn lại cả sơ đồ trước mặt.
>
> Muốn xem kỹ một người? Bấm thẻ tên rồi chọn “Xem chi tiết” hoặc “Xem nhánh người này trên cây”.
>
> Muốn lưu ảnh? Mở “Xuất ảnh cây (PNG / SVG)”. Chọn “Ảnh PNG” để lưu phần đang xem, hoặc “Ảnh vector (SVG)” để lưu cả cây.

Dòng lưu ảnh dùng đúng điều kiện hiện nút xuất. Nguồn `Tree.tsx:1834–1852,2185–2262,2391–2403`.

**Cây 3D**

> Bấm một thẻ tên để xem những việc có thể làm với người đó.
>
> Xem ô “Cách xem” ở góc dưới cây để biết cách xoay và phóng to. Nếu ô đã thu gọn, bấm dấu hỏi “Hiện hướng dẫn”.

Nguồn `Tree3DView.tsx:1135–1247`. Dẫn về ô tại chỗ, không chép lại phím tắt hay chú giải màu.

**Thư mục**

> Bấm mũi tên cạnh tên một người để xem nhánh của họ.
>
> “Mở rộng tất cả” mở một số đời đầu. Muốn xem sâu hơn, bấm tiếp mũi tên ở từng người.
>
> Để chỉ xem con cháu từ một người trở xuống, dùng “Xem riêng nhánh này trở xuống” ở dòng của người đó.

Nguồn `TreeFolderView.tsx:357–367,642,722–723`. Dòng cuối theo điều kiện hiện nút.

**Quạt**

> Bấm một ô tên để đưa người đó vào giữa quạt.
>
> Mở “Tuỳ chọn” để chọn “Quạt tổ tiên” hoặc “Quạt con cháu”, rồi chọn số đời muốn xem.

Nguồn `Tree.tsx:1975`, `TreeOptionsPanel.tsx:114–136`.

**Bậc thang**

> Xem đường từ mình về Thuỷ tổ. Chọn bên nội hoặc bên ngoại ở từng đời.
>
> Bấm dấu hỏi “Hiện hướng dẫn” trong khung bậc thang để xem cách dùng.

Hiển thị theo trạng thái hướng dẫn và quyền thấy tab. Nguồn `Tree.tsx:1955,1977`, `BacThang.tsx:866–887`. Video **Xem cây gia phả** dùng ID `xem-cay` qua bộ mở video hiện có. Bài đọc thêm **Đường trực hệ “từ tôi về thuỷ tổ”** chỉ gắn cho Bậc thang, trỏ đến `/docs/duong-truc-he`.

### Danh bạ

| Tab | Chữ sẽ hiện |
|---|---|
| Danh sách | Gõ tên vào ô “Tìm theo tên”. Muốn lọc theo chi hoặc đời, bấm biểu tượng “Tuỳ chọn” cạnh ô tìm. Trong đó, chọn “Danh sách” hoặc “Thẻ” để đổi cách xem. |
| Quan hệ | Chọn người cần tra cứu. Muốn lưu kết quả, bấm “Xuất PDF”. Trong ngăn xuất, bạn có thể chọn kèm biểu đồ quạt tổ tiên hoặc con cháu. |
| Bậc thang | Bấm “Tuỳ chọn” để đổi cách xem. Nếu cần xem cách dùng, bấm dấu hỏi “Hiện hướng dẫn” trong khung bậc thang. |
| Xưng hô | Chọn người thứ nhất (A) và người thứ hai (B). Bấm “Đổi chỗ” nếu muốn đổi thứ tự hai người. Xem “Cách gọi khác” nếu mục này xuất hiện trong kết quả. |

Ở tab Danh sách, nếu có quyền biên tập:

> Bấm nút nổi “Thêm” rồi chọn “Thêm người”. Nếu đã có tệp gia phả, chọn “Nhập từ Excel” hoặc “Nhập từ GEDCOM”.

Khi đã đánh dấu ít nhất một dòng và nút tương ứng hiện:

> Dùng “Đổi chi / quản lý chi” hoặc “Đặt nơi ở” cho những người đã chọn.

Bài đọc thêm **Thêm, sửa, xoá người** (`/docs/them-sua-xoa`) và **Tra cứu xưng hô** (`/docs/xung-ho`) gắn theo tab. Video `xung-ho` dùng lại cho tab Xưng hô. Nguồn `People.tsx:477–497,553–629,660–670`, `Relations.tsx:236–327`, `BacThang.tsx:330,866`, `Kinship.tsx:128–195,364`.

### Dữ liệu

| Tab | Chữ sẽ hiện |
|---|---|
| Cần bổ sung | Chọn nhóm cần xem, chẳng hạn “Thiếu cha/mẹ” hoặc “Thiếu năm sinh/mất”. Mở hồ sơ để kiểm tra và bổ sung thông tin. |
| Thống kê & kiểm tra | Xem các số liệu của dòng họ, như “Tổng số người” và “Còn sống / đã mất”. |
| Nhập / xuất | Với bảng Excel, bấm “Tải file mẫu (.xlsx)”. Sau khi chọn tệp, đọc mục “Kiểm tra dữ liệu” và “Xem trước (10 dòng đầu)” trước khi bấm “Nhập vào dòng họ”. Nếu chuyển từ phần mềm gia phả khác, mở “Nhập từ GEDCOM” để chọn tệp và xem trước. |
| Nhật ký | Mở “Lọc nhật ký” để tìm theo đối tượng hoặc hành động. Bấm “Xem trang chi tiết” ở dòng cần kiểm tra. |

Chỉ hiện đoạn nhập cho người có quyền nhập. Thêm dòng sau khi khối xuất được phép hiện:

> Muốn đem dữ liệu đi nơi khác? Mở mục “Xuất dữ liệu” và chọn dạng tệp. Tệp CSV chỉ mang theo các cột của mẫu Excel.

Ở tab Nhật ký, khi có dòng cho phép khôi phục:

> Nếu thấy nút “Khôi phục”, hãy kiểm tra đúng dòng thay đổi trước khi bấm.

Liên kết **Việc cần làm** đến `/docs/viec-can-lam`; **Nhập từ Excel** đến `/docs/nhap-hang-loat` hoặc mở video `import-excel` qua nút video hiện có. Nguồn `Todo.tsx:49–61`, `DataCheck.tsx:117–143`, `Import.tsx:183–289`, `ImportGedcom.tsx:45–52`, `DataTransfer.tsx:25–76`, `Audit.tsx:132–160,291–313`.

## 5. Quản lý nội dung, đo lường và kiểm thử

- Tạo một tệp khai báo `src/lib/pageGuide.ts` gồm khóa route chuẩn, khóa tab đã phân giải, tiêu đề, các dòng ngắn, ID video, slug bài và điều kiện hiện. Với `ClanHub` lấy `active.id` sau khi lọc quyền, với Danh bạ/Cây lấy tab đang hiển thị từ trang. Với route cũ dùng bộ chuyển hướng hiện có. Chia sẻ cùng nội dung cho màn độc lập và tab nhúng khi hành vi giống nhau; nội dung công khai có điều kiện riêng cho các nút chỉ xem. Bỏ qua cột khi mục không có nội dung phù hợp.
- Dùng Lingui theo `src/lib/i18n/I18nRoot.tsx` và macro `t` tại thời điểm render hoặc descriptor tương đương. Cập nhật `src/locales/vi/messages.po` và `src/locales/en/messages.po` theo quy trình trích xuất của dự án. Dùng cùng nhãn với nút, trích nhãn chung nếu hai nơi cần đồng bộ. Biên tập dựa trên `src/pages/docs/registry.tsx` và `src/lib/videoTutorials.ts`; mở bài bằng cơ chế trợ giúp sẵn có nếu hợp ngữ cảnh.
- `src/lib/helpVideoMap.ts` và `src/lib/helpMap.ts` tra theo đường dẫn. Bổ sung tra theo khóa màn/tab đã phân giải để các tuyến gộp như `du-lieu?muc=nhap-xuat` nhận đúng video, giữ cách tra cũ cho caller hiện tại. Dùng một đích cho mỗi bài/video và kiểm tra ID/slug tồn tại. Khi văn bản sẵn có trong Cây 3D hoặc Bậc thang đã trả lời câu hỏi, cột chỉ chỉ vị trí mở.
- Dùng `track` trong `src/lib/analytics.ts:202`. Ghi lượt hiện nút/cột mỗi lần vào màn-tab, lượt mở chủ động, thu gọn và mở bài/video. Gửi khóa route/tab cố định, loại bố cục và loại đích. Tránh gửi tên, ID người/dòng họ, từ khóa tìm, query tự do hay token. So tỷ lệ bấm mở trên lượt thấy, tỷ lệ thu gọn trên lượt mở và tỷ lệ hoàn thành tác vụ trên số người thử. Đo trước và sau ở ba màn: đưa người vào giữa cây, tìm/lọc một hồ sơ, tìm mẫu và đọc xem trước bằng dữ liệu mẫu. Theo dõi nhóm màn hẹp và rộng riêng. Dùng các sự kiện hiện có như `people_searched` và `tree_viewed` làm tín hiệu bổ sung.
- Mở rộng kiểm thử theo mẫu `src/test/components/homeSide.dom.test.tsx`, `peopleTabs.dom.test.tsx`, `src/test/lib/i18n.test.ts` và `analyticsSanitize.test.ts`. Kiểm tra đổi tab, bấm Back, reload, liên kết cũ, đổi ngôn ngữ, quyền xem/biên tập/quản trị, cờ tính năng, trạng thái rỗng và trình duyệt chặn lưu trữ.
- Kiểm tra thủ công ở 360, 768, 1024, 1499, 1500 và 1656 px, mức phóng trình duyệt 200%, tên dài và nội dung tiếng Anh. Dùng bàn phím, Escape, trình đọc màn hình và nút quay lại; kiểm tra tiêu điểm sau khi đóng. Thử mở Tuỳ chọn, hồ sơ, gộp, video và xác nhận để phát hiện chồng lớp. Thử cây khi đổi kích cỡ, toàn màn hình, in, xuất ảnh và PDF. Mời 5 người mới, ưu tiên người lớn tuổi; mục tiêu thử nghiệm ban đầu là ít nhất 4 người tự hoàn thành từng việc mẫu mà không cần nhắc miệng.

## 6. Chia đợt và ước lượng theo tệp

Ước lượng theo ngày công, gồm sửa mã, biên tập Việt/Anh và kiểm tra. Các tệp mới bên dưới là đề xuất triển khai.

| Đợt | Tệp hoặc nhóm tệp | Ngày công | Kết quả |
|---|---|---:|---|
| 1 | `src/components/PageGuide.tsx` (mới), `ClanLayout.tsx`, `PageHeader.tsx`, `src/hooks/useMediaQuery.ts` | 2–3 | Cột và nút mở ở đúng bề rộng; dùng chung cho ba màn thử. |
| 1 | `src/components/SidePanel.tsx`, `panel/PanelHost.tsx`, `src/pages/clan/Dashboard.tsx` | 1–2 | Tích hợp ưu tiên ngăn thao tác; kiểm tra cột Tổng quan. |
| 1 | `src/lib/pageGuide.ts` (mới), `helpMap.ts`, `helpVideoMap.ts`, `src/components/PageHelpVideo.tsx`, `HelpButton.tsx`, hai catalog Lingui | 2–3 | Khai báo ba màn đầu, gắn bài/video theo tab. |
| 1 | `src/pages/clan/Tree.tsx`, `People.tsx`, `ClanHub.tsx`, `DataTransfer.tsx` | 2–3 | Cây, Danh bạ và Dữ liệu dùng đúng tab/quyền. |
| 1 | `src/test/components/`, `src/test/lib/`, `src/lib/analytics.ts` nếu cần và thử trên thiết bị | 2–3 | Kiểm tra truy cập, tương tác, bảo toàn trạng thái; lấy số đo ban đầu. |
| 2 | `src/lib/pageGuide.ts`, `src/pages/clan/MapStats.tsx`, `Members.tsx`, `ShareHub.tsx`, `Memories.tsx`, `BookInfo.tsx`, catalog tương ứng | 3–5 | Bổ sung các màn mức Cao còn lại và hướng dẫn ở các ngăn như gộp khi phù hợp. |
| 3 | `src/lib/pageGuide.ts`, `src/pages/site/ClanSiteLayout.tsx`, `src/components/share/ShareTree.tsx`, các màn mức Vừa được chọn và catalog | 3–5 | Sau thử nghiệm, mở rộng theo nhu cầu thực tế. Màn mức Thấp ưu tiên nhắc ngay cạnh nút. |

Đợt 1 khoảng **9–14 ngày công**. Hai đợt sau khoảng **6–10 ngày công**. Xếp lịch thử người dùng riêng nếu cần hẹn lịch.

## 7. Câu hỏi cần chủ app chốt

1. Dùng mặc định mở ở Danh bạ và Dữ liệu trên màn đủ rộng hay thu gọn từ đầu? Đề xuất mở ở hai màn thử, ghi nhớ lựa chọn sau lần đầu. Cây và Bản đồ mở theo yêu cầu.
2. Ghi nhớ theo nhóm màn hay có một công tắc chung? Đề xuất theo nhóm màn trong trình duyệt để người quen Danh bạ vẫn được trợ giúp khi sang Dữ liệu.
3. Đưa hướng dẫn ra trang công khai ngay hay sau thử nghiệm nội bộ? Đề xuất thử nội bộ trước, sau đó mở ở Cây công khai và Cùng góp nếu người thử hay vướng.
4. Phát hành Việt và Anh cùng lúc hay thử tiếng Việt trước? Đề xuất biên tập tiếng Việt với người dùng lớn tuổi trong đợt thử và duyệt cả hai ngôn ngữ trước khi mở rộng.
5. Ai duyệt nhãn hướng dẫn khi giao diện đổi? Đề xuất người phụ trách sản phẩm duyệt nội dung, người sửa giao diện cập nhật nhãn và khóa tab trong cùng thay đổi.
