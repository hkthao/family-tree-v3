import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { IconPlus } from "@/components/icons";
import { RelationSheet } from "@/components/RelationSheet";
import { RelationshipGroup, type PersonLinkComponent } from "@/components/RelationshipGroup";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { invalidateClanData } from "@/lib/cache";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import {
  getPersonRelationships,
  removeChildLink,
  removeParentLink,
  removeSpouseLink,
  reorderSpouseFamilies,
  type PersonRelationships,
  type Relationship,
  type SpouseRelationship,
} from "@/lib/queries/families";
import { queryKeys } from "@/lib/queries/keys";
import { AddChildForm } from "@/pages/clan/AddChild";
import { AddParentForm } from "@/pages/clan/AddParent";
import { AddSpouseForm } from "@/pages/clan/AddSpouse";

import { t } from "@lingui/core/macro";

export type RelationKind = "parent" | "spouse" | "child";

/**
 * MỤC "QUAN HỆ" của trang chi tiết người (xem + thêm / gỡ / xếp thứ tự): ba nhóm Cha mẹ / Vợ-chồng / Con
 * (cùng bố cục: ảnh, tên, giới, năm), mỗi nhóm có nút Thêm mở đúng form của nhóm đó (chọn người có sẵn hoặc tạo mới, đủ kiểm tra
 * vòng lặp), nút gỡ liên kết ở từng dòng, và mũi tên xếp thứ tự vợ cả / hai / ba.
 */
