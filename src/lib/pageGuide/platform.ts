import { t } from "@lingui/core/macro";

import { task, type GuideGroup } from "./types";

const openClan = () =>
  task(
    t`Mở một dòng họ`,
    t`Gõ tên vào ô “Tìm dòng họ” có hình kính lúp. Bạn có thể gõ không dấu.`,
    t`Bấm vào dòng họ trong kết quả để mở trang của họ đó. Muốn về lại danh sách, bấm mũi tên “Quay lại” của trình duyệt.`,
  );

const sortClans = () =>
  task(
    t`Lọc, sắp xếp hoặc đổi cách xem`,
    t`Bấm nút hình các thanh trượt ở mép phải ô tìm. Khung chọn sẽ mở ra.`,
    t`Chọn cách sắp xếp, hoặc chọn “Danh sách” hay “Lưới” để đổi cách xem.`,
  );

const createClan = () =>
  task(
    t`Tạo dòng họ mới`,
    t`Bấm nút tròn dấu cộng “Tạo dòng họ” ở góc dưới bên phải. Nếu nút tạm ẩn khi cuộn xuống trên điện thoại, bạn cuộn lên để thấy lại.`,
    t`Điền thông tin trong khung vừa mở.`,
    t`Nếu mở nhầm, bấm dấu X ở góc trên bên phải khung.`,
    t`Kiểm tra tên dòng họ rồi bấm “Tạo dòng họ” ở cuối khung. Nút này tạo dòng họ ngay khi lưu thành công.`,
  );

