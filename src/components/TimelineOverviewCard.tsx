import { Link } from "react-router-dom";

import { IconArrowRight, IconCalendar } from "@/components/icons";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { TimelinePoster } from "@/components/timeline/TimelinePoster";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useClanShareUrl } from "@/hooks/useClanShareUrl";
import { useClanTimeline } from "@/hooks/useClanTimeline";

import { t } from "@lingui/core/macro";

/**
 * Thẻ "Dòng thời gian" ở Tổng quan: hiện CHÍNH poster ngang ĐẦY ĐỦ của dòng họ (tiêu đề, mã QR; cuộn ngang được), chỉ để xem. Bấm
 * "Xem dòng thời gian" để vào trang chi tiết (mẫu nền, mã QR, xuất PDF, thêm / sửa mốc). Chưa có mốc thì mời tạo
 * (người sửa được) hoặc báo trống.
 */
export function TimelineOverviewCard({ clanId }: { clanId: string }) {
  // Điện thoại: poster ngang rộng hơn màn hình, không đọc được — xếp dọc.
  const wide = useMediaQuery("(min-width: 640px)");
  const { clan, milestones, isLoading, canEdit } = useClanTimeline();
  const full = `/clans/${clanId}/timeline/clan`;
  // QR trên poster dẫn về TRANG CHIA SẺ của dòng họ (người xem ngoài không cần đăng nhập); không tạo được link thì dùng đường dẫn trong app.
  const shareUrl = useClanShareUrl(clan);

  return (
    <SectionCard
      id="timeline"
      icon={<IconCalendar />}
      title={t`Dòng thời gian`}
      description={t`Xem những mốc đáng nhớ của dòng họ qua các đời.`}
      footer={
        <Link
          to={full}
          className={`${CARD_TEXT_ACTION} -mr-2`}
        >
          {milestones.length === 0 && canEdit
            ? t`Tạo dòng thời gian`
            : t`Xem dòng thời gian`}{" "}
          <IconArrowRight className="h-4 w-4" />
        </Link>
      }
    >
      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t`Đang tải…`}</p>
      ) : milestones.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {canEdit
            ? t`Chưa có mốc nào. Kể câu chuyện dòng họ qua các thế hệ bằng một poster có sẵn mẫu, chọn là xong.`
            : t`Dòng họ chưa có mốc nào trên dòng thời gian.`}
        </p>
      ) : (
        <div>
          {/* Máy tính: bản gọn cho vừa một màn hình, cuộn ngang được (đầy đủ ở trang chi tiết); chỉ để xem. */}
          <TimelinePoster
            clanName={clan.name}
            layout={wide ? "horizontal" : "vertical"}
            compact={wide}
            iconFrames={!wide}
            qrUrl={shareUrl ?? `${window.location.origin}${full}`}
            items={milestones.map((m) => ({ c: m }))}
          />
        </div>
      )}
    </SectionCard>
  );
}
