import { t } from "@lingui/core/macro";

import { clanGuides } from "./pageGuide/clan";
import { generalGuides } from "./pageGuide/general";
import { platformGuides } from "./pageGuide/platform";
import { task, type Guide, type GuideOptions, type Task } from "./pageGuide/types";

export type { GuideOptions } from "./pageGuide/types";

const addedGuides = { ...clanGuides, ...platformGuides, ...generalGuides };

export function pageGuideIntro(page: GuidePage, options: GuideOptions = {}) {
  const { isMember } = options;
  switch (page) {
    case "do-vui":
      return t`Trang này giúp bạn thử sức với các câu hỏi về dòng họ và gửi lời mời cho người nhà.`;
    case "tree":
      return t`Trang này vẽ các đời trong dòng họ. Bạn có thể chọn một người để xem tổ tiên hoặc con cháu của người đó.`;
    case "people":
      return t`Trang này giúp bạn tìm tên và mở hồ sơ trong dòng họ. Tuỳ mục đang có, bạn còn có thể tra quan hệ và cách gọi nhau.`;
    case "relations":
      return t`Trang này giúp bạn chọn một người để xem tổ tiên, người thân và các đời con cháu của người đó.`;
    case "lich":
      return isMember
        ? t`Trang này giúp bạn xem các ngày giỗ, sinh nhật và sự kiện của dòng họ. Bạn cũng có thể tra ngày âm và ngày dương.`
        : t`Trang này giúp bạn xem các ngày giỗ, sinh nhật và sự kiện của dòng họ.`;
    case "thiep":
      return t`Trang này giúp bạn tìm lại thiệp đã tạo, lấy đường dẫn để gửi và tạo thiệp mới.`;
    case "du-lieu":
      return t`Trang này giúp bạn biết gia phả còn thiếu gì và chỗ nào cần đối chiếu. Bạn cũng có thể xem lại những thay đổi đã ghi.`;
    default:
      return addedGuides[page].intro();
  }
}

const chooseTreePerson = () =>
  task(
    t`Đưa một người vào giữa hình`,
    t`Bấm ô có hình người ngay trên hình.`,
    t`Gõ tên vào ô “Tìm người làm trung tâm” trong khung chọn. Bạn có thể gõ tên không dấu.`,
    t`Bấm đúng tên trong kết quả. Nếu có người trùng tên, xem thêm đời và năm sinh. Hình sẽ vẽ lại quanh người vừa chọn.`,
    t`Muốn về gốc cây, mở lại ô này và chọn dòng đầu “Chọn thuỷ tổ làm trung tâm”.`,
  );

const moveFlat = () =>
  task(
    t`Nhìn gần hoặc dịch hình`,
    t`Trên máy tính, giữ chuột trái rồi kéo để dịch hình.`,
    t`Lăn bánh xe chuột để phóng to hoặc thu nhỏ.`,
    t`Trên điện thoại, vuốt một ngón để dịch hình.`,
    t`Đặt hai ngón lên hình, kéo xa nhau để phóng to hoặc chụm lại để thu nhỏ.`,
  );

const ladder: Guide = {
  summary: () => t`Xem từng đời tổ tiên hoặc con cháu trên hình bậc thang.`,
  tasks: () => [
    task(
      t`Chọn người và xem từng đời`,
      t`Bấm ô có hình người phía trên bậc thang.`,
      t`Gõ tên rồi bấm người cần xem. Người vừa chọn có viền đỏ trên hình.`,
      t`Bấm nút hình các thanh trượt ở bên phải ô chọn người. Khung “Tuỳ chọn bậc thang” sẽ mở ra.`,
      t`Ở “Đi lên theo”, chọn “Bên nội (theo cha)” hoặc “Bên ngoại (theo mẹ)”. Ở “Đi xuống theo”, nếu có ô “Chọn người con”, chọn một người để xem các đời tiếp theo của nhánh đó.`,
    ),
    task(
      t`Xem rõ tên hoặc lưu hình`,
      t`Trên máy tính, rê chuột lên người trong hình để làm nổi tên.`,
      t`Bấm vào hình rồi lăn bánh xe chuột để nhìn gần hơn.`,
      t`Giữ chuột trái và kéo khi hình đã phóng to.`,
      t`Trên điện thoại, chạm vào người để làm nổi tên.`,
      t`Dùng hai ngón kéo ra hoặc chụm lại để đổi cỡ hình.`,
      t`Dùng các nút dấu cộng và dấu trừ ở góc dưới bên phải của hình nếu khó dùng hai ngón.`,
      t`Trên máy tính, bấm “Tải hình” có mũi tên xuống, bên phải ô chọn người. Trên điện thoại, mở “Tuỳ chọn” rồi tìm nút này dưới “Hình ảnh”. Hình sẽ được lưu về máy.`,
    ),
  ],
  article: () => ({
    slug: "duong-truc-he",
    label: t`Đường trực hệ “từ tôi về thuỷ tổ”`,
  }),
};

