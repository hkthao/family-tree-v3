import { Link } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { legalGuideTabs } from "@/lib/pageGuide/general";
import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { RouteTabs } from "@/components/RouteTabs";
import { usePageTitle } from "@/hooks/usePageTitle";
import { LegalContents, legalSectionId } from "@/components/LegalContents";
import "@/components/legal-contents.css";

/**
 * Điều khoản sử dụng.
 *
 * Cùng nguyên tắc với Chính sách riêng tư: chỉ viết những gì mã nguồn làm thật. Chi tiết dữ liệu
 * (lưu gì, gửi đi đâu, giữ bao lâu) để ở trang Chính sách riêng tư, ở đây dẫn sang.
 * Sửa nội dung theo hướng ảnh hưởng quyền lợi/dữ liệu → đổi TERMS_VERSION (src/lib/terms.ts)
 * để mọi tài khoản được hỏi đồng ý lại.
 */

const UPDATED = "16/12/2026";
const SECTIONS = ["Dịch vụ", "Tài khoản", "Dữ liệu gia phả và quyền trong dòng họ", "Nội dung bạn đăng", "Đại gia phả (cây gia phả chung)", "Những điều không được làm", "Xử lý vi phạm và chấm dứt", "Trách nhiệm", "Quyền sở hữu trí tuệ", "Luật áp dụng", "Liên hệ và thay đổi"];

