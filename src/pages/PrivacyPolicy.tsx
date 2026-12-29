import { Link } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { legalGuideTabs } from "@/lib/pageGuide/general";
import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { RouteTabs } from "@/components/RouteTabs";
import { usePageTitle } from "@/hooks/usePageTitle";
import { LegalContents, legalSectionId } from "@/components/LegalContents";
import "@/components/legal-contents.css";

/**
 * Chính sách riêng tư.
 *
 * Nguyên tắc: **chỉ nói những gì mã nguồn làm thật.** Mỗi câu ở đây soi được ra
 * một chỗ trong code (vd `sanitizeUrl` quyết định analytics ghi gì). Chính sách hứa
 * nhiều hơn code làm là chỗ tệ nhất để nói quá.
 */

const UPDATED = "16/12/2026";
const SECTIONS = ["Ai xử lý dữ liệu của bạn", "Gia phả là của dòng họ bạn", "Chúng tôi thu thập gì, để làm gì", "Căn cứ xử lý dữ liệu", "Loại dữ liệu", "Thông tin về người khác trong gia phả", "Đại gia phả (cây gia phả chung của người Việt)", "Trẻ em và người cần giám hộ", "Dữ liệu đi ra ngoài chỗ này", "Lưu trữ và bảo mật", "Chuyển dữ liệu ra ngoài Việt Nam", "Giữ trong bao lâu", "Cookie và bộ nhớ trình duyệt", "Chống thư rác (reCAPTCHA)", "Chống tài khoản giả (Cloudflare Turnstile)", "Email", "Quyền của bạn", "Khi chính sách này đổi"];

