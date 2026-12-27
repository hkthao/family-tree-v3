import { PersonRoleChips } from "@/components/PersonRoleChip";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { CollapsibleBio } from "@/components/BioText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ComponentProps,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { PanelLink } from "@/components/panel/PanelLink";
import { PersonRelationsPanel } from "@/components/PersonRelationsPanel";

import {
  IconBell,
  IconChevronUp,
  IconClock,
  IconImage,
  IconLink,
  IconPencil,
  IconQrCode,
  IconScroll,
  IconTrash,
  IconUser,
  IconLayers,
  IconUsers,
} from "@/components/icons";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PersonTimelineCard } from "@/components/timeline/PersonTimelineCard";
import { HistoricalPersonSections } from "@/components/HistoricalPersonSections";
import { PersonFactsCard } from "@/components/PersonFactsCard";
import { yearOf } from "@/lib/personTimeline";
import { useConfirm } from "@/components/ConfirmDialog";
import { ContributeDialog } from "@/components/ContributeDialog";
import { PersonMemoriesSection } from "@/components/community/PersonMemoriesSection";
import { ImageLightbox } from "@/components/ImageLightbox";
import { PersonAvatar } from "@/components/PersonAvatar";
import { PersonCard } from "@/components/person/PersonCard";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { QrCodeModal } from "@/components/QrCodeModal";
import { KhoeButton } from "@/components/KhoeButton";
import { SubscribeToggle } from "@/components/SubscribeToggle";
import { useToast } from "@/components/Toast";
import { useShareQr } from "@/hooks/useShareQr";
import { getSignedPhotoUrl, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DrawerViewActions } from "@/components/ui/form-actions";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { invalidateClanData } from "@/lib/cache";
import { InlawFamilyCard } from "@/components/InlawFamilyCard";
import {
  linkTypeFromSide,
  listLinksForPerson,
  peekLink,
  type PersonLink,
} from "@/lib/queries/person-links";
import {
  formatCanChiShort,
  formatLunarAnniversary,
  formatLunarDate,
  getCanChiForSolarDate,
  lunarToSolarString,
  solarStringToLunar,
} from "@/lib/lunarDate";
import { track } from "@/lib/analytics";
import { formatPartialDate } from "@/lib/partialDate";
import { computeLifespanYears, lifespanLabel } from "@/lib/lifespan";
import { listPostsForPerson } from "@/lib/queries/clan_posts";
import { postExcerpt } from "@/lib/postMarkdown";
import { queryKeys } from "@/lib/queries/keys";
import { getPersonRelationships } from "@/lib/queries/families";
import {
  getRestingPlacesForPerson,
  RESTING_PLACE_KIND_LABEL,
} from "@/lib/queries/restingPlaces";
import {
  getHeritageItemsForPerson,
  HERITAGE_CATEGORY_LABEL,
} from "@/lib/queries/heritage";
import {
  deletePerson,
  getPerson,
  type PersonDetail as PersonDetailT,
} from "@/lib/queries/persons";

import { PersonNavButtons } from "@/components/PersonNavButtons";

import { t } from "@lingui/core/macro";
/** Đang chạy trong ngăn kéo: bấm người thân → đổi sang chi tiết người đó (cùng panel). */
const EmbeddedPersonContext = createContext(false);

export interface EmbeddedPerson {
  id: string;
  /** Đóng ngăn kéo (sau khi xoá người này…). */
  onClose: () => void;
}

