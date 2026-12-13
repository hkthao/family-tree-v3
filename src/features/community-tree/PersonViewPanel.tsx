import { useState } from "react";
import { PersonRoleChip } from "@/components/PersonRoleChip";
import {
  isPersonRole,
  PERSON_ROLE_CODES,
  roleLabel,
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
  const canEdit =
    !restricted &&
    !!person &&
    !person.hidden &&
    (person.locked ? trustedUp : mine || memberUp);

  return (
    <SidePanel
      open={!!person}
      onClose={onClose}
      guard={false}
      title={person?.full_name ?? ""}
      subtitle="Thông tin trong Đại gia phả"
    >
      {person && (
        <div className="flex flex-1 flex-col space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {!person.hidden && <PersonRoleChip role={person.role} />}
            {mine && <Chip tone="primary">Của bạn</Chip>}
            {person.is_living && <Chip tone="violet">Còn sống</Chip>}
            {person.locked && (
              <Chip tone="success" icon={<IconLock className="h-3 w-3" />}>
                Đã khoá dữ kiện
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
              {person.claimed
                ? "Người còn sống: đã nhận hồ sơ. Chỉ người tạo, chính họ và người điều hành thấy đầy đủ."
                : "Người còn sống: chỉ người tạo và người điều hành thấy đầy đủ. Người này có thể nhận hồ sơ bằng mã do người tạo gửi."}
            </Callout>
          )}
          {person.hidden && (
            <Callout tone="warning">
              Hồ sơ này đang được ẩn
              {mine ? " (bạn có thể hiện lại trong “Thao tác khác”)" : ""}.
            </Callout>
          )}
          {!person.source && !person.hidden && (
            <Callout tone="warning">
              Chưa kiểm chứng: người này chưa có nguồn thông tin.
            </Callout>
          )}

          {!person.hidden && !restricted && (
            <DuplicatesSection
              person={person}
              canMerge={trustedUp}
              onOpen={onOpenPerson}
              onMerge={(c) => onMerge(person, c)}
            />
          )}

          <PersonHistory
            personId={person.id}
            myTier={myTier}
            locked={person.locked === true}
          />

          <PersonComments
            personId={person.id}
            restricted={restricted}
            moderator={moderator}
            onReport={(c) => onReportComment(c, person)}
            onOpenContributor={onOpenContributor}
          />

          {!restricted && (
            <section className="space-y-2">
              <h3 className="text-base font-medium">Thao tác khác</h3>
              <div className="flex flex-col gap-2">
                {!person.hidden && (
                  <Button
                    variant="outline"
                    className="h-11 w-full justify-start"
                    onClick={() => onReport(person)}
                  >
                    <IconAlertTriangle className="mr-1.5 h-4 w-4" />
                    Báo cáo nội dung này
                  </Button>
                )}
                {memberUp && !person.hidden && (
                  <Button
                    variant="outline"
                    className="h-11 w-full justify-start"
                    onClick={() => onLink(person)}
                  >
                    <IconTree className="mr-1.5 h-4 w-4" />
                    Nối với người đã có trong cây
                  </Button>
                )}
                {trustedUp && !person.hidden && (
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Vai trò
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
                      <option value="">Không có vai trò</option>
                      {PERSON_ROLE_CODES.map((code) => (
                        <option key={code} value={code}>
                          {roleLabel(code)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {trustedUp && (
                  <Button
                    variant="outline"
                    className="h-11 w-full justify-start"
                    onClick={() => onToggleLock(person)}
                  >
                    <IconLock className="mr-1.5 h-4 w-4" />
                    {person.locked
                      ? "Mở khoá dữ kiện"
                      : "Khoá dữ kiện (cần có nguồn)"}
                  </Button>
                )}
                {mine && person.is_living && !person.claimed && (
                  <Button
                    variant="outline"
                    className="h-11 w-full justify-start"
                    onClick={() => onClaimCode(person)}
                  >
                    <IconLock className="mr-1.5 h-4 w-4" />
                    Tạo mã để người này nhận hồ sơ
                  </Button>
                )}
                {mine && (
                  <Button
                    variant="outline"
                    className="h-11 w-full justify-start"
                    onClick={() => onOwnerHide(person)}
                  >
                    {person.hidden
                      ? "Hiện lại hồ sơ của tôi"
                      : "Ẩn hồ sơ của tôi khỏi người khác"}
                  </Button>
                )}
              </div>
            </section>
          )}

          <DrawerViewActions>
            <Button variant="outline" onClick={() => onFocus(person.id)}>
              <IconTree className="mr-1.5 h-4 w-4" />
              Xem cây
            </Button>
            {!restricted && !person.hidden && (
              <Button variant="outline" onClick={() => onAdd(person)}>
                <IconPlus className="mr-1.5 h-4 w-4" />
                Thêm
              </Button>
            )}
            {canEdit && (
              <Button onClick={() => onEdit(person)}>
                <IconPencil className="mr-1.5 h-4 w-4" />
                Sửa
              </Button>
            )}
          </DrawerViewActions>
        </div>
      )}
    </SidePanel>
  );
}