export default function TermsOfUse() {
  usePageTitle("Điều khoản sử dụng");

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
            <h1 className="clan-name mt-2 text-3xl font-semibold leading-tight">Điều khoản sử dụng</h1>
            <p className="mt-2 text-lg text-muted-foreground">Áp dụng cho Dòng Họ Việt.</p>
          </header>

        <Section title="Dịch vụ">
          <p>
            Dòng Họ Việt là công cụ lập và gìn giữ gia phả dòng họ: cây gia phả, hồ sơ người trong
            họ, ngày giỗ âm lịch, mộ phần, quỹ họ, bảng tin, di sản. Dùng trên web, trên điện thoại
            và máy tính.
          </p>
          <p>
            Tạo tài khoản hoặc dùng dịch vụ là bạn đồng ý với điều khoản này và với{" "}
            <Link to="/chinh-sach-rieng-tu" className="underline">Chính sách riêng tư</Link>.
          </p>
        </Section>

        <Section title="Tài khoản">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Đăng ký bằng email, hoặc đăng nhập bằng Google.</li>
            <li>
              Dịch vụ dành cho người từ đủ 16 tuổi; người dưới 16 tuổi cần cha mẹ hoặc người giám
              hộ đồng ý.
            </li>
            <li>Thông tin đăng ký phải đúng; bạn chịu trách nhiệm giữ an toàn tài khoản của mình.</li>
            <li>Bạn xoá được tài khoản bất cứ lúc nào ở trang Tài khoản.</li>
          </ul>
        </Section>

        <Section title="Dữ liệu gia phả và quyền trong dòng họ">
          <p>
            Gia phả thuộc về dòng họ đã nhập nó. Ai xem được, ai sửa được là do quản trị dòng họ
            đặt (vai trò xem, biên tập, quản trị) và chế độ riêng tư/công khai của họ. Mức hiển thị
            người còn sống được nói rõ trong Chính sách riêng tư.
          </p>
          <p>
            Trước khi nhập, chia sẻ hoặc công khai thông tin của người còn sống, bạn phải được họ
            đồng ý (với trẻ em: cha mẹ hoặc người giám hộ; công khai đời sống riêng tư của trẻ từ
            đủ 7 tuổi cần thêm đồng ý của trẻ). Họ rút lại đồng ý hoặc yêu cầu gỡ thì bạn phải làm
            theo. Không ghi dữ liệu nhạy cảm (sức khoẻ, tôn giáo, số giấy tờ…) khi chưa có đồng ý
            riêng.
          </p>
          <p>
            Quản trị dòng họ chịu trách nhiệm về việc đã xin đồng ý, chế độ công khai, link chia sẻ,
            tệp xuất ra và quyền cấp cho công cụ AI; phối hợp xử lý yêu cầu về dữ liệu trong thời hạn
            chúng tôi thông báo.
          </p>
        </Section>

        <Section title="Nội dung bạn đăng">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Nội dung bạn nhập, tải lên vẫn là của bạn và dòng họ bạn.</li>
            <li>
              Bạn cho phép chúng tôi lưu trữ, sao lưu và hiển thị nội dung đó đúng theo thiết lập
              riêng tư/công khai bạn đặt, chỉ để vận hành dịch vụ.
            </li>
            <li>
              Bạn bảo đảm mình có quyền với nội dung (ảnh, tài liệu, bài viết) và nội dung không
              xâm phạm quyền của người khác.
            </li>
            <li>
              Người ngoài gửi kỷ niệm hoặc đề xuất sửa qua link chia sẻ chỉ có hiệu lực khi quản
              trị dòng họ duyệt; quản trị dòng họ chịu trách nhiệm về nội dung mình duyệt.
            </li>
          </ul>
        </Section>

        <Section title="Đại gia phả (cây gia phả chung)">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Đại gia phả là một cây chung cho cả cộng đồng: <b>ai cũng xem được</b>, người đăng
              nhập mới thêm, sửa, báo cáo. Nội dung bạn thêm vào đó <b>thuộc về cộng đồng</b>; bạn
              cho phép chúng tôi hiển thị công khai nội dung đó và cho phép người khác thêm nhánh,
              sửa (có lịch sử, hoàn tác được), gộp hoặc ẩn khi cần.
            </li>
            <li>
              Chỉ ghi điều bạn biết hoặc có nguồn. Không bịa quan hệ, không tự nhận dòng dõi để nổi.
              Chỉ thêm người còn sống khi bạn là người thân và họ có thể nhận hồ sơ của mình; không
              đăng thông tin hay ảnh của trẻ em. Chủ dòng họ chỉ được đưa người còn sống lên công
              khai khi đã được từng người đồng ý, và phải gỡ khi họ rút lại.
            </li>
            <li>
              Dữ kiện lịch sử và truyền thuyết (ví dụ Kinh Dương Vương, Lạc Long Quân – Âu Cơ,
              Hùng Vương) chỉ để tham khảo, có thể thiếu hoặc khác nhau giữa các nguồn; chúng tôi
              không bảo đảm chính xác tuyệt đối. Các dòng không nối được với nhau được giữ thành
              nhánh riêng thay vì ghép bừa.
            </li>
            <li>
              Nội dung bị báo cáo đủ nhiều sẽ tự ẩn và do người điều hành xem xét; tài khoản vi phạm
              có thể bị giới hạn chỉ xem. Quyết định cuối cùng thuộc người điều hành.
            </li>
            <li>
              Khi thêm dòng họ của bạn vào Đại gia phả, bạn xác nhận mình có quyền công khai các
              thông tin đó và chịu trách nhiệm về nội dung dòng họ; người còn sống chỉ được sao chép
              khi bạn bật tuỳ chọn này và đã có đồng ý của họ; thông tin được cập nhật theo danh bạ dòng họ của bạn.
            </li>
            <li>
              Không thu thập dữ liệu Đại gia phả hàng loạt; việc xem quá nhanh có thể bị tạm chặn.
            </li>
          </ul>
        </Section>

        <Section title="Những điều không được làm">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Đăng nội dung vi phạm pháp luật, xúc phạm, kỳ thị, hoặc thông tin sai về người khác.</li>
            <li>Đăng thông tin cá nhân của người còn sống khi chưa được họ cho phép.</li>
            <li>Mua bán dữ liệu cá nhân, hoặc dùng dữ liệu gia phả để quảng cáo, chào hàng, quấy rối, lừa đảo.</li>
            <li>Sao chép gia phả, ảnh, bài viết từ trang khác khi không có quyền sử dụng.</li>
            <li>Truy cập dòng họ, tài khoản mà bạn không được mời hoặc không có quyền.</li>
            <li>Làm quá tải, dò lỗi, thu thập dữ liệu hàng loạt hoặc can thiệp vào hệ thống.</li>
          </ul>
        </Section>

        <Section title="Xử lý vi phạm và chấm dứt">
          <p>
            Chúng tôi có thể gỡ nội dung vi phạm và tạm khoá hoặc xoá tài khoản vi phạm; việc nghiêm
            trọng được thông báo cho cơ quan chức năng khi pháp luật yêu cầu. Nếu thấy nội dung
            vi phạm hay thông tin của mình bị đăng trái phép, hãy báo qua trang Liên hệ — chúng tôi
            xem xét và gỡ sớm nhất có thể. Bạn có thể ngừng dùng dịch vụ và xoá tài khoản bất cứ
            lúc nào.
          </p>
        </Section>

        <Section title="Trách nhiệm">
          <p>
            Thông tin gia phả do người dùng nhập; chúng tôi không bảo đảm tính chính xác của nó.
            Ngày âm lịch, ngày giỗ được tính tự động — với việc hệ trọng, hãy đối chiếu lại với
            lịch vạn niên hoặc người lớn trong họ.
          </p>
          <p>
            Chúng tôi cố gắng giữ dịch vụ chạy liên tục và sao lưu dữ liệu, nhưng không cam kết
            không bao giờ gián đoạn hay mất dữ liệu. Bạn xuất được Sổ gia phả (PDF) và tệp GEDCOM
            để tự lưu giữ. Trong phạm vi pháp luật cho phép, chúng tôi không chịu trách nhiệm về
            thiệt hại gián tiếp phát sinh từ việc dùng dịch vụ.
          </p>
        </Section>

        <Section title="Quyền sở hữu trí tuệ">
          <p>
            Phần mềm, giao diện, thương hiệu Dòng Họ Việt thuộc về chúng tôi. Bạn được dùng cho
            mục đích lập gia phả của mình, không sao chép, bán lại hay dùng để dựng dịch vụ cạnh
            tranh.
          </p>
        </Section>

        <Section title="Luật áp dụng">
          <p>
            Điều khoản này theo pháp luật Việt Nam. Có tranh chấp, hai bên ưu tiên thương lượng; nếu
            không được thì giải quyết tại toà án có thẩm quyền tại Việt Nam.
          </p>
        </Section>

        <Section title="Liên hệ và thay đổi">
          <p>
            Hỏi đáp, khiếu nại: <Link to="/lien-he" className="underline">trang Liên hệ</Link>, email{" "}
            <a href="mailto:support@thaohk.com" className="underline">support@thaohk.com</a> hoặc
            nhắn{" "}
            <a href="https://www.facebook.com/groups/congdonglamgiaphavn" target="_blank" rel="noopener noreferrer" className="underline">
              nhóm Facebook Dòng Họ Việt
            </a>
            .
          </p>
          <p>
            Đổi điều gì đáng kể, chúng tôi báo trong ứng dụng trước khi áp dụng và hỏi lại sự đồng
            ý của bạn ở lần đăng nhập kế tiếp.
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
