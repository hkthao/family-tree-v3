import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { friendlyError } from "@/components/ErrorState";
import { IconCheck } from "@/components/icons";
import {
  SHARE_SECTIONS,
  sectionLabel,
  type ShareSection,
} from "@/components/ShareSectionsCard";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { updateClan } from "@/lib/queries/clan-update";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

function Check({
  checked,
  disabled,
  onChange,
  title,
  hint,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={cn(
        "flex items-start gap-3 py-2.5",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-primary"
      />
      <span className="min-w-0">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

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
    <Card id="trang-chia-se" tabIndex={-1} className="scroll-mt-20">
      <CardHeader>
        <CardTitle>{t`Trang chia sẻ & người xem công khai`}</CardTitle>
        <CardDescription>
          {t`Chọn ai xem được dòng họ và xem được những phần nào. Áp cho trang chia sẻ công khai và cho link chia sẻ (/share/…). Mặc định không chia sẻ thêm gì ngoài cây gia phả.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <fieldset className="space-y-3">
          <legend className="mb-2 text-base font-medium">{t`Chế độ hiển thị`}</legend>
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
            <label key={o.v} className="flex cursor-pointer items-start gap-3">
              <input
                type="radio"
                name="visibility"
                checked={visibility === o.v}
                onChange={() => setVisibility(o.v)}
                className="mt-1.5 h-4 w-4 accent-primary"
              />
              <div>
                <p className="font-medium">{o.label}</p>
                <p className="text-sm text-muted-foreground">{o.desc}</p>
              </div>
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-base font-medium">
            {t`Người ngoài họ được xem`}
          </legend>
          <div className="divide-y">
            <Check
              checked={showTree}
              disabled={isPrivate}
              onChange={setShowTree}
              title={t`Cây gia phả & Danh bạ`}
              hint={
                isPrivate
                  ? t`Xem cây gia phả và danh sách thành viên (thông tin nhạy cảm của người sống vẫn được ẩn). Cần chọn chế độ Công khai ở trên.`
                  : t`Xem cây gia phả và danh sách thành viên (thông tin nhạy cảm của người sống vẫn được ẩn).`
              }
            />
            {SHARE_SECTIONS.map((k) => {
              const l = sectionLabel(k);
              return (
                <Check
                  key={k}
                  checked={picked.has(k)}
                  onChange={(on) => {
                    const n = new Set(picked);
                    if (on) n.add(k);
                    else n.delete(k);
                    setPicked(n);
                  }}
                  title={l.title}
                  hint={l.hint}
                />
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-base font-medium">
            {t`Người còn sống & ảnh`}
          </legend>
          <div className="divide-y">
            <Check
              checked={showLiving}
              onChange={setShowLiving}
              title={t`Cho người ngoài xem thêm thông tin người còn sống`}
              hint={t`Mặc định người còn sống chỉ hiện tên và đời; ảnh ghép, ảnh trong bài viết và ký ức, vinh danh người còn sống đều ẩn. Bật để hiện các phần đó và ngày sinh (ảnh vẫn theo ô “Ẩn ảnh thật” bên dưới). Ảnh và ngày sinh của người dưới 16 tuổi hoặc chưa ghi năm sinh trong gia phả không bao giờ hiện trên cây. Chỉ bật khi cả họ đã đồng ý.`}
            />
            <Check
              checked={hidePhotos}
              onChange={setHidePhotos}
              title={t`Ẩn ảnh thật khi xem qua link công khai`}
              hint={t`Người vào bằng link chỉ thấy ảnh đại diện mặc định (nam/nữ). Thành viên đăng nhập vẫn thấy ảnh thật.`}
            />
          </div>
        </fieldset>
        {widens && (
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>{t`Tôi xác nhận đã được những người còn sống có thông tin trong phần mở thêm đồng ý (với trẻ em: cha mẹ hoặc người giám hộ).`}</span>
          </label>
        )}
      </CardContent>
      <CardFooter className="justify-end">
        <Button disabled={m.isPending || needsConsent} onClick={() => m.mutate()}>
          <IconCheck className="mr-1.5 h-4 w-4" />
          {m.isPending ? t`Đang lưu…` : t`Lưu thay đổi`}
        </Button>
      </CardFooter>
    </Card>
  );
}