export const platformGuides = {
  clans: {
    intro: () => t`Trang này là danh sách các dòng họ. Từ đây bạn mở dòng họ của mình, xem họ khác hoặc tạo dòng họ mới.`,
    sections: {
      mine: {
        summary: () => t`Các dòng họ bạn tham gia.`,
        tasks: () => [openClan(), sortClans(), createClan()],
      },
      community: {
        summary: () => t`Các dòng họ công khai bạn có thể xem.`,
        tasks: () => [openClan(), sortClans()],
      },
      historical: {
        summary: () => t`Gia phả các triều đại và dòng họ trong lịch sử.`,
        tasks: () => [openClan(), sortClans()],
      },
    },
  },
  "admin-home": {
    intro: () => t`Trang này mở các công cụ quản trị của toàn nền tảng.`,
    sections: {
      main: {
        summary: () => t`Trang này mở các công cụ quản trị của toàn nền tảng.`,
        tasks: () => [
          task(
            t`Mở công cụ quản trị`,
            t`Cuộn qua các nhóm trên trang.`,
            t`Bấm ô có hình và tên công cụ, chẳng hạn “Người dùng”, để mở trang tương ứng.`,
            t`Ở trang vừa mở, bấm “Quản trị nền tảng” có mũi tên sang trái phía trên tiêu đề để về lại lưới.`,
          ),
        ],
      },
    },
  },
  "admin-he-thong": {
    intro: () => t`Trang này cho biết mức độ hoạt động và các việc đang chờ của nền tảng.`,
    sections: {
      main: {
        summary: () => t`Trang này cho biết mức độ hoạt động và các việc đang chờ của nền tảng.`,
        tasks: () => [
          task(
            t`Xem số liệu mới`,
            t`Bấm nút mũi tên vòng “Làm mới” ở hàng đầu bảng số liệu.`,
            t`Chờ các con số tải lại rồi đọc tên ghi kèm trên biểu đồ để biết số đó đếm việc gì.`,
          ),
        ],
      },
    },
  },
  "admin-nguoi-dung": {
    intro: () => t`Trang này giúp bạn tra tài khoản, vai trò và giới hạn của từng người dùng.`,
    sections: {
      main: {
        summary: () => t`Trang này giúp bạn tra tài khoản, vai trò và giới hạn của từng người dùng.`,
        tasks: () => [
          task(
            t`Tìm tài khoản`,
            t`Gõ tên hoặc email vào ô có hình kính lúp phía trên danh sách.`,
            t`Bấm dòng tài khoản trong kết quả để mở khung thông tin.`,
          ),
        ],
      },
    },
  },
  "admin-dong-ho": {
    intro: () => t`Trang này giúp bạn tra các dòng họ và kiểm tra hạn mức của từng họ.`,
    sections: {
      main: {
        summary: () => t`Trang này giúp bạn tra các dòng họ và kiểm tra hạn mức của từng họ.`,
        tasks: () => [
          task(
            t`Tìm dòng họ`,
            t`Gõ tên dòng họ vào ô có hình kính lúp phía trên.`,
            t`Bấm dòng tên trong kết quả để mở khung thông tin và xem các hạn mức.`,
            t`Ở mỗi dòng trong danh sách, xem phần có hình người dưới tên dòng họ để biết ai phụ trách.`,
            t`Bấm dòng đó để xem đầy đủ ở mục “Người quản trị”.`,
          ),
        ],
      },
    },
  },
  "admin-gop-y": {
    intro: () => t`Trang này tập hợp góp ý người dùng gửi cho người phụ trách.`,
    sections: {
      main: {
        summary: () => t`Trang này tập hợp góp ý người dùng gửi cho người phụ trách.`,
        tasks: () => [
          task(
            t`Tìm và đọc góp ý`,
            t`Gõ vài chữ trong nội dung, thông tin liên hệ hoặc ghi chú vào ô có hình kính lúp trên danh sách.`,
            t`Bấm dòng góp ý trong kết quả để mở nội dung.`,
            t`Nếu muốn tìm theo tình trạng xử lý, bấm nút hình thanh trượt ở mép phải ô tìm, chọn trạng thái rồi đóng khung chọn.`,
          ),
        ],
      },
    },
  },
  "admin-ket-noi-ai": {
    intro: () => t`Trang này giúp người phụ trách kiểm tra các kết nối AI trên toàn nền tảng.`,
    sections: {
      main: {
        summary: () => t`Trang này giúp người phụ trách kiểm tra các kết nối AI trên toàn nền tảng.`,
        tasks: () => [
          task(
            t`Tìm kết nối`,
            t`Gõ tên kết nối, tên người tạo hoặc dòng họ vào ô có hình kính lúp phía trên.`,
            t`Bấm dòng trong kết quả để mở thông tin.`,
          ),
        ],
      },
    },
  },
  "admin-cau-hinh": {
    intro: () => t`Trang này điều chỉnh linh vật và chọn gia phả mẫu cho người mới.`,
    sections: {
      main: {
        summary: () => t`Trang này điều chỉnh linh vật và chọn gia phả mẫu cho người mới.`,
        tasks: () => [
          task(
            t`Chọn các dòng họ mẫu`,
            t`Cuộn tới “Dòng họ demo”.`,
            t`Mở ô **“Dòng họ”**, gõ để tìm rồi bấm vào từng dòng họ công khai muốn giới thiệu; bấm lần nữa để bỏ chọn.`,
            t`Kiểm tra lại danh sách rồi bấm “Lưu” ở cuối trang. Lựa chọn mới thay cho danh sách đang dùng. Khi lưu xong, trang báo “Đã lưu dòng họ demo.”`,
          ),
        ],
      },
    },
  },
  "admin-thong-bao": {
    intro: () => t`Trang này giúp bạn tìm hoặc soạn thông báo của nền tảng.`,
    sections: {
      main: {
        summary: () => t`Trang này giúp bạn tìm hoặc soạn thông báo của nền tảng.`,
        tasks: () => [
          task(
            t`Tìm và đọc thông báo`,
            t`Gõ vài chữ trong tiêu đề hoặc nội dung vào ô có hình kính lúp phía trên.`,
            t`Bấm dòng trong kết quả để mở thông báo.`,
          ),
          task(
            t`Soạn thông báo`,
            t`Bấm dấu cộng “Tin mới” ở góc dưới bên phải. Khung viết tin sẽ mở, có chỗ điền tiêu đề và nội dung.`,
          ),
        ],
      },
    },
  },
  "admin-chu-de": {
    intro: () => t`Trang này quản lý chủ đề màu sắc và hình ảnh của nền tảng.`,
    sections: {
      main: {
        summary: () => t`Trang này quản lý chủ đề màu sắc và hình ảnh của nền tảng.`,
        tasks: () => [
          task(
            t`Xem một chủ đề`,
            t`Gõ tên hoặc mã chủ đề vào ô có hình kính lúp phía trên.`,
            t`Bấm dòng trong kết quả để xem chủ đề và lịch hiển thị.`,
          ),
          task(
            t`Thêm chủ đề`,
            t`Bấm dấu cộng “Chủ đề mới” ở góc dưới bên phải để mở khung thêm chủ đề.`,
          ),
        ],
      },
    },
  },
  "admin-danh-muc-dia-gioi": {
    intro: () => t`Trang này quản lý tên địa phương dùng trong các ô chọn địa chỉ.`,
    sections: {
      provinces: {
        summary: () => t`Tra cứu và quản lý tỉnh hoặc thành phố.`,
        tasks: () => [
          task(
            t`Tìm tỉnh hoặc thành phố`,
            t`Bấm nút hình thanh trượt ở mép phải ô tìm. Trong phần “Danh mục”, bấm “Tỉnh / Thành” rồi đóng khung chọn.`,
            t`Gõ tên vào ô có hình kính lúp ở đầu danh sách.`,
            t`Bấm dòng trong kết quả để mở chi tiết địa phương.`,
          ),
        ],
      },
      wards: {
        summary: () => t`Tra cứu và quản lý xã hoặc phường.`,
        tasks: () => [
          task(
            t`Tìm xã hoặc phường`,
            t`Bấm nút hình thanh trượt ở mép phải ô tìm. Trong phần “Danh mục”, bấm “Xã / Phường” rồi đóng khung chọn.`,
            t`Gõ tên vào ô có hình kính lúp ở đầu danh sách.`,
            t`Bấm dòng trong kết quả để mở chi tiết địa phương.`,
          ),
        ],
      },
    },
  },
  "admin-podcast": {
    intro: () => t`Trang này giúp bạn kiểm tra và cập nhật các tập lấy từ Trang Facebook.`,
    sections: {
      main: {
        summary: () => t`Trang này giúp bạn kiểm tra và cập nhật các tập lấy từ Trang Facebook.`,
        tasks: () => [
          task(
            t`Tìm một tập`,
            t`Gõ vài chữ trong tên tập vào ô có hình kính lúp ở đầu danh sách.`,
            t`Bấm dòng tập trong kết quả để mở thông tin.`,
          ),
          task(
            t`Lấy tập mới`,
            t`Bấm nút hình thanh trượt ở mép phải ô tìm. Trong khung “Tuỳ chọn”, bấm “Đồng bộ ngay” nếu nút dùng được. Khi xong, trang báo số tập mới và số tập đã cập nhật.`,
          ),
        ],
      },
    },
  },
  "admin-diem-bac-thang": {
    intro: () => t`Trang này giúp bạn chọn những hình nền mọi người có thể dùng trên Bậc thang và đặt vị trí từng bậc.`,
    sections: {
      main: {
        summary: () => t`Mở một hình để xem ảnh dọc, ảnh ngang và số bậc đã chấm.`,
        tasks: () => [
          task(
            t`Tìm và mở hình nền`,
            t`Gõ tên vào ô có hình kính lúp. Bấm biểu tượng bộ lọc trong ô để chọn hình đang hiện, đang ẩn hoặc lọc theo tiến độ chấm điểm.`,
            t`Bấm vào hình cần xem. Khung bên cạnh hiện bản dọc và bản ngang. Muốn thay đổi, bấm “Sửa” ở cuối khung.`,
          ),
          task(
            t`Thêm hình nền`,
            t`Bấm dấu cộng ở góc dưới bên phải, rồi nhập tên tiếng Việt và chọn ảnh cho từng khổ.`,
            t`Thứ tự nhỏ hơn sẽ xuất hiện trước. Bạn có thể giữ hình ở trạng thái ẩn khi chưa đủ hai ảnh.`,
            t`Khi đã có cả hai ảnh, bật “Hiện cho mọi người” nếu muốn hình xuất hiện trên Bậc thang. Bấm “Thêm” để lưu.`,
          ),
          task(
            t`Chấm và sửa vị trí từng bậc`,
            t`Chọn khổ ảnh trong ô “Khổ ảnh”. Bấm hoặc chạm vào hình lần lượt từ bậc trên cùng xuống dưới. Chấm đỏ đánh dấu chỗ người sẽ đứng.`,
            t`Bấm dấu cộng trên hình để nhìn gần hơn. Dùng chuột hoặc ngón tay kéo chấm đỏ để sửa vị trí. Dùng “Cỡ người” để chỉnh chiều cao.`,
            t`Dùng “Sao chép toạ độ” để chép từ hai chấm trở lên. Chọn đúng khổ trước khi dùng “Dán toạ độ”.`,
            t`Bấm “Lưu” để áp dụng. Nếu bấm “Huỷ” hoặc dấu X, chọn “Tiếp tục nhập” khi được hỏi để giữ phần đang sửa.`,
          ),
          task(
            t`Ẩn hoặc xoá hình nền`,
            t`Mở hình, bấm “Sửa”, tắt “Hiện cho mọi người”, rồi bấm “Lưu” để ẩn hình.`,
            t`Với hình tự thêm, bạn có thể bấm “Xoá” trong khung sửa và xác nhận. Ai đang dùng hình bị ẩn hoặc xoá sẽ thấy hình Mặc định.`,
          ),
        ],
      },
    },
  },
  "community": {
    intro: () => t`Trang này giúp bạn tìm người và xem những nhánh đã được ghi vào cây gia phả chung.`,
    sections: {
      cay: {
        summary: () => t`Xem các nhánh nối vào cây chung hoặc xem cây quanh một người.`,
        tasks: ({ canEdit }) => [
          task(
            t`Tìm người để xem cây`,
            t`Gõ tên vào ô có hình kính lúp phía trên hình.`,
            t`Bấm đúng tên trong kết quả để vẽ cây quanh người đó.`,
          ),
          task(
            t`Di chuyển và nhìn gần hình cây`,
            t`Trên máy tính, giữ chuột trái và kéo để dịch hình.`,
            t`Lăn bánh xe chuột để đổi cỡ hình.`,
            t`Trên điện thoại, dùng một ngón kéo để dịch hình.`,
            t`Dùng hai ngón kéo ra để phóng to hoặc chụm lại để thu nhỏ.`,
            t`Bấm nút hình bốn góc “Xem toàn màn hình” ở góc trên bên phải hình để mở rộng cây.`,
            t`Bấm lại nút ở đó để trở về.`,
          ),
          canEdit && task(
            t`Thêm một nhánh`,
            t`Bấm dấu cộng “Thêm vào cây” ở góc dưới bên phải.`,
            t`Bấm “Bắt đầu nhánh mới” khi đang xem cây chung mà chưa chọn người ở giữa. Nếu đã chọn người ở giữa, nút hiện “Thêm người”.`,
            t`Nếu mở khung thêm nhầm, bấm dấu X ở góc trên bên phải.`,
          ),
        ],
      },
      danhba: {
        summary: () => t`Tìm hồ sơ trong danh sách người của Đại gia phả.`,
        tasks: () => [
          task(
            t`Tìm và mở hồ sơ`,
            t`Gõ tên vào ô có hình kính lúp phía trên.`,
            t`Bấm tên trong kết quả để mở hồ sơ.`,
          ),
        ],
      },
      nhanh: {
        summary: () => t`Xem những người đứng đầu các nhánh chưa rõ cha mẹ.`,
        tasks: () => [
          task(
            t`Tìm người đầu nhánh`,
            t`Gõ tên vào ô có hình kính lúp phía trên.`,
            t`Bấm tên trong danh sách để mở hồ sơ người đầu nhánh.`,
          ),
        ],
      },
      hoatdong: {
        summary: () => t`Xem những thay đổi gần đây trên cây chung.`,
        tasks: () => [
          task(
            t`Đọc các thay đổi`,
            t`Cuộn danh sách dưới ô tìm để đọc ai đã thêm hoặc sửa gì.`,
            t`Bấm tên người có hồ sơ được nhắc trong một dòng để mở hồ sơ đó.`,
          ),
        ],
      },
      thongbao: {
        summary: () => t`Đọc thông báo riêng và xem đề xuất nối đang chờ.`,
        tasks: () => [
          task(
            t`Tìm thông báo riêng`,
            t`Gõ từ cần tìm vào ô có hình kính lúp phía trên.`,
            t`Bấm dòng thông báo có hồ sơ đi kèm để mở hồ sơ đó.`,
          ),
        ],
      },
      xuly: {
        summary: () => t`Xem nội dung được báo cáo hoặc bị ẩn đang chờ xử lý.`,
        tasks: () => [
          task(
            t`Đọc một mục đang chờ`,
            t`Dùng ô có hình kính lúp đầu trang để tìm trong hàng chờ.`,
            t`Bấm dòng cần xem để mở nội dung và các lựa chọn xử lý.`,
          ),
        ],
      },
    },
  },
  "community-start": {
    intro: () => t`Trang này đưa bạn đến phần phù hợp với việc bạn muốn làm trong Đại gia phả.`,
    sections: {
      main: {
        summary: () => t`Trang này đưa bạn đến phần phù hợp với việc bạn muốn làm trong Đại gia phả.`,
        tasks: () => [
          task(
            t`Tìm người thân hoặc cụ tổ`,
            t`Trong khung giữa trang, bấm ô có kính lúp “Tìm người thân / cụ tổ”, rồi bấm “Tiếp” ở cuối khung.`,
            t`Gõ tên vào ô tìm và bấm đúng người trong kết quả.`,
            t`Bấm “Tiếp” để mở cây quanh người đó.`,
          ),
          task(
            t`Xem cây chung`,
            t`Bấm ô có hình quyển sách “Chỉ muốn xem lịch sử” trong khung chọn, rồi bấm “Tiếp” ở cuối khung để mở cây.`,
          ),
        ],
      },
    },
  },
  "community-share": {
    intro: () => t`Trang này cho bạn xem cây Đại gia phả và các hồ sơ được chia sẻ.`,
    sections: {
      main: {
        summary: () => t`Trang này cho bạn xem cây Đại gia phả và các hồ sơ được chia sẻ.`,
        tasks: () => [
          task(
            t`Chọn người ở giữa cây`,
            t`Bấm ô có hình người “Chọn người làm trung tâm” ngay trên hình.`,
            t`Gõ tên rồi bấm người trong kết quả. Cây sẽ vẽ lại quanh tên bạn chọn.`,
            t`Để về gốc, bấm nút hình cây “Về đầu cây” ở bên phải ô chọn người.`,
          ),
          task(
            t`Di chuyển và nhìn gần hình cây`,
            t`Trên máy tính, giữ chuột trái và kéo để dịch hình.`,
            t`Lăn bánh xe chuột để đổi cỡ hình.`,
            t`Trên điện thoại, dùng một ngón kéo để dịch hình.`,
            t`Dùng hai ngón kéo ra để phóng to hoặc chụm lại để thu nhỏ.`,
            t`Bấm nút hình bốn góc “Xem toàn màn hình” ở góc trên bên phải hình để mở rộng cây.`,
            t`Bấm lại nút ở đó để trở về.`,
          ),
        ],
      },
    },
  },
  "community-person": {
    intro: () => t`Trang này cho bạn đọc thông tin về một người trong bản chia sẻ Đại gia phả.`,
    sections: {
      main: {
        summary: () => t`Trang này cho bạn đọc thông tin về một người trong bản chia sẻ Đại gia phả.`,
        tasks: () => [
          task(
            t`Đọc hồ sơ`,
            t`Xem năm sinh, năm mất và nguồn nếu có.`,
            t`Cuộn xuống các nhóm người thân, rồi bấm tên một người để mở hồ sơ của họ.`,
          ),
        ],
      },
    },
  },
} satisfies GuideGroup;