export default function PersonDetail({
  embedded,
}: { embedded?: EmbeddedPerson } = {}) {
  const routeParams = useParams<{ clanId: string; personId: string }>();
  const { clan } = useClanContext();
  const clanId = embedded ? clan.id : routeParams.clanId;
  const personId = embedded ? embedded.id : routeParams.personId;
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const askConfirm = useConfirm();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  // Đo lượt xem chi tiết người (không gửi id — theo quy ước không PII).
  useEffect(() => {
    track("person_viewed");
  }, [personId]);

  // Where to send the breadcrumb back. Tree action icons append
  // ?from=tree; everything else (e.g. clicking from /people) leaves
  // it absent and we fall back to Danh bạ.
  const fromTree = searchParams.get("from") === "tree";
  const backTo = fromTree ? `/clans/${clanId}/tree` : `/clans/${clanId}/people`;
  // Append the same ?from when navigating onward so the chain holds
  // through Edit / AddSpouse / AddChild.
  const fromQs = fromTree ? "?from=tree" : "";

  // Non-members of a public clan read through the masked view —
  // same source-selection pattern as /tree and /people. Without
  // this they'd hit "Không tìm thấy người này" the moment they
  // clicked a card on the public tree, even though they can see
  // the same card on screen.
  const personSource =
    effectiveRole(clan) === null ? "persons_public_safe" : "persons";
  const { data: person, isLoading } = useQuery({
    queryKey: [...queryKeys.person(personId ?? "", userId), personSource],
    queryFn: () => getPerson(personId!, undefined, personSource),
    enabled: !!personId,
  });

  const { data: heritageItems } = useQuery({
    queryKey: ["person-heritage", personId, userId],
    queryFn: () => getHeritageItemsForPerson(personId!),
    enabled: !!personId && !!userId,
  });
  const { data: restingPlaces } = useQuery({
    queryKey: ["person-resting-places", personId, userId],
    queryFn: () => getRestingPlacesForPerson(personId!),
    enabled: !!personId && effectiveRole(clan) !== null,
  });

  const { data: relationships } = useQuery({
    queryKey: [
      ...queryKeys.personRelationships(personId ?? "", userId),
      personSource,
    ],
    queryFn: () => getPersonRelationships(personId!, undefined, personSource),
    enabled: !!personId && !!person,
  });

  const { data: photoUrl } = useQuery({
    queryKey: ["signed-photo", personId, person?.photo_path ?? null],
    queryFn: () => getSignedPhotoUrl(person?.photo_path ?? null),
    enabled: !!person?.photo_path,
    staleTime: PHOTO_URL_STALE_MS,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePerson(personId!),
    onSuccess: async () => {
      track("person_deleted");
      await invalidateClanData(queryClient, clanId!);
      toast.success(t`Đã xoá ${person?.full_name ?? t`người này`}`, {
        description: t`Có thể khôi phục từ nhật ký.`,
      });
      if (embedded) embedded.onClose();
      else navigate(backTo);
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  const [contribOpen, setContribOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  // Ngăn kéo đổi sang người khác thì quay về tab Hồ sơ.
  const [tabState, setTabState] = useState<{ id?: string; tab: PersonTab }>({
    tab: "profile",
  });
  const tab = tabState.id === personId ? tabState.tab : "profile";
  const setTab = (next: PersonTab) => setTabState({ id: personId, tab: next });
  const qr = useShareQr(
    clanId,
    personId ? { kind: "person", id: personId } : null,
  );

  if (!clanId || !personId) return null;

  const canEdit =
    clan.isPlatformAdmin || clan.myRole === "admin" || clan.myRole === "editor";
  // QR creation needs to write share_links, which only clan admin can do
  // under the current RLS policy. Editors don't see the button.
  const canCreateQr = clan.isPlatformAdmin || clan.myRole === "admin";
  // Any signed-in member of the clan (incl. viewers) can submit a
  // contribution; admin reviews before it lands.
  const canContribute =
    !!user && (clan.isPlatformAdmin || clan.myRole !== null);

  return (
    <EmbeddedPersonContext.Provider value={!!embedded}>
      <div className="space-y-3">
        {!embedded && (
          <Breadcrumb
            items={[
              { label: clan.name, to: `/clans/${clanId}` },
              { label: t`Danh bạ`, to: `/clans/${clanId}/people` },
              { label: person?.full_name ?? t`Người` },
            ]}
          />
        )}
        {!embedded && clanId && personId && (
          <PersonNavButtons clanId={clanId} personId={personId} />
        )}

        {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}

        {!isLoading && !person && (
          <Alert variant="destructive">
            <AlertDescription>{t`Không tìm thấy người này.`}</AlertDescription>
          </Alert>
        )}

        {person && (
          <>
            <PersonCard
              avatar={
                photoUrl ? (
                  <button
                    type="button"
                    onClick={() => setPhotoOpen(true)}
                    title={t`Xem ảnh lớn`}
                    aria-label={t`Xem ảnh lớn`}
                    className="cursor-zoom-in rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <PersonAvatar
                      gender={person.gender}
                      photoUrl={photoUrl}
                      size={88}
                    />
                  </button>
                ) : (
                  <PersonAvatar
                    gender={person.gender}
                    photoUrl={null}
                    size={88}
                  />
                )
              }
              name={person.full_name}
              chips={
                <div className="flex justify-center">
                  <PersonRoleChips isRoot={person.is_root} role={person.role} />
                </div>
              }
              subtitle={[
                person.generation !== null
                  ? t`Đời ${person.generation - clan.generation_offset}`
                  : null,
                person.is_living ? null : t`Đã mất`,
              ]
                .filter(Boolean)
                .join(" · ")}
              corner={
                effectiveRole(clan) !== null && (
                  <SubscribeToggle
                    iconOnly
                    clanId={clan.id}
                    scope="person"
                    targetId={personId}
                    icon={<IconBell className="h-5 w-5" />}
                  />
                )
              }
              fields={personCardFields(person)}
              actions={
                (canCreateQr || effectiveRole(clan) !== null) && (
                  <>
                    {canCreateQr && (
                      <Button
                        variant="ghost"
                        data-testid="person-qr-button"
                        onClick={() => {
                          qr.show();
                        }}
                        aria-label={t`QR cá nhân`}
                        title={t`QR cá nhân`}
                      >
                        <IconQrCode className="h-4 w-4 mr-1.5" />
                        {t`Mã QR`}
                      </Button>
                    )}
                    {effectiveRole(clan) !== null && (
                      <KhoeButton
                        clanId={clan.id}
                        clanName={clan.name}
                        genOffset={clan.generation_offset}
                        canCreateQr={effectiveRole(clan) !== null}
                        person={{
                          id: person.id,
                          full_name: person.full_name,
                          generation: person.generation,
                          photo_path: person.photo_path,
                        }}
                        variant="ghost"
                      />
                    )}
                  </>
                )
              }
            />
            {photoOpen && photoUrl && (
              <ImageLightbox
                images={[{ src: photoUrl, caption: person.full_name }]}
                index={0}
                onIndexChange={() => {}}
                onClose={() => setPhotoOpen(false)}
              />
            )}

            {canEdit && (
              <MissingFieldsHint
                person={person}
                parentsCount={relationships?.parents.length ?? null}
                editHref={`/clans/${clanId}/people/${personId}/edit`}
              />
            )}

            <UnderlineTabs
              ariaLabel={t`Phần thông tin`}
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "profile", label: t`Hồ sơ`, icon: <IconUser /> },
                { id: "relations", label: t`Quan hệ`, icon: <IconUsers /> },
                { id: "timeline", label: t`Thời gian`, icon: <IconClock /> },
                { id: "memories", label: t`Ký ức`, icon: <IconImage /> },
              ]}
            />

            {tab === "profile" && (
              <div role="tabpanel" aria-label={t`Hồ sơ`} tabIndex={0} className="space-y-3">
                {person.bio && (
                  <CollapsibleCard
                    description={t`Đọc tiểu sử của người này.`}
                    title={t`Tiểu sử`}
                  >
                    <CollapsibleBio
                      key={personId}
                      text={person.bio}
                      name={person.full_name}
                      edit={canEdit ? (
                        <Button asChild variant="outline">
                          <PanelLink
                            to={`/clans/${clanId}/people/${personId}/edit${fromQs}`}
                            panel="person-edit"
                            panelParams={{ pid: personId }}
                          >
                            <IconPencil />
                            {t`Sửa`}
                          </PanelLink>
                        </Button>
                      ) : undefined}
                    />
                  </CollapsibleCard>
                )}

                <CollapsibleCard
                  description={t`Xem những tên khác, ngày âm lịch và nơi an táng của người này.`}
                  title={
                    <>
                      <IconUser className="h-5 w-5" />
                      {t`Thông tin cá nhân`}
                    </>
                  }
                  titleClassName="inline-flex items-center gap-2"
                  contentClassName="space-y-2 text-base"
                >
                  <DetailRow label={t`Tên tự`} value={person.courtesy_name} />
                  <DetailRow label={t`Tên húy`} value={person.nickname} />
                  <DetailRow
                    label={t`Tên thụy`}
                    value={person.posthumous_name}
                  />
                  {/* Lunar birth: prefer the explicitly-stored lunar
                    fields (tombstones often record only lunar). If
                    those are absent but we have a full solar day, we
                    auto-derive — it's deterministic so showing both
                    helps elderly users orient by whichever calendar
                    they know. */}
                  <LunarDetailRow
                    historical={clan.kind === "historical"}
                    label={t`Ngày sinh (âm)`}
                    lunarYear={person.birth_lunar_year}
                    lunarMonth={person.birth_lunar_month}
                    lunarDay={person.birth_lunar_day}
                    fallbackSolar={
                      person.birth_date_precision === "day"
                        ? person.birth_date
                        : null
                    }
                  />
                  {!person.is_living && (
                    <>
                      <LunarDetailRow
                        historical={clan.kind === "historical"}
                        label={t`Ngày mất (âm)`}
                        lunarYear={person.death_lunar_year}
                        lunarMonth={person.death_lunar_month}
                        lunarDay={person.death_lunar_day}
                        fallbackSolar={
                          person.death_date_precision === "day"
                            ? person.death_date
                            : null
                        }
                      />
                    </>
                  )}
                  <DetailRow
                    label={t`Học vị, đỗ đạt`}
                    value={person.education}
                  />
                  <DetailRow
                    label={t`Nghề nghiệp, chức vụ`}
                    value={person.occupation || "—"}
                  />
                  {!person.is_living && person.death_circumstance && (
                    <DetailRow
                      label={t`Hoàn cảnh mất`}
                      value={
                        {
                          hy_sinh: t`Hy sinh trong chiến đấu`,
                          chet_tran: t`Chết trận`,
                          mat_tich: t`Mất tích`,
                        }[person.death_circumstance]
                      }
                    />
                  )}
                  <DetailRow
                    label={t`Nơi an táng`}
                    value={
                      person.burial_place || (person.is_living ? null : "—")
                    }
                  />
                  {restingPlaces && restingPlaces.length > 0 && (
                    <DetailRow
                      label={t`Mộ phần / tro cốt`}
                      value={
                        <span className="flex flex-col gap-0.5">
                          {restingPlaces.map((rp) => (
                            <Link
                              key={rp.id}
                              to={`/clans/${clanId}/graves/${rp.id}`}
                              className="text-primary hover:underline"
                            >
                              {rp.name ||
                                rp.location_name ||
                                RESTING_PLACE_KIND_LABEL[rp.kind]}
                              <span className="text-muted-foreground">
                                {" "}
                                · {RESTING_PLACE_KIND_LABEL[rp.kind]}
                              </span>
                            </Link>
                          ))}
                        </span>
                      }
                    />
                  )}
                  {heritageItems && heritageItems.length > 0 && (
                    <DetailRow
                      label={t`Di sản liên quan`}
                      value={
                        <span className="flex flex-col gap-0.5">
                          {heritageItems.map((h) => (
                            <Link
                              key={h.id}
                              to={`/clans/${clanId}/heritage/${h.id}`}
                              className="text-primary hover:underline"
                            >
                              {h.title}
                              <span className="text-muted-foreground">
                                {" "}
                                · {HERITAGE_CATEGORY_LABEL[h.category]}
                              </span>
                            </Link>
                          ))}
                        </span>
                      }
                    />
                  )}
                </CollapsibleCard>

                {clan.kind === "historical" && (
                  <HistoricalPersonSections
                    personId={person.id}
                    clanId={clanId!}
                    userId={userId}
                    only="reign"
                  />
                )}

                {/* Nghề nghiệp, nơi ở, tôn giáo… — thông tin cá nhân: chỉ thành viên dòng họ (RLS), không có ở trang chia sẻ. */}
                {effectiveRole(clan) !== null && (
                  <PersonFactsCard
                    clanId={clanId!}
                    personId={person.id}
                    canEdit={canEdit}
                    birthYear={yearOf(person.birth_date) ?? undefined}
                    deathYear={yearOf(person.death_date) ?? undefined}
                  />
                )}
              </div>
            )}
            {tab === "relations" && (
              <div role="tabpanel" aria-label={t`Quan hệ`} tabIndex={0} className="space-y-3">
                {relationships && (
                  <CollapsibleCard
                    description={t`Xem cha mẹ, vợ chồng, anh chị em và con của người này.`}
                    title={
                      <>
                        <IconUsers className="h-5 w-5" />
                        {t`Quan hệ`}
                      </>
                    }
                    titleClassName="inline-flex items-center gap-2"
                    contentClassName="space-y-5"
                  >
                    <PersonRelationsPanel
                      clanId={clanId!}
                      personId={personId!}
                      personName={person.full_name}
                      canEdit={canEdit}
                      LinkComponent={PersonLink}
                    />
                    {effectiveRole(clan) !== null && (
                      <Link
                        to={`/clans/${clanId}/people?view=ladder&p=${personId}`}
                        className="flex items-center gap-3 rounded-lg border bg-card p-3 hover:border-primary"
                      >
                        <IconLayers className="h-5 w-5 shrink-0 text-primary" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">
                            {t`Quan hệ và dòng dõi`}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {t`Mở "bậc thang" các đời: tổ tiên đi lên, con cháu đi xuống của người này, mỗi bậc một thế hệ.`}
                          </span>
                        </span>
                      </Link>
                    )}
                  </CollapsibleCard>
                )}

                <InLawLinksSection
                  personId={personId!}
                  userId={userId}
                  viewingClanId={clan.id}
                />
              </div>
            )}
            {tab === "timeline" && (
              <div role="tabpanel" aria-label={t`Thời gian`} tabIndex={0} className="space-y-3">
                {/* Dòng thời gian của người: CÙNG kho dữ liệu, poster và form với dòng thời gian dòng họ. */}
                <PersonTimelineCard
                  personId={person.id}
                  clanId={clanId!}
                  userId={userId}
                  canEdit={canEdit}
                  bio={clan.kind === "historical" ? person.bio : null}
                  birthDate={person.birth_date}
                  deathDate={person.death_date}
                  birthPlace={person.birth_place}
                  burialPlace={person.burial_place}
                  kids={relationships?.children}
                  parents={relationships?.parents}
                />

                <p className="hidden px-3.5 text-sm text-muted-foreground only:block">
                  {t`Chưa có mốc nào cho người này.`}
                </p>
              </div>
            )}
            {tab === "memories" && (
              <div role="tabpanel" aria-label={t`Ký ức`} tabIndex={0} className="space-y-3">
                <RelatedPostsSection personId={personId!} clanId={clan.id} />

                {/* Ký ức cộng đồng (docs/plan-dong-gop-cong-dong.md): mọi thành viên kể / mời người khác kể. */}
                {effectiveRole(clan) !== null &&
                  clan.kind !== "historical" &&
                  userId && (
                    <PersonMemoriesSection
                      clanId={clan.id}
                      clanName={clan.name}
                      personId={person.id}
                      personName={person.full_name}
                      userId={userId}
                      canModerate={canEdit}
                      facts={{
                        full_name: person.full_name,
                        is_living: person.is_living,
                        birth_date: person.birth_date,
                        death_date: person.death_date,
                        birth_place: person.birth_place,
                        burial_place: person.burial_place,
                        death_anniv_lunar_month: person.death_anniv_lunar_month,
                        death_anniv_lunar_day: person.death_anniv_lunar_day,
                      }}
                    />
                  )}

                <p className="hidden px-3.5 text-sm text-muted-foreground only:block">
                  {t`Chưa có tin hay ký ức nào về người này.`}
                </p>
              </div>
            )}

            {/* Actions row — desktop: nút rộng cố định 100px, dạt phải; mobile: các nút
                chia đều bề ngang để cả hàng nằm gọn một dòng (cố định 100px thì 4 nút
                tràn xuống dòng thứ hai). Xưng hô đã chuyển xuống thẻ "Quan hệ" (mỗi người
                thân đã có nút tra cứu cạnh tên), bỏ ở đây.

                flex-wrap: bốn nút × 100px + khoảng cách vượt khung 360px,
                không cho xuống dòng thì nút đầu bị đẩy khuất mép trái. */}
            <ActionsRow embedded={!!embedded}>
              {canEdit ? (
                <Button
                  asChild
                  variant={embedded ? "default" : "outline"}
                  size="sm"
                  className={embedded ? "order-last" : PAGE_BTN}
                >
                  <PanelLink
                    to={`/clans/${clanId}/people/${personId}/edit${fromQs}`}
                    panel="person-edit"
                    panelParams={{ pid: personId }}
                    data-testid="edit-person-link"
                    aria-label={t`Sửa thông tin`}
                    title={t`Sửa thông tin`}
                  >
                    <IconPencil className="h-4 w-4 mr-1.5" />
                    {t`Sửa`}
                  </PanelLink>
                </Button>
              ) : (
                canContribute && (
                  <Button
                    variant="outline"
                    size="sm"
                    className={embedded ? undefined : PAGE_BTN}
                    onClick={() => setContribOpen(true)}
                    aria-label={t`Đề xuất sửa`}
                    title={t`Đề xuất sửa`}
                  >
                    <IconScroll className="h-4 w-4 mr-1.5" />
                    {t`Đề xuất`}
                  </Button>
                )
              )}
              {canEdit && (
                <Button
                  variant="destructive-outline"
                  size="sm"
                  data-testid="delete-person-button"
                  className={
                    embedded
                      ? "order-first hover:bg-destructive/10"
                      : `${PAGE_BTN} hover:bg-destructive/10`
                  }
                  onClick={async () => {
                    const ok = await askConfirm({
                      title: t`Xoá ${person.full_name}?`,
                      description: t`Có thể khôi phục từ nhật ký.`,
                      confirmLabel: t`Xoá`,
                      destructive: true,
                    });
                    if (ok) deleteMutation.mutate();
                  }}
                  disabled={deleteMutation.isPending}
                  aria-label={t`Xoá người này`}
                  title={t`Xoá người này`}
                >
                  <IconTrash className="h-4 w-4 mr-1.5" />
                  {deleteMutation.isPending ? t`Đang xoá…` : t`Xoá`}
                </Button>
              )}
            </ActionsRow>

            <QrCodeModal
              personal
              open={qr.open}
              onClose={qr.close}
              url={qr.url}
              loading={qr.loading}
              title={t`QR · ${person.full_name}`}
              description={t`Quét để mở trang cá nhân (chỉ-đọc). Có thể in lên bia, sổ gia phả, danh thiếp.`}
              onDownloadPdf={async () => {
                try {
                  // Lazy-load @react-pdf/renderer (~1.5MB) on demand
                  // so the initial app payload doesn't carry it.
                  const { downloadSinglePersonQrPdf } =
                    await import("@/lib/pdf/exportPersonQrPdf");
                  await downloadSinglePersonQrPdf(clan.name, {
                    clanId: clan.id,
                    personId: person.id,
                    fullName: person.full_name,
                    courtesyName: person.courtesy_name,
                    // generation = display value (đã trừ offset),
                    // PDF chỉ in lại như-là.
                    generation:
                      person.generation !== null
                        ? person.generation - clan.generation_offset
                        : null,
                    birthYear: person.birth_date?.slice(0, 4) ?? null,
                    deathYear: person.death_date?.slice(0, 4) ?? null,
                    isLiving: person.is_living,
                  });
                  toast.success(t`Đã tải PDF danh thiếp`);
                } catch (e) {
                  toast.error(t`Không tạo được PDF`, {
                    description: (e as Error).message,
                  });
                }
              }}
            />

            {canContribute && (
              <ContributeDialog
                open={contribOpen}
                onClose={() => setContribOpen(false)}
                clanId={clan.id}
                userId={user?.id}
                focalPerson={{
                  id: person.id,
                  full_name: person.full_name,
                  gender: person.gender,
                  is_living: person.is_living,
                  birth_date: person.birth_date,
                  death_date: person.death_date,
                  courtesy_name: person.courtesy_name,
                  birth_place: person.birth_place,
                  burial_place: person.burial_place,
                  bio: person.bio,
                }}
              />
            )}

            {deleteMutation.error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {(deleteMutation.error as Error).message}
                </AlertDescription>
              </Alert>
            )}
          </>
        )}
      </div>
    </EmbeddedPersonContext.Provider>
  );
}