const relations: Guide = {
  summary: () => t`Xem người thân của một người, từ các đời tổ tiên đến các đời con cháu.`,
  tasks: () => [
    task(
      t`Xem người thân của một người`,
      t`Bấm ô tên có hình người ở phía trên.`,
      t`Gõ tên cần tra rồi bấm đúng tên trong kết quả.`,
      t`Cuộn xuống để xem từng nhóm, như “Vợ / chồng”, “Anh chị em” và “Con cháu”.`,
      t`Bấm tên người thân trong bảng để chuyển sang xem quan hệ của người đó. Muốn mở hồ sơ, bấm “Mở hồ sơ →” ở cuối khung thông tin đầu tiên.`,
    ),
    task(
      t`Tải bản để đọc hoặc in`,
      t`Khi đã có kết quả, bấm nút mũi tên xuống “Xuất PDF” ở bên phải ô chọn người. Trên màn hình hẹp, nút chỉ hiện hình mũi tên.`,
      t`Trong khung vừa mở, đánh dấu ô cạnh dòng biểu đồ quạt tổ tiên hoặc con cháu nếu muốn in kèm.`,
      t`Chọn số đời cho biểu đồ đã đánh dấu.`,
      t`Bấm “Tải PDF” ở cuối khung. Máy sẽ lưu bản để đọc hoặc in.`,
    ),
  ],
};

