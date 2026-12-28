import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Chip } from "@/components/Chip";
import { IconArrowRight, IconUser } from "@/components/icons";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { queryKeys } from "@/lib/queries/keys";
import { listClanMembers } from "@/lib/queries/members";
import type { PersonForTree } from "@/lib/queries/tree";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
/**
 * Thẻ "Hồ sơ của tôi" ở Tổng quan — lối vào để người trẻ "nhận" vị trí của mình
 * trên cây rồi tự cập nhật hồ sơ (qua luồng Đóng góp, quản trị duyệt).
 *
 * - Chưa nhận vị trí: mời chọn "Tôi là ai" (đã có ở chế độ Trực hệ của Cây).
 * - Đã nhận: hiện tên, đời, trạng thái xác nhận và những gì còn thiếu (ảnh, ngày
 *   sinh), kèm nút tới trang cá nhân để cập nhật.
 */
export function MyProfileCard({
  clanId,
  userId,
  persons,
}: {
  clanId: string;
  userId: string;
  persons: PersonForTree[] | undefined;
}) {
  const { data: members } = useQuery({
    queryKey: queryKeys.clanMembers(clanId, userId),
    queryFn: () => listClanMembers(clanId),
    enabled: !!userId,
  });
  if (!members) return null;
  const mine = members.find((m) => m.user_id === userId);
  if (!mine) return null;

  const lineageTo = `/clans/${clanId}/tree?view=lineage`;

  if (!mine.self_person_id) {
    return (
      <SectionCard
        id="my-profile"
        icon={<IconUser />}
        title={t`Hồ sơ của tôi`}
        rowSummary={t`Chưa liên kết`}
        description={t`Chọn tên của bạn trên cây gia phả.`}
        footer={
          <Link
            to={lineageTo}
            className={`${CARD_TEXT_ACTION} -mr-2`}
          >
            {t`Chọn vị trí của tôi trên cây →`}
          </Link>
        }
      >
        <p className="text-sm">
          <Trans>
            <strong>Bạn là ai trong dòng họ?</strong> Chọn vị trí của mình trên
            cây để xem đường trực hệ từ thuỷ tổ xuống bạn và tự cập nhật ảnh,
            ngày sinh, tiểu sử của mình.
          </Trans>
        </p>
      </SectionCard>
    );
  }

  const me = persons?.find((p) => p.id === mine.self_person_id);
  const missing: string[] = [];
  if (me && !me.photo_path) missing.push(t`ảnh đại diện`);
  if (me && !me.birth_date) missing.push(t`ngày sinh`);

  // Một lần duy nhất: tên, đời, tình trạng; chỉ giải thích thêm khi hồ sơ còn thiếu.
  return (
    <SectionCard
      id="my-profile"
      icon={<IconUser />}
      title={t`Hồ sơ của tôi`}
      description={t`Xem hồ sơ của bạn và tình trạng xác nhận trong dòng họ.`}
      footer={
        // Liên kết chữ như các thẻ khác ở Tổng quan.
        <>
          <Link to={lineageTo} className={`${CARD_TEXT_ACTION} -ml-2 mr-auto`}>
            {t`Đường trực hệ`} <IconArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to={`/clans/${clanId}/people/${mine.self_person_id}`}
            className={`${CARD_TEXT_ACTION} -mr-2`}
          >
            {t`Cập nhật hồ sơ`} <IconArrowRight className="h-4 w-4" />
          </Link>
        </>
      }
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <strong>{me?.full_name ?? mine.self_person_full_name ?? "—"}</strong>
        {me?.generation != null && <span className="text-sm text-muted-foreground">{t`Đời ${me.generation}`}</span>}
        {mine.self_person_verified ? (
          <Chip tone="success">{t`Đã xác nhận`}</Chip>
        ) : (
          <Chip tone="warning">{t`Chờ quản trị xác nhận`}</Chip>
        )}
      </p>
      {missing.length > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          {t`Còn thiếu ${missing.join(", ")}.`}
        </p>
      )}
    </SectionCard>
  );
}
