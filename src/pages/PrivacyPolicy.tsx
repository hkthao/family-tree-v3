import { Link } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { IconLock } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { RouteTabs } from "@/components/RouteTabs";
import { usePageTitle } from "@/hooks/usePageTitle";

/**
 * Chính sách riêng tư.
 *
 * Nguyên tắc: **chỉ nói những gì mã nguồn làm thật.** Mỗi câu ở đây soi được ra
 * một chỗ trong code (vd `sanitizeUrl` quyết định analytics ghi gì). Chính sách hứa
 * nhiều hơn code làm là chỗ tệ nhất để nói quá.
 */

const UPDATED = "13/12/2026";

export default function PrivacyPolicy() {
  usePageTitle("Chính sách riêng tư");

  return (
    <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72">
      <AppHeader />
      <main className="container max-w-3xl space-y-6 px-4 py-6">
        <PageHeader
          icon={<IconLock className="h-7 w-7" />}
          title="Chính sách & điều khoản"
          description="Dữ liệu của bạn được dùng ra sao và quy định khi dùng Dòng Họ Việt."
        />
        <RouteTabs
          ariaLabel="Chính sách và điều khoản"
          tabs={[
            { to: "/chinh-sach-rieng-tu", label: "Chính sách riêng tư" },
            { to: "/dieu-khoan-su-dung", label: "Điều khoản sử dụng" },
          ]}
        >
          <p className="text-sm text-muted-foreground">{`Cập nhật ${UPDATED}. Nói rõ chúng tôi giữ gì, gửi đi đâu, và giữ trong bao lâu.`}</p>

        <Section title="Ai xử lý dữ liệu của bạn">
          <p>
            Dòng Họ Việt (trang giapha.thaohk.com) do <b>một cá nhân</b> vận hành (không phải
            pháp nhân/công ty) và người vận hành là bên quyết định dữ liệu cá nhân được thu thập,
            dùng vào việc gì; “chúng tôi” trong các trang này là người vận hành đó. Mọi câu hỏi, yêu cầu về dữ liệu: gửi
            qua <Link to="/lien-he" className="underline">trang Liên hệ</Link>, email{" "}
            <a href="mailto:support@thaohk.com" className="underline">support@thaohk.com</a>{" "}
            hoặc nhắn{" "}
            <a href="https://www.facebook.com/donghoviet2026" target="_blank" rel="noopener noreferrer" className="underline">
              Fanpage Dòng Họ Việt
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
            bạn cho phép, và <b>người còn sống luôn được ẩn</b> với khách.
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

        <Section title="Thông tin về người khác trong gia phả">
          <p>
            Gia phả có tên, ngày sinh, ảnh của người thân — kể cả người chưa từng dùng dịch vụ.
            Người nhập có trách nhiệm chỉ ghi những gì mình có quyền chia sẻ và tôn trọng mong
            muốn của chính người đó. Người còn sống bị ẩn với khách.
          </p>
          <p>
            Nếu bạn xuất hiện trong gia phả của người khác và muốn sửa, ẩn hoặc xoá thông tin của
            mình, hãy liên hệ chúng tôi: chúng tôi sẽ cùng quản trị dòng họ xử lý.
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
              chồng và bình luận. <b>Người còn sống và nội dung đã bị ẩn không hiện với khách</b>;
              chỉ người tạo hồ sơ, người đã nhận hồ sơ và người điều hành thấy đầy đủ.
            </li>
            <li>
              Người đóng góp hiện bằng <b>tên hiển thị tự đặt</b> hoặc mã dạng “Thành viên #…”;
              chúng tôi không công khai email hay tên đăng ký của bạn. Mỗi lần sửa được ghi vào lịch
              sử (cũ → mới, bậc của người sửa, thời điểm, lý do) để hoàn tác khi cần.
            </li>
            <li>
              <b>Thêm dòng họ vào Đại gia phả:</b> chỉ chủ dòng họ hoặc quản trị hệ thống làm được,
              và chỉ với dòng họ đang để <b>công khai</b>. Người <b>đã mất</b> được sao chép sang với
              mã mới, kèm ghi nguồn là danh bạ dòng họ; người còn sống không được sao chép. Tên, năm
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
        <Section title="Độ tuổi">
          <p>
            Dịch vụ dành cho người từ đủ 16 tuổi. Người dưới 16 tuổi cần cha mẹ hoặc người giám
            hộ đồng ý và tự đứng ra quản lý tài khoản. Chúng tôi không cố ý thu thập dữ liệu của
            trẻ em để làm việc riêng; thông tin của trẻ em trong gia phả do người lớn trong họ
            nhập và được ẩn với khách.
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
            Dữ liệu nằm trên máy chủ do chúng tôi quản lý. Kết nối được mã hoá (HTTPS); dữ liệu mỗi
            dòng họ được phân quyền riêng ở tầng cơ sở dữ liệu nên người ngoài họ không đọc được;
            chúng tôi sao lưu định kỳ. Không hệ thống nào an toàn tuyệt đối: nếu xảy ra sự cố làm
            lộ dữ liệu cá nhân, chúng tôi sẽ thông báo cho người bị ảnh hưởng và cơ quan có thẩm
            quyền theo quy định.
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
            <li>yêu cầu <b>hạn chế</b> hoặc <b>phản đối</b> việc xử lý dữ liệu của bạn;</li>
            <li>
              <b>xuất</b> dữ liệu dòng họ do bạn quản trị: Sổ gia phả (PDF) và tệp GEDCOM;
            </li>
            <li>khiếu nại, tố cáo, yêu cầu bồi thường theo quy định pháp luật.</li>
          </ul>
          <p>
            Các việc không tự làm được trong app, hãy gửi yêu cầu qua một trong các kênh liên hệ ở
            mục “Ai xử lý dữ liệu của bạn”; chúng tôi trả lời trong thời hạn pháp luật quy định.
          </p>
        </Section>

        <Section title="Khi chính sách này đổi">
          <p>
            Đổi điều gì đáng kể — nhất là thêm một nơi dữ liệu được gửi tới — chúng tôi sẽ báo
            trong app trước khi áp dụng và hỏi lại sự đồng ý của bạn một lần ở lần đăng nhập kế
            tiếp, chứ không sửa lặng lẽ rồi đổi ngày cập nhật.
          </p>
        </Section>
</RouteTabs>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl border bg-card shadow-sm p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground [&_b]:text-foreground">
        {children}
      </div>
    </section>
  );
}