const originalGuides = {
  "do-vui": {
    main: {
      summary: () => t`Chọn câu hỏi, chơi thử hoặc ghi điểm cho lượt chơi tuần này.`,
      tasks: ({ isMember }) => [
        !isMember && task(
          t`Ai có thể chơi?`,
          t`Bạn cần là thành viên dòng họ để chơi.`,
        ),
        isMember && task(
          t`Chọn câu hỏi và bắt đầu`,
          t`Ở “Xưng hô theo miền”, bấm “Bắc”, “Trung” hoặc “Nam” để chọn cách gọi người thân.`,
          t`Ở “Mảng câu hỏi”, chọn “Tất cả mảng” hoặc một mảng bạn thích. Ô bị mờ là chưa đủ dữ liệu.`,
          {
            instruction: t`Ở “Cách chơi”, chọn một trong hai ô đang mở.`,
            choices: [
              t`“Chơi tính điểm” dùng bộ đề “Tất cả mảng” và có đếm giờ. Chỉ lượt đầu trong tuần được lưu điểm.`,
              t`“Chơi luyện” cho bạn đọc và trả lời theo nhịp của mình. Lượt luyện không lưu điểm tuần.`,
            ],
          },
          {
            instruction: t`Bấm một nút ở cuối khung.`,
            choices: [
              t`“Chơi ngay” để bắt đầu. Bấm vào đáp án bạn chọn rồi bấm “Câu tiếp”. Sau câu cuối, bấm “Xem kết quả”.`,
              t`“Chia sẻ” để gửi lời mời chơi bộ đề tuần khi có nút này.`,
            ],
          },
          t`Nếu muốn dừng giữa lượt, bấm dấu X ở góc trên bên trái màn chơi. Bạn sẽ về trang chọn câu hỏi.`,
        ),
        isMember && task(
          t`Xem kết quả và gửi cho người nhà`,
          t`Trong “Kết quả tuần này”, xem số câu đúng, sai và số điểm của bạn.`,
          t`Bấm “Điểm theo mảng” để xem số câu đúng trong từng mảng.`,
          t`Gõ tên vào ô “Tên của bạn”. Tên này hiện trên bảng xếp hạng và trên ảnh.`,
          t`Bấm “Lưu điểm” để đưa điểm tuần này lên “Bảng xếp hạng” cho cả họ cùng xem. Đã lưu rồi thì không sửa được, nên đọc lại tên trước khi bấm.`,
          t`Ở “Bảng xếp hạng”, bấm “Tuần này” hoặc “Mọi tuần” để xem ai đang đứng đầu.`,
          t`Bấm “Khoe điểm” để chia sẻ ảnh kết quả, hoặc bấm “Rủ người nhà” để gửi lời mời chơi.`,
        ),
      ],
    },
  },
  tree: {
    "2d": {
      summary: ({ showLineage }) =>
        showLineage
          ? t`Xem đường từ người đại diện của bạn lên các đời tổ tiên.`
          : t`Xem các thẻ tên nối với nhau bằng đường chỉ quan hệ gia đình.`,
      tasks: ({ showOverview, showImageExport, showLineage }) =>
        showLineage
          ? [
              task(
                t`Xem đường về Thuỷ tổ`,
                t`Nếu thấy câu “Bạn là ai trong gia phả này?”, gõ tên mình vào ô tìm rồi bấm đúng tên trong kết quả.`,
                t`Xem các đời hiện trên hình. Ở chỗ có hai lựa chọn, bấm “Bên nội” hoặc “Bên ngoại” để xem tiếp theo cha hoặc mẹ.`,
              ),
            ]
          : [
              chooseTreePerson(),
              task(
                t`Mở hồ sơ hoặc xem một nhánh`,
                t`Nếu có dòng “Chạm để di chuyển / phóng to cây” giữa hình, chạm vào đó trước.`,
                t`Bấm vào thẻ tên trên cây. Trong khung vừa mở, chọn “Xem chi tiết” để mở hồ sơ hoặc “Xem nhánh người này trên cây” để xem nhánh của người đó.`,
              ),
              moveFlat(),
              showOverview &&
                task(
                  t`Tìm lại toàn cảnh`,
                  t`Ở góc dưới bên phải của cây, bấm nút hình vòng tròn có bốn vạch ngắn bên ngoài, tên “Toàn cảnh”. Phần cây đang mở sẽ thu lại vừa khung.`,
                  t`Nếu muốn vuốt để cuộn trang trên điện thoại, bấm “Khoá để cuộn trang” ở góc trên bên phải của cây khi nút này hiện.`,
                ),
              showImageExport &&
                task(
                  t`Lưu hình cây`,
                  t`Ở góc dưới bên phải của cây, bấm nút hình mũi tên xuống để mở khung chọn ảnh.`,
                  t`Bấm “Ảnh PNG” để lưu phần đang xem hoặc “Ảnh vector (SVG)” để lưu cả cây và in khổ lớn.`,
                ),
            ],
    },
    "3d": {
      summary: () => t`Xoay hình cây để xem các nhánh từ nhiều phía.`,
      tasks: () => [
        chooseTreePerson(),
        task(
          t`Xoay cây và nhìn gần hơn`,
          t`Trên máy tính, giữ chuột trái rồi kéo để xoay.`,
          t`Giữ chuột phải rồi kéo để dịch cây.`,
          t`Lăn bánh xe chuột để phóng to hoặc thu nhỏ.`,
          t`Trên điện thoại, vuốt một ngón để xoay.`,
          t`Dùng hai ngón kéo ra hoặc chụm lại để đổi cỡ hình. Kéo cả hai ngón cùng chiều để dịch cây.`,
          t`Nếu lạc hướng, trên máy tính bấm phím R để về toàn cảnh. Muốn xem lại cách dùng, tìm ô “Cách xem” hoặc dấu hỏi ở góc dưới bên trái cây.`,
        ),
        task(
          t`Xem thông tin một người`,
          t`Bấm hoặc chạm vào thẻ tên trên cây. Khung chọn việc sẽ mở ra.`,
          t`Bấm “Xem chi tiết” để mở hồ sơ người đó. Khung hồ sơ sẽ mở bên cạnh cây.`,
        ),
      ],
    },
    folder: {
      summary: () => t`Mở từng dòng tên để lần theo con cháu như mở từng nhánh trong một danh sách.`,
      tasks: () => [
        task(
          t`Mở và thu các nhánh`,
          t`Bấm mũi tên nhỏ bên trái tên người có con. Tên các con sẽ hiện bên dưới, lùi vào một chút.`,
          t`Bấm lại mũi tên để gấp nhánh.`,
          t`Khi ô tìm đang trống, bấm nút hai mũi tên xuống ở bên phải ô tìm nếu nút này hiện. Nút “Mở rộng tất cả” mở một số đời đầu. Muốn xem sâu hơn, bấm mũi tên cạnh từng tên.`,
          t`Bấm nút hai mũi tên lên ở cùng chỗ để thu gọn các nhánh.`,
        ),
        task(
          t`Tìm tên hoặc xem riêng một nhánh`,
          t`Gõ tên vào ô tìm phía trên danh sách.`,
          t`Đọc tên và thông tin bên cạnh trong kết quả. Xoá chữ trong ô tìm để trở lại danh sách cây.`,
          t`Ở dòng có nút hình cây bên phải, bấm nút đó để xem từ người ấy trở xuống. Muốn trở lại, bấm “Xem cả cây” ở dòng báo tên nhánh phía trên danh sách.`,
        ),
      ],
    },
    fan: {
      summary: () => t`Xem tổ tiên hoặc con cháu theo từng vòng quanh một người.`,
      tasks: () => [
        task(
          t`Chọn kiểu quạt và số đời`,
          t`Bấm nút hình các thanh trượt ở bên phải ô chọn người, ngay trên hình quạt. Khung “Tuỳ chọn cây” sẽ mở ra.`,
          t`Chọn “Quạt tổ tiên” hoặc “Quạt con cháu”, rồi chọn dòng “Số đời” theo ý bạn. Mỗi vòng của quạt là một đời.`,
          t`Đóng khung chọn.`,
          t`Bấm hoặc chạm vào một ô có tên trên quạt để đưa người ấy vào giữa.`,
        ),
        moveFlat(),
        task(
          t`Đưa quạt về giữa khung`,
          t`Ở góc dưới bên phải của hình, bấm nút “Vừa khung”, hình vòng tròn có bốn vạch ngắn bên ngoài. Hình quạt sẽ hiện vừa trong khung.`,
        ),
      ],
    },
    ladder,
  },
  people: {
    people: {
      summary: () => t`Tìm người theo tên hoặc xem các hồ sơ theo chi và đời.`,
      tasks: ({ canEdit, hasSelection }) => [
        task(
          t`Tìm và mở hồ sơ`,
          t`Gõ tên vào ô tìm có hình kính lúp phía trên danh sách. Kết quả sẽ đổi theo chữ bạn gõ.`,
          t`Bấm tên người trong kết quả để mở hồ sơ. Nếu chưa thấy đúng người, thử gõ ít chữ hơn.`,
        ),
        task(
          t`Xem theo chi, theo đời hoặc đổi cách trình bày`,
          t`Bấm nút hình các thanh trượt ở mép phải ô tìm. Khung chọn sẽ mở ra.`,
          t`Chọn “Danh sách” hoặc “Thẻ”. Nếu chỉ muốn xem một chi hay một đời, bấm ô “Tất cả chi” hoặc “Tất cả đời” rồi chọn dòng cần xem.`,
          t`Bấm dấu X phía trên bên phải để đóng khung và xem kết quả.`,
          t`Nếu thấy ít người quá, mở lại khung rồi chọn “Tất cả chi” và “Tất cả đời”.`,
        ),
        canEdit &&
          (hasSelection
            ? task(
                t`Đổi chi hoặc đặt nơi ở cho người đã chọn`,
                t`Tìm hàng có chữ “Đã chọn” phía trên danh sách.`,
                t`Kiểm tra số người trước khi làm tiếp.`,
                t`Bấm nút hình ô vuông nhỏ “Đổi chi / quản lý chi” hoặc nút hình ghim “Đặt nơi ở”. Khung vừa mở cho bạn chọn chi hoặc nhập nơi ở cho những người đã chọn.`,
              )
            : task(
                t`Thêm người vào danh bạ`,
                t`Bấm nút nổi hình dấu cộng “Thêm” ở góc dưới bên phải màn hình.`,
                {
                  instruction: t`Chọn cách thêm người.`,
                  choices: [
                    t`“Thêm người” để mở khung viết hồ sơ. Nếu mở nhầm, bấm dấu X ở góc trên bên phải.`,
                    t`“Nhập từ Excel” nếu đã có bảng tên người.`,
                    t`“Nhập từ GEDCOM” nếu đã có tệp từ phần mềm gia phả.`,
                  ],
                },
              )),
      ],
      article: () => ({ slug: "them-sua-xoa", label: t`Thêm, sửa, xoá người` }),
    },
    relations,
    ladder,
    kinship: {
      summary: () => t`Chọn hai người để biết người thứ nhất gọi người thứ hai là gì.`,
      tasks: () => [
        task(
          t`Tra cách gọi nhau`,
          t`Trong phần “Chọn hai người”, bấm ô có hình người cạnh số 1.`,
          t`Gõ tên người sẽ xưng rồi bấm tên trong kết quả.`,
          t`Bấm ô cạnh số 2.`,
          t`Gõ tên người được gọi rồi bấm tên trong kết quả. Khi đủ hai người, đọc cách gọi ở phần “Kết quả” bên dưới. Xem “Cách gọi khác” nếu có.`,
          t`Muốn tra chiều ngược lại, bấm “Đổi chỗ”, nút có hai mũi tên dưới hai ô. Muốn bỏ cả hai tên và bắt đầu lại, bấm “Chọn lại” có dấu X cạnh đó.`,
        ),
      ],
      article: () => ({ slug: "xung-ho", label: t`Tra cứu xưng hô` }),
      video: "xung-ho",
    },
  },
  relations: {
    table: relations,
    ladder,
  },
  lich: {
    "su-kien": {
      summary: () => t`Xem ngày giỗ, sinh nhật và các sự kiện của dòng họ.`,
      tasks: ({ canEdit, isMember }) => [
        task(
          t`Tìm sự kiện và đổi cách xem`,
          t`Xem khung “Giỗ sắp tới” ở đầu mục để biết ngày giỗ trong 30 ngày tới. Muốn tìm theo tên người hay tên sự kiện, gõ vào ô có kính lúp bên dưới khung.`,
          t`Bấm nút hình các thanh trượt ở mép phải ô tìm.`,
          {
            instruction: t`Chọn một mục trong “Cách xem”.`,
            choices: [
              t`“Danh sách” để xem từng dòng.`,
              t`“Lưới” để xem từng thẻ.`,
              t`“Lịch” để xem theo ngày.`,
            ],
          },
          t`Nếu chọn danh sách hoặc lưới, bạn có thể đổi “Khoảng thời gian” ngay bên dưới.`,
          t`Bấm dấu X ở góc trên bên phải để đóng khung chọn.`,
          t`Nếu đang xem lịch, bấm mũi tên hai bên tên tháng để đổi tháng.`,
          t`Bấm vào ô ngày trên lịch để mở khung sự kiện của ngày đó.`,
          t`Bấm dấu X ở góc trên bên phải khung để quay lại lịch.`,
        ),
        canEdit &&
          task(
            t`Thêm sự kiện của dòng họ`,
            t`Bấm nút dấu cộng “Thêm sự kiện” ở góc dưới bên phải khung “Giỗ sắp tới”. Khung viết sự kiện sẽ mở ra.`,
            t`Điền tên, chọn loại sự kiện và chọn “Dương lịch” hoặc “Âm lịch” trước khi nhập ngày.`,
            t`Đánh dấu “Lặp lại hằng năm” nếu sự kiện diễn ra mỗi năm.`,
            t`Nếu mở nhầm, bấm “Hủy” ở cuối khung để về danh sách.`,
            t`Kiểm tra lại ngày rồi bấm “Thêm” ở cuối khung. Sự kiện được ghi ngay khi thêm thành công.`,
          ),
        isMember &&
          task(
            t`Đưa sự kiện vào lịch riêng`,
            t`Bấm nút hình các thanh trượt ở mép phải ô tìm.`,
            t`Cuộn tới “Đăng ký và tải lịch”.`,
            t`Bấm nút hình lịch “Đăng ký lịch Google / Apple (tự cập nhật)” để mở khung đăng ký, hoặc bấm nút mũi tên xuống “Tải file .ics để nhập vào lịch” để lưu tệp về máy.`,
          ),
      ],
      video: "web-push",
      videoWhen: ({ isMember }) => isMember,
    },
    "am-duong": {
      summary: () => t`Xem lịch âm và dương, đổi ngày giữa hai lịch hoặc tìm ngày đẹp cho một việc.`,
      tasks: () => [
        task(
          t`Xem theo ngày hoặc theo tháng`,
          t`Bấm nút hình các thanh trượt ở mép phải ô tìm để mở “Tuỳ chọn hiển thị”. Ở “Chế độ xem”, chọn “Lịch ngày” hoặc “Lịch tháng”, rồi đóng khung.`,
          t`Trong “Lịch ngày”, bấm mũi tên bên trái hoặc bên phải số ngày lớn để sang ngày trước hoặc ngày sau. Các thông tin của ngày sẽ đổi theo.`,
          t`Trong “Lịch tháng”, bấm mũi tên ở hai đầu hàng chọn tháng và năm để đổi tháng.`,
          t`Bấm vào ô ngày cần xem rồi đọc chi tiết bên dưới.`,
        ),
        task(
          t`Đổi ngày âm và ngày dương`,
          t`Mở lại khung bằng nút hình các thanh trượt ở mép phải ô tìm.`,
          t`Chọn “Đổi ngày” trong “Chế độ xem”, rồi đóng khung.`,
          t`Ở khung trên “Dương lịch → Âm lịch”, chọn ngày dương để xem ngày âm ngay bên dưới. Ở khung dưới “Âm lịch → Dương lịch”, chọn ngày, tháng và điền năm âm. Nếu là tháng nhuận, đánh dấu “Tháng nhuận”. Ngày dương hiện bên dưới khi ngày đã nhập hợp lệ.`,
          t`Bấm nút hình lịch “Xem ngày này trên lịch” dưới kết quả để mở tờ lịch của ngày vừa đổi.`,
        ),
        task(
          t`Tìm ngày đẹp cho một việc`,
          t`Khi đang xem “Lịch ngày” hoặc “Lịch tháng”, cuộn xuống “Tìm ngày đẹp cho việc lớn”.`,
          t`Bấm vào việc cần xem rồi chọn khoảng thời gian bên dưới. Danh sách ngày phù hợp sẽ hiện ở cuối khung.`,
        ),
      ],
      videoWhen: () => false,
    },
  },
  thiep: {
    "danh-sach": {
      summary: () => t`Tìm, gửi lại hoặc tạo thiệp của dòng họ.`,
      tasks: () => [
        task(
          t`Tìm thiệp đã tạo và lấy đường dẫn`,
          t`Gõ tên người nhận, người gửi hoặc lời chúc vào ô có kính lúp ở đầu danh sách. Kết quả sẽ đổi theo chữ bạn gõ.`,
          t`Bấm nút hình các thanh trượt ở mép phải ô tìm để chọn loại thiệp hoặc chọn “Còn hạn”.`,
          t`Đóng khung để xem kết quả.`,
          t`Ở dòng thiệp còn hạn, bấm nút hình hai tờ giấy “Sao chép link”, nằm bên phải trên máy tính hoặc dưới thông tin thiệp trên điện thoại. Sau đó dán đường dẫn vào tin nhắn để gửi.`,
        ),
        task(
          t`Tạo thiệp mới`,
          t`Bấm nút dấu cộng “Tạo thiệp” ở góc dưới bên phải màn hình. Hai lựa chọn sẽ hiện phía trên nút.`,
          {
            instruction: t`Chọn loại thiệp bạn muốn làm.`,
            choices: [
              t`“Thiệp chúc” để gửi lời chúc.`,
              t`“Thiệp giới thiệu gia phả” để mời người thân góp thông tin.`,
            ],
          },
        ),
      ],
    },
  },
  "du-lieu": {
    "can-bo-sung": {
      summary: () => t`Tìm các hồ sơ còn thiếu thông tin, chẳng hạn cha mẹ, năm sinh hoặc ảnh.`,
      tasks: ({ canEdit }) => [
        task(
          t`Xem thông tin còn thiếu`,
          t`Bấm một nhóm ở hàng trên danh sách, như “Thiếu cha/mẹ” hoặc “Thiếu năm sinh/mất”. Trên điện thoại, vuốt hàng này sang trái để thấy các nhóm phía sau.`,
          t`Số cạnh tên nhóm cho biết có bao nhiêu người trong nhóm.`,
          t`Đọc dòng chữ dưới từng tên để biết còn thiếu gì.`,
          canEdit
            ? t`Bấm tên người cần bổ sung. Nhóm thiếu cha mẹ hoặc năm sinh/mất mở khung sửa nhanh. Các nhóm còn lại mở khung sửa hồ sơ.`
            : t`Bấm dòng tên có mũi tên ở mép phải để mở hồ sơ và kiểm tra thông tin đang có.`,
        ),
      ],
      article: () => ({ slug: "viec-can-lam", label: t`Việc cần làm` }),
      video: "viec-can-lam",
    },
    "thong-ke": {
      summary: () => t`Xem số liệu của dòng họ và tìm những thông tin có thể đã ghi nhầm.`,
      tasks: ({ canEdit }) => [
        task(
          t`Đọc số liệu và kiểm tra một hồ sơ`,
          t`Ở đầu mục “Thống kê gia phả”, đọc các ô như “Tổng số người” và “Còn sống / đã mất”. Các số này dựa trên hồ sơ đã ghi.`,
          t`Cuộn xuống “Dữ liệu cần xem lại”.`,
          t`Đọc lời nhắc bên dưới tên rồi bấm tên để mở hồ sơ đối chiếu.`,
        ),
        canEdit &&
          task(
            t`Ghi năm sinh ước chừng`,
            t`Cuộn xuống “Gợi ý năm sinh”.`,
            t`Đọc năm được gợi ý và dòng giải thích bên dưới tên người.`,
            t`Kiểm tra kỹ trước khi bấm “Áp dụng” ở bên phải dòng. Nút này ghi ngay năm sinh ước chừng vào hồ sơ.`,
          ),
        canEdit &&
          task(
            t`Xử lý hai hồ sơ ghi cùng một người`,
            t`Trong phần “Dữ liệu cần xem lại”, bấm “Gộp người trùng”.`,
            t`Chọn hồ sơ chính ở ô “Giữ lại”.`,
            t`Chọn hồ sơ trùng ở ô “Gộp vào”.`,
            t`Đọc phần “So sánh dữ liệu”. Nếu chọn nhầm, bấm dấu X để đóng khung trước khi gộp.`,
            t`Chỉ bấm “Gộp” và xác nhận khi chắc hai hồ sơ là cùng một người. Quan hệ sẽ chuyển sang hồ sơ giữ lại. Khôi phục hồ sơ bị xoá từ nhật ký không đồng nghĩa với việc tách lại các quan hệ đã chuyển.`,
          ),
      ],
    },
    "nhap-xuat": {
      summary: ({ canEdit, canExport }) =>
        canEdit && canExport
          ? t`Đưa thông tin từ tệp vào gia phả hoặc tải dữ liệu đang có về máy.`
          : canExport
            ? t`Tải dữ liệu gia phả về máy để lưu hoặc chuyển sang nơi khác.`
            : t`Đưa thông tin từ tệp có sẵn vào gia phả.`,
      tasks: ({ canEdit, canExport }) => [
        canEdit &&
          task(
            t`Nhập người từ bảng Excel`,
            t`Ở phần “1. Chọn file Excel / CSV”, bấm “Tải file mẫu (.xlsx)” bên dưới chỗ chọn tệp.`,
            t`Điền vào bảng mẫu rồi lưu trên máy.`,
            t`Quay lên khung viền đứt có mũi tên hướng lên.`,
            t`Bấm “Chọn file” rồi chọn bảng vừa lưu.`,
            t`Đọc phần “2. Kiểm tra dữ liệu” và “3. Xem trước (10 dòng đầu)”. Nếu có lỗi, sửa bảng trên máy rồi chọn lại tệp.`,
            t`Cuộn tới “4. Nhập vào dòng họ” khi đã kiểm tra tệp.`,
            t`Bấm “Nhập vào dòng họ” khi chắc chắn muốn ghi dữ liệu. Trang nhập không có nút hoàn tác toàn bộ. Khi nhập xong, bạn sẽ thấy “Xem danh bạ”.`,
          ),
        canEdit &&
          task(
            t`Nhập tệp từ phần mềm gia phả khác`,
            t`Tìm phần “Nhập từ GEDCOM” bên dưới phần Excel.`,
            t`Bấm “Nhập GEDCOM” rồi chọn tệp trên máy.`,
            t`Đọc phần xem trước. Nếu có lựa chọn xử lý hồ sơ đã có, đọc kỹ trước khi chọn.`,
            t`Chỉ bấm “Nhập vào dòng họ” khi đã kiểm tra xong. Tuỳ cách đã chọn, dữ liệu có thể được ghi vào hồ sơ đang có. Trang nhập không có nút hoàn tác toàn bộ.`,
          ),
        canExport &&
          task(
            t`Tải dữ liệu gia phả về máy`,
            t`Tìm khung “Xuất dữ liệu”.`,
            t`Bấm nút có mũi tên xuống “Xuất GEDCOM” để lưu tệp trao đổi với phần mềm gia phả khác. Ở cùng hàng có các lựa chọn GEDCOM-VN và gói .gpvn.`,
            t`Nếu cần bảng để mở trong Excel, bấm “Xuất CSV” ở phần bên dưới. Tệp này chỉ có chín cột thông tin cơ bản, như họ tên, năm sinh và chi.`,
          ),
      ],
      video: "import-excel",
      videoWhen: ({ canEdit }) => canEdit,
    },
    "nhat-ky": {
      summary: () => t`Xem ai đã thay đổi dữ liệu của dòng họ và thay đổi vào lúc nào.`,
      tasks: ({ canRestore }) => [
        task(
          t`Tìm và đọc một thay đổi`,
          t`Gõ tên người, gia đình hoặc chi vào ô tìm phía trên danh sách. Nếu cần tìm theo loại việc, bấm nút hình thanh trượt ở mép phải ô tìm.`,
          t`Trong khung “Lọc nhật ký”, chọn đối tượng hoặc hành động, chẳng hạn “Người” hoặc “Sửa”.`,
          t`Đóng khung để xem các dòng khớp với lựa chọn.`,
          t`Ở cuối một dòng, bấm nút hình chữ V để mở phần “Trước” và “Sau” nếu có. Nếu thấy nút mũi tên sang phải “Xem trang chi tiết”, bấm để mở hồ sơ liên quan.`,
        ),
        canRestore &&
          task(
            t`Khôi phục một thay đổi`,
            t`Tìm đúng dòng và kiểm tra tên, thời điểm cùng nội dung thay đổi. Nếu dòng đó có nút mũi tên cong quay lại, bấm “Khôi phục”.`,
            t`Đọc câu hỏi xác nhận rồi bấm “Khôi phục” một lần nữa nếu đúng. Dòng đó sẽ báo “Đã khôi phục”.`,
          ),
      ],
      video: "sua-va-khoi-phuc",
      videoWhen: ({ canEdit }) => canEdit,
    },
  },
} satisfies Record<string, Record<string, Guide>>;

const addedSections = Object.fromEntries(
  Object.entries(addedGuides).map(([page, guide]) => [page, guide.sections]),
) as { [Page in keyof typeof addedGuides]: (typeof addedGuides)[Page]["sections"] };

export const pageGuides = { ...originalGuides, ...addedSections };
export type GuidePage = keyof typeof pageGuides;

export function getPageGuide(page: GuidePage, tab: string, options: GuideOptions) {
  const guide = (pageGuides[page] as Record<string, Guide | undefined>)[tab];
  if (!guide) return undefined;

  const showVideo = !guide.videoWhen || Boolean(guide.videoWhen(options));
  return {
    summary: guide.summary(options),
    tasks: guide.tasks(options).filter((entry): entry is Task => Boolean(entry)),
    article: guide.article?.(),
    video: showVideo ? guide.video : undefined,
    showVideo,
  };
}
