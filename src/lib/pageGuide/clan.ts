import { t } from "@lingui/core/macro";

import { task, type GuideGroup } from "./types";

export const clanGuides = {
  board: {
    intro: () => t`Trang này tập hợp tin tức và thông báo để cả họ cùng đọc.`,
    sections: {
      main: {
        summary: () => t`Tìm và đọc bài viết của dòng họ.`,
        tasks: ({ isMember, canModerate }) => [
          task(t`Đọc một bài viết`,
            t`Gõ vài chữ trong tiêu đề hoặc nội dung vào ô có hình kính lúp ở đầu danh sách.`,
            t`Bấm nút hình thanh trượt ở mép phải ô nếu muốn chọn loại bài trong ô “Mọi loại”.`,
            t`Bấm tiêu đề trong kết quả. Bài viết sẽ mở trong khung bên cạnh.`),
          isMember && task(t`Đăng bài`,
            t`Bấm dấu cộng “Đăng bài mới” ở góc dưới bên phải để mở khung viết bài.`,
            t`Điền tên bài vào ô “Tiêu đề”.`,
            t`Viết bài vào ô “Nội dung”. Nếu mở nhầm, bấm “Huỷ” ở cuối khung.`,
            {
              instruction: t`Đọc lại bài trước khi bấm nút gửi ở cuối khung. Nút hiện theo quyền của bạn.`,
              choices: [
                t`“Đăng” để đưa bài lên bảng tin ngay.`,
                t`“Gửi duyệt” để chuyển bài cho người phụ trách xem trước khi đăng.`,
              ],
            }),
          canModerate && task(t`Xem bài chờ duyệt`,
            t`Bấm một bài có nhãn “Chờ duyệt” trong danh sách, đọc xong rồi bấm “Duyệt đăng” hoặc “Từ chối”.`),
        ],
        article: () => ({ slug: "bang-tin", label: t`Hướng dẫn Bảng tin` }),
        videoWhen: () => false,
      },
    },
  },
  "dong-gop": {
    intro: () => t`Trang này tập hợp những điều người thân gửi để bổ sung cho dòng họ.`,
    sections: {
      "cau-chuyen": {
        summary: () => t`Xem hoặc gửi câu chuyện, ảnh cũ và ghi âm.`,
        tasks: () => [
          task(t`Gửi chuyện hoặc ảnh về một người`,
            t`Bấm dấu cộng “Thêm” ở góc dưới bên phải. Các việc bạn có thể làm sẽ hiện phía trên nút.`,
            t`Bấm “Đóng góp về một người” có hình dấu cộng để mở khung viết thông tin và gửi ảnh hoặc ghi âm.`),
          task(t`Mời người thân gửi thông tin`,
            t`Trong các lựa chọn phía trên dấu cộng “Thêm”, bấm “Mời người thân góp” có hình máy bay giấy để mở khung mời.`),
        ],
        article: () => ({ slug: "dong-gop", label: t`Hướng dẫn đóng góp` }),
      },
      "de-xuat": {
        summary: () => t`Đọc và xem xét những chỗ người thân đề nghị sửa trong gia phả.`,
        video: "dong-gop",
        tasks: ({ isAdmin }) => [
          task(t`Tìm đề xuất cần xem`,
            t`Gõ tên người gửi vào ô có hình kính lúp phía trên danh sách. Trang mở sẵn mục “Chờ duyệt”, gồm các đề xuất đang đợi người phụ trách quyết định.`,
            t`Muốn xem đề xuất đã xử lý, bấm nút hình thanh trượt ở mép phải ô tìm rồi chọn trạng thái.`,
            t`Đóng khung chọn và bấm một dòng trong kết quả để đọc chi tiết.`),
          isAdmin && task(t`Duyệt đề xuất sau khi đối chiếu`,
            t`Mở đề xuất còn chờ duyệt rồi đọc phần “So sánh”.`,
            t`Kiểm tra nội dung trước khi ghi vào gia phả.`,
            t`Ở cuối phần “Xử lý”, bấm “Duyệt + áp dụng” có dấu kiểm.`,
            t`Đọc câu hỏi xác nhận. Nếu mở nhầm, bấm “Huỷ”.`,
            t`Chỉ bấm “Duyệt” khi đã đối chiếu. Nội dung được ghi vào gia phả và trang đề xuất không có nút hoàn tác.`),
        ],
      },
    },
  },
  "ky-uc": {
    intro: () => t`Trang này giúp cả họ xem lại ảnh gia đình theo phòng trưng bày hoặc theo bức ghép.`,
    sections: {
      "phong-ky-uc": {
        summary: () => t`Mở phòng trưng bày ảnh của dòng họ.`,
        tasks: ({ canEdit }) => [
          task(t`Vào một phòng xem ảnh`,
            t`Gõ tên phòng vào ô có hình kính lúp phía trên các thẻ phòng.`,
            t`Bấm thẻ phòng cần xem để mở khung giới thiệu phòng.`,
            t`Bấm “Vào phòng” có mũi tên sang phải ở cuối khung để mở phòng trưng bày.`),
          canEdit && task(t`Tạo phòng`,
            t`Bấm dấu cộng “Tạo phòng” ở góc dưới bên phải.`,
            t`Điền tên trong khung vừa mở. Nếu mở nhầm, bấm dấu X ở góc trên bên phải.`,
            t`Kiểm tra tên rồi bấm “Tạo phòng” ở cuối khung để lưu phòng vào dòng họ.`),
        ],
        article: () => ({ slug: "phong-ky-uc", label: t`Hướng dẫn Phòng ký ức` }),
      },
      "anh-ghep": {
        summary: () => t`Mở các bức ảnh ghép từ nhiều ảnh của gia đình.`,
        tasks: ({ canEdit }) => [
          task(t`Mở bức ảnh đã ghép`,
            t`Gõ tên hoặc vài chữ trong mô tả vào ô có hình kính lúp phía trên.`,
            t`Bấm thẻ ảnh trong kết quả để mở trang của bức ghép.`),
          canEdit && task(t`Tạo bức ghép`,
            t`Bấm dấu cộng “Tạo bức ghép” ở góc dưới bên phải để mở khung chọn tên và kích thước bức ghép.`),
        ],
      },
    },
  },
  "di-san": {
    intro: () => t`Trang này giúp bạn tra cứu di sản và nơi an nghỉ đã được ghi lại.`,
    sections: {
      "di-san": {
        summary: () => t`Đọc về di sản của dòng họ hoặc tra Sổ tay Văn hoá.`,
        tasks: ({ canEdit, showCultureHandbook }) => [
          showCultureHandbook
            ? task(t`Tìm bài trong Sổ tay Văn hoá`,
                t`Gõ từ cần tìm vào ô có hình kính lúp phía trên danh sách, rồi bấm tiêu đề trong kết quả để đọc bài.`,
                t`Muốn trở về danh sách di sản, bấm nút hình thanh trượt ở mép phải ô tìm.`,
                t`Chọn “Của dòng họ” trong phần “Nguồn” rồi đóng khung chọn.`)
            : task(t`Tìm bài về di sản hoặc phong tục`,
                t`Gõ từ cần tìm vào ô có hình kính lúp phía trên danh sách.`,
                t`Bấm tiêu đề trong kết quả để mở bài về di sản của họ.`,
                t`Muốn tìm bài về phong tục, bấm nút hình thanh trượt ở mép phải ô tìm.`,
                t`Chọn “Sổ tay Văn hoá” trong phần “Nguồn” rồi đóng khung chọn để xem danh sách bài.`),
          canEdit && !showCultureHandbook && task(t`Ghi thêm di sản của họ`,
            t`Khi đang xem “Của dòng họ”, bấm dấu cộng “Thêm di sản” ở góc dưới bên phải để mở khung viết di sản.`),
        ],
        article: () => ({ slug: "di-san-quy-bang-vang", label: t`Hướng dẫn di sản, quỹ và công đức` }),
      },
      "mo-phan": {
        summary: () => t`Tra nơi đặt mộ hoặc nơi gửi tro cốt.`,
        tasks: ({ canEdit }) => [
          task(t`Tìm nơi an nghỉ`,
            t`Gõ tên người, nghĩa trang hoặc chùa vào ô có hình kính lúp ở đầu danh sách.`,
            t`Bấm dòng phù hợp trong kết quả để mở thông tin nơi an nghỉ.`),
          canEdit && task(t`Ghi thêm mộ phần`,
            t`Bấm dấu cộng “Thêm mộ phần” ở góc dưới bên phải để mở khung viết nơi an nghỉ.`),
        ],
        article: () => ({ slug: "mo-phan", label: t`Hướng dẫn mộ phần` }),
      },
      "co-so-an-tang": {
        summary: () => t`Xem thông tin về nghĩa trang, chùa và các nơi an táng đã ghi.`,
        tasks: ({ canEdit }) => [
          task(t`Tìm một cơ sở`,
            t`Gõ tên hoặc địa chỉ vào ô có hình kính lúp trên danh sách.`,
            t`Bấm tên trong kết quả để mở thông tin cơ sở.`),
          canEdit && task(t`Ghi thêm cơ sở`,
            t`Bấm dấu cộng “Thêm cơ sở” ở góc dưới bên phải để mở khung viết tên và địa chỉ.`),
        ],
      },
    },
  },
  "ban-do": {
    intro: () => t`Trang này giúp bạn xem dòng họ theo nơi chốn và theo các mốc trong đời.`,
    sections: {
      "ban-do": {
        summary: () => t`Xem con cháu, mộ phần hoặc di sản theo tỉnh thành.`,
        tasks: () => [
          task(t`Xem một tỉnh`,
            t`Bấm nút hình thanh trượt ở mép phải ô tìm.`,
            t`Bấm ô dưới chữ “Lớp bản đồ” và chọn loại thông tin cần xem trong các lựa chọn đang có.`,
            t`Bấm dấu X ở góc trên bên phải để đóng khung chọn.`,
            t`Bấm một tỉnh hoặc ghim trên bản đồ. Khung bên cạnh sẽ hiện danh sách của tỉnh đó.`,
            t`Bấm dấu X ở góc trên bên phải khung danh sách để quay lại bản đồ.`),
        ],
        article: () => ({ slug: "ban-do", label: t`Hướng dẫn Bản đồ` }),
      },
      "dong-thoi-gian": {
        summary: () => t`Xem các mốc của cả họ hoặc của từng người.`,
        tasks: ({ canEdit }) => [
          task(t`Mở một dòng thời gian`,
            t`Gõ tên thành viên vào ô có hình kính lúp phía trên danh sách.`,
            t`Bấm tên trong kết quả để mở trang ghi các mốc.`),
          canEdit && task(t`Tạo dòng thời gian cho một người`,
            t`Bấm dấu cộng “Thêm dòng thời gian” ở góc dưới bên phải. Khung vừa mở cho bạn chọn người cần tạo.`),
        ],
      },
    },
  },
  quy: {
    intro: () => t`Trang này giúp thành viên theo dõi tiền quỹ và những đóng góp được ghi nhận.`,
    sections: {
      "quy-ho": {
        summary: () => t`Xem số dư và từng khoản thu, chi.`,
        tasks: ({ canEdit }) => [
          task(t`Tìm khoản thu hoặc chi`,
            t`Dùng ô có hình kính lúp trên thẻ số dư để tìm.`,
            t`Bấm nút hình thanh trượt ở mép phải ô nếu muốn chọn quỹ hoặc chọn loại thu, chi.`,
            t`Đóng khung chọn rồi bấm dòng giao dịch để xem chi tiết.`),
          canEdit && task(t`Ghi khoản thu hoặc chi`,
            t`Bấm dấu cộng “Ghi giao dịch” ở góc dưới bên phải.`,
            t`Chọn thu hay chi, điền số tiền và các thông tin trong bảng.`,
            t`Kiểm tra lại số tiền và loại thu hoặc chi.`,
            t`Bấm “Lưu” có dấu kiểm ở cuối khung để ghi giao dịch vào quỹ. Trang không có nút hoàn tác ngay sau khi lưu.`),
        ],
      },
      "bang-vang": {
        summary: () => t`Đọc các ghi nhận công đức và thành tích.`,
        tasks: ({ canEdit }) => [
          task(t`Tìm một ghi nhận`,
            t`Gõ tên hoặc vài chữ trong ghi chú vào ô có hình kính lúp phía trên.`,
            t`Bấm dòng trong kết quả để đọc chi tiết.`),
          canEdit && task(t`Thêm ghi nhận`,
            t`Bấm dấu cộng “Ghi công đức” ở góc dưới bên phải để mở khung viết người và nội dung công đức.`),
        ],
        article: () => ({ slug: "di-san-quy-bang-vang", label: t`Hướng dẫn di sản, quỹ và công đức` }),
      },
    },
  },
  members: {
    intro: () => t`Trang này giúp người phụ trách mời thành viên và xem ai đang có quyền vào gia phả.`,
    sections: {
      main: {
        summary: () => t`Xem thành viên và mời người mới.`,
        tasks: () => [
          task(t`Xem quyền của một thành viên`,
            t`Gõ tên vào ô có hình kính lúp phía trên danh sách.`,
            t`Bấm dòng thành viên trong kết quả để mở khung xem vai trò của họ.`),
          task(t`Mời thành viên`,
            t`Bấm dấu cộng “Mời thành viên” ở góc dưới bên phải. Khung mời sẽ mở ra.`,
            t`Bấm ô chọn cách mời ở đầu khung.`,
            {
              instruction: t`Chọn cách mời bạn cần dùng.`,
              choices: [
                t`“Bằng link” để chuẩn bị đường dẫn gửi đi.`,
                t`“Bằng email” để thêm người đã có tài khoản.`,
              ],
            }),
        ],
        article: () => ({ slug: "vai-tro", label: t`Các vai trò và quyền trong dòng họ` }),
        video: "vai-tro",
      },
    },
  },
  inlaws: {
    intro: () => t`Trang này dành cho người phụ trách nối hai dòng họ qua một thành viên.`,
    sections: {
      confirmed: {
        summary: () => t`Xem các liên kết đã được xác nhận.`,
        tasks: () => [
          task(t`Xem các dòng họ đã nối`,
            t`Bấm ô có hình danh sách dưới tiêu đề rồi chọn dòng “Đã liên kết” có số lượng đi kèm.`,
            t`Đọc tên dòng họ và người làm mối nối ở các dòng bên dưới.`),
        ],
        article: () => ({ slug: "lien-ket-thong-gia", label: t`Hướng dẫn liên kết dòng họ` }),
        video: "thong-gia",
      },
      pending: {
        summary: () => t`Xem đề nghị đã gửi hoặc nhận mà còn chờ xử lý.`,
        tasks: () => [
          task(t`Xem đề nghị đang chờ`,
            t`Bấm ô có hình danh sách dưới tiêu đề rồi chọn dòng “Đang chờ” có số lượng đi kèm. Các đề nghị đang chờ sẽ hiện bên dưới.`),
          task(t`Mở khung đề nghị nối hai họ`,
            t`Bấm dấu cộng “Đề nghị mới” ở góc dưới bên phải. Khung vừa mở cho bạn chọn kiểu liên kết và người làm mối nối.`),
        ],
      },
    },
  },
  "chia-se": {
    intro: () => t`Trang này giúp người phụ trách gửi đường dẫn hoặc mã QR để người khác mở thông tin của dòng họ.`,
    sections: {
      "lien-ket": {
        summary: () => t`Tạo đường dẫn và xem mã QR của đường dẫn đã có.`,
        tasks: () => [
          task(t`Gửi lại một đường dẫn`,
            t`Tìm dòng liên kết cần gửi.`,
            t`Bấm nút hình hai tờ giấy “Sao chép liên kết” ở cuối dòng rồi dán vào tin nhắn.`,
            t`Nếu muốn xem mã để quét, bấm nút hình ô vuông “Mã QR” bên cạnh. Mã mở trong khung chi tiết.`),
          task(t`Tạo đường dẫn mới`,
            t`Bấm dấu cộng “Tạo liên kết mới” ở góc dưới bên phải để mở khung chọn loại thông tin và thời hạn chia sẻ.`),
        ],
      },
      "qr-ca-nhan": {
        summary: () => t`Tải một tệp để in mã QR của những người đã chọn.`,
        tasks: () => [
          task(t`Tải mã để in`,
            t`Tìm tên bằng ô có hình kính lúp ở đầu trang.`,
            t`Đánh dấu ô cạnh tên từng người cần in mã.`,
            t`Kiểm tra số người trên nút có hình mũi tên xuống “Xuất PDF” ở đầu danh sách.`,
            t`Bấm nút đó để tải tệp về máy.`),
        ],
        article: () => ({ slug: "qr-ca-nhan", label: t`Hướng dẫn QR cá nhân` }),
        video: "qr-ca-nhan",
      },
    },
  },
  "cai-dat": {
    intro: () => t`Trang này giúp người phụ trách chọn cách hiển thị, soạn sổ gia phả và quản lý các chi.`,
    sections: {
      chung: {
        summary: () => t`Chọn tính năng, quyền xem công khai và cách trình bày gia phả.`,
        tasks: () => [
          task(t`Xem các tính năng đang bật`,
            t`Tìm khung “Tính năng hiển thị” gần đầu trang.`,
            t`Bấm tên khung nếu đang thu gọn để xem công tắc cạnh từng tính năng.`,
            t`Nếu lỡ đổi công tắc, bạn có thể bấm lại. Trang chỉ ghi lựa chọn khi bạn bấm “Lưu thay đổi”.`),
          task(t`Lưu thay đổi cách hiển thị trong dòng họ`,
            t`Cuộn xuống phần có các lựa chọn về viền ảnh và cách đánh số đời. Chỉnh mục cần đổi.`,
            t`Kiểm tra lại rồi bấm “Lưu thay đổi” ở cuối phần đó để áp dụng cho dòng họ. Khi lưu xong, trang báo “Đã lưu.”`),
        ],
      },
      "so-gia-pha": {
        summary: () => t`Chỉnh thông tin dòng họ và soạn nội dung cho sổ gia phả.`,
        tasks: ({ isAdmin }) => [
          isAdmin && task(t`Sửa tên hoặc mô tả dòng họ`,
            t`Sửa tên hoặc mô tả trong khung thông tin ở đầu trang.`,
            t`Cuộn đến cuối phần sổ gia phả rồi bấm “Lưu thay đổi” có dấu kiểm để lưu.`),
          task(t`Lưu nội dung sổ gia phả`,
            t`Cuộn xuống phần soạn sổ bên dưới thông tin dòng họ.`,
            t`Điền nội dung cần đổi.`,
            t`Đọc lại trước khi bấm “Lưu thay đổi” ở cuối khung. Nội dung mới sẽ thay nội dung sổ đang dùng.`),
        ],
        article: () => ({ slug: "so-gia-pha", label: t`Hướng dẫn sổ gia phả` }),
      },
      chi: {
        summary: () => t`Tìm các chi và xem thông tin như trưởng chi hoặc nhà thờ.`,
        tasks: () => [
          task(t`Tìm một chi`,
            t`Gõ tên chi, trưởng chi hoặc nhà thờ vào ô có hình kính lúp phía trên.`,
            t`Bấm dòng tên chi để xem thông tin.`),
          task(t`Thêm chi`,
            t`Bấm dấu cộng “Thêm chi” ở góc dưới bên phải để mở khung viết tên chi và thông tin đi kèm.`),
        ],
      },
    },
  },
  "ket-noi-ai": {
    intro: () => t`Trang này giúp người phụ trách xem và quản lý quyền kết nối gia phả của ứng dụng AI.`,
    sections: {
      main: {
        summary: () => t`Tìm và kiểm tra các kết nối của dòng họ.`,
        tasks: () => [
          task(t`Tìm một kết nối`,
            t`Gõ tên kết nối hoặc người tạo vào ô có hình kính lúp ở đầu danh sách.`,
            t`Bấm dòng trong kết quả để xem chi tiết kết nối đó.`),
        ],
      },
    },
  },
  menu: {
    intro: () => t`Trang này tập hợp các tính năng bạn được dùng trong dòng họ.`,
    sections: {
      main: {
        summary: () => t`Mở một tính năng theo tên hoặc theo nhóm.`,
        tasks: () => [
          task(t`Mở tính năng cần dùng`,
            t`Cuộn xuống các nhóm tính năng.`,
            t`Bấm ô có hình và tên công việc cần làm để mở trang tương ứng.`,
            t`Nếu chưa thấy, tìm nhóm “Hệ thống” và bấm “Tìm kiếm” có hình kính lúp để mở ô tìm.`),
        ],
      },
    },
  },
} satisfies GuideGroup;
