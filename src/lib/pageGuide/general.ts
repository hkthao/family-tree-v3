import { t } from "@lingui/core/macro";

import { task, type GuideGroup } from "./types";

export function announcementGuideTabs() {
  return [
    { id: "announcements", to: "/announcements", label: t`Thông báo` },
    { id: "changelog", to: "/changelog", label: t`Có gì mới` },
  ];
}

export function helpGuideTabs() {
  return [
    { id: "docs", label: t`Bài viết` },
    { id: "videos", label: "Video" },
  ];
}

export function legalGuideTabs() {
  return [
    { id: "privacy", to: "/chinh-sach-rieng-tu", label: "Chính sách riêng tư" },
    { id: "terms", to: "/dieu-khoan-su-dung", label: "Điều khoản sử dụng" },
  ];
}

export const generalGuides = {
  "thong-bao-cap-nhat": {
    intro: () => t`Trang này giúp bạn đọc tin từ Dòng Họ Việt về tính năng mới, bảo trì và sửa lỗi.`,
    sections: {
      announcements: {
        summary: () => t`Đọc thông báo từ hệ thống và xem tin nào còn chưa đọc.`,
        tasks: ({ isMember }) => [
          task(
            t`Tìm và đọc một thông báo`,
            t`Gõ vài chữ trong tiêu đề hoặc nội dung vào ô có hình kính lúp phía trên danh sách.`,
            t`Bấm dòng có tên tin cần đọc để mở toàn bộ nội dung.`,
            t`Muốn xem theo mức độ, bấm nút hình các thanh trượt ở mép phải ô tìm.`,
            t`Bấm ô “Mọi mức độ” rồi chọn mức cần xem.`,
            t`Đóng khung để xem danh sách đã đổi.`,
          ),
          isMember && task(
            t`Xem và đánh dấu các tin chưa đọc`,
            t`Bấm nút hình các thanh trượt ở mép phải ô tìm.`,
            t`Đánh dấu ô “Chỉ chưa đọc” để danh sách chỉ hiện các tin chưa đọc.`,
            t`Nếu còn tin chưa đọc, cuối khung có nút hình dấu kiểm với chữ “Đánh dấu tất cả đã đọc” và số tin.`,
            t`Bấm nút đó để đánh dấu các tin cùng lúc.`,
          ),
        ],
      },
      changelog: {
        summary: () => t`Xem các cập nhật đã công bố về tính năng, sửa lỗi và bảo trì.`,
        tasks: () => [
          task(
            t`Tìm và đọc một cập nhật`,
            t`Gõ vài chữ vào ô có hình kính lúp phía trên danh sách. Kết quả sẽ đổi theo tiêu đề và nội dung khớp với chữ bạn gõ.`,
            t`Muốn xem theo mức độ, bấm nút hình các thanh trượt ở mép phải ô tìm.`,
            t`Bấm ô “Mọi mức độ” có hình thẻ, rồi chọn mức cần xem và đóng khung.`,
            t`Bấm dòng có tên bản cập nhật để đọc toàn bộ nội dung trong khung bên cạnh.`,
            t`Bấm dấu X ở góc trên bên phải của khung để về danh sách.`,
          ),
        ],
      },
    },
  },
  "thong-bao-chi-tiet": {
    intro: () => t`Trang này cho bạn đọc trọn một thông báo của Dòng Họ Việt.`,
    sections: {
      main: {
        summary: () => t`Xem nội dung, ngày đăng và hạn của thông báo nếu có.`,
        tasks: () => [
          task(
            t`Đọc tin và về danh sách`,
            t`Xem mức độ của tin trên tiêu đề và ngày đăng bên dưới tiêu đề.`,
            t`Cuộn xuống đọc nội dung. Nếu tin có hạn, ngày hết hạn nằm ở cuối bài.`,
            t`Bấm chữ “Thông báo” trên đường dẫn phía trên tiêu đề để về danh sách.`,
          ),
        ],
      },
    },
  },
  "tro-giup": {
    intro: () => t`Trang này giúp bạn tìm bài viết và video chỉ cách dùng Dòng Họ Việt.`,
    sections: {
      docs: {
        summary: () => t`Tìm bài hướng dẫn theo tên hoặc theo chủ đề.`,
        tasks: () => [
          task(
            t`Tìm và đọc bài hướng dẫn`,
            t`Gõ vài chữ vào ô có hình kính lúp phía trên danh sách. Bạn có thể gõ không dấu. Danh sách bên dưới sẽ đổi theo chữ bạn gõ.`,
            t`Bấm dòng có tên bài và hình cuộn giấy để mở nội dung trong khung đọc.`,
          ),
          task(
            t`Chuyển sang xem video`,
            t`Bấm nút hình các thanh trượt ở mép phải ô tìm. Trong phần “Loại hướng dẫn”, bấm ô “Bài viết” rồi chọn “Video” để mở danh sách video.`,
          ),
        ],
      },
      videos: {
        summary: () => t`Xem các đoạn phim ngắn chỉ từng thao tác.`,
        tasks: () => [
          task(
            t`Tìm và mở video`,
            t`Gõ vài chữ vào ô “Tìm theo từ khoá…” dưới hàng “Bài viết” và “Video”. Bạn cũng có thể bấm một nút tên chủ đề ngay dưới ô tìm để chỉ xem video về chủ đề đó.`,
            t`Bấm hình có nút tam giác của video cần xem. Khung phát video sẽ mở ra.`,
          ),
          task(
            t`Trở về bài viết hướng dẫn`,
            t`Bấm nút chữ “Bài viết” ở bên trái “Video”, ngay trên ô tìm. Danh sách bài hướng dẫn sẽ mở ra.`,
          ),
        ],
      },
    },
  },
  "tro-giup-bai-viet": {
    intro: () => t`Trang này trình bày trọn một bài hướng dẫn dùng Dòng Họ Việt.`,
    sections: {
      main: {
        summary: () => t`Đọc bài đang mở hoặc chuyển sang bài khác trong mục lục.`,
        tasks: () => [
          task(
            t`Đọc tiếp hoặc chọn bài khác`,
            t`Cuộn đến cuối bài. Nếu thấy ô “← Trước” bên trái hoặc “Tiếp →” bên phải, bấm vào ô có tên bài bạn muốn đọc.`,
            t`Trên màn hình rộng, bấm tên một bài ở cột mục lục bên trái để mở bài đó. Trên điện thoại, bấm chữ “Hướng dẫn” phía trên tiêu đề để về danh sách bài.`,
          ),
        ],
      },
    },
  },
  "so-tay": {
    intro: () => t`Trang này giúp bạn tra cứu phong tục, nghi lễ và tín ngưỡng ở các vùng Việt Nam.`,
    sections: {
      main: {
        summary: () => t`Tìm bài theo từ khoá, chủ đề hoặc vùng.`,
        tasks: () => [
          task(
            t`Tìm bài về một phong tục`,
            t`Gõ tên phong tục hoặc tình huống bạn quan tâm, như nhà mới, vào ô có hình kính lúp phía trên. Các bài khớp sẽ hiện bên dưới.`,
            t`Muốn xem theo chủ đề hoặc vùng, bấm nút hình các thanh trượt ở mép phải ô tìm.`,
            t`Bấm ô “Mọi chủ đề” hoặc “Mọi vùng”, chọn dòng cần xem rồi đóng khung.`,
            t`Bấm vào tên bài trong danh sách để mở nội dung trong khung đọc.`,
          ),
        ],
      },
    },
  },
  "so-tay-bai-viet": {
    intro: () => t`Trang này giải thích một phong tục và cách thực hiện theo từng nơi hoặc gia đình.`,
    sections: {
      main: {
        summary: () => t`Đọc bài, xem nguồn tham khảo và gửi bài cho người khác.`,
        tasks: ({ isMember }) => [
          task(
            t`Đọc bài và tìm bài liên quan`,
            t`Cuộn xuống dưới tiêu đề để đọc từng phần. Nếu có khung “Tóm lược”, xem nhanh thời điểm và người áp dụng ở đó.`,
            t`Nếu thấy phần “Bài liên quan” gần cuối bài, bấm vào tên bài để đọc tiếp. Các nguồn tham khảo, nếu có, nằm ở cuối bài.`,
          ),
          task(
            t`Gửi bài cho người khác`,
            t`Bấm nút “Chia sẻ” có hình chia sẻ ở thanh dưới màn hình.`,
            {
              instruction: t`Làm tiếp theo thông báo trên máy.`,
              choices: [
                t`Nếu máy mở khung chia sẻ, chọn nơi muốn gửi.`,
                t`Nếu máy báo đã chép liên kết, dán đường dẫn vào tin nhắn.`,
              ],
            },
          ),
          isMember && task(
            t`Lưu bài đang đọc`,
            t`Bấm nút có hình ngôi sao “Lưu” ở thanh dưới màn hình, cạnh “Chia sẻ”. Khi đã lưu, nút hiện “Đã lưu”.`,
            t`Bấm lại nút này nếu muốn bỏ lưu.`,
          ),
        ],
      },
    },
  },
  podcast: {
    intro: () => t`Trang này tập hợp các tập kể chuyện ngắn để bạn mở nghe khi rảnh.`,
    sections: {
      main: {
        summary: () => t`Tìm tập theo tên hoặc nội dung, rồi mở tập nghe.`,
        tasks: () => [
          task(
            t`Tìm và mở một tập`,
            t`Gõ vài chữ vào ô có hình kính lúp phía trên danh sách. Muốn xem tập cũ trước, bấm nút hình các thanh trượt ở mép phải ô tìm, chọn “Sắp: Cũ nhất” rồi đóng khung.`,
            t`Bấm vào hình hoặc tên tập trong danh sách để mở khung phát. Nếu không phát được, bấm “Video không phát được? Xem trên Facebook” bên dưới khung.`,
          ),
          task(
            t`Đổi tập hoặc đóng khung phát`,
            t`Ở cuối khung, nếu thấy “Tập trước” hoặc “Tập sau” có hình mũi tên, bấm để chuyển tập.`,
            t`Bấm dấu X ở góc trên bên phải để đóng khung.`,
          ),
        ],
      },
    },
  },
  "gop-y": {
    intro: () => t`Trang này giúp bạn gửi góp ý, báo lỗi và đọc phản hồi của người phụ trách.`,
    sections: {
      main: {
        summary: () => t`Gửi góp ý mới hoặc xem tình trạng của những góp ý đã gửi.`,
        tasks: () => [
          task(
            t`Gửi góp ý hoặc báo lỗi`,
            t`Bấm nút dấu cộng “Gửi góp ý” ở góc dưới bên phải màn hình để mở khung viết.`,
            {
              instruction: t`Bấm ô “Loại phản hồi” và chọn một dòng.`,
              choices: [
                t`“Lỗi / sự cố” khi dùng phần mềm bị trục trặc.`,
                t`“Đề xuất / ý kiến” khi muốn góp ý.`,
                t`“Câu hỏi” khi cần hỏi về cách dùng.`,
                t`“Khác” khi lời nhắn thuộc chuyện khác.`,
              ],
            },
            t`Gõ lời nhắn vào ô “Nội dung”. Gõ nhầm thì bạn sửa ngay trong ô.`,
            t`Nếu mở nhầm, bấm dấu X ở góc trên bên phải. Nếu có câu hỏi xác nhận, chọn “Bỏ thay đổi” để đóng hoặc “Tiếp tục nhập” để giữ phần đang viết.`,
            t`Đọc lại trước khi bấm “Gửi” ở cuối khung. Khi gửi thành công, khung tự đóng và góp ý hiện trong danh sách. Góp ý chỉ sửa hoặc xoá được khi còn “Chờ xem”.`,
          ),
          task(
            t`Xem trạng thái và đọc phản hồi`,
            t`Gõ vài chữ vào ô có hình kính lúp phía trên danh sách nếu cần tìm.`,
            t`Bấm dòng góp ý để mở nội dung, tình trạng xử lý và phản hồi nếu có.`,
            t`Nếu thấy “Chờ xem”, hệ thống vẫn ghi nhận là người phụ trách chưa xem.`,
          ),
          task(
            t`Sửa hoặc xoá góp ý còn chờ xem`,
            t`Với góp ý còn chờ xem, bấm nút hình bút “Sửa” ở cuối khung.`,
            {
              instruction: t`Trong khung sửa, chọn việc bạn muốn làm.`,
              choices: [
                t`Viết lại phần cần sửa. Kiểm tra nội dung rồi bấm “Lưu”.`,
                t`Bấm “Hủy” để trở về phần xem góp ý.`,
                t`Chỉ khi chắc chắn muốn bỏ hẳn, bấm “Xoá” rồi xác nhận “Xoá”. Góp ý đã xoá không lấy lại được trên trang này.`,
              ],
            },
          ),
        ],
      },
    },
  },
  "chinh-sach-dieu-khoan": {
    intro: () => t`Trang này giải thích cách Dòng Họ Việt dùng dữ liệu và các quy định khi dùng dịch vụ.`,
    sections: {
      privacy: {
        summary: () => t`Xem dữ liệu nào được thu thập, dùng vào việc gì và bạn có những quyền gì.`,
        tasks: () => [
          task(
            t`Đọc về dữ liệu và quyền của mình`,
            t`Bấm chữ “Chính sách riêng tư” trong hàng ngay dưới phần giới thiệu để mở chính sách. Ngày cập nhật nằm ở đầu nội dung.`,
            t`Cuộn đến “Chúng tôi thu thập gì, để làm gì” để đọc cách dữ liệu được dùng. Phần “Quyền của bạn” gần cuối trang giải thích cách yêu cầu xem, sửa hoặc xoá dữ liệu.`,
            t`Nếu cần hỏi về dữ liệu, bấm chữ có gạch chân “trang Liên hệ” trong phần “Ai xử lý dữ liệu của bạn” gần đầu bài. Trang liên hệ sẽ mở ra.`,
          ),
        ],
      },
      terms: {
        summary: () => t`Đọc quy định về tài khoản, gia phả và nội dung bạn đăng.`,
        tasks: () => [
          task(
            t`Đọc quy định và tìm nơi liên hệ`,
            t`Bấm chữ “Điều khoản sử dụng” trong hàng ngay dưới phần giới thiệu để mở điều khoản. Ngày cập nhật nằm ở đầu nội dung.`,
            t`Cuộn đến “Dữ liệu gia phả và quyền trong dòng họ” để đọc về quyền trong gia phả, hoặc “Những điều không được làm” để xem các quy định khi sử dụng.`,
            t`Nếu có câu hỏi hoặc khiếu nại, cuộn tới “Liên hệ và thay đổi” gần cuối trang.`,
            t`Bấm chữ có gạch chân “trang Liên hệ” để mở trang gửi câu hỏi.`,
          ),
        ],
      },
    },
  },
} satisfies GuideGroup;
