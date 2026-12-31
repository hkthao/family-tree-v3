import { FieldRow } from "@/components/form/FieldRow";
import { OpenLinkButton } from "@/components/OpenLinkButton";
import { TextAreaField } from "@/components/form/TextAreaField";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import type { EmbeddedForm } from "@/components/panel/embedded";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PageHeader } from "@/components/PageHeader";
import {
  IconArrowLeft,
  IconBuildings,
  IconCheck,
  IconCopy,
  IconLink,
  IconPlus,
  IconUser,
  IconX, IconList, IconArrowRight } from "@/components/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { FilterableSelect } from "@/components/FilterableSelect";
import { Stepper } from "@/components/ui/stepper";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { ChoiceRow } from "@/components/form/ChoiceRow";
import { useAuth } from "@/hooks/useAuth";
import { isClanAdmin, useClanContext } from "@/hooks/useClanContext";
import { listCommunityClans, type ClanSummary } from "@/lib/queries/clans";
import { track } from "@/lib/analytics";
import { listPersons, type PersonRow } from "@/lib/queries/persons";
import {
  LINK_TYPE_HELP,
  LINK_TYPE_LABEL,
  notifyInlaw,
  proposeLink,
  proposeLinkDirect,
  isInlawCacheKey,
  type PersonLink,
  type PersonLinkType,
} from "@/lib/queries/person-links";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
/**
 * Propose-link page. Two modes:
 *
 *   1. Token  — admin A creates a pending row with an invite_token,
 *               shares the URL out-of-band with admin B. Works for
 *               private clans (B is who A talks to).
 *   2. Direct — admin A searches the community of public clans, picks
 *               clan B + person B directly. The row has both sides
 *               filled, no token, and notify-inlaw emails admin B
 *               about the new pending invite. Works only for public
 *               clans.
 *
 * Step 1 (pick local person) is shared. Step 2 forks by mode.
 */
type Mode = "token" | "direct";