export default function PrivacyPolicy() {
  usePageTitle("Chính sách riêng tư");

  const tabs = legalGuideTabs();

  return (
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide />
      <main className={`app-frame container max-w-6xl space-y-6 px-4 py-6 ${PAGE_GUIDE_FRAME}`}>
        <RouteTabs
          ariaLabel="Chính sách và điều khoản"
          tabs={tabs}
        >
          <LegalContents sections={SECTIONS}>
          <header className="mb-5 border-b pb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{`Cập nhật ${UPDATED}`}</p>
            <h1 className="clan-name mt-2 text-3xl font-semibold leading-tight">Chính sách riêng tư</h1>
            <p className="mt-2 text-lg text-muted-foreground">Chúng tôi giữ gì, gửi đi đâu, và giữ trong bao lâu.</p>
          </header>

        <Section title="Ai xử lý dữ liệu của bạn">
          <p>
            Dòng Họ Việt (trang giapha.thaohk.com) do <b>một cá nhân</b> vận hành (không phải
            pháp nhân/công ty) và người vận hành là bên quyết định dữ liệu cá nhân được thu thập,
            dùng vào việc gì; “chúng tôi” trong các trang này là người vận hành đó. Mọi câu hỏi, yêu cầu về dữ liệu: gửi
            qua <Link to="/lien-he" className="underline">trang Liên hệ</Link>, email{" "}
            <a href="mailto:support@thaohk.com" className="underline">support@thaohk.com</a>{" "}
            hoặc nhắn{" "}
            <a href="https://www.facebook.com/groups/congdonglamgiaphavn" target="_blank" rel="noopener noreferrer" className="underline">
              nhóm Facebook Dòng Họ Việt
            </a>
            .
          </p>
        </Section>

        <Section title="Gia phả là của dòng họ bạn">
          <p>
            Dữ liệu gia phả — tên, ngày tháng, quan hệ, ảnh, tiểu sử — thuộc về dòng họ đã nhập
            nó. Chúng tôi không bán, không cho thuê, không dùng để quảng cáo, và không đưa cho
            dòng họ khác xem.
          </p>
          <p>
            Ai xem được cây của bạn là do <b>chính bạn đặt</b> trong Cài đặt dòng họ: để riêng tư
            thì chỉ thành viên bạn mời mới vào được; để công khai thì người ngoài xem được phần
            bạn cho phép.
          </p>
          <p>
            <b>Người còn sống</b> trong dòng họ công khai hoặc xem qua link chia sẻ vẫn hiện họ tên,
            giới tính, đời và quan hệ gia đình; nơi sinh, tiểu sử bị ẩn. Ngày sinh, ảnh đại diện, ảnh
            ghép, ảnh và video trong bài viết, ký ức, di sản gắn với họ và vinh danh của họ không hiện,
            trừ khi quản trị dòng họ bật tuỳ chọn cho phép. Dù đã bật, ảnh đại diện và ngày sinh của
            người dưới 16 tuổi hoặc chưa rõ năm sinh vẫn ẩn. Phần chữ trong bảng tin, sự kiện, câu hỏi
            và ảnh đính vào di sản không gắn người nào được hiện nguyên như người viết nhập, khi dòng họ
            bật phần đó. Ai có link đều mở được, nên chỉ gửi link cho người bạn tin. Riêng Đại gia phả
            có quy định khác (mục bên dưới).
          </p>
        </Section>

        <Section title="Chúng tôi thu thập gì, để làm gì">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <b>Tài khoản</b> — email và tên hiển thị (đăng ký bằng email), hoặc email, tên và ảnh
              đại diện từ Google (đăng nhập bằng Google; chúng tôi không xin số điện thoại hay
              danh bạ). Dùng để đăng nhập, nhận ra bạn và hiện tên bạn trong dòng họ.
            </li>
            <li>
              <b>Gia phả bạn nhập</b> — người, quan hệ, sự kiện, mộ phần, quỹ họ, ảnh, tài liệu,
              bình luận, kỷ niệm. Dùng để cung cấp chính dịch vụ này.
            </li>
            <li>
              <b>Nhật ký thao tác trong dòng họ</b> (ai sửa gì, khi nào) — để dòng họ tự giám sát
              và khôi phục khi nhầm. Nhật ký chỉ giữ một thời gian rồi tự xoá.
            </li>
            <li>
              <b>Nhật ký kỹ thuật của máy chủ</b> (địa chỉ IP, loại trình duyệt, thời điểm truy
              cập) — để vận hành, tìm lỗi và chặn lạm dụng.
            </li>
            <li>
              <b>Bản ghi đồng ý</b> — thời điểm và phiên bản Điều khoản, Chính sách bạn đã đồng ý
              (không ghi địa chỉ IP).
            </li>
          </ul>
        </Section>

        <Section title="Căn cứ xử lý dữ liệu">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <b>Sự đồng ý của bạn</b> khi tạo tài khoản và chấp nhận chính sách này. Bạn rút lại được
              bất cứ lúc nào; việc rút lại không làm mất hiệu lực của phần đã xử lý trước đó.
            </li>
            <li>
              <b>Sự đồng ý của người có tên trong gia phả</b>, do người nhập xin trước khi ghi hoặc
              công khai thông tin của họ (mục bên dưới).
            </li>
            <li>Các trường hợp pháp luật cho phép xử lý không cần đồng ý hoặc yêu cầu phải lưu giữ.</li>
          </ul>
        </Section>

        <Section title="Loại dữ liệu">
          <p>
            <b>Dữ liệu cơ bản:</b> họ tên, ngày sinh, ngày mất, giới tính, nơi sinh, quê quán, nơi ở,
            số điện thoại, email, ảnh, quan hệ gia đình và thông tin khác bạn nhập về một người.
          </p>
          <p>
            <b>Dữ liệu nhạy cảm:</b> app không yêu cầu, nhưng tiểu sử, ghi chú, di sản, ảnh và tài
            liệu bạn tải lên có thể chứa loại này. Đồng ý với chính sách là bạn được thông báo và đồng
            ý cho chúng tôi lưu, hiển thị chúng theo thiết lập của dòng họ.
          </p>
        </Section>

        <Section title="Thông tin về người khác trong gia phả">
          <p>
            Gia phả có tên, ngày sinh, ảnh, quan hệ của người thân — kể cả người chưa từng dùng dịch
            vụ. Người nhập phải được người đó đồng ý trước khi ghi thông tin của người còn sống, đặc
            biệt trước khi chia sẻ hoặc công khai, và chỉ ghi ở mức cần thiết cho gia phả.
          </p>
          <p>
            <b>Dữ liệu cá nhân nhạy cảm</b> (ví dụ dân tộc, tín ngưỡng, tôn giáo, sức khoẻ, đời sống
            riêng tư, bí mật gia đình): gia phả không cần đến thì đừng ghi. Nếu ghi vào tiểu sử hay
            ghi chú, người nhập phải có sự đồng ý riêng của người liên quan.
          </p>
          <p>
            <b>Người đã mất:</b> người thân của họ có thể yêu cầu sửa, ẩn hoặc xoá; chúng tôi xem
            xét cùng quản trị dòng họ.
          </p>
          <p>
            Nếu bạn xuất hiện trong gia phả của người khác và muốn biết, sửa, ẩn hoặc xoá thông tin
            của mình, hãy gửi{" "}
            <Link to="/lien-he?loai=du-lieu" className="text-primary underline">
              yêu cầu về dữ liệu
            </Link>{" "}
            (không cần tài khoản). Chúng tôi phản hồi và cùng quản trị dòng họ xử lý theo thời hạn ở
            mục “Quyền của bạn”.
          </p>
        </Section>

        <Section title="Đại gia phả (cây gia phả chung của người Việt)">
          <p>
            Đại gia phả là <b>một cây chung</b>, bắt đầu từ Lạc Long Quân – Âu Cơ, khác với gia phả
            riêng của từng dòng họ. <b>Ai cũng xem được, kể cả khách chưa đăng nhập</b>; chỉ người
            đã đăng nhập (và được mở quyền) mới thêm, sửa hoặc báo cáo.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Khách thấy: tên, giới tính, năm sinh – mất, nơi sinh, nguồn, quan hệ cha mẹ – vợ
              chồng và bình luận. Nội dung đã bị ẩn không hiện với khách.
            </li>
            <li>
              <b>Người còn sống</b> do thành viên tự thêm không hiện với khách; chỉ người tạo hồ sơ,
              người đã nhận hồ sơ và người điều hành thấy đầy đủ.
            </li>
            <li>
              <b>Người còn sống do chủ dòng họ đưa lên</b> thì <b>công khai cho mọi người</b>: họ
              tên, giới tính, quan hệ gia đình, và năm sinh, nơi sinh nếu không chọn ẩn. Tuỳ chọn này
              mặc định tắt. Chủ dòng họ phải xác nhận đã được từng người đồng ý; có thể chọn viết tắt
              tên. Người bị đưa lên có quyền yêu cầu gỡ bất cứ lúc nào.
            </li>
            <li>
              Người đóng góp hiện bằng <b>tên hiển thị tự đặt</b> hoặc mã dạng “Thành viên #…”;
              chúng tôi không công khai email hay tên đăng ký của bạn. Mỗi lần sửa được ghi vào lịch
              sử (cũ → mới, bậc của người sửa, thời điểm, lý do) để hoàn tác khi cần.
            </li>
            <li>
              <b>Thêm dòng họ vào Đại gia phả:</b> chỉ chủ dòng họ hoặc quản trị hệ thống làm được,
              và chỉ với dòng họ đang để <b>công khai</b>. Người <b>đã mất</b> được sao chép sang với
              mã mới, kèm ghi nguồn là danh bạ dòng họ; người còn sống chỉ được sao chép khi chủ dòng
              họ bật tuỳ chọn nói trên. Tên, năm
              sinh – mất và nơi sinh của bản sao được cập nhật định kỳ theo danh bạ dòng họ. Dòng
              họ chuyển sang riêng tư thì các bản sao bị ẩn.
            </li>
            <li>
              Nội dung bạn thêm vào Đại gia phả thuộc về cộng đồng và có thể bị người khác thêm
              nhánh, sửa có lịch sử, gộp hoặc ẩn khi vi phạm luật (xem Điều khoản).
            </li>
          </ul>
          <p>
            <b>Giới hạn tần suất cho khách.</b> Để chống thu thập dữ liệu hàng loạt, mỗi lần khách
            xem Đại gia phả chúng tôi cộng vào một bộ đếm theo phút. Bộ đếm chỉ lưu <b>chuỗi băm
            một chiều</b> của địa chỉ IP trộn với ngày (không lưu địa chỉ IP gốc, và chuỗi này đổi
            mỗi ngày), dọn thường xuyên và không dùng vào việc nào khác. Người đã đăng nhập không
            bị tính bộ đếm này. Dù đã băm, chúng tôi vẫn coi đây là dữ liệu cần bảo vệ.
          </p>
          <p>
            Muốn ẩn hoặc sửa thông tin của mình hay người thân trong Đại gia phả: báo cáo trực
            tiếp trên hồ sơ, hoặc liên hệ chúng tôi.
          </p>
        </Section>
        <Section title="Trẻ em và người cần giám hộ">
          <p>
            Tài khoản dành cho người từ đủ 16 tuổi. Người dưới 16 tuổi cần cha mẹ hoặc người giám
            hộ đồng ý và tự đứng ra quản lý tài khoản.
          </p>
          <p>
            Thông tin của trẻ em trong gia phả chỉ được nhập khi có sự đồng ý của cha mẹ hoặc người
            giám hộ. Muốn công khai thông tin về đời sống riêng tư của trẻ từ đủ 7 tuổi thì phải có
            đồng ý của cả trẻ và người đại diện theo pháp luật. Không đưa ảnh, ngày sinh, trường học,
            địa chỉ của trẻ em ra công khai. Quy định này áp dụng tương tự cho người mất hoặc hạn chế
            năng lực hành vi, qua người đại diện của họ.
          </p>
        </Section>

        <Section title="Dữ liệu đi ra ngoài chỗ này">
          <p>Chúng tôi không bán dữ liệu. Dữ liệu chỉ đến các bên sau, vào đúng việc nêu ra:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <b>Google</b> — khi bạn chọn đăng nhập bằng Google, và qua reCAPTCHA ở các biểu mẫu
              dành cho khách (xem mục bên dưới).
            </li>
            <li>
              <b>Cloudflare (Turnstile)</b> — ở trang đăng nhập, đăng ký và quên mật khẩu, để phân
              biệt người thật với chương trình tự động (xem mục bên dưới).
            </li>
            <li>
              <b>Công cụ AI bạn chủ động kết nối</b> — ứng dụng <b>không tự gửi</b> dữ liệu gia
              phả cho dịch vụ AI nào. Chỉ khi quản trị dòng họ hoặc quản trị hệ thống tạo một{" "}
              <b>token kết nối AI</b> và dán vào công cụ AI của họ (Claude, ChatGPT…), công cụ đó
              mới đọc được dữ liệu dòng họ, với <b>đúng quyền của người tạo token</b>. Token có
              hạn, thu hồi được bất cứ lúc nào, có ba mức: chỉ đọc, đề xuất (chờ admin duyệt) hoặc
              ghi trực tiếp; mọi thay đổi AI ghi đều có trong nhật ký thao tác. Dữ liệu AI đọc
              được do nhà cung cấp công cụ đó xử lý theo chính sách của họ.
            </li>
            <li>
              <b>Cơ quan nhà nước có thẩm quyền</b> — khi pháp luật yêu cầu bằng văn bản hợp lệ.
            </li>
          </ul>
        </Section>

        <Section title="Lưu trữ và bảo mật">
          <p>
            Dữ liệu và bản sao lưu nằm trên máy chủ chúng tôi thuê của Hostinger, do chúng tôi quản
            lý. Kết nối được mã hoá (HTTPS); dữ liệu mỗi
            dòng họ được phân quyền riêng ở tầng cơ sở dữ liệu nên người ngoài họ không đọc được;
            chúng tôi sao lưu định kỳ. Không hệ thống nào an toàn tuyệt đối: nếu xảy ra sự cố làm
            lộ dữ liệu cá nhân, chúng tôi sẽ thông báo cho người bị ảnh hưởng và cơ quan có thẩm
            quyền theo quy định.
          </p>
        </Section>

        <Section title="Chuyển dữ liệu ra ngoài Việt Nam">
          <p>
            Máy chủ đặt <b>ngoài lãnh thổ Việt Nam</b>, nên dữ liệu tài khoản và gia phả được lưu và
            xử lý ở nước ngoài. Google, Cloudflare và công cụ AI bạn tự kết nối cũng xử lý ở nước
            ngoài phần dữ liệu nêu trên. Mục đích chỉ là vận hành dịch vụ. Bằng việc đồng ý với chính
            sách này, bạn đồng ý với việc chuyển đó; nếu không đồng ý, đừng tạo tài khoản hoặc nhập
            dữ liệu.
          </p>
        </Section>

        <Section title="Giữ trong bao lâu">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Gia phả và tài khoản: giữ cho tới khi bạn xoá. Xoá tài khoản trong trang Tài khoản
              là dữ liệu cá nhân và thông báo của bạn bị xoá theo.
            </li>
            <li>
              Dữ liệu đã xoá có thể còn trong các bản sao lưu cho tới khi bản sao lưu đó bị thay
              thế theo chu kỳ, và không được dùng vào việc gì khác.
            </li>
            <li>Nhật ký thao tác và nhật ký kỹ thuật chỉ giữ có thời hạn, hết hạn tự xoá.</li>
          </ul>
        </Section>

        <Section title="Cookie và bộ nhớ trình duyệt">
          <p>
            Chúng tôi <b>không dùng cookie quảng cáo hay theo dõi</b>. Phiên đăng nhập và vài tuỳ
            chọn giao diện được lưu trong bộ nhớ của trình duyệt — cần để dịch vụ chạy. Thống kê
            sử dụng do chúng tôi tự chạy (Umami) <b>không dùng cookie, không lần dấu vân tay thiết
            bị</b>, không chia sẻ số liệu với bên nào; đường dẫn được làm sạch trước khi ghi nên
            mã chia sẻ và mã đăng nhập không nằm trong số liệu. Chỉ các bước chống thư rác (mục dưới) có
            thể dùng dữ liệu của Google hoặc Cloudflare.
          </p>
        </Section>

        <Section title="Chống thư rác (reCAPTCHA)">
          <p>
            Các biểu mẫu dành cho khách chưa đăng nhập (gửi kỷ niệm, trả lời câu hỏi, đề xuất sửa
            thông tin qua link chia sẻ) dùng <b>Google reCAPTCHA</b> để phân biệt người thật với
            chương trình tự động. Khi bạn gửi, trình duyệt gửi cho Google một số thông tin kỹ
            thuật (địa chỉ IP, dữ liệu trình duyệt, cookie của Google) để Google chấm điểm; chúng
            tôi chỉ nhận điểm đó, không gửi nội dung gia phả cho Google. Việc này áp dụng Chính
            sách quyền riêng tư và Điều khoản dịch vụ của Google. Người đã đăng nhập không bị
            kiểm tra khi dùng các biểu mẫu của thành viên.
          </p>
        </Section>

        <Section title="Chống tài khoản giả (Cloudflare Turnstile)">
          <p>
            Trang đăng nhập, đăng ký và quên mật khẩu dùng <b>Cloudflare Turnstile</b> để chặn chương
            trình tự động tạo tài khoản hàng loạt. Thường bạn không thấy gì; khi nghi ngờ, Cloudflare
            sẽ hiện một bước kiểm tra nhỏ. Trình duyệt của bạn gửi cho Cloudflare một số thông tin kỹ
            thuật (địa chỉ IP, dữ liệu trình duyệt) để chấm điểm; chúng tôi chỉ nhận kết quả đạt hoặc
            không, không gửi email hay nội dung gia phả cho Cloudflare. Việc này áp dụng chính sách
            quyền riêng tư của Cloudflare. Đăng nhập bằng Google không qua bước này.
          </p>
        </Section>

        <Section title="Email">
          <p>
            Email nhắc giỗ, thông báo đóng góp và bản tin tuần được gửi thẳng từ máy chủ của chúng
            tôi, không qua dịch vụ tiếp thị nào. Tắt từng loại trong trang Tài khoản hoặc trong
            trang Sự kiện của dòng họ.
          </p>
        </Section>

        <Section title="Quyền của bạn">
          <p>Theo pháp luật Việt Nam về bảo vệ dữ liệu cá nhân, bạn có quyền:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>được biết dữ liệu nào của bạn được xử lý và vì sao (chính là trang này);</li>
            <li>đồng ý hoặc <b>rút lại sự đồng ý</b> — xoá tài khoản là cách rút lại đầy đủ nhất;</li>
            <li>xem và <b>sửa</b> dữ liệu của mình bất cứ lúc nào trong app;</li>
            <li>
              <b>xoá</b> dữ liệu: nút Xoá tài khoản ở <Link to="/account" className="underline">trang Tài khoản</Link>;
            </li>
            <li>yêu cầu <b>cung cấp</b> dữ liệu của bạn mà chúng tôi đang giữ;</li>
            <li>yêu cầu <b>hạn chế</b> hoặc <b>phản đối</b> việc xử lý dữ liệu của bạn;</li>
            <li>yêu cầu áp dụng biện pháp bảo vệ dữ liệu cá nhân của bạn;</li>
            <li>
              <b>xuất</b> dữ liệu dòng họ do bạn quản trị: Sổ gia phả (PDF) và tệp GEDCOM;
            </li>
            <li>khiếu nại, tố cáo, yêu cầu bồi thường theo quy định pháp luật.</li>
          </ul>
          <p>
            Các việc không tự làm được trong app, hãy gửi yêu cầu qua một trong các kênh liên hệ ở
            mục “Ai xử lý dữ liệu của bạn”, ghi rõ bạn muốn gì và cách liên lạc. Để bảo vệ bạn,
            chúng tôi có thể cần xác minh danh tính. Chúng tôi phản hồi trong <b>2 ngày làm việc</b>,
            rồi thực hiện trong:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>xem, cung cấp, sửa dữ liệu: 10 ngày;</li>
            <li>rút đồng ý, hạn chế hoặc phản đối xử lý, áp dụng biện pháp bảo vệ: 15 ngày;</li>
            <li>xoá dữ liệu: 20 ngày.</li>
          </ul>
          <p>
            Yêu cầu phức tạp có thể được gia hạn một lần theo quy định, và chúng tôi sẽ báo lý do.
          </p>
          <p>
            Bạn cũng có trách nhiệm tự bảo vệ dữ liệu của mình, tôn trọng dữ liệu của người khác và
            cung cấp thông tin chính xác.
          </p>
        </Section>

        <Section title="Khi chính sách này đổi">
          <p>
            Đổi điều gì đáng kể — nhất là thêm một nơi dữ liệu được gửi tới — chúng tôi sẽ báo
            trong app trước khi áp dụng và hỏi lại sự đồng ý của bạn một lần ở lần đăng nhập kế
            tiếp, chứ không sửa lặng lẽ rồi đổi ngày cập nhật.
          </p>
        </Section>
</LegalContents>
</RouteTabs>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section id={legalSectionId(title)} data-legal-section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <div className="space-y-3 text-base leading-relaxed text-muted-foreground [&_b]:text-foreground">
        {children}
      </div>
    </section>
  );
}