type PersonTab = "profile" | "relations" | "timeline" | "memories";

/** Các ô trên thẻ người; ô chưa nhập vẫn giữ chỗ. */
function personCardFields(person: PersonDetailT) {
  const date = (
    value: string | null,
    precision: PersonDetailT["birth_date_precision"],
  ) => formatPartialDate({ date: value, precision }) || null;
  const fields: { label: string; value: React.ReactNode }[] = [
    {
      label: t`Ngày sinh`,
      value: date(person.birth_date, person.birth_date_precision),
    },
  ];
  if (!person.is_living) {
    fields.push(
      {
        label: t`Ngày mất`,
        value: date(person.death_date, person.death_date_precision),
      },
      {
        label: t`Ngày giỗ`,
        value: formatLunarAnniversary({
          month: person.death_anniv_lunar_month ?? undefined,
          day: person.death_anniv_lunar_day ?? undefined,
        }),
      },
    );
  }
  fields.push(
    { label: t`Nơi sinh`, value: person.birth_place },
    { label: t`Giới tính`, value: person.gender === "M" ? t`Nam` : t`Nữ` },
  );
  if (!person.is_living) {
    // ≥60 tuổi: "Hưởng thọ"; dưới 60: "Hưởng dương".
    const age = computeLifespanYears(
      person.lifespan_years,
      person.birth_date,
      person.death_date,
    );
    fields.push({
      label: age == null ? t`Hưởng thọ` : lifespanLabel(age),
      value: age == null ? null : t`${age} tuổi`,
    });
  }
  return fields;
}