export default function InlawsNew({
  embedded,
}: { embedded?: EmbeddedForm } = {}) {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  if (!isClanAdmin(clan)) {
    return <Navigate to={`/clans/${clan.id}`} replace />;
  }

  const [linkType, setLinkType] = useState<PersonLinkType>("same_person");
  const [picked, setPicked] = useState<PersonRow | null>(null);
  const [typeDone, setTypeDone] = useState(false);
  const [mode, setMode] = useState<Mode>("token");
  // Token-mode inputs
  const [hint, setHint] = useState("");
  const [note, setNote] = useState("");
  // Direct-mode picks
  const [peerClan, setPeerClan] = useState<ClanSummary | null>(null);
  const [peerPerson, setPeerPerson] = useState<PersonRow | null>(null);

  const [createdLink, setCreatedLink] = useState<PersonLink | null>(null);

  const tokenM = useMutation({
    mutationFn: () =>
      proposeLink({
        linkType,
        clanAId: clan.id,
        personAId: picked!.id,
        personBNameHint: hint,
        note,
        createdBy: userId,
      }),
    onSuccess: (link) => {
      setCreatedLink(link);
      qc.invalidateQueries({ predicate: (q) => isInlawCacheKey(q.queryKey) });
      track("inlaw_proposed", { mode: "token", type: linkType });
      toast.success(t`Đã tạo mã mời`);
    },
    onError: (e) =>
      toast.error(t`Không tạo được`, { description: (e as Error).message }),
  });

  const directM = useMutation({
    mutationFn: () =>
      proposeLinkDirect({
        linkType,
        clanAId: clan.id,
        personAId: picked!.id,
        clanBId: peerClan!.id,
        personBId: peerPerson!.id,
        note,
        createdBy: userId,
      }),
    onSuccess: (link) => {
      qc.invalidateQueries({ predicate: (q) => isInlawCacheKey(q.queryKey) });
      track("inlaw_proposed", { mode: "direct", type: linkType });
      toast.success(t`Đã gửi đề nghị tới ` + (peerClan?.name ?? ""), {
        description: t`Bên kia sẽ nhận email và xem trong /inlaws.`,
      });
      notifyInlaw(link.id);
      if (embedded) embedded.onDone();
      else navigate(`/clans/${clan.id}/inlaws`);
    },
    onError: (e) =>
      toast.error(t`Không gửi được`, { description: (e as Error).message }),
  });

  // "Huỷ" luôn là đóng ngăn (hoặc về danh sách); quay lại bước trước đã có nút "Đổi".
  const cancel = () => (embedded ? embedded.onCancel() : navigate(`/clans/${clan.id}/inlaws`));

  return (
    <div className="space-y-3">
      {!embedded && (
        <>
          <Breadcrumb
            items={[
              { label: clan.name, to: `/clans/${clan.id}` },
              { label: t`Liên kết dòng họ`, to: `/clans/${clan.id}/inlaws` },
              { label: t`Đề nghị mới` },
            ]}
          />

          <PageHeader
            icon={<IconLink className="h-7 w-7" />}
            title={t`Đề nghị liên kết dòng họ`}
            description={t`Nối dòng họ này với dòng họ khác qua một thành viên: thông gia, tổ tiên – hậu duệ, hoặc họ hàng. Admin bên kia phải xác nhận.`}
          />
        </>
      )}

      {createdLink ? (
        <CreatedTokenView
          link={createdLink}
          onBack={() =>
            embedded ? embedded.onDone() : navigate(`/clans/${clan.id}/inlaws`)
          }
          onAnother={() => {
            // Tạo thêm: về bước đầu với biểu mẫu trống.
            setCreatedLink(null);
            setTypeDone(false);
            setPicked(null);
            setHint("");
            setNote("");
            setPeerClan(null);
            setPeerPerson(null);
          }}
        />
      ) : (
        <Stepper
          current={!typeDone ? 1 : !picked ? 2 : 3}
          steps={[
            { title: t`Loại liên kết`, summary: LINK_TYPE_LABEL[linkType], onSelect: () => { setPicked(null); setTypeDone(false); },
              content: <LinkTypeStep value={linkType} onChange={setLinkType} /> },
            { title: t`Chọn người trong dòng họ này`, summary: picked?.full_name, onSelect: () => setPicked(null),
              content: <PickLocalPersonStep clanId={clan.id} genOffset={clan.generation_offset} linkType={linkType} onPick={setPicked} /> },
            { title: t`Cách đề nghị`, content: (
              <ModeStep
                mode={mode}
                setMode={setMode}
                // token mode
                hint={hint}
                setHint={setHint}
                note={note}
                setNote={setNote}
                tokenError={tokenM.error as Error | null}
                // direct mode
                ownClanId={clan.id}
                peerClan={peerClan}
                setPeerClan={setPeerClan}
                peerPerson={peerPerson}
                setPeerPerson={setPeerPerson}
                directError={directM.error as Error | null}
              />
            ) },
          ]}
        />
      )}
      {!createdLink && (
        <FormActions>
          <Button type="button" variant="outline" onClick={cancel} disabled={tokenM.isPending || directM.isPending}><IconX />{t`Huỷ`}</Button>
          {typeDone && (
            <Button type="button" variant="outline" disabled={tokenM.isPending || directM.isPending}
              onClick={() => {
                // Lùi đúng một nấc: người bên kia → dòng họ bên kia → người trong họ → loại liên kết.
                if (picked && mode === "direct" && peerPerson) setPeerPerson(null);
                else if (picked && mode === "direct" && peerClan) setPeerClan(null);
                else if (picked) setPicked(null);
                else setTypeDone(false);
              }}>
              <IconArrowLeft />{t`Quay lại`}
            </Button>
          )}
          {!typeDone ? (
            <Button type="button" onClick={() => setTypeDone(true)}><IconArrowRight />{t`Tiếp tục`}</Button>
          ) : picked && mode === "token" ? (
            <Button type="button" onClick={() => tokenM.mutate()} disabled={tokenM.isPending}>
              <IconCheck />{tokenM.isPending ? t`Đang tạo…` : t`Tạo mã mời`}
            </Button>
          ) : picked && peerClan && peerPerson ? (
            <Button type="button" onClick={() => directM.mutate()} disabled={directM.isPending}>
              <IconCheck />{directM.isPending ? t`Đang gửi…` : t`Gửi đề nghị`}
            </Button>
          ) : null}
        </FormActions>
      )}
    </div>
  );
}

// ─── Step 1: pick a person from this clan ────────────────────────────

