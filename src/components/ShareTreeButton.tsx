import { ActionRows } from "@/components/ActionRows";
import { DividedList } from "@/components/DividedList";
import { FieldRow } from "@/components/form/FieldRow";
import { FormSection } from "@/components/form/FormSection";
import { OpenLinkButton } from "@/components/OpenLinkButton";
import { ShareTargets } from "@/components/share/ShareTargets";
import { currentIntlTag } from "@/lib/i18n";
import { shareLinkUrl } from "@/lib/shareUrls";
import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { InviteImageButton } from "@/components/community/InviteImageButton";
import { useToast } from "@/components/Toast";
import {
  IconCheck,
  IconCopy,
  IconLink,
  IconQrCode,
} from "@/components/icons";
import { ShareSectionsPicker } from "@/components/ShareSectionsCard";
import { SidePanel } from "@/components/SidePanel";
import { isClanAdmin, useClanContext } from "@/hooks/useClanContext";
import { Button } from "@/components/ui/button";
import { getOrCreateShareLink } from "@/lib/queries/share-links";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
interface Props {
  clanId: string;
  clanName: string;
  /** Render variant — desktop shows full label, mobile compact. */
  compact?: boolean;
  overview?: boolean;
  /** Nút kích hoạt tuỳ chỉnh (vd ô "Chia sẻ" trong Thao tác nhanh) — mở cùng ngăn kéo chia sẻ. */
  trigger?: (open: () => void) => ReactNode;
}

/**
 * "Chia sẻ cây" button for the Tree page. Lazily fetches/creates a
 * 90-day tree share link, opens a modal with copy + share-to-X
 * targets. The native Web Share API (when available) is the primary
 * action on mobile because it routes to whatever app the user has
 * installed (Zalo, Facebook, SMS, email, …). Explicit
 * platform buttons are kept as a fallback for desktop / older
 * browsers where navigator.share() is missing.
 */