/** Nút ở trang đầy đủ: điện thoại chia đều một hàng, máy tính rộng cố định 100px. */
const PAGE_BTN = "min-w-0 flex-1 px-2 sm:w-[100px] sm:flex-none";

/** Hàng nút cuối: trang đầy đủ là một hàng dồn phải; trong ngăn kéo là thanh dính đáy chung của ngăn kéo xem. */
function ActionsRow({
  embedded,
  children,
}: {
  embedded: boolean;
  children: React.ReactNode;
}) {
  if (embedded) return <DrawerViewActions>{children}</DrawerViewActions>;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {children}
    </div>
  );
}

/** Link tới người thân: trong ngăn kéo thì đổi sang chi tiết người đó (cùng panel), ngoài trang thì chuyển route như cũ. */
function PersonLink({
  personId,
  ...rest
}: ComponentProps<typeof Link> & { personId: string }) {
  const embedded = useContext(EmbeddedPersonContext);
  if (embedded)
    return (
      <PanelLink
        {...rest}
        panel="person-view"
        panelParams={{ pid: personId }}
      />
    );
  return <Link {...rest} />;
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    value === false
  ) {
    return null;
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-0.5 sm:gap-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="break-words">{value}</span>
    </div>
  );
}

/**
 * Renders a lunar date row. Prefers the explicitly-stored lunar fields
 * (tombstones often have lunar but not solar), falling back to
 * deriving from a known full solar date — that way we show *something*
 * for users who only entered solar.
 */