/** Bước đầu: chọn loại liên kết (thông gia / tổ tiên – hậu duệ / họ hàng). */
function LinkTypeStep({
  value,
  onChange,
}: {
  value: PersonLinkType;
  onChange: (t: PersonLinkType) => void;
}) {
  const types: PersonLinkType[] = [
    "same_person",
    "ancestor_of",
    "descendant_of",
    "related",
  ];
  return (
    <FormSection>
      <div role="radiogroup" aria-label={t`Loại liên kết`}>
        {types.map((t) => (
          <ChoiceRow key={t} type="radio" name="inlaw-link-type" value={t} checked={value === t}
            onChange={() => onChange(t)} label={LINK_TYPE_LABEL[t]} note={LINK_TYPE_HELP[t]} />
        ))}
      </div>
    </FormSection>
  );
}

const PICK_DESCRIPTION: Record<PersonLinkType, string> = {
  same_person:
    "Đây là người đi lấy chồng/vợ vào dòng họ khác — dâu/rể của bên kia.",
  ancestor_of:
    "Chọn người trong dòng họ này là TỔ TIÊN của một người ở dòng họ kia (vd thuỷ tổ).",
  descendant_of:
    "Chọn người trong dòng họ này là HẬU DUỆ của một người ở dòng họ kia.",
  related:
    "Chọn người trong dòng họ này làm đầu mối liên kết; nêu rõ quan hệ ở phần ghi chú.",
};

function PickLocalPersonStep({
  clanId,
  genOffset,
  linkType,
  onPick,
}: {
  clanId: string;
  genOffset: number;
  linkType: PersonLinkType;
  onPick: (p: PersonRow) => void;
}) {
  const [search, setSearch] = useState("");

  const { data } = useQuery({
    queryKey: ["inlaws-people-search", clanId, search],
    queryFn: () =>
      listPersons(clanId, {
        page: 1,
        pageSize: 15,
        search: search.trim(),
        branchId: null,
        generation: null,
        sort: "name",
        source: "persons",
      }),
    staleTime: 30_000,
  });

  const rows = data?.rows ?? [];

  return (
    <div className="space-y-3">
      <FormSection footer={PICK_DESCRIPTION[linkType]}>
        <FilterableSelect
          id="inlaw-local-person" variant="row" withinDialog required value=""
          icon={<IconUser />} label={t`Người trong họ`} filterLabel={t`Người trong họ`}
          emptyLabel={t`Chọn người`} filterPlaceholder={t`Gõ tên để tìm`}
          options={rows.map((p) => ({ value: p.id, label: p.full_name, description: personMeta(p, genOffset) }))}
          onQueryChange={setSearch}
          onChange={(id) => { const p = rows.find((r) => r.id === id); if (p) onPick(p); }}
        />
      </FormSection>
    </div>
  );
}

const personMeta = (p: PersonRow, genOffset: number) =>
  [
    p.gender === "M" ? t`Nam` : t`Nữ`,
    p.generation !== null ? t`Đời ${p.generation - genOffset}` : "",
    p.birth_date ? t`sinh ${p.birth_date.slice(0, 4)}` : "",
  ].filter(Boolean).join(" · ");

// ─── Step 2: mode + per-mode body ────────────────────────────────────

interface ModeStepProps {
  mode: Mode;
  setMode: (m: Mode) => void;
  // token mode
  hint: string;
  setHint: (s: string) => void;
  note: string;
  setNote: (s: string) => void;
  tokenError: Error | null;
  // direct mode
  ownClanId: string;
  peerClan: ClanSummary | null;
  setPeerClan: (c: ClanSummary | null) => void;
  peerPerson: PersonRow | null;
  setPeerPerson: (p: PersonRow | null) => void;
  directError: Error | null;
}

function ModeStep(props: ModeStepProps) {
  const { mode, setMode } = props;

  return (
    <FormSection>
      <div role="radiogroup" aria-label={t`Cách đề nghị`}>
        {(
          [
            ["token", t`Gửi mã mời`, t`Sinh link mời, bạn gửi cho quản trị bên kia qua Zalo hoặc email. Dùng được cả khi dòng họ bên kia đặt riêng tư.`],
            ["direct", t`Tìm dòng họ công khai`, t`Chỉ dùng cho dòng họ đặt công khai. App tự gửi email cho quản trị bên đó.`],
          ] as const
        ).map(([v, label, note]) => (
          <ChoiceRow key={v} type="radio" name="inlaw-mode" value={v} checked={mode === v} onChange={() => setMode(v)} label={label} note={note} />
        ))}
      </div>
      {mode === "token" ? <TokenBody {...props} /> : <DirectBody {...props} />}
    </FormSection>
  );
}