export function ShareTreeButton({ clanId, clanName, compact, trigger, overview }: Props) {
  const { clan } = useClanContext();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const linkM = useMutation({
    mutationFn: () => getOrCreateShareLink(clanId, { kind: "tree" }),
    onError: (e) =>
      toast.error(t`Không tạo được link chia sẻ`, {
        description: (e as Error).message,
      }),
  });

  function openShare() {
    setOpen(true);
    if (!linkM.data && !linkM.isPending) linkM.mutate();
  }

  const shareUrl = linkM.data ? shareLinkUrl(window.location.origin, linkM.data) : "";
  const shareTitle = t`Gia phả ${clanName}`;
  const shareText = t`Xem gia phả họ ${clanName} (link chỉ-đọc):`;
  const expiresAt = linkM.data?.expires_at
    ? new Date(linkM.data.expires_at)
    : null;

  // Native Web Share is the simplest on mobile — opens the system
  // share sheet (Zalo / Mail / SMS / …). Only render the
  // explicit per-platform buttons when not supported (older Safari,
  // most desktops).
  const hasNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      toast.success(t`Đã chép link`);
    } catch (e) {
      toast.error(t`Không chép được`, { description: (e as Error).message });
    }
  }

  async function nativeShare() {
    if (!shareUrl) return;
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl,
      });
    } catch {
      // User cancelled — silent.
    }
  }

  return (
    <>
      {trigger ? (
        trigger(openShare)
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="px-2.5 sm:px-3"
          onClick={openShare}
          aria-label={t`Chia sẻ cây`}
          title={t`Tạo link chia sẻ và gửi qua Zalo / Facebook / Email…`}
        >
          <IconLink className="h-4 w-4 sm:mr-1.5" />
          {!compact && <span className="hidden sm:inline">{t`Chia sẻ`}</span>}
        </Button>
      )}

      {open && renderShare()}
    </>
  );

  // Gọi như hàm (không phải <Component/>) để mỗi lần state đổi (đã chép…) panel không bị dựng lại.
  function renderShare() {
    return (
      <SidePanel
        open
        title={t`Chia sẻ cây gia phả`}
        subtitle={t`Người nhận xem được cây chỉ-đọc, không cần đăng nhập.`}
        onClose={() => setOpen(false)}
        guard={false}
        className={overview ? "overview-link-panel" : undefined}
      >
        <div className="space-y-2">
          {linkM.isPending && !linkM.data && (
            <p className="text-muted-foreground">{t`Đang tạo link…`}</p>
          )}

          {shareUrl && (
            <>
              <FormSection>
                <FieldRow id="share-tree-url" label={t`Link chia sẻ`} icon={<IconLink />}
                  note={expiresAt && (
                    <Trans>
                      Link hết hạn ngày{" "}
                      {expiresAt.toLocaleDateString(currentIntlTag())}. Thu hồi sớm trong{" "}
                      <a href={`/clans/${clanId}/settings`} className="text-primary underline">
                        Cài đặt
                      </a>
                      .
                    </Trans>
                  )}>
                  <input
                    id="share-tree-url"
                    readOnly
                    aria-describedby={expiresAt ? "share-tree-url-note" : undefined}
                    value={shareUrl}
                    onFocus={(event) => event.currentTarget.select()}
                    className="truncate"
                  />
                  <div className="-my-2 -mr-3 flex shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11 rounded-full text-primary"
                      aria-label={copied ? t`Đã chép` : t`Chép`}
                      title={copied ? t`Đã chép` : t`Chép`}
                      onClick={copyLink}
                    >
                      {copied ? <IconCheck className="size-5" /> : <IconCopy className="size-5" />}
                    </Button>
                    <OpenLinkButton url={shareUrl} variant="ghost" className="size-11 rounded-full text-primary" />
                  </div>
                </FieldRow>
              </FormSection>

              <ShareHeading>{t`Gửi tới`}</ShareHeading>
              <ShareTargets url={shareUrl} title={shareTitle} text={shareText} onNative={hasNativeShare ? nativeShare : undefined} />

              {/* Ảnh mời góp (QR) để đăng nhóm gia đình — link mời góp riêng, người nhận gửi được câu chuyện / ảnh. */}
              <ShareHeading>{t`Nhờ cả nhà góp chuyện, ảnh cũ`}</ShareHeading>
              <InviteImageButton
                clanId={clanId}
                clanName={clanName}
                trigger={(open, busy) => (
                  <DividedList>
                    <ActionRows
                      rows={[{
                        key: "invite",
                        iconTop: true,
                        icon: (
                          <span className="flex size-9 items-center justify-center rounded-[10px] bg-soft">
                            <IconQrCode className="size-5" />
                          </span>
                        ),
                        title: busy ? t`Đang tạo link…` : t`Tạo ảnh mời góp`,
                        desc: t`Kèm mã QR để đăng vào nhóm gia đình`,
                        onSelect: () => { if (!busy) open(); },
                      }]}
                    />
                  </DividedList>
                )}
              />

              {/* Chọn phần nào hiện ở tab Tổng quan của link (cài đặt cả họ, chỉ admin đổi được). */}
              {isClanAdmin(clan) && (
                <>
                  <ShareHeading>{t`Người nhận xem được thêm`}</ShareHeading>
                  <ShareSectionsPicker clanId={clanId} autoSave compact />
                  <p className="text-sm text-muted-foreground">
                    {t`Cây gia phả luôn có. Tick là lưu ngay, áp dụng cho mọi link của dòng họ.`}
                  </p>
                </>
              )}
            </>
          )}

          {linkM.error && (
            <p className="text-sm text-destructive">
              {(linkM.error as Error).message}
            </p>
          )}
        </div>
      </SidePanel>
    );
  }
}

function ShareHeading({ children }: { children: ReactNode }) {
  return <p className="pt-2 text-sm font-semibold text-muted-foreground">{children}</p>;
}
