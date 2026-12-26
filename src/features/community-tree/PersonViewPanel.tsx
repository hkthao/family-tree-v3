import { roleText } from "@/lib/personRoleText";
import { personDisplayName } from "./displayText";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useState, type ReactNode } from "react";
import { PersonRoleChip } from "@/components/PersonRoleChip";
import {
  isPersonRole,
  PERSON_ROLE_CODES,
  type PersonRole,
} from "@/lib/personRoles";
import { Chip } from "@/components/Chip";
import {
  IconAlertTriangle,
  IconLock,
  IconPencil,
  IconPlus,
  IconTree,
} from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { DrawerViewActions } from "@/components/ui/form-actions";

import { PersonFormFields, valuesOfPerson } from "./PersonFormFields";
import { ShareLinkButton } from "./ShareLinkButton";
import { PersonComments } from "./PersonComments";
import { PersonHistory } from "./PersonHistory";
import { DuplicatesSection } from "./DuplicatesSection";
import type {
  CommunityComment,
  CommunityPerson,
  DuplicateCandidate,
  Tier,
} from "./types";

/**
 * Ngăn kéo XEM một người: chính bộ ô của form thêm / sửa, ở chế độ chỉ đọc (không dựng bản "xem nhanh" riêng).
 * Thanh nút dính đáy: việc phụ → việc chính ("Sửa" ngoài cùng phải). Các thao tác ít dùng nằm trong khối "Thao tác khác".
 * Quyền hiện nút chỉ là gợi ý cho giao diện; server mới là nơi quyết định.
 */
