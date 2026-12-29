import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";

import { InviteCardEditor } from "@/components/community/InviteCardDialog";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { getOrCreateGeneralInviteUrl } from "@/components/community/inviteLink";
import { IconUsers, IconSparkles, IconArrowLeft } from "@/components/icons";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { parseKhoeSeed } from "@/lib/cards/khoeSeed";
import { queryKeys } from "@/lib/queries/keys";
import { getTreeData } from "@/lib/queries/tree";
import KhoeCardEditor from "@/pages/clan/KhoeCardEditor";

import { t } from "@lingui/core/macro";

type Mode = "share" | "invite";

/**
 * `/clans/:id/thiep/khoe/new` — trang thiết kế thiệp khoe / giới thiệu (thay ngăn kéo "Tạo thiệp chia sẻ"). Ngữ cảnh (hồ sơ người, sự kiện,
 * di sản…) do nơi bấm "Khoe" gửi qua `location.state` (xem lib/cards/khoeSeed.ts). Có hai chế độ: thiệp khoe / giới thiệu (nhiều thể loại, có
 * link khoe) và "Mời người thân góp" (infographic + tin nhắn soạn sẵn, tự lấy / tạo link mời góp chung của dòng họ).
 */
export default function KhoeCardPage() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const location = useLocation();
  const userId = user?.id ?? "";
  const isMember = effectiveRole(clan) !== null;
  const [mode, setMode] = useState<Mode>("share");

  const seed = useMemo(() => {
    const s = parseKhoeSeed(location.state);
    // Chế độ khoe (lưu ảnh + link công khai) chỉ dành cho thành viên dòng họ.
    return isMember ? s : { ...s, publish: undefined };
  }, [location.state, isMember]);

  // Danh sách thành viên để chọn ảnh làm nền thiệp.
  const treeSource = isMember ? "persons" : "persons_public_safe";
  const tree = useQuery({
    queryKey: queryKeys.treeData(clan.id, userId, treeSource),
    queryFn: () => getTreeData(clan.id, treeSource),
    enabled: !!userId,
  });
  const members = useMemo(
    () =>
      (tree.data?.persons ?? []).map((p) => ({
        id: p.id,
        full_name: p.full_name,
        photo_path: p.photo_path,
      })),
    [tree.data],
  );

  const inviteUrl = useQuery({
    queryKey: ["invite-general-url", clan.id],
    queryFn: () => getOrCreateGeneralInviteUrl(clan.id),
    enabled: mode === "invite" && isMember,
    staleTime: Infinity,
    retry: false,
  });

  // Một trình thiết kế duy nhất: loại thiệp (khoe / mời góp) chọn bằng ô ở đầu bước 1, không còn hai tab.
  const typeSlot = isMember ? (
    <FormSection>
      <SelectRow
        id="card-type"
        label={t`Bạn muốn làm gì?`}
        icon={<IconSparkles />}
        value={mode}
        onChange={(e) => setMode(e.target.value as Mode)}
      >
        <option value="share">{t`Thiệp giới thiệu gia phả`}</option>
        <option value="invite">{t`Mời người thân góp thông tin`}</option>
      </SelectRow>
    </FormSection>
  ) : null;

  return (
    <div>
      {mode === "share" && (
        <KhoeCardEditor
          clanId={clan.id}
          clanName={clan.name}
          seed={seed}
          members={members}
          typeSlot={typeSlot}
          backTo={`/clans/${clan.id}/thiep`}
        />
      )}
      {mode === "invite" && isMember && (
        <div className="mb-3">
          <PageHeader
            icon={<IconUsers />}
            title={t`Mời người thân góp thông tin`}
            description={t`Gửi link để người thân bổ sung thông tin còn thiếu.`}
            actions={
              <Button asChild variant="ghost" size="icon-sm" aria-label={t`Quay lại danh sách`}>
                <Link to={`/clans/${clan.id}/thiep`}><IconArrowLeft className="h-5 w-5" /></Link>
              </Button>
            }
          />
        </div>
      )}
      {mode === "invite" &&
        isMember &&
        (inviteUrl.data ? (
          <InviteCardEditor
            clanId={clan.id}
            clanName={clan.name}
            url={inviteUrl.data}
            variants={["chung", "camon"]}
            typeSlot={typeSlot}
          />
        ) : (
          // Chưa có link mời góp: vẫn giữ ô chọn loại để người dùng quay lại được.
          <div className="max-w-md space-y-4 rounded-lg border bg-card p-4">
            {typeSlot}
            <p className="text-center text-muted-foreground">
              {inviteUrl.isError
                ? t`Không tạo được link mời góp. Hãy thử lại sau.`
                : t`Đang chuẩn bị link mời góp…`}
            </p>
          </div>
        ))}
    </div>
  );
}