function LunarDetailRow({
  label,
  lunarYear,
  lunarMonth,
  lunarDay,
  fallbackSolar,
  historical = false,
}: {
  label: string;
  lunarYear: number | null;
  lunarMonth: number | null;
  lunarDay: number | null;
  fallbackSolar: string | null;
  /** Dòng họ lịch sử: ngày trước 1800 không hiện can chi ngày/tháng — tính bằng
   *  thuật toán hiện đại có thể khác lịch thời đó (sử cũ chép can chi ngày
   *  riêng); can chi năm đã có trong dòng chính. */
  historical?: boolean;
}) {
  let lunar: {
    year: number;
    month: number;
    day: number;
    isLeap: boolean;
  } | null = null;
  if (lunarYear && lunarMonth && lunarDay) {
    lunar = {
      year: lunarYear,
      month: lunarMonth,
      day: lunarDay,
      isLeap: false,
    };
  } else if (fallbackSolar) {
    lunar = solarStringToLunar(fallbackSolar);
  }
  const text = formatLunarDate(lunar);
  if (!text) return <DetailRow label={label} value={null} />;

  // Resolve the matching solar date so we can compute the day Can Chi.
  const solarForCanChi =
    fallbackSolar ?? (lunar ? lunarToSolarString(lunar) : null);
  const canChi =
    historical && lunar && lunar.year < 1800
      ? null
      : getCanChiForSolarDate(solarForCanChi);

  return (
    <DetailRow
      label={label}
      value={
        <span className="space-y-0.5 inline-block align-top">
          <span className="block">{text}</span>
          {canChi && (
            <span className="block text-xs text-muted-foreground">
              {formatCanChiShort(canChi)}
            </span>
          )}
        </span>
      }
    />
  );
}