export function PersonRelationsPanel({
  clanId,
  personId,
  personName,
  canEdit,
  LinkComponent,
}: {
  clanId: string;
  personId: string;
  personName: string;
  canEdit: boolean;
  LinkComponent?: PersonLinkComponent;
}) {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const toast = useToast();
  const askConfirm = useConfirm();
  const source = effectiveRole(clan) === null ? "persons_public_safe" : "persons";
  const [sheet, setSheet] = useState<RelationKind | null>(null);

  const { data: relationships } = useQuery({
    queryKey: [...queryKeys.personRelationships(personId ?? "", userId), source],
    queryFn: () => getPersonRelationships(personId, undefined, source),
    enabled: !!personId,
  });

  // Ảnh của người thân: ký MỘT lượt cho cả ba nhóm.
  const photoPaths = relationships
    ? [...relationships.parents, ...relationships.spouses, ...relationships.children]
        .map((r) => r.photo_path)
        .filter((p): p is string => !!p)
        .sort()
    : [];
  const { data: photoUrls } = useQuery({
    queryKey: ["signed-photos", photoPaths.join(",")],
    queryFn: () => getSignedPhotoUrlMap(photoPaths),
    enabled: photoPaths.length > 0,
    staleTime: PHOTO_URL_STALE_MS,
  });

  const reorderSpouses = useMutation({
    mutationFn: (orderedFamilyIds: string[]) => reorderSpouseFamilies(orderedFamilyIds),
    onSuccess: async () => {
      await invalidateClanData(queryClient, clanId);
    },
    onError: (e) => toast.error(t`Không đổi được thứ tự`, { description: (e as Error).message }),
  });

  // Gỡ liên kết quan hệ nhập nhầm (người không bị xoá khỏi dòng họ).
  const removeRelationMutation = useMutation({
    mutationFn: async (args: { kind: RelationKind; rel: Relationship }) => {
      if (args.kind === "parent") return removeParentLink(personId, args.rel.id);
      if (args.kind === "spouse") return removeSpouseLink((args.rel as SpouseRelationship).family_id, personId);
      return removeChildLink(args.rel.id);
    },
    onSuccess: async () => {
      await invalidateClanData(queryClient, clanId);
      toast.success(t`Đã gỡ liên kết`);
    },
    onError: (e) => toast.error(t`Không gỡ được`, { description: (e as Error).message }),
  });

  async function removeRelation(kind: RelationKind, rel: Relationship) {
    const name = personName || t`người này`;
    const text = {
      parent: {
        title: t`Bạn có chắc muốn gỡ ${rel.full_name} khỏi cha mẹ của ${name}?`,
        description: t`${rel.full_name} vẫn còn trong dòng họ, chỉ không còn là cha/mẹ của ${name} (và anh chị em cùng cha mẹ). Có thể nhập lại sau.`,
      },
      spouse: {
        title: t`Bạn có chắc muốn gỡ liên kết vợ/chồng với ${rel.full_name}?`,
        description: t`${rel.full_name} vẫn còn trong dòng họ. Nếu hai người đã có con, các con vẫn giữ liên kết với ${name}.`,
      },
      child: {
        title: t`Bạn có chắc muốn gỡ ${rel.full_name} khỏi con cái của ${name}?`,
        description: t`${rel.full_name} vẫn còn trong dòng họ, chỉ không còn là con của ${name}. Có thể nhập lại sau.`,
      },
    }[kind];
    const ok = await askConfirm({ ...text, confirmLabel: t`Gỡ liên kết`, destructive: true });
    if (ok) removeRelationMutation.mutate({ kind, rel });
  }

  // Đổi chỗ một vợ/chồng với người kề bên rồi lưu thứ tự cả danh sách (`spouses` đã theo thứ tự hiển thị).
  function moveSpouse(index: number, dir: -1 | 1) {
    if (!relationships) return;
    const ids = relationships.spouses.map((s) => s.family_id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    reorderSpouses.mutate(ids);
  }

  const rel: PersonRelationships = relationships ?? { parents: [], spouses: [], children: [] };
  const addBtn = (kind: RelationKind, testId: string) =>
    canEdit ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid={testId}
        onClick={() => setSheet(kind)}
      >
        <IconPlus className="mr-1 h-4 w-4" />
        {t`Thêm`}
      </Button>
    ) : null;
  const close = () => setSheet(null);
  const subtitle = `Cho ${personName}`;

  return (
    <div className="space-y-5">
      <RelationshipGroup
        LinkComponent={LinkComponent}
        label={t`Cha mẹ`}
        items={rel.parents}
        clanId={clanId}
        photoUrls={photoUrls}
        emptyHint={t`Chưa nhập cha mẹ`}
        onRemove={canEdit ? (r) => removeRelation("parent", r) : undefined}
        action={rel.parents.length < 2 ? addBtn("parent", "add-parent-button") : null}
      />
      <RelationshipGroup
        LinkComponent={LinkComponent}
        label={t`Vợ / chồng`}
        items={rel.spouses}
        clanId={clanId}
        photoUrls={photoUrls}
        emptyHint={t`Chưa có vợ / chồng.`}
        onRemove={canEdit ? (r) => removeRelation("spouse", r) : undefined}
        reorder={canEdit && rel.spouses.length > 1 ? { onMove: moveSpouse, busy: reorderSpouses.isPending } : undefined}
        action={addBtn("spouse", "add-spouse-button")}
      />
      <RelationshipGroup
        LinkComponent={LinkComponent}
        label={t`Con cái`}
        items={rel.children}
        clanId={clanId}
        photoUrls={photoUrls}
        emptyHint={t`Chưa có con cái.`}
        onRemove={canEdit ? (r) => removeRelation("child", r) : undefined}
        action={addBtn("child", "add-child-button")}
      />

      {canEdit && (
        <>
          <RelationSheet open={sheet === "parent"} title={t`Thêm cha / mẹ`} subtitle={subtitle} onClose={close}>
            <AddParentForm clanId={clanId} personId={personId} onSaved={close} onCancel={close} />
          </RelationSheet>
          <RelationSheet open={sheet === "spouse"} title={t`Thêm vợ / chồng`} subtitle={subtitle} onClose={close}>
            <AddSpouseForm clanId={clanId} personId={personId} onSaved={close} onCancel={close} />
          </RelationSheet>
          <RelationSheet open={sheet === "child"} title={t`Thêm con`} subtitle={subtitle} onClose={close}>
            <AddChildForm clanId={clanId} personId={personId} onSaved={close} onCancel={close} />
          </RelationSheet>
        </>
      )}
    </div>
  );
}