// ─── Mode A: token ───────────────────────────────────────────────────

function TokenBody(props: ModeStepProps) {
  return (
    <>
        <TextField id="hint" label={t`Người bên kia là ai (gợi ý)`} icon={<IconUser />} maxLength={200} value={props.hint}
          onChange={(e) => props.setHint(e.target.value)} placeholder={t`Vd: Đỗ Thị B, sinh 1975, quê Hà Nội`}
          note={t`Tuỳ chọn. Quản trị bên kia thấy khi nhập mã mời.`} />
        <TextAreaField id="note" label={t`Ghi chú`} icon={<IconList />}>
          <textarea id="note" rows={3} maxLength={500} value={props.note} onChange={(e) => props.setNote(e.target.value)}
            placeholder={t`Tuỳ chọn. Ghi chú thêm về quan hệ.`} />
        </TextAreaField>
      {props.tokenError && <p role="alert" className="field-row-hint !text-destructive">{props.tokenError.message}</p>}
    </>
  );
}

// ─── Mode B: public-discovery ────────────────────────────────────────

function DirectBody(props: ModeStepProps) {
  const { ownClanId, peerClan, setPeerClan, peerPerson, setPeerPerson } = props;
  return (
    <>
      {!peerClan ? (
        <PickPeerClanStep ownClanId={ownClanId} onPick={setPeerClan} />
      ) : !peerPerson ? (
        <PickPeerPersonStep
          peerClan={peerClan}
          onPick={setPeerPerson}
        />
      ) : (
        <PeerConfirmStep
          peerClan={peerClan}
          peerPerson={peerPerson}
          note={props.note}
          setNote={props.setNote}
          error={props.directError}
        />
      )}
    </>
  );
}