// ─── Cross-clan link section ─────────────────────────────────────────

/**
 * Renders a Card listing every confirmed person_link this person is
 * part of. Each row peeks the peer through get_link_peek so we never
 * cross RLS on the peer clan's persons table directly. Hides itself
 * entirely when there are no active links.
 */
function InLawLinksSection({
  personId,
  userId,
  viewingClanId,
}: {
  personId: string;
  userId: string;
  viewingClanId: string;
}) {
  const { data: links } = useQuery({
    queryKey: queryKeys.personLinksForPerson(personId, userId),
    queryFn: () => listLinksForPerson(personId, undefined, "all"),
    enabled: !!userId && !!personId,
  });
  if (!links || links.length === 0) return null;
  const onlyInlaw = links.every((l) => l.link_type === "same_person");
  return (
    <CollapsibleCard
      description={t`Xem người này có liên hệ với những dòng họ nào.`}
      title={
        <>
          <IconLink className="h-5 w-5" />
          {onlyInlaw ? t`Liên kết thông gia` : t`Liên kết dòng họ`}
        </>
      }
      titleClassName="inline-flex items-center gap-2"
      contentClassName="space-y-3"
    >
      {links.map((l) => (
        <InLawLinkRow
          key={l.id}
          link={l}
          userId={userId}
          viewingClanId={viewingClanId}
        />
      ))}
    </CollapsibleCard>
  );
}