export function PersonViewPanel({
  person,
  descentClaims,
  myTier,
  restricted,
  onClose,
  onFocus,
  onAdd,
  onEdit,
  onReport,
  onToggleLock,
  onSetRole,
  onClaimCode,
  onOwnerHide,
  moderator,
  onReportComment,
  onOpenContributor,
  onMerge,
  onLink,
  onOpenPerson,
}: {
  person: CommunityPerson | null;
  descentClaims?: ReactNode;
  myTier: Tier;
  /** Tài khoản bị giới hạn: chỉ xem. */
  restricted: boolean;
  onClose: () => void;
  onFocus: (id: string) => void;
  onAdd: (p: CommunityPerson) => void;
  onEdit: (p: CommunityPerson) => void;
  onReport: (p: CommunityPerson) => void;
  onSetRole: (id: string, role: PersonRole | null) => Promise<void>;
  onToggleLock: (p: CommunityPerson) => void;
  onClaimCode: (p: CommunityPerson) => void;
  onOwnerHide: (p: CommunityPerson) => void;
  moderator: boolean;
  onReportComment: (c: CommunityComment, p: CommunityPerson) => void;
  onOpenContributor: (publicId: string) => void;
  onMerge: (a: CommunityPerson, b: DuplicateCandidate) => void;
  onLink: (p: CommunityPerson) => void;
  onOpenPerson: (id: string) => void;
}) {
  const [savingRole, setSavingRole] = useState(false);
  const trustedUp = myTier === "trusted" || myTier === "moderator";
  const memberUp = myTier !== "new";
  const mine = person?.mine === true;
  const livingFromClan = !!person?.is_living && !!person.origin_clan;
  const canEdit =
    !restricted &&
    !!person &&
    !livingFromClan &&
    !person.hidden &&
    (person.locked ? trustedUp : mine || memberUp);

  return (
    <SidePanel
      open={!!person}
      onClose={onClose}
      guard={false}
      title={person ? personDisplayName(person) : ""}
      subtitle={t`Thông tin trong Đại gia phả`}
    >
      {person && (
        <div className="flex flex-1 flex-col space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {!person.hidden && <PersonRoleChip role={person.role} />}
            <ShareLinkButton
              personId={person.id}
              name={personDisplayName(person)}
            />
            {mine && <Chip tone="primary"><Trans>Của bạn</Trans></Chip>}
            {person.is_living && <Chip tone="violet"><Trans>Còn sống</Trans></Chip>}
            {person.locked && (
              <Chip tone="success" icon={<IconLock className="h-3 w-3" />}>
                <Trans>Đã khoá dữ kiện</Trans>
              </Chip>
            )}
          </div>

          <PersonFormFields
            values={valuesOfPerson(person)}
            onChange={() => {}}
            anchorName={null}
            readOnly
          />

          {person.is_living && (
            <Callout tone="info">
              {livingFromClan
                ? t`Hồ sơ được đồng bộ theo lựa chọn công khai của chủ dòng họ.`
                : person.claimed
                  ? t`Người còn sống: đã nhận hồ sơ. Chỉ người tạo, chính họ và người điều hành thấy đầy đủ.`
                  : t`Người còn sống: chỉ người tạo và người điều hành thấy đầy đủ. Người này có thể nhận hồ sơ bằng mã do người tạo gửi.`}
            </Callout>
          )}
          {person.hidden && (
            <Callout tone="warning">
              {mine
                ? t`Hồ sơ này đang được ẩn (bạn có thể hiện lại trong “Thao tác khác”).`
                : t`Hồ sơ này đang được ẩn.`}
            </Callout>
          )}
          {!person.source && !person.hidden && (
            <Callout tone="warning">
              <Trans>Chưa kiểm chứng: người này chưa có nguồn thông tin.</Trans>
            </Callout>
          )}

          {descentClaims}

          {!person.hidden && !restricted && !livingFromClan && (
            <DuplicatesSection
              person={person}
              canMerge={trustedUp}
              onOpen={onOpenPerson}
              onMerge={(c) => onMerge(person, c)}
            />
          )}

          {!livingFromClan && (
            <PersonHistory
              personId={person.id}
              myTier={myTier}
              locked={person.locked === true}
            />
          )}

          <PersonComments
            personId={person.id}
            restricted={restricted}
            moderator={moderator}
            onReport={(c) => onReportComment(c, person)}
            onOpenContributor={onOpenContributor}
          />

          {!restricted && (
            <section className="space-y-2">
              <h3 className="text-base font-medium"><Trans>Thao tác khác</Trans></h3>
              <div className="flex flex-col gap-2">
                {!person.hidden && (
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left"
                    onClick={() => onReport(person)}
                  >
                    <IconAlertTriangle className="mr-1.5 h-4 w-4" />
                    <Trans>Báo cáo nội dung này</Trans>
                  </Button>
                )}
                {memberUp && !person.hidden && (
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left"
                    onClick={() => onLink(person)}
                  >
                    <IconTree className="mr-1.5 h-4 w-4" />
                    <Trans>Nối với người đã có trong cây</Trans>
                  </Button>
                )}
                {trustedUp && !person.hidden && (
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    <Trans>Vai trò</Trans>
                    <select
                      className="h-11 rounded-md border bg-background px-3"
                      value={person.role ?? ""}
                      disabled={savingRole}
                      onChange={async (event) => {
                        const value = event.currentTarget.value;
                        setSavingRole(true);
                        try {
                          await onSetRole(
                            person.id,
                            isPersonRole(value) ? value : null,
                          );
                        } finally {
                          setSavingRole(false);
                        }
                      }}
                    >
                      <option value=""><Trans>Không có vai trò</Trans></option>
                      {PERSON_ROLE_CODES.map((code) => (
                        <option key={code} value={code}>
                          {roleText(code)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {trustedUp && (
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left"
                    onClick={() => onToggleLock(person)}
                  >
                    <IconLock className="mr-1.5 h-4 w-4" />
                    {person.locked
                      ? t`Mở khoá dữ kiện`
                      : t`Khoá dữ kiện (cần có nguồn)`}
                  </Button>
                )}
                {mine && person.is_living && !livingFromClan && !person.claimed && (
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left"
                    onClick={() => onClaimCode(person)}
                  >
                    <IconLock className="mr-1.5 h-4 w-4" />
                    <Trans>Tạo mã để người này nhận hồ sơ</Trans>
                  </Button>
                )}
                {mine && (
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left"
                    onClick={() => onOwnerHide(person)}
                  >
                    {person.hidden
                      ? t`Hiện lại hồ sơ của tôi`
                      : t`Ẩn hồ sơ của tôi khỏi người khác`}
                  </Button>
                )}
              </div>
            </section>
          )}

          <DrawerViewActions>
            <Button variant="outline" onClick={() => onFocus(person.id)}>
              <IconTree className="mr-1.5 h-4 w-4" />
              <Trans>Xem cây</Trans>
            </Button>
            {!restricted && !person.hidden && (
              <Button variant="outline" onClick={() => onAdd(person)}>
                <IconPlus className="mr-1.5 h-4 w-4" />
                <Trans>Thêm</Trans>
              </Button>
            )}
            {canEdit && (
              <Button onClick={() => onEdit(person)}>
                <IconPencil className="mr-1.5 h-4 w-4" />
                <Trans>Sửa</Trans>
              </Button>
            )}
          </DrawerViewActions>
        </div>
      )}
    </SidePanel>
  );
}
