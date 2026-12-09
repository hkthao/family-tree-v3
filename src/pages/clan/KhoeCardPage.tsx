import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { InviteCardEditor } from "@/components/community/InviteCardDialog";
import { getOrCreateGeneralInviteUrl } from "@/components/community/inviteLink";
import { IconArrowLeft, IconSparkles } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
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

  const tabs: [Mode, string][] = [["share", t`Thiệp khoe / giới thiệu`]];
  if (isMember) tabs.push(["invite", t`Mời người thân góp`]);

  return (
    <div className="space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to={`/clans/${clan.id}/thiep`}>
            <IconArrowLeft className="mr-1.5 h-4 w-4" />
            {t`Danh sách thiệp`}
          </Link>
        </Button>
        <PageHeader
          icon={<IconSparkles className="h-7 w-7" />}
          title={t`Tạo thiệp chia sẻ`}
          description={t`Chọn kiểu, chỉnh nội dung; thiệp xem trước cập nhật ngay. Chia sẻ lên Zalo, Facebook để khoe gia phả hoặc mời người thân góp.`}
        />
      </div>

      {tabs.length > 1 && (
        <div
          role="tablist"
          aria-label={t`Loại thiệp`}
          className="flex gap-5 overflow-x-auto border-b"
        >
          {tabs.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={mode === k}
              onClick={() => setMode(k)}
              className={`min-h-11 whitespace-nowrap border-b-2 px-1 text-sm ${mode === k ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === "share" && (
        <KhoeCardEditor
          clanId={clan.id}
          clanName={clan.name}
          seed={seed}
          members={members}
        />
      )}
      {mode === "invite" &&
        isMember &&
        (inviteUrl.data ? (
          <InviteCardEditor
            clanId={clan.id}
            clanName={clan.name}
            url={inviteUrl.data}
            variants={["chung", "camon"]}
          />
        ) : (
          <p className="p-6 text-center text-muted-foreground">
            {inviteUrl.isError
              ? t`Không tạo được link mời góp. Hãy thử lại sau.`
              : t`Đang chuẩn bị link mời góp…`}
          </p>
        ))}
    </div>
  );
}