function PickPeerClanStep({
  ownClanId,
  onPick,
}: {
  ownClanId: string;
  onPick: (c: ClanSummary) => void;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const [q, setQ] = useState("");

  const { data, isFetching } = useQuery({
    queryKey: ["inlaws-peer-clans", userId, q],
    queryFn: () =>
      listCommunityClans(userId, {
        page: 1,
        pageSize: 15,
        search: q.trim() || undefined,
      }),
    enabled: !!userId,
    staleTime: 60_000,
  });
  const rows = (data?.rows ?? []).filter((c) => c.id !== ownClanId);

  return (
    <>
      <FilterableSelect
        id="inlaw-peer-clan" variant="row" withinDialog required value=""
        icon={<IconBuildings />} label={t`Dòng họ bên kia`} filterLabel={t`Dòng họ bên kia`}
        emptyLabel={t`Chọn dòng họ công khai`} filterPlaceholder={t`Gõ tên dòng họ để tìm`}
        options={rows.map((c) => ({ value: c.id, label: c.name, description: [t`${c.person_count} người`, c.description].filter(Boolean).join(" · ") }))}
        onQueryChange={setQ}
        onChange={(id) => { const c = rows.find((r) => r.id === id); if (c) onPick(c); }}
      />
      {!isFetching && rows.length === 0 && <p className="field-row-hint">{t`Không có dòng họ công khai nào khớp. Nếu dòng họ bên kia đang đặt riêng tư, chọn "Gửi mã mời".`}</p>}
    </>
  );
}

function PickPeerPersonStep({
  peerClan,
  onPick,
}: {
  peerClan: ClanSummary;
  onPick: (p: PersonRow) => void;
}) {
  const [q, setQ] = useState("");
  const { data } = useQuery({
    queryKey: ["inlaws-peer-persons", peerClan.id, q],
    queryFn: () =>
      // Non-members read through the masked view; the persons table
      // itself rejects them. Switch source so search works even when
      // the caller is just browsing a public clan.
      listPersons(peerClan.id, {
        page: 1,
        pageSize: 15,
        search: q.trim(),
        branchId: null,
        generation: null,
        sort: "name",
        source: "persons_public_safe",
      }),
    staleTime: 30_000,
  });
  const rows = data?.rows ?? [];

  return (
    <>
      <div className="flex items-center gap-3 px-3.5 py-2.5">
        <IconBuildings className="size-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 break-words font-medium">{peerClan.name}</span>
      </div>
      <FilterableSelect
        id="inlaw-peer-person" variant="row" withinDialog required value=""
        icon={<IconUser />} label={t`Người bên kia`} filterLabel={t`Người bên kia`}
        emptyLabel={t`Chọn người`} filterPlaceholder={t`Gõ tên để tìm`}
        options={rows.map((p) => ({ value: p.id, label: p.full_name, description: personMeta(p, peerClan.generation_offset) }))}
        onQueryChange={setQ}
        onChange={(id) => { const p = rows.find((r) => r.id === id); if (p) onPick(p); }}
      />
      <p className="field-row-hint">{t`Dòng họ công khai có thể ẩn người còn sống: nếu không phải thành viên, bạn chỉ thấy người đã mất.`}</p>
    </>
  );
}

function PeerConfirmStep({
  peerClan,
  peerPerson,
  note,
  setNote,
  error,
}: {
  peerClan: ClanSummary;
  peerPerson: PersonRow;
  note: string;
  setNote: (s: string) => void;
  error: Error | null;
}) {
  return (
    <>
        <div className="flex items-center gap-3 px-3.5 py-2.5">
          <IconBuildings className="size-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 break-words font-medium">{peerClan.name}</span>
        </div>
        <div className="flex items-center gap-3 px-3.5 py-2.5">
          <PersonAvatar gender={peerPerson.gender} photoUrl={null} size={40} />
          <div className="min-w-0 flex-1">
            <p className="break-words font-medium">{peerPerson.full_name}</p>
            <p className="text-xs text-muted-foreground">{personMeta(peerPerson, peerClan.generation_offset)}</p>
          </div>
        </div>
        <TextAreaField id="note" label={t`Ghi chú (tuỳ chọn)`} icon={<IconList />}>
          <textarea id="note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t`Vd: Cưới năm 2010, có 2 con.`} />
        </TextAreaField>
      <p className="field-row-hint">
        <Trans>Đề nghị sẽ ở trạng thái <strong>Đang chờ</strong> cho tới khi quản trị bên kia xác nhận hoặc từ chối.</Trans>
      </p>
      {error && <p role="alert" className="field-row-hint !text-destructive">{error.message}</p>}
    </>
  );
}

// ─── Token created — show URL ────────────────────────────────────────

function CreatedTokenView({
  link,
  onBack,
  onAnother,
}: {
  link: PersonLink;
  onBack: () => void;
  onAnother: () => void;
}) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const confirmUrl = useMemo(
    () => `${window.location.origin}/inlaws/confirm/${link.invite_token}`,
    [link.invite_token],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(confirmUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success(t`Đã chép link mời`);
    } catch {
      toast.error(t`Không chép được — chọn và copy thủ công`);
    }
  }

  return (
    <div className="space-y-4">
      <Alert>
        <AlertDescription>
          <strong>{t`Đã tạo mã mời.`}</strong> Gửi link dưới cho admin của dòng
          họ bên kia (qua Zalo, email, tin nhắn…). Họ mở link → chọn người →
          liên kết được xác nhận.
        </AlertDescription>
      </Alert>

      <div className="space-y-3">
        <FormSection>
          <FieldRow id="invite-link" label={t`Link mời`} icon={<IconLink />}>
            {/* Chữ xuống dòng để thấy trọn link, kể cả trên điện thoại. */}
            <output id="invite-link" className="block select-all break-all font-mono text-base">
              {confirmUrl}
            </output>
          </FieldRow>
        </FormSection>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={copy}>
            {copied ? (
              <IconCheck className="mr-1.5 h-4 w-4" />
            ) : (
              <IconCopy className="mr-1.5 h-4 w-4" />
            )}
            {copied ? t`Đã chép` : t`Chép link`}
          </Button>
          <OpenLinkButton url={confirmUrl} size="default">
            {t`Mở link`}
          </OpenLinkButton>
        </div>
        <p className="text-xs text-muted-foreground">
          <Trans>
            Link chỉ dùng được một lần — sau khi bên kia xác nhận, mã tự huỷ.
          </Trans>
        </p>
      </div>

      <FormActions>
        <Button type="button" variant="outline" onClick={onAnother}>
          <IconPlus className="h-4 w-4 mr-1.5" />
          {t`Tạo thêm`}
        </Button>
        <Button type="button" onClick={onBack}>
          <IconCheck className="h-4 w-4 mr-1.5" />
          {t`Xong`}
        </Button>
      </FormActions>
    </div>
  );
}