function InLawLinkRow({
  link,
  userId,
  viewingClanId,
}: {
  link: PersonLink;
  userId: string;
  viewingClanId: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const { data: peek, isLoading } = useQuery({
    queryKey: queryKeys.personLinkPeek(link.id, userId),
    queryFn: () => peekLink(link.id),
    enabled: !!userId,
  });
  if (isLoading) {
    return <p className="text-sm text-muted-foreground">{t`Đang tải…`}</p>;
  }
  if (!peek) return null;
  // Build meta string once so the JSX stays readable.
  const metaBits: string[] = [peek.clan_name];
  if (!peek.masked) {
    if (peek.gender) metaBits.push(peek.gender === "M" ? t`Nam` : t`Nữ`);
    if (peek.generation !== null && peek.generation !== undefined) {
      metaBits.push(t`Đời ${peek.generation - (peek.generation_offset ?? 0)}`);
    }
    if (peek.birth_year && peek.death_year) {
      metaBits.push(`${peek.birth_year}–${peek.death_year}`);
    } else if (peek.birth_year) {
      metaBits.push(t`sinh ${peek.birth_year}`);
    } else if (peek.death_year) {
      metaBits.push(t`mất ${peek.death_year}`);
    }
  }

  return (
    <div className="rounded-md border bg-background p-3 space-y-3">
      {/* Identity row — full width, no horizontal squeeze from buttons. */}
      <div className="min-w-0">
        {link.link_type !== "same_person" && (
          <p className="mb-1">
            <span className="inline-flex rounded-full border border-primary/30 bg-primary/5 px-2 py-0.5 text-xs font-medium text-primary">
              {linkTypeFromSide(
                link.link_type,
                link.clan_a_id === viewingClanId,
              )}
            </span>
          </p>
        )}
        <p className="font-medium text-sm truncate">
          {peek.masked ? t`Người còn sống` : (peek.full_name ?? "—")}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          <span className="text-foreground">{metaBits[0]}</span>
          {metaBits.slice(1).map((bit) => (
            <span key={bit}> · {bit}</span>
          ))}
        </p>
        {peek.masked && (
          <p className="text-xs text-muted-foreground mt-0.5">
            {t`Họ này chưa công khai thông tin người sống.`}
          </p>
        )}
      </div>

      {/* Action row — buttons split full width on narrow screens, hug
          their content on sm+. Previously the row was a single flex
          row that squeezed the name into character-per-line wrap. */}
      <div className="flex gap-2 flex-wrap">
        {!peek.masked && (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none"
          >
            <Link to={`/clans/${peek.clan_id}/people/${peek.person_id}`}>
              <IconUser className="h-4 w-4 mr-1.5" />
              Xem trang
            </Link>
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setExpanded((x) => !x)}
          aria-expanded={expanded}
          className="flex-1 sm:flex-none"
        >
          {expanded ? (
            <>
              <IconChevronUp className="h-4 w-4 mr-1.5" />
              {t`Thu gọn`}
            </>
          ) : (
            <>
              <IconUsers className="h-4 w-4 mr-1.5" />
              {t`Gia đình bên đó`}
            </>
          )}
        </Button>
      </div>

      {expanded && (
        <div className="pt-2 border-t">
          <InlawFamilyCard linkId={link.id} viewingClanId={viewingClanId} />
        </div>
      )}
    </div>
  );
}

// Subtle inline hint listing the missing-but-fixable fields. Pure
// gentle nudge — no full progress bar here. We only flag the hard
// gaps that drive the clan-wide completion percentage (năm sinh,
// năm mất/giỗ, cha/mẹ) plus `ảnh` because it's a one-tap upload
// that pays off visually. Excluded persons (todo_excluded = true)
// are intentionally silent — admin has already said "leave them
// alone".
function MissingFieldsHint({
  person,
  parentsCount,
  editHref,
}: {
  person: PersonDetailT;
  /** null = relationships still loading, [] = loaded with no parents. */
  parentsCount: number | null;
  editHref: string;
}) {
  if (person.todo_excluded) return null;

  const missing: string[] = [];

  if (!person.birth_date && !person.birth_lunar_year) {
    missing.push(t`năm sinh`);
  }
  if (!person.is_living) {
    const hasDeath =
      !!person.death_date ||
      !!person.death_lunar_year ||
      !!person.death_anniv_lunar_month;
    if (!hasDeath) missing.push(t`năm mất/giỗ`);
  }
  if (!person.is_root && parentsCount === 0) {
    missing.push(t`cha/mẹ`);
  }
  if (!person.photo_path) missing.push(t`ảnh`);

  if (missing.length === 0) return null;

  return (
    <Link
      to={editHref}
      className="block rounded-md border border-dashed bg-muted/30 px-3 py-2 text-sm hover:bg-soft transition-colors"
    >
      <span className="text-muted-foreground">Hồ sơ này còn thiếu: </span>
      <span>{missing.join(" · ")}</span>
      <span className="text-primary ml-1.5">{t`→ Sửa`}</span>
    </Link>
  );
}

/**
 * Bài bảng tin đính kèm người này — cáo phó (`type='death'`), tin sinh
 * (`type='birth'`), hoặc bất kỳ post nào set `person_id`. Chỉ
 * `published`. Ẩn khi không có gì để khỏi tạo card rỗng.
 */
function RelatedPostsSection({
  personId,
  clanId,
}: {
  personId: string;
  clanId: string;
}) {
  const { data } = useQuery({
    queryKey: queryKeys.clanPostsForPerson(personId),
    queryFn: () => listPostsForPerson(personId),
    staleTime: 60_000,
  });

  if (!data || data.length === 0) return null;

  return (
    <CollapsibleCard
      description={t`Đọc các tin của dòng họ có nhắc đến người này.`}
      title={
        <>
          <IconBell className="h-5 w-5" />
          {t`Tin liên quan`}
        </>
      }
      titleClassName="inline-flex items-center gap-2 text-base"
    >
      <ul className="space-y-3">
        {data.map((p) => (
          <li
            key={p.id}
            className="border-l-2 border-primary/40 pl-3 space-y-1"
          >
            <Link
              to={`/clans/${clanId}/board`}
              className="font-medium hover:underline block"
            >
              {p.title ?? (p.type === "death" ? t`Cáo phó` : t`Tin`)}
            </Link>
            <p className="text-sm text-muted-foreground line-clamp-2">
              {postExcerpt(p.body, 240)}
            </p>
            <time
              className="text-xs text-muted-foreground tabular-nums"
              dateTime={p.created_at}
            >
              {new Date(p.created_at).toLocaleDateString("vi-VN", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}
            </time>
          </li>
        ))}
      </ul>
    </CollapsibleCard>
  );
}

export type { PersonDetailT };
