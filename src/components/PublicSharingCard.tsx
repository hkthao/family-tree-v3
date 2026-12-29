import { ChoiceRow } from "@/components/form/ChoiceRow";
import { CheckRow } from "@/components/form/CheckRow";
import { FormSection } from "@/components/form/FormSection";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { friendlyError } from "@/components/ErrorState";
import { FoldCard } from "@/components/FoldCard";
import {
  IconCheck,
  IconEye,
  IconImage,
  IconShield,
  IconTree,
} from "@/components/icons";
import {
  SHARE_SECTIONS,
  sectionLabel,
  type ShareSection,
} from "@/components/ShareSectionsCard";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { updateClan } from "@/lib/queries/clan-update";
import { queryKeys } from "@/lib/queries/keys";

import { t } from "@lingui/core/macro";

/**
 * MỘT thẻ cho mọi thứ về "người ngoài họ xem được gì" (trước đây rải ở 3 chỗ: Riêng tư / Công khai, "Người xem công khai được xem",
 * "Trang dòng họ hiển thị gì" và hai ô người còn sống / ảnh thật trong "Cách hiển thị"): chế độ, các phần được xem, người còn sống, ảnh.
 * Một nút Lưu cho cả thẻ. Áp cho cả người xem công khai (/xem/clans/…) lẫn link chia sẻ (/share/…).
 */
