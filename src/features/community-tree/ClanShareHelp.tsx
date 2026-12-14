import { t } from "@lingui/core/macro";

import { Callout } from "@/components/ui/callout";

/** Giải thích việc đưa dòng họ lên Đại gia phả — dùng chung cho Cài đặt dòng họ và khung "Thêm dòng họ". */
export function ClanShareHelp({ addLabel }: { addLabel: string }) {
  const sections = [
    {
      title: t`Khi bấm “${addLabel}”`,
      items: [
        t`Người trong danh bạ (đủ họ tên và giới tính) được sao lên Đại gia phả, kèm quan hệ cha mẹ, vợ chồng.`,
        t`Người đã có trên Đại gia phả không bị tạo trùng. Danh bạ dòng họ của bạn không thay đổi.`,
        t`Sau này danh bạ có người mới, bấm lại nút này để đưa họ lên.`,
      ],
    },
    {
      title: t`Ai hiện, ai ẩn`,
      items: [
        t`Người đã mất: hiện đầy đủ cho mọi người, kể cả khách.`,
        t`Người còn sống: chỉ đưa lên khi dòng họ bật trong Cài đặt, và được che theo các mục đã chọn.`,
        t`Tắt người còn sống rồi lưu: hồ sơ của họ bị ẩn. Chuyển dòng họ sang riêng tư hoặc tắt hiện cây: ẩn toàn bộ.`,
      ],
    },
    {
      title: t`“Đồng bộ thông tin” là gì`,
      items: [
        t`Cập nhật những hồ sơ đã đưa lên theo danh bạ mới nhất (tên, năm, nơi sinh). Không thêm người mới.`,
        t`Hệ thống cũng tự đồng bộ mỗi đêm.`,
      ],
    },
  ];
  return (
    <Callout tone="info">
      {/* Thu gọn sẵn để không che phần lựa chọn; <details> tự lo bàn phím và trình đọc màn hình. */}
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden">
        {t`Cách hoạt động: thêm, ẩn / hiện, đồng bộ`}
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-2 space-y-3">
      {sections.map((section) => (
        <div key={section.title}>
          <p className="font-medium">{section.title}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
      </div>
      </details>
    </Callout>
  );
}