export function PublicSharingCard({
  clan,
  userId,
}: {
  clan: ClanDetail;
  userId: string;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [visibility, setVisibility] = useState(clan.visibility);
  const [showTree, setShowTree] = useState(clan.public_show_tree);
  const [showLiving, setShowLiving] = useState(clan.share_show_living);
  const [hidePhotos, setHidePhotos] = useState(clan.hide_photos_in_share);
  const [picked, setPicked] = useState<Set<ShareSection>>(
    new Set(clan.share_sections as ShareSection[]),
  );
  const [consent, setConsent] = useState(false);
  // Nạp lại khi dữ liệu dòng họ đổi từ nơi khác (đổi dòng họ, lưu xong).
  useEffect(() => {
    setVisibility(clan.visibility);
    setShowTree(clan.public_show_tree);
    setShowLiving(clan.share_show_living);
    setHidePhotos(clan.hide_photos_in_share);
    setPicked(new Set(clan.share_sections as ShareSection[]));
    setConsent(false);
  }, [
    clan.id,
    clan.visibility,
    clan.public_show_tree,
    clan.share_show_living,
    clan.hide_photos_in_share,
    clan.share_sections,
  ]);

  const isPrivate = visibility === "private";
  // Mở rộng những gì người ngoài thấy thì phải xác nhận đã được đồng ý; thu hẹp thì không.
  const widens =
    (!isPrivate && clan.visibility === "private") ||
    (!isPrivate && showTree && !clan.public_show_tree) ||
    (showLiving && !clan.share_show_living) ||
    SHARE_SECTIONS.some((k) => picked.has(k) && !clan.share_sections.includes(k));
  const needsConsent = widens && !consent;
  const m = useMutation({
    mutationFn: () =>
      updateClan(clan.id, {
        visibility,
        public_show_tree: showTree,
        share_show_living: showLiving,
        hide_photos_in_share: hidePhotos,
        share_sections: SHARE_SECTIONS.filter((k) => picked.has(k)),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.clan(clan.id, userId) });
      await qc.invalidateQueries({ queryKey: ["share-sections", clan.id] });
      await qc.invalidateQueries({ queryKey: ["community", "importable-clans"] });
      // Đổi chế độ Riêng tư / Công khai phải làm mới mọi danh sách dòng họ (Của tôi, Cộng đồng, Quản trị).
      await qc.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) &&
          (q.queryKey[0] === "clans" || q.queryKey[0] === "admin-clans"),
      });
      toast.success(t`Đã lưu cài đặt`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: friendlyError(e) }),
  });

  return (
    <div id="trang-chia-se" tabIndex={-1} className="scroll-mt-20">
      <FoldCard title={t`Trang chia sẻ & người xem công khai`} subtitle={t`Chọn ai xem được dòng họ và xem được những phần nào. Áp cho trang chia sẻ công khai và cho link chia sẻ (/share/…). Mặc định không chia sẻ thêm gì ngoài cây gia phả.`} bodyClassName="space-y-5 px-4 py-3">
        <FormSection title={t`Chế độ hiển thị`}>
          <div role="radiogroup" aria-label={t`Chế độ hiển thị`}>
            {(
              [
                {
                  v: "private",
                  label: t`Riêng tư`,
                  desc: t`Chỉ thành viên được mời xem được.`,
                },
                {
                  v: "public",
                  label: t`Công khai`,
                  desc: t`Mọi người xem được, kể cả khách chưa đăng nhập; người còn sống bị ẩn thông tin nhạy cảm.`,
                },
              ] as const
            ).map((o) => (
              <ChoiceRow
                key={o.v}
                type="radio"
                name="visibility"
                checked={visibility === o.v}
                onChange={() => setVisibility(o.v)}
                label={o.label}
                note={o.desc}
              />
            ))}
          </div>
        </FormSection>

        <FormSection title={t`Người ngoài họ được xem`}>
            <CheckRow icon={<IconTree />}
              checked={showTree}
              disabled={isPrivate}
              onChange={(e) => setShowTree(e.target.checked)}
              label={t`Cây gia phả & Danh bạ`}
              note={
                isPrivate
                  ? t`Xem cây gia phả và danh sách thành viên (thông tin nhạy cảm của người sống vẫn được ẩn). Cần chọn chế độ Công khai ở trên.`
                  : t`Xem cây gia phả và danh sách thành viên (thông tin nhạy cảm của người sống vẫn được ẩn).`
              }
            />
            {SHARE_SECTIONS.map((k) => {
              const l = sectionLabel(k);
              return (
                <CheckRow icon={<IconEye />}
                  key={k}
                  checked={picked.has(k)}
                  onChange={(e) => {
                    const n = new Set(picked);
                    if (e.target.checked) n.add(k);
                    else n.delete(k);
                    setPicked(n);
                  }}
                  label={l.title}
                  note={l.hint}
                />
              );
            })}
        </FormSection>

        <FormSection title={t`Người còn sống & ảnh`}>
            <CheckRow icon={<IconEye />}
              checked={showLiving}
              onChange={(e) => setShowLiving(e.target.checked)}
              label={t`Cho người ngoài xem thêm thông tin người còn sống`}
              note={t`Mặc định người còn sống chỉ hiện tên và đời; ảnh ghép, ảnh trong bài viết và ký ức, vinh danh người còn sống đều ẩn. Bật để hiện các phần đó và ngày sinh (ảnh vẫn theo ô “Ẩn ảnh thật” bên dưới). Ảnh và ngày sinh của người dưới 16 tuổi hoặc chưa ghi năm sinh trong gia phả không bao giờ hiện trên cây. Chỉ bật khi cả họ đã đồng ý.`}
            />
            <CheckRow icon={<IconImage />}
              checked={hidePhotos}
              onChange={(e) => setHidePhotos(e.target.checked)}
              label={t`Ẩn ảnh thật khi xem qua link công khai`}
              note={t`Người vào bằng link chỉ thấy ảnh đại diện mặc định (nam/nữ). Thành viên đăng nhập vẫn thấy ảnh thật.`}
            />
        </FormSection>
        {widens && (
          <FormSection>
            <CheckRow icon={<IconShield />} checked={consent} onChange={(e) => setConsent(e.target.checked)}
              label={t`Tôi xác nhận đã được những người còn sống có thông tin trong phần mở thêm đồng ý (với trẻ em: cha mẹ hoặc người giám hộ).`} />
          </FormSection>
        )}
      <div className="flex justify-end border-t pt-3">
        <Button disabled={m.isPending || needsConsent} onClick={() => m.mutate()}>
          <IconCheck className="mr-1.5 h-4 w-4" />
          {m.isPending ? t`Đang lưu…` : t`Lưu thay đổi`}
        </Button>
      </div>
      </FoldCard>
    </div>
  );
}
